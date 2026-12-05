import fs from 'node:fs';import assert from 'node:assert/strict';import os from 'node:os';import path from 'node:path';
import {openLedger,reserve,limits} from '../server/b3-maps-ledger.mjs';
import {serviceCredentials,tokenProvider} from '../server/b3-maps-auth.mjs';
import {generateKeyPairSync} from 'node:crypto';
const server=fs.readFileSync('server/b3-maps.mjs','utf8');const view=fs.readFileSync('client/src/pages/CartaCompra.tsx','utf8');const hook=fs.readFileSync('client/src/lib/storefront/delivery-search.ts','utf8');
for(const x of ['RAILWAY_VOLUME_MOUNT_PATH','/proc/self/mountinfo','B3_GOOGLE_PLACES_ENABLED','location,formattedAddress,addressComponents','B3_MAPS_QA_ONLY','X-Goog-User-Project'])assert.ok(server.includes(x));
assert.ok(!server.includes('X-Goog-Api-Key'));
assert.ok(view.includes('search.select(s.id)')&&view.includes('maps/embed/v1/place')&&view.includes('setGpsPoint(null);search.edit()'));
assert.ok(hook.includes('},700)')&&!hook.includes('GOOGLE_PLACES_SERVICE_ACCOUNT_JSON'));
assert.deepEqual(limits,{autocomplete:[250,7750],details:[200,6200]});
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'b3-maps-'));const file=path.join(tmp,'ledger.sqlite');
try{
 let db=openLedger(file);const d=new Date('2026-12-04T20:00:00Z');
 for(let i=0;i<250;i++)assert.equal(reserve(db,'autocomplete',d),true);
 assert.equal(reserve(db,'autocomplete',d),false);
 for(let i=0;i<200;i++)assert.equal(reserve(db,'details',d),true);
 assert.equal(reserve(db,'details',d),false);
 db.close();db=openLedger(file);assert.equal(reserve(db,'autocomplete',d),false);assert.equal(reserve(db,'details',d),false);
 assert.equal(reserve(db,'autocomplete',new Date('2026-12-05T04:59:59Z')),false);
 assert.equal(reserve(db,'autocomplete',new Date('2026-12-05T05:00:00Z')),true);
 db.prepare("UPDATE usage SET n=7750 WHERE bucket='2026-12' AND kind='autocomplete'").run();
 assert.equal(reserve(db,'autocomplete',new Date('2026-12-06T20:00:00Z')),false);
 assert.equal(reserve(db,'autocomplete',new Date('2027-01-01T05:00:00Z')),true);db.close();
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const fake={type:'service_account',project_id:'pollos-b3-maps',client_email:'b3-places-qa@pollos-b3-maps.iam.gserviceaccount.com',private_key:privateKey.export({type:'pkcs8',format:'pem'})};
assert.equal(serviceCredentials(JSON.stringify({...fake,project_id:'other'})),null);
let calls=0;const provider=tokenProvider(serviceCredentials(JSON.stringify(fake)),async(url,o)=>{calls++;assert.equal(url,'https://oauth2.googleapis.com/token');const payload=JSON.parse(Buffer.from(o.body.get('assertion').split('.')[1],'base64url'));assert.ok(payload.scope.includes('places.autocomplete')&&payload.scope.includes('places.details'));return {ok:true,json:async()=>({access_token:'test-only',expires_in:3600})};});
assert.deepEqual(await Promise.all([provider(),provider()]),['test-only','test-only']);assert.equal(await provider(),'test-only');assert.equal(calls,1);
console.log('PASS: Google Maps QA offline quota persistence, Lima day/month boundaries, OAuth scope and token reuse');

assert.ok(hook.includes('configStatus')&&hook.includes('attempt<2')&&hook.includes('if(!r.ok)')&&hook.includes('reloadConfig'));
assert.ok(view.includes("useDeliverySearch(step==='delivery'&&mode==='delivery',")&&view.includes('Reintentar mapa')&&view.includes('Cargando mapa…'));
assert.ok(server.includes("Embed configuration:")&&server.includes("embedValue")&&view.includes('referrerPolicy="no-referrer-when-downgrade"'));

assert.ok(hook.includes('api.geoapify.com/v1/geocode/autocomplete')&&hook.includes('filter:\'countrycode:pe\'')&&!hook.includes("fetch('/api/b3-maps/details'"));
assert.ok(view.includes('language=es&region=pe')&&view.includes('Buscar otra dirección')&&view.includes('accuracy:null'));

assert.ok(hook.includes('isSantaAnita(p)')&&hook.includes("names.includes('santa anita')")&&hook.includes("district:'Santa Anita'")&&hook.includes('next.slice(0,5)'));

assert.ok(view.includes("if(initial)setStoreCheck")&&view.includes("initial=false")&&view.includes("customerError(message,"));
assert.ok(!view.includes("Buscar otra dirección sin GPS")&&!view.includes("Segundo formulario pendiente de integración"));

// Exercise actual encoding using TypeScript transpilation, as in other offline tests.
const ts=(await import('typescript')).default;
const source=fs.readFileSync('client/src/lib/storefront/delivery-plus-code.ts','utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {deliveryPlusCode}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
assert.equal(deliveryPlusCode(0,0),'6FG22222+222');
assert.equal(deliveryPlusCode(47.36559,8.524997).slice(0,11),'8FVC9G8F+6X');
assert.equal(deliveryPlusCode(0,180),deliveryPlusCode(0,-180));
assert.throws(()=>deliveryPlusCode(NaN,0));
assert.ok(view.includes("encodeURIComponent(deliveryPlusCode(gpsPoint.latitude,gpsPoint.longitude))"));
console.log('PASS: local Plus Code and map marker URL');

assert.ok(view.includes('readOnly={addressLocked}')&&view.includes('readOnly={districtLocked}')&&view.includes('if(addressLocked)return')&&view.includes('if(districtLocked)return'));
assert.ok(view.includes('setResolvedFields({address:false,district:false})')&&view.includes('Añade el número de puerta en Referencia.'));
assert.ok(view.includes('setGpsPoint(null);setCoords(null);setValidatedKey(\'\');setGpsError(\'\');setDeliveryError(\'\');setAddress(\'\');setDistrict(\'\')'));

// Availability can disable commerce, never unmount the delivery address editor.
assert.ok(view.includes("mode==='delivery'?<div className=\"b3-ci-buyflow-fields\" key=\"delivery-address-form\""));
assert.ok(!view.includes("mode==='delivery'?(storeCheck.loading||storeCheck.message?null:"));
assert.ok(view.includes("setStoreCheck(old=>({...old,loading:false,agents:{},message:"));
assert.ok(view.includes("const availableDelivery=!storeCheck.message&&storeCheck.stores.some(eligible)"));
assert.ok(view.includes("disabled={locating||busy||search.loading||storeCheck.loading||!availableDelivery}"));
assert.ok(view.includes("const validDestination=!storeCheck.loading&&!storeCheck.message&&validSchedule"));
assert.ok(view.includes("const biasStore=(data?.stores||[]).find"));
console.log('PASS: persistent delivery editor and fail-closed availability guard');

assert.ok(view.includes("await checkStoreAgent(s.id,controller.signal,true)"));
assert.ok(view.includes("const candidates=live.stores.filter(s=>storeModeEnabled(s,'delivery')||storeModeEnabled(s,'pickup'))"));
assert.ok(view.includes("const eligibleFor=")&&view.includes("=>storeCheck.agents[s.id]===true&&storeModeEnabled"));
assert.ok(view.includes("const showDeliveryEditor=deliveryEditorOpened||attentionReady&&availableDelivery"));
assert.ok(view.includes("{availablePickup&&<button")&&view.includes("className={locating?\"b3-location-searching\":undefined}"));
assert.ok(view.includes("gpsPoint&&!activeQuote&&attentionReady&&availableDelivery"));
console.log('PASS: agent-first service availability, stable editor, conditional pickup and amber loading');
