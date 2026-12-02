import type { B3Store } from './catalog';

// Same reception phases as Android, in Lima time, independent of browser timezone.
export type ReceptionPhase = 'EARLY'|'OPEN'|'CLOSED'|'UNKNOWN';
const days=['mon','tue','wed','thu','fri','sat','sun'];
const timeOk=(v:unknown):v is string=>typeof v==='string'&&/^([01]\\d|2[0-3]):[0-5]\\d$/.test(v);
const mins=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));
export function storeReceptionPhase(store:B3Store, now=Date.now()):ReceptionPhase {
  if(store.hoursConfigured!==true||!Number.isFinite(now))return 'UNKNOWN';
  const local=new Date(now-5*3600000);
  const day=(local.getUTCDay()+6)%7,minute=local.getUTCHours()*60+local.getUTCMinutes();
  const read=(i:number)=>{
    const h=store.weeklyHours?.[days[i]];
    return h&&timeOk(h.open)&&timeOk(h.close)?{start:mins(h.open),end:mins(h.close)}:null;
  };
  const today=read(day),prev=read((day+6)%7);
  if(prev&&prev.start>prev.end&&minute<prev.end)return 'OPEN';
  if(!today)return store.weeklyHours?'CLOSED':store.open===true?'OPEN':'UNKNOWN';
  if(today.start===today.end)return store.open===true?'OPEN':'UNKNOWN';
  if(minute>=today.start&&(today.start>today.end||minute<today.end))return 'OPEN';
  if(minute<today.start){
    if(prev&&prev.start>prev.end&&minute>=prev.end)return 'CLOSED';
    return 'EARLY';
  }
  return 'CLOSED';
}
export function storeCanReceive(store:B3Store,now=Date.now()){
  return ['OPEN','EARLY'].includes(storeReceptionPhase(store,now));
}
export function storeModeEnabled(store:B3Store,mode:'pickup'|'delivery'){
  return store.available===true&&(mode==='pickup'?store.pickupEnabled===true:store.deliveryEnabled===true);
}
export function reservationTime(date:string,time:string):number{
  if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)||!timeOk(time))return NaN;
  const at=Date.parse(date+'T'+time+':00-05:00');
  if(!Number.isFinite(at)||new Date(at-5*3600000).toISOString().slice(0,16)!==date+'T'+time)return NaN;
  return at;
}
export function canReserveAt(store:B3Store,date:string,time:string,now=Date.now()){
  const at=reservationTime(date,time);
  return store.reservationEnabled===true&&storeCanReceive(store,now)&&Number.isFinite(at)&&at>now&&storeReceptionPhase(store,at)==='OPEN';
}
