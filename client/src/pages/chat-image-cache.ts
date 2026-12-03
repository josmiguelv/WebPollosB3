function chatImageDb():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{const req=indexedDB.open('b3-chat-media',1);req.onupgradeneeded=()=>req.result.createObjectStore('images');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
}
export async function cacheChatImage(key:string,file:Blob){
 const db=await chatImageDb();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('images','readwrite');tx.objectStore('images').put(file,key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}
}
export async function readChatImage(key:string):Promise<Blob|undefined>{
 const db=await chatImageDb();try{return await new Promise((resolve,reject)=>{const req=db.transaction('images').objectStore('images').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}finally{db.close();}
}
