import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ROOT='http://127.0.0.1:4321/carta';
const viewports=[
 {name:'android-small',width:320,height:640},
 {name:'android-standard',width:360,height:780},
 {name:'android-modern',width:390,height:844},
 {name:'android-large',width:430,height:932},
 {name:'tablet-portrait',width:768,height:1024},
];
const out=path.resolve('mobile-qa-screenshots');
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
let failed=false;
try{
 for(const device of viewports){
  const context=await browser.newContext({
   viewport:{width:device.width,height:device.height},
   deviceScaleFactor:2,isMobile:true,hasTouch:true,
   reducedMotion:'no-preference',
  });
  const page=await context.newPage();
  const faults=[];
  page.on('pageerror',error=>faults.push(error.message));
  try{
   await page.goto(ROOT,{waitUntil:'domcontentloaded',timeout:30000});
   const splash=page.locator('.b3-mobile-splash');
   await splash.waitFor({state:'visible',timeout:6000});
   const size=await page.locator('.b3-mobile-splash-stage').boundingBox();
   if(!size||size.width>device.width+1||size.height>device.height+1){
    throw Error('Splash fuera del viewport: '+JSON.stringify(size));
   }
   const text=await splash.locator('.b3-mobile-splash-percent').innerText();
   if(!text.includes('CARGANDO'))throw Error('Falta porcentaje Android');
   await page.waitForTimeout(3100);
   if(await splash.isVisible())throw Error('Splash no libera la Carta a los 3 segundos');
   const geometry=await page.evaluate(()=>({
    scrollWidth:document.documentElement.scrollWidth,
    innerWidth:window.innerWidth,
    rootWidth:document.getElementById('root')?.getBoundingClientRect().width||0,
   }));
   if(geometry.scrollWidth>geometry.innerWidth+2)
    throw Error('Desbordamiento horizontal '+JSON.stringify(geometry));
   await page.screenshot({path:path.join(out,device.name+'-carta.png'),fullPage:false});
   const cart=page.locator('.b3-ci-cart');
   if(await cart.count()){
    await cart.click({timeout:6000});
    await page.waitForTimeout(220);
    const checkout=page.locator('.b3-ci-buyflow');
    if(!await checkout.isVisible())throw Error('Checkout inaccesible por tacto');
    const bounds=await checkout.boundingBox();
    if(bounds && bounds.width>device.width+1)throw Error('Checkout rebasa pantalla');
    await page.screenshot({path:path.join(out,device.name+'-checkout.png'),fullPage:false});
   }
   if(faults.length)throw Error('Errores JavaScript: '+faults.slice(0,3).join('; '));
   console.log('PASS',device.name,JSON.stringify(geometry));
  }catch(error){
   failed=true;console.error('FAIL',device.name,error);
   await page.screenshot({path:path.join(out,device.name+'-error.png')}).catch(()=>{});
  }finally{await context.close();}
 }
}finally{await browser.close();}
if(failed)process.exitCode=1;
