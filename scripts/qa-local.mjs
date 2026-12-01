import fs from 'node:fs';
import path from 'node:path';

const mode=process.argv[2];
if(!['enable','disable'].includes(mode)){
 console.error('Uso: node scripts/qa-local.mjs enable|disable');
 process.exit(2);
}
const file=path.resolve('.env.local');
const current=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';
const pattern=/^\s*VITE_B3_QA_COMMERCE\s*=.*$/m;
const entry='VITE_B3_QA_COMMERCE='+(mode==='enable'?'true':'false');
const updated=pattern.test(current)?current.replace(pattern,entry):current.replace(/\s*$/,'')+'\n'+entry+'\n';
fs.writeFileSync(file,updated,{encoding:'utf8',mode:0o600});
if(mode==='enable'){
 console.log('Pollos B3 QA activado para npm run dev (solo Vite).');
 console.log('Se ocultan los artículos demo y se usan productos oficiales del Integrador.');
 console.log('ATENCIÓN: crear pedidos enviará solicitudes reales. Usa autorización y un agente de pruebas.');
}else console.log('Pollos B3 QA desactivado. Reinicia npm run dev.');
console.log('Reinicia el servidor Vite para que tome la configuración.');
