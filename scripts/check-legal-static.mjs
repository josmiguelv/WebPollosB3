import fs from 'node:fs';
import assert from 'node:assert/strict';
const nginx=fs.readFileSync('nginx.conf','utf8');
const sw=fs.readFileSync('client/public/sw.js','utf8');
for(const [route,title] of [['privacidad','Política de privacidad'],['eliminar-cuenta','Eliminación de cuenta']]){
 const html=fs.readFileSync('client/public/legal/'+route+'.html','utf8');
 assert.ok(html.includes('<h1>'+title));
 assert.ok(html.includes('soporte@integra-b2g.com'));
 assert.ok(!/<script|http-equiv=["']refresh/i.test(html));
 assert.ok(nginx.includes('try_files /legal/'+route+'.html =404;'));
 assert.ok(sw.indexOf('privacidad|eliminar-cuenta')<sw.indexOf("request.mode==='navigate'"));
}
console.log('PASS: legal pages standalone and excluded from SPA cache');
