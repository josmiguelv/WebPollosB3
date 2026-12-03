export async function reverseDeliveryAddress(latitude:number,longitude:number,key:string){
  const query=new URLSearchParams({lat:String(latitude),lon:String(longitude),format:'json',lang:'es',limit:'1',apiKey:key});
  const response=await fetch('https://api.geoapify.com/v1/geocode/reverse?'+query,{signal:AbortSignal.timeout(8000),credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin'});
  if(!response.ok)throw Error('reverse unavailable');
  return (await response.json()).results?.[0];
}
