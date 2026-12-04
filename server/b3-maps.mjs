import http from 'node:http';
import fs from 'node:fs';
import {openLedger,reserve as reserveQuota} from './b3-maps-ledger.mjs';
import {serviceCredentials,tokenProvider} from './b3-maps-auth.mjs';
import { randomUUID } from 'node:crypto';
const enabled=process.env.B3_GOOGLE_PLACES_ENABLED==='true';
const credentials=serviceCredentials(process.env.GOOGLE_PLACES_SERVICE_ACCOUNT_JSON);
const accessToken=credentials?tokenProvider(credentials):null;
const embedValue=(process.env.GOOGLE_MAPS_EMBED_KEY||'').trim();
const embed=/^AIza[0-9A-Za-z_-]{35}$/.test(embedValue)?embedValue:null;
console.info('[B3 maps] Embed configuration:',embed?'configured':'missing or invalid format');
const dir=process.env.B3_MAPS_DATA_DIR||'/data/b3-maps';
let db=null;
// A real Railway mounted volume is required even while preparing disabled QA.
const mount=process.env.RAILWAY_VOLUME_MOUNT_PATH;
try{
 if(mount==='/data'&&dir==='/data/b3-maps'&&fs.readFileSync('/proc/self/mountinfo','utf8').split('\n').some(line=>line.split(' ')[4]===mount)){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});db=openLedger(dir+'/quota.sqlite');
 }
}catch{db=null;}
// Restrict real Places usage to QA until a shared or partitioned production budget is approved.
const ready=enabled&&!!db&&!!accessToken&&process.env.B3_MAPS_QA_ONLY==='true';
function reserve(kind){return reserveQuota(db,kind);}
const allowed=new Set(['https://pollosb3.com','https://www.pollosb3.com','https://pollos-b3-web-qa-production.up.railway.app']);
const throttle=new Map();
function rate(ip){const now=Date.now();if(throttle.size>3000)throttle.clear();const x=throttle.get(ip)||{at:now,n:0};if(now-x.at>60000){x.at=now;x.n=0;}x.n++;throttle.set(ip,x);return x.n<=12;}
async function body(req){let s='';for await(const chunk of req){s+=chunk;if(s.length>4096)throw Error('body');}return JSON.parse(s);}
function send(res,status,value){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));}
const uuid=/^[0-9a-f-]{36}$/i;
const pid=/^[A-Za-z0-9_-]{1,256}$/;
async function google(url,options){const token=await accessToken();const r=await fetch(url,{...options,signal:AbortSignal.timeout(7000),headers:{...options.headers,Authorization:'Bearer '+token,'X-Goog-User-Project':'pollos-b3-maps'}});if(!r.ok)throw Error('provider');return r.json();}
http.createServer(async(req,res)=>{
 try{
 if(req.method==='GET'&&req.url==='/config')return send(res,200,{search:ready,embedKey:embed||null,ledgerReady:!!db,authConfigured:!!accessToken});
 if(req.method!=='POST'||!['/autocomplete','/details'].includes(req.url))return send(res,404,{error:'No disponible'});
 if(!ready)return send(res,503,{error:'Búsqueda no disponible. Usa tu ubicación.'});
 if(req.headers.origin!=='https://pollos-b3-web-qa-production.up.railway.app'||!allowed.has(req.headers.origin)||!rate(String(req.headers['x-real-ip']||'unknown')))return send(res,429,{error:'Intenta más tarde o usa tu ubicación.'});
 const b=await body(req);const now=Date.now();
 db.prepare('DELETE FROM sessions WHERE expires<?').run(now);
 if(req.url==='/autocomplete'){
 const input=typeof b.input==='string'?b.input.trim():'';
 if(input.length<4||input.length>180)return send(res,400,{error:'Dirección inválida'});
 let token=typeof b.token==='string'&&uuid.test(b.token)?b.token:null;
 let session=token&&db.prepare('SELECT * FROM sessions WHERE token=? AND used=0').get(token);
 if(!session){token=randomUUID();db.prepare('INSERT INTO sessions(token,expires,ids) VALUES(?,?,?)').run(token,now+600000,'[]');}
 if(!reserve('autocomplete'))return send(res,429,{error:'Límite de búsqueda alcanzado. Usa tu ubicación.'});
 const result=await google('https://places.googleapis.com/v1/places:autocomplete',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-FieldMask':'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text'},body:JSON.stringify({input,sessionToken:token,includedRegionCodes:['pe'],languageCode:'es',regionCode:'pe',locationBias:{circle:{center:{latitude:-12.054796,longitude:-76.9818867},radius:5000}}})});
 const suggestions=(result.suggestions||[]).map(x=>({id:x.placePrediction?.placeId,text:x.placePrediction?.text?.text})).filter(x=>pid.test(x.id||'')&&typeof x.text==='string').slice(0,5);
 // Store only IDs temporarily for selection validation, not addresses.
 db.prepare('UPDATE sessions SET ids=? WHERE token=? AND used=0').run(JSON.stringify(suggestions.map(x=>x.id)),token);
 return send(res,200,{token,suggestions});
 }
 if(!uuid.test(b.token||'')||!pid.test(b.id||''))return send(res,400,{error:'Selección inválida'});
 const session=db.prepare('SELECT * FROM sessions WHERE token=? AND used=0').get(b.token);
 if(!session||!JSON.parse(session.ids).includes(b.id))return send(res,400,{error:'Selecciona una sugerencia vigente'});
 if(!reserve('details'))return send(res,429,{error:'Límite de búsqueda alcanzado. Usa tu ubicación.'});
 db.prepare('UPDATE sessions SET used=1 WHERE token=?').run(b.token);
 const p=await google('https://places.googleapis.com/v1/places/'+encodeURIComponent(b.id)+'?sessionToken='+encodeURIComponent(b.token)+'&languageCode=es&regionCode=pe',{headers:{'X-Goog-FieldMask':'location,formattedAddress,addressComponents'}});
 const components=p.addressComponents||[];
 const find=(type)=>components.find(x=>x.types?.includes(type))?.longText||'';
 const country=components.find(x=>x.types?.includes('country'))?.shortText;
 if(country!=='PE'||!Number.isFinite(p.location?.latitude)||!Number.isFinite(p.location?.longitude))throw Error('location');
 const district=find('administrative_area_level_3')||find('sublocality_level_1')||find('locality');
 const street=[find('route'),find('street_number')].filter(Boolean).join(' ')||p.formattedAddress;
 return send(res,200,{latitude:p.location.latitude,longitude:p.location.longitude,address:street,district});
 }catch{return send(res,503,{error:'No pudimos consultar la dirección. Usa tu ubicación o intenta nuevamente.'});}
}).listen(8091,'127.0.0.1');
