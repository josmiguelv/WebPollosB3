import http from 'node:http';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
const enabled=process.env.B3_GOOGLE_PLACES_ENABLED==='true';
const key=process.env.GOOGLE_PLACES_SERVER_KEY||'';
const embed=process.env.GOOGLE_MAPS_EMBED_KEY||'';
const dir=process.env.B3_MAPS_DATA_DIR||'/data/b3-maps';
let db=null;
// Never create a transient ledger: explicitly require the mounted persistent volume.
if(enabled&&key&&process.env.RAILWAY_VOLUME_MOUNT_PATH&&dir.startsWith(process.env.RAILWAY_VOLUME_MOUNT_PATH+'/')){
 try{
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 db=new DatabaseSync(dir+'/quota.sqlite');
 db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS usage(bucket TEXT,kind TEXT,n INTEGER NOT NULL,PRIMARY KEY(bucket,kind)); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,expires INTEGER NOT NULL,ids TEXT NOT NULL,used INTEGER NOT NULL DEFAULT 0)');
 }catch{db=null;}
}
const limits={autocomplete:[250,7750],details:[200,6200]};
function reserve(kind){
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const month=day.slice(0,7);
 db.exec('BEGIN IMMEDIATE');
 try{
 const get=db.prepare('SELECT n FROM usage WHERE bucket=? AND kind=?');
 const inc=db.prepare('INSERT INTO usage VALUES(?,?,1) ON CONFLICT(bucket,kind) DO UPDATE SET n=n+1');
 if((get.get(day,kind)?.n||0)>=limits[kind][0]||(get.get(month,kind)?.n||0)>=limits[kind][1]){db.exec('ROLLBACK');return false;}
 inc.run(day,kind);inc.run(month,kind);db.exec('COMMIT');return true;
 }catch(e){db.exec('ROLLBACK');throw e;}
}
const allowed=new Set(['https://pollosb3.com','https://www.pollosb3.com','https://pollos-b3-web-qa-production.up.railway.app']);
const throttle=new Map();
function rate(ip){const now=Date.now();if(throttle.size>3000)throttle.clear();const x=throttle.get(ip)||{at:now,n:0};if(now-x.at>60000){x.at=now;x.n=0;}x.n++;throttle.set(ip,x);return x.n<=12;}
async function body(req){let s='';for await(const chunk of req){s+=chunk;if(s.length>4096)throw Error('body');}return JSON.parse(s);}
function send(res,status,value){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));}
const uuid=/^[0-9a-f-]{36}$/i;
const pid=/^[A-Za-z0-9_-]{1,256}$/;
async function google(url,options){const r=await fetch(url,{...options,signal:AbortSignal.timeout(7000),headers:{...options.headers,'X-Goog-Api-Key':key}});if(!r.ok)throw Error('provider');return r.json();}
http.createServer(async(req,res)=>{
 try{
 if(req.method==='GET'&&req.url==='/config')return send(res,200,{search:!!db,embedKey:embed||null});
 if(req.method!=='POST'||!['/autocomplete','/details'].includes(req.url))return send(res,404,{error:'No disponible'});
 if(!db)return send(res,503,{error:'Búsqueda no disponible. Usa tu ubicación.'});
 if(!allowed.has(req.headers.origin)||!rate(String(req.headers['x-real-ip']||'unknown')))return send(res,429,{error:'Intenta más tarde o usa tu ubicación.'});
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
