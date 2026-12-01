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
      opacity:style.opacity,width:rect.width,height:rect.height,top:rect.top,bottom:rect.bottom,
      checkVisibility:el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),
      parent:el.parentElement?.tagName,position:style.position};
   });
  })(),
  orderMatches:[...document.querySelectorAll('.b3-orders-pwa')].length,
 }));
 console.log('NAVIGATION DIAGNOSTIC',JSON.stringify(debug));
 await page.screenshot({path:'mobile-qa-screenshots/b3-after-visit-orders.png',fullPage:false});
 const visibleOrders=await page.evaluate(()=>{
   const el=document.querySelector('.b3-orders-pwa');
   const heading=el?.querySelector('h1');
   if(!el||!heading)return {present:false};
   const box=el.getBoundingClientRect();
   const css=getComputedStyle(el);
   return {present:true,checked:el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),
     top:box.top,bottom:box.bottom,width:box.width,height:box.height,
     display:css.display,visibility:css.visibility,heading:heading.textContent,
     scrollY:window.scrollY,viewport:window.innerHeight};
 });
 console.log('ORDER CONTENT CHECK',JSON.stringify(visibleOrders));
 if(!visibleOrders.present||visibleOrders.width<200||visibleOrders.height<200||
    visibleOrders.heading!=='Mis pedidos')
   throw Error('No se renderizó la vista de Mis pedidos '+JSON.stringify(visibleOrders));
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
 await page.waitForFunction(()=>document.querySelector('.b3-orders-pwa h1')?.textContent==='Mis pedidos',{timeout:12000});
 const visibleOrdersAfterReload=await page.evaluate(()=>{
   const el=document.querySelector('.b3-orders-pwa');
   const heading=el?.querySelector('h1');
   if(!el||!heading)return {present:false};
   const box=el.getBoundingClientRect();
   const css=getComputedStyle(el);
   return {present:true,checked:el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),
     top:box.top,bottom:box.bottom,width:box.width,height:box.height,
     display:css.display,visibility:css.visibility,heading:heading.textContent,
     scrollY:window.scrollY,viewport:window.innerHeight};
 });
 console.log('ORDER CONTENT AFTER RELOAD',JSON.stringify(visibleOrdersAfterReload));
 if(!visibleOrdersAfterReload.present||visibleOrdersAfterReload.width<200||visibleOrdersAfterReload.height<200||
    visibleOrdersAfterReload.heading!=='Mis pedidos')
   throw Error('No se renderizó la vista de Mis pedidos '+JSON.stringify(visibleOrdersAfterReload));
 const historyAfterReload=await page.locator('.b3-orders-pwa-list').innerText();
 if(!historyAfterReload.includes('PEDIDOS DE ESTA SESIÓN')||!historyAfterReload.includes('Pedido inmediato'))
   throw Error('El historial autorizado no se muestra tras navegar');
 if(await page.locator('.b3-mobile-splash').count())
   throw Error('Recarga de /pedidos inicia splash');
 if(problems.length)throw Error('Errores de aplicación: '+problems.join(' / '));
 console.log('PASS: Ver mis pedidos abre historial sin splash tras confirmación');
 await context.close();
}finally{await browser.close();}
