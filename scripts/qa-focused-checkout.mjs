import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

// Visual-only synthetic sessions. Block every transactional request;
// these tests NEVER create orders, upload vouchers or talk to TU VERSO.
const base='http://127.0.0.1:4321/carta';
const folder=path.resolve('mobile-qa-screenshots');
fs.mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:360,height:780},isMobile:true,hasTouch:true,
  deviceScaleFactor:2,reducedMotion:'no-preference'});
const page=await context.newPage();
page.route('**/b3-mobile-api/**',route=>route.fulfill({status:503,contentType:'application/json',
  body:JSON.stringify({error:'QA visual sin conexión comercial'})}));
page.on('pageerror',err=>{throw err;});
const fixture={
  kind:'immediate',stage:'PAYMENT_PENDING',appId:'com.integrab2g.pollosb3',
  storeId:'351f799f-2f7b-4a68-85aa-1811fb47d787',
  interactionId:'44444444-4444-4444-8444-444444444444',
  accessKey:'11111111-1111-4111-8111-111111111111',
  createKey:'22222222-2222-4222-8222-222222222222',
  formKey:'33333333-3333-4333-8333-333333333333',
  createdAt:Date.now(),paymentExpiresAt:new Date(Date.now()+600000).toISOString(),
  customerExternalId:'web_55555555-5555-4555-8555-555555555555',
  revision:42,items:[{productId:'visual-only',quantity:1,name:'Producto de QA visual',line:3200}],
  subtotal:32,deliveryFeePen:0,mode:'pickup',
  paymentMethods:['cash','yape','plin'],
  customer:{firstName:'QA',lastName:'Visual',phone:'900000000'},
  fingerprint:'qa-visual-sin-pedido-real',
};
try{
 for(const stage of ['WAITING_APPROVAL','PAYMENT_PENDING','AWAITING_VERIFICATION','CONFIRMED','DELIVERED','CANCELLED','REJECTED']){
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.evaluate(session=>{
    sessionStorage.setItem('b3-web-commerce-session-v1',JSON.stringify(session));
  },{...fixture,stage,messages:stage==='REJECTED'?[{
    id:'qa-product-unavailable',text:'Producto sin stock confirmado por el local',
    createdAt:new Date().toISOString(),
  }]:[]});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForTimeout(3100);
  await page.locator('.b3-ci-cart').click({timeout:8000});
  const focused=page.locator('.b3-ci-buyflow--focused');
  await focused.waitFor({state:'visible'});
  const footer=focused.locator('.b3-ci-buyflow-footer>button');
  if(!await footer.isVisible())throw Error('Falta botón visible en fase '+stage);
  const geometry=await page.evaluate(()=>{
   const el=document.querySelector('.b3-ci-buyflow--focused');
   const main=document.querySelector('.b3-ci-buyflow--focused .b3-ci-buyflow-main');
   const footer=document.querySelector('.b3-ci-buyflow--focused .b3-ci-buyflow-footer');
   return {height:el?.getBoundingClientRect().height||0,
    viewport:innerHeight,mainScrollHeight:main?.scrollHeight||0,
    mainHeight:main?.clientHeight||0,footerBottom:footer?.getBoundingClientRect().bottom||0};
  });
  if(geometry.height>geometry.viewport+2||geometry.footerBottom>geometry.viewport+2)
   throw Error('Checkout se desborda fuera de pantalla '+JSON.stringify(geometry));
  if(stage==='WAITING_APPROVAL'){
   await page.getByText('Esperando la respuesta del agente').first().waitFor({state:'visible'});
  }else if(stage==='PAYMENT_PENDING'){
   await page.getByText('Elige cómo pagar').waitFor({state:'visible'});
   await page.getByRole('button',{name:/Efectivo/}).click();
   await page.getByText('Pago en efectivo').waitFor({state:'visible'});
   await page.getByRole('button',{name:/Enviar método al agente/}).waitFor({state:'visible'});
  }else if(stage==='AWAITING_VERIFICATION'){
   await page.getByText('Pago enviado a validación').first().waitFor({state:'visible'});
  }else if(stage==='CONFIRMED'){
   await page.getByText('Pago validado').first().waitFor({state:'visible'});
  }else if(stage==='DELIVERED'){
   await page.getByText('¡Pedido entregado!').first().waitFor({state:'visible'});
  }else if(stage==='CANCELLED'){
   await page.getByText('Solicitud cancelada').first().waitFor({state:'visible'});
  }else if(stage==='REJECTED'){
   await page.getByText('Solicitud rechazada').first().waitFor({state:'visible'});
  }
  const art={
    WAITING_APPROVAL:'b3_wait_first_form.avif',
    AWAITING_VERIFICATION:'b3_wait_payment.avif',
    CONFIRMED:'b3_payment_confirmed.avif',
    DELIVERED:'b3_request_cancelled.avif',
    REJECTED:'b3_products_unconfirmed.avif',
  }[stage];
  if(art){
   const item=focused.locator('img.b3-ci-state-art');
   await item.waitFor({state:'visible'});
   const url=await item.getAttribute('src');
   if(!url?.endsWith(art))throw Error('Arte comercial equivocado: '+stage+' '+url);
   const loaded=await item.evaluate(el=>el.complete&&el.naturalWidth>0);
   if(!loaded)throw Error('Arte comercial no cargó: '+stage);
  }
  await page.screenshot({path:path.join(folder,'b3-focused-'+stage.toLowerCase()+'.png')});
  console.log('PASS fase checkout',stage,JSON.stringify(geometry));
  await page.evaluate(()=>sessionStorage.removeItem('b3-web-commerce-session-v1'));
 }
}finally{await context.close();await browser.close();}
