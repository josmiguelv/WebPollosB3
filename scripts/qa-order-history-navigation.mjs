import { chromium } from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try {
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage();
 const problems=[];
 page.on('pageerror',error=>problems.push(error.message));
 await page.route('**/b3-mobile-api/**',route=>route.fulfill({
   status:503,contentType:'application/json',body:'{"error":"Solo QA visual"}'
 }));
 await page.goto('http://127.0.0.1:4321/carta',{waitUntil:'domcontentloaded'});
 const checkout={
   kind:'immediate',stage:'CONFIRMED',appId:'com.integrab2g.pollosb3',
   storeId:'351f799f-2f7b-4a68-85aa-1811fb47d787',
   interactionId:'44444444-4444-4444-8444-444444444444',
   accessKey:'11111111-1111-4111-8111-111111111111',
   createKey:'22222222-2222-4222-8222-222222222222',
   formKey:'33333333-3333-4333-8333-333333333333',
   createdAt:Date.now(),customerExternalId:'web_55555555-5555-4555-8555-555555555555',
   revision:42,items:[{productId:'qa-visual',quantity:1,name:'Producto de QA',line:3200}],
   subtotal:32,deliveryFeePen:0,mode:'pickup',paymentMethods:['cash'],
   customer:{firstName:'QA',lastName:'Visual',phone:'900000000'},fingerprint:'qa-visual-no-orders'
 };
 await page.evaluate(s=>sessionStorage.setItem('b3-web-commerce-session-v1',JSON.stringify(s)),checkout);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForTimeout(3100);
 await page.locator('.b3-ci-cart').click({timeout:10000});
 await page.getByRole('link',{name:/Consultar seguimiento|Ver mis pedidos/i}).click({timeout:10000});
 await page.waitForURL('**/pedidos',{timeout:10000});
 await page.waitForTimeout(800);
 const debug=await page.evaluate(()=>({
  route:location.pathname,main:document.getElementById('main-content')?.innerText.slice(0,800),
  body:document.body.innerText.slice(0,800),
  headings:[...document.querySelectorAll('h1,h2')].map(x=>x.textContent).slice(0,15),
  visibility:(()=>{
   const nodes=['.b3-orders-pwa','.b3-orders-pwa-list','.commercial-checkout-card','#main-content','.b3-website'];
   return nodes.map(sel=>{
    const el=document.querySelector(sel);
    if(!el)return {sel,exists:false};
    const style=getComputedStyle(el);const rect=el.getBoundingClientRect();
    return {sel,exists:true,display:style.display,visibility:style.visibility,
      opacity:style.opacity,width:rect.width,height:rect.height,
      parent:el.parentElement?.tagName,position:style.position};
   });
  })(),
  orderMatches:[...document.querySelectorAll('.b3-orders-pwa')].length,
 }));
 console.log('NAVIGATION DIAGNOSTIC',JSON.stringify(debug));
 await page.screenshot({path:'mobile-qa-screenshots/b3-after-visit-orders.png',fullPage:false});
 await page.locator('.b3-orders-pwa').waitFor({state:'visible',timeout:10000});
 await page.getByRole('heading',{name:'Mis pedidos'}).waitFor({state:'visible',timeout:10000});
 const historyText=await page.locator('.b3-orders-pwa-list').innerText();
 if(!historyText.includes('PEDIDOS DE ESTA SESIÓN')||!historyText.includes('Pedido inmediato'))
   throw Error('El historial autorizado no se muestra tras navegar');
 if(await page.locator('.b3-mobile-splash').count())
   throw Error('Splash reapareció al navegar desde el pedido confirmado');
 const result=await page.evaluate(()=>({
   pathname:location.pathname,scroll:document.documentElement.scrollWidth,
   width:innerWidth,
 }));
 if(result.pathname!=='/pedidos'||result.scroll>result.width+2)
   throw Error('Navegación incorrecta '+JSON.stringify(result));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('.b3-orders-pwa').waitFor({state:'visible',timeout:10000});
 await page.getByRole('heading',{name:'Mis pedidos'}).waitFor({state:'visible',timeout:10000});
 const historyAfterReload=await page.locator('.b3-orders-pwa-list').innerText();
 if(!historyAfterReload.includes('PEDIDOS DE ESTA SESIÓN')||!historyAfterReload.includes('Pedido inmediato'))
   throw Error('El historial autorizado no se muestra tras navegar');
 if(await page.locator('.b3-mobile-splash').count())
   throw Error('Recarga de /pedidos inicia splash');
 if(problems.length)throw Error('Errores de aplicación: '+problems.join(' / '));
 console.log('PASS: Ver mis pedidos abre historial sin splash tras confirmación');
 await context.close();
}finally{await browser.close();}
