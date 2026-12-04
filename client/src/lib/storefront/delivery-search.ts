import {useEffect,useRef,useState} from 'react';
// Only structured district/locality fields may establish Santa Anita membership.
export function isSantaAnita(p:Record<string,unknown>){
 const norm=(x:unknown)=>typeof x==='string'?x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/^distrito de\s+/,''):'';
 const names=[p.district,p.suburb,p.city,p.county].map(norm);
 return p.country_code==='pe'&&names.includes('santa anita');
}
type Suggestion={id:string;text:string;latitude:number;longitude:number;address:string;district:string};
export function useDeliverySearch(active:boolean,input:string,onSelect:(p:{latitude:number;longitude:number;address:string;district:string})=>void,geoKey:string,bias?:{latitude:number;longitude:number}){
 const [config,setConfig]=useState<{search:boolean;embedKey:string|null}>({search:false,embedKey:null});
 const [suggestions,setSuggestions]=useState<Suggestion[]>([]);
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(false);
 const [editing,setEditing]=useState(false);
 const generation=useRef(0);
 const request=useRef<AbortController|null>(null);
 function reset(){generation.current++;request.current?.abort();setEditing(false);setSuggestions([]);setLoading(false);setError('');}
 const [configStatus,setConfigStatus]=useState<'loading'|'ready'|'unavailable'>('loading');
 const [configRetry,setConfigRetry]=useState(0);
 const reloadConfig=()=>setConfigRetry(n=>n+1);
 useEffect(()=>{
 if(!active){reset();return;}
 let stopped=false;let timer:ReturnType<typeof setTimeout>|undefined;let controller:AbortController|undefined;
 setConfigStatus('loading');
 async function load(attempt=0){
 controller=new AbortController();const timeout=setTimeout(()=>controller?.abort(),5000);
 try{
 const r=await fetch('/api/b3-maps/config',{signal:controller.signal,cache:'no-store',headers:{Accept:'application/json'}});
 if(!r.ok)throw Error('config unavailable');
 const x=await r.json();
 if(stopped)return;
 const embedKey=typeof x.embedKey==='string'&&/^AIza[0-9A-Za-z_-]{35}$/.test(x.embedKey.trim())?x.embedKey.trim():null;
 setConfig({search:x.search===true,embedKey});
 setConfigStatus(embedKey?'ready':'unavailable');
 }catch{
 if(stopped)return;
 if(attempt<2){timer=setTimeout(()=>void load(attempt+1),1000*(attempt+1));}
 else{setConfigStatus('unavailable');}
 }finally{clearTimeout(timeout);}
 }
 void load();
 return()=>{stopped=true;clearTimeout(timer);controller?.abort();request.current?.abort();generation.current++;};
 },[active,configRetry]);
 useEffect(()=>{
 if(!active||!editing||!geoKey||input.trim().length<4){setSuggestions([]);setLoading(false);return;}
 const g=++generation.current,c=new AbortController();request.current?.abort();request.current=c;
 const timer=setTimeout(async()=>{setLoading(true);setError('');const timeout=setTimeout(()=>c.abort(),8000);try{
 const params=new URLSearchParams({text:/santa\s+anita/i.test(input)?input.trim():input.trim()+', Santa Anita, Lima',format:'json',lang:'es',filter:'countrycode:pe',limit:'15',apiKey:geoKey});
 if(bias)params.set('bias','proximity:'+bias.longitude+','+bias.latitude);
 const r=await fetch('https://api.geoapify.com/v1/geocode/autocomplete?'+params,{signal:c.signal,cache:'no-store'});
 if(!r.ok)throw Error('No pudimos buscar direcciones. Usa tu ubicación o intenta nuevamente.');
 const x=await r.json();if(g!==generation.current||c.signal.aborted)return;
 const rows=Array.isArray(x.results)?x.results:[];
 const next:Suggestion[]=rows.flatMap((p:Record<string,unknown>,i:number)=>{
 if(!isSantaAnita(p)||typeof p.lat!=='number'||typeof p.lon!=='number'||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180||typeof p.formatted!=='string'||!['building','street','amenity'].includes(String(p.result_type)))return [];
 const address=[p.street,p.housenumber].filter(z=>typeof z==='string'&&z.trim()).join(' ')||String(p.address_line1||p.formatted);
 return [{id:String(p.place_id||i),text:p.formatted,latitude:p.lat,longitude:p.lon,address,district:'Santa Anita'}];
 });
 setSuggestions(next.slice(0,5));if(!next.length)setError('No encontramos esa dirección en Santa Anita. Escribe la calle y número o usa tu ubicación.');
 }catch{if(g===generation.current){setError('No pudimos buscar direcciones. Usa tu ubicación o intenta nuevamente.');setSuggestions([]);}}finally{clearTimeout(timeout);if(g===generation.current)setLoading(false);}},700);
 return()=>{clearTimeout(timer);c.abort();};
 },[active,editing,input,geoKey,bias?.latitude,bias?.longitude]);
 function select(id:string){const point=suggestions.find(s=>s.id===id);if(!point)return;reset();onSelect(point);}
 function edit(){generation.current++;request.current?.abort();setLoading(false);setSuggestions([]);setError('');setEditing(true);}
 return {config,configStatus,reloadConfig,suggestions,error,loading,select,edit,reset,searchEnabled:!!geoKey};
}
