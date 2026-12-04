import {createSign,createPrivateKey} from 'node:crypto';
const scopes=['https://www.googleapis.com/auth/maps-platform.places.autocomplete','https://www.googleapis.com/auth/maps-platform.places.details'].join(' ');
const audience='https://oauth2.googleapis.com/token';
export function serviceCredentials(raw){
 try{
 const c=JSON.parse(raw||'{}');
 if(c.type!=='service_account'||c.project_id!=='pollos-b3-maps'||!/^b3-places-[a-z0-9-]+@pollos-b3-maps\.iam\.gserviceaccount\.com$/.test(c.client_email)||typeof c.private_key!=='string')return null;
 const privateKey=createPrivateKey(c.private_key);
 if(privateKey.asymmetricKeyType!=='rsa')return null;
 return {email:c.client_email,privateKey};
 }catch{return null;}
}
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
export function tokenProvider(credentials,fetcher=fetch){
 let current=null,pending=null;
 return async()=>{
 if(current&&current.expires>Date.now()+60000)return current.token;
 if(pending)return pending;
 pending=(async()=>{
 const iat=Math.floor(Date.now()/1000);
 const unsigned=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:credentials.email,scope:scopes,aud:audience,iat,exp:iat+3600});
 const signature=createSign('RSA-SHA256').update(unsigned).end().sign(credentials.privateKey).toString('base64url');
 const r=await fetcher(audience,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned+'.'+signature}),signal:AbortSignal.timeout(7000)});
 if(!r.ok)throw Error('oauth unavailable');
 const x=await r.json();
 if(typeof x.access_token!=='string'||!Number.isFinite(x.expires_in)||x.expires_in<=60)throw Error('oauth unavailable');
 current={token:x.access_token,expires:Date.now()+Math.min(x.expires_in,3600)*1000};return current.token;
 })();
 try{return await pending;}finally{pending=null;}
 };
}
