import {useEffect,useRef,useState} from 'react';
type Suggestion={id:string;text:string};
export function useDeliverySearch(active:boolean,input:string,onSelect:(p:{latitude:number;longitude:number;address:string;district:string})=>void){
 const [config,setConfig]=useState<{search:boolean;embedKey:string|null}>({search:false,embedKey:null});
 const [suggestions,setSuggestions]=useState<Suggestion[]>([]);
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(false);
 const [editing,setEditing]=useState(false);
 const token=useRef<string|null>(null);
 const generation=useRef(0);
 const request=useRef<AbortController|null>(null);
 function reset(){generation.current++;request.current?.abort();token.current=null;setEditing(false);setSuggestions([]);setLoading(false);setError('');}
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
 if(!active||!editing||!config.search||input.trim().length<4){setSuggestions([]);return;}
 const g=++generation.current,c=new AbortController();request.current?.abort();request.current=c;
 const timer=setTimeout(async()=>{setLoading(true);setError('');try{
 const r=await fetch('/api/b3-maps/autocomplete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({input,token:token.current}),signal:c.signal,cache:'no-store'});
 const x=await r.json();if(g!==generation.current||c.signal.aborted)return;if(!r.ok)throw Error(x.error||'Búsqueda no disponible');
 token.current=x.token;setSuggestions(Array.isArray(x.suggestions)?x.suggestions:[]);
 }catch(e){if(g===generation.current&&!c.signal.aborted){setError(e instanceof Error?e.message:'Búsqueda no disponible');setSuggestions([]);}}finally{if(g===generation.current&&!c.signal.aborted)setLoading(false);}},700);
 return()=>{clearTimeout(timer);c.abort();};
 },[active,editing,input,config.search]);
 async function select(id:string){const g=++generation.current;request.current?.abort();const c=new AbortController();request.current=c;setEditing(false);setSuggestions([]);setLoading(true);setError('');
 try{const r=await fetch('/api/b3-maps/details',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,token:token.current}),signal:c.signal,cache:'no-store'});const x=await r.json();if(g!==generation.current||c.signal.aborted)return;if(!r.ok||!Number.isFinite(x.latitude)||!Number.isFinite(x.longitude))throw Error(x.error||'Dirección no disponible');onSelect(x);}
 catch(e){if(g===generation.current&&!c.signal.aborted)setError(e instanceof Error?e.message:'Dirección no disponible');}finally{if(g===generation.current){token.current=null;setLoading(false);}}}
 function edit(){generation.current++;request.current?.abort();setLoading(false);setSuggestions([]);setEditing(true);}
 return {config,configStatus,reloadConfig,suggestions,error,loading,select,edit,reset};
}
