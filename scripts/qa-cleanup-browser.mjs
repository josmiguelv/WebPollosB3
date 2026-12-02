import assert from 'node:assert/strict';
import { chromium } from 'playwright';

// Run against a local PRODUCTION build. Never against a live storefront.
// All API responses below are synthetic and all writes are blocked.
const origin = 'http://127.0.0.1:4321';
const appId = 'com.integrab2g.pollosb3';
const productId = '11111111-1111-4111-8111-111111111111';
const fixture = {
  ready: true, appId, schemaVersion: 1, revision: 1, stores: [],
  products: [{
    id: productId, name: 'Combo QA', description: 'Producto sintético de prueba',
    category: 'Combos', pricePen: 30,
    image_url: '/api/v1/mobile/images/qa-poster',
    media: {
      videoEnabled: true, mimeType: 'video/mp4',
      videoUrl: 'https://integrador.integra-b2g.com/api/v1/mobile/videos/qa-video',
      posterUrl: 'https://integrador.integra-b2g.com/api/v1/mobile/images/qa-poster',
    }
  }]
};
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aV1sAAAAASUVORK5CYII=', 'base64');
const browser = await chromium.launch({headless:true});
try {
  for (const scenario of ['published', 'empty', 'api-error']) {
    const context = await browser.newContext({
      viewport:{width:390,height:844},isMobile:true,hasTouch:true,
      serviceWorkers:'block'
    });
    const page = await context.newPage();
    const errors = [], oldMedia = [], writes = [], queries = [];
    let videoRequests = 0;
    page.on('pageerror', e=>errors.push(e.message));
    await context.route('**/*', async route=>{
      const req=route.request(), url=new URL(req.url());
      if(req.method()!=='GET' && req.method()!=='HEAD'){
        writes.push(req.method()+' '+url.pathname);
        return route.abort();
      }
      if(url.pathname.startsWith('/media/')){
        oldMedia.push(url.pathname); return route.abort();
      }
      if(url.pathname==='/b3-mobile-config'||url.pathname==='/api/v1/mobile/config'){
        queries.push(url.searchParams.get('includeVideo'));
        return route.fulfill({status:scenario==='api-error'?503:200,
          contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},
          body:JSON.stringify(scenario==='api-error'?{error:'QA'}:
            {...fixture,products:scenario==='empty'?[]:fixture.products})});
      }
      if(url.pathname.includes('/videos/qa-video')){
        videoRequests++;
        return route.fulfill({status:404,headers:{'Access-Control-Allow-Origin':'*'},body:''});
      }
      if(url.pathname.includes('/images/qa-poster')||url.pathname==='/b3-mobile-images/qa-poster')
        return route.fulfill({status:200,contentType:'image/png',body:pixel,
          headers:{'Access-Control-Allow-Origin':'*'}});
      if(url.origin!==origin || url.pathname.startsWith('/b3-mobile-api/') ||
          url.pathname.startsWith('/api/')) return route.abort();
      return route.continue();
    });
    try {
      const response=await page.goto(origin+'/carta',{waitUntil:'domcontentloaded'});
      assert.ok(response?.ok(),'Debe cargar el HTML de la Carta');
      await page.locator('.b3-ci-shell').waitFor({state:'visible',timeout:15000});
      await page.locator('.b3-mobile-splash').waitFor({state:'hidden',timeout:10000});
      await page.waitForFunction(()=>document.querySelector('.b3-ci-catalog-heading')?.textContent?.includes('producto'));
      assert.ok(queries.includes('true'),'El catálogo debe solicitar includeVideo=true');
      if(scenario==='published'){
        await page.locator('.b3-ci-lead').waitFor({state:'visible'});
        await page.locator('.b3-ci-reel-card').filter({hasText:'Combo QA'}).waitFor({state:'visible'});
        // A failed authorized MP4 must fall back to the official poster.
        await page.locator('.b3-ci-lead .b3-ci-photo img').waitFor({state:'visible',timeout:15000});
        assert.ok(videoRequests>0,'El navegador debe intentar el MP4 del producto');
        await page.locator('.b3-ci-reel-card .b3-ci-reel-photo').click();
        await page.getByRole('dialog',{name:'Combo QA'}).waitFor({state:'visible'});
        await page.getByRole('button',{name:'Cerrar detalle del combo'}).click();
        await page.locator('.b3-recommended-dialog').waitFor({state:'hidden'});
        await page.locator('.b3-ci-reel-add').first().click();
        await page.locator('.b3-ci-cart').click();
        await page.locator('.b3-ci-buyflow').waitFor({state:'visible'});
        await page.locator('.b3-ci-buyflow-item').filter({hasText:'Combo QA'}).waitFor({state:'visible'});
      } else {
        await page.locator('.b3-ci-empty').waitFor({state:'visible'});
        if(scenario==='api-error') await page.locator('.b3-ci-error').waitFor({state:'visible'});
        assert.equal(await page.locator('.b3-ci-dish').count(),0,'No mostrar platos ficticios');
      }
      assert.equal(await page.locator('#b3-video-giro').count(),0);
      assert.deepEqual(oldMedia,[],'No solicitar multimedia retirada');
      assert.deepEqual(writes,[],'No emitir solicitudes comerciales');
      assert.deepEqual(errors,[],'No errores JavaScript');
      console.log('PASS',scenario);
    }finally{await context.close();}
  }
}finally{await browser.close();}
