// Encode a full 11-digit Open Location Code locally (no geocoding request).
// Pair resolution 1/8000 degree; final grid 5 rows by 4 columns.
export function deliveryPlusCode(latitude:number,longitude:number):string{
 if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude < -90||latitude > 90)throw Error('Invalid location');
 const alphabet='23456789CFGHJMPQRVWX';
 const lat=Math.min(latitude,90-1/40000);
 const lng=((longitude+180)%360+360)%360;
 const y=Math.floor((lat+90)*40000+1e-8),x=Math.floor(lng*32000+1e-8);
 let yp=Math.floor(y/5),xp=Math.floor(x/4),pairs='';
 for(let i=0;i<5;i++){pairs=alphabet[yp%20]+alphabet[xp%20]+pairs;yp=Math.floor(yp/20);xp=Math.floor(xp/20);}
 return pairs.slice(0,8)+'+'+pairs.slice(8)+alphabet[(y%5)*4+x%4];
}
