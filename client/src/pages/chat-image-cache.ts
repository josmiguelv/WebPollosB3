function chatImageDb():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{const req=indexedDB.open('b3-chat-media',1);req.onupgradeneeded=()=>req.result.createObjectStore('images');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
}
export async function cacheChatImage(key:string,file:Blob){
 const db=await chatImageDb();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('images','readwrite');tx.objectStore('images').put(file,key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}
}
export async function readChatImage(key:string):Promise<Blob|undefined>{
 const db=await chatImageDb();try{return await new Promise((resolve,reject)=>{const req=db.transaction('images').objectStore('images').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}finally{db.close();}
}

// One connection and transaction per visible chat, without changing retention.
export async function readChatImages(keys:string[]):Promise<Map<string,Blob>>{
 const images=new Map<string,Blob>();if(!keys.length)return images;
 const db=await chatImageDb();try{
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction('images','readonly');const store=tx.objectStore('images');
   tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
   for(const key of new Set(keys)){const req=store.get(key);req.onsuccess=()=>{if(req.result instanceof Blob)images.set(key,req.result);};}
  });return images;
 }finally{db.close();}
}
