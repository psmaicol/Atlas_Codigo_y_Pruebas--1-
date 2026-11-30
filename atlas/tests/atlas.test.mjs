import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createApp} from '../src/server.mjs';
import {contractStatus,hashPassword,verifyPassword,digest} from '../src/security.mjs';
let app,base,dir,now=Date.now(),admin,editor,other,client,contract,documentId;
const pass='AtlasPruebas2026!';
async function req(route,method='GET',data,session,extra={}){
 const r=await fetch(base+route,{method,headers:{'Content-Type':'application/json',...(session?{Cookie:session.cookie,'X-CSRF-Token':session.csrf}:{}),...extra},body:data===undefined?undefined:JSON.stringify(data)});
 const type=r.headers.get('content-type');const body=type?.includes('json')?await r.json():Buffer.from(await r.arrayBuffer());return {status:r.status,body,headers:r.headers};
}
async function login(email){const r=await req('/api/login','POST',{email,password:pass});assert.equal(r.status,200);return {cookie:r.headers.get('set-cookie').split(';')[0],csrf:r.body.csrf};}
before(async()=>{dir=mkdtempSync(path.join(tmpdir(),'atlas-test-'));app=createApp({dataDir:dir,clock:()=>now});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));base=`http://127.0.0.1:${app.server.address().port}`;});
after(async()=>{await app.close();rmSync(dir,{recursive:true,force:true});});
test('T01 RF-2 registro transaccional y duplicados',async()=>{
 let r=await req('/api/register','POST',{company:'Empresa A',email:'admin@a.test',password:pass});assert.equal(r.status,201);
 r=await req('/api/register','POST',{company:'Otra A',email:'ADMIN@A.TEST',password:pass});assert.equal(r.status,409);assert.equal(app.db.prepare('SELECT count(*) AS n FROM companies').get().n,1);
 assert.equal((await req('/api/register','POST',{company:'Empresa B',email:'admin@b.test',password:pass})).status,201);
});
test('T02 RF-1 login válido inválido y cookie',async()=>{
 const bad=await req('/api/login','POST',{email:'admin@a.test',password:'incorrecta'});assert.equal(bad.status,401);assert.equal(bad.headers.get('set-cookie'),null);
 const absent=await req('/api/login','POST',{email:'nadie@a.test',password:'incorrecta'});assert.deepEqual(bad.body,absent.body);
 const good=await req('/api/login','POST',{email:'admin@a.test',password:pass});assert.match(good.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
 admin=await login('admin@a.test');other=await login('admin@b.test');assert.equal((await req('/api/me','GET',undefined,admin)).body.role,'administrador');
});
test('T03 SEG-2 hash con sales y contraseña no almacenada',()=>{
 const a=hashPassword(pass),b=hashPassword(pass);assert.notEqual(a,b);assert.ok(verifyPassword(pass,a));assert.ok(!verifyPassword('incorrecta',a));
 assert.ok(!app.db.prepare('SELECT password_hash FROM users LIMIT 1').get().password_hash.includes(pass));
});
test('T04 RF-4 CRUD filtro y eliminación lógica',async()=>{
 let r=await req('/api/clients','POST',{name:'ACME',email:'qa@acme.test'},admin);assert.equal(r.status,201);client=r.body.id;
 assert.equal((await req(`/api/clients/${client}`,'PUT',{name:'ACME Chile',email:'nuevo@acme.test'},admin)).status,200);
 assert.equal((await req('/api/clients?q=Chile','GET',undefined,admin)).body[0].email,'nuevo@acme.test');
 const temp=await req('/api/clients','POST',{name:'Borrable',email:'b@acme.test'},admin);
 assert.equal((await req(`/api/clients/${temp.body.id}`,'DELETE',undefined,admin)).status,200);
 assert.equal(app.db.prepare('SELECT deleted FROM clients WHERE id=?').get(temp.body.id).deleted,1);
 assert.equal((await req(`/api/clients/${temp.body.id}`,'GET',undefined,admin)).status,404);
});
test('T05 RF-4 validación y paginación',async()=>{
 assert.equal((await req('/api/clients','POST',{name:' ',email:'no-correo'},admin)).status,400);
 for(let i=0;i<21;i++)assert.equal((await req('/api/clients','POST',{name:`Página ${i}`,email:`c${i}@a.test`},admin)).status,201);
 assert.equal((await req('/api/clients?page=1','GET',undefined,admin)).body.length,20);
 assert.equal((await req('/api/clients?page=2','GET',undefined,admin)).body.length,2);
});
test('T06 RF-3 RB-2 editor no escribe y se audita denegación',async()=>{
 assert.equal((await req('/api/users','POST',{email:'editor@a.test',password:pass,role:'editor'},admin)).status,201);editor=await login('editor@a.test');
 for(const [route,method,data] of [['/api/clients','POST',{name:'No autorizado',email:'no@a.test'}],[`/api/clients/${client}`,'PUT',{name:'Alterado',email:'no@a.test'}],[`/api/clients/${client}`,'DELETE']])assert.equal((await req(route,method,data,editor)).status,403);
 assert.equal((await req(`/api/clients/${client}`,'GET',undefined,editor)).body.name,'ACME Chile');
 assert.equal((await req('/api/audit','GET',undefined,editor)).status,403);
 assert.ok((await req('/api/audit','GET',undefined,admin)).body.some(e=>e.action==='permiso'&&e.result==='denegado'));
});
test('T07 SEG-4 aislamiento entre empresas',async()=>{
 assert.equal((await req(`/api/clients/${client}`,'GET',undefined,other)).status,404);
 assert.equal((await req(`/api/clients/${client}`,'PUT',{name:'Ajeno',email:'b@b.test'},other)).status,404);
 assert.equal((await req('/api/clients','GET',undefined,other)).body.length,0);
 assert.equal((await req('/api/contracts','POST',{client_id:client,title:'Ajeno',start:'2026-01-01',end:'2026-12-31'},other)).status,404);
});
test('T08 RF-5 límites de estado contractual',()=>{
 assert.equal(contractStatus('2026-06-01','2026-06-30','2026-05-31'),'Pendiente');
 assert.equal(contractStatus('2026-06-01','2026-06-30','2026-06-01'),'Vigente');
 assert.equal(contractStatus('2026-06-01','2026-06-30','2026-06-30'),'Vigente');
 assert.equal(contractStatus('2026-06-01','2026-06-30','2026-07-01'),'Vencido');
});
test('T09 RF-5 contrato válido fechas imposibles y cliente asociado',async()=>{
 const b={client_id:client,title:'Mantención',start:'2026-01-01',end:'2026-12-31'};
 const r=await req('/api/contracts','POST',b,admin);assert.equal(r.status,201);contract=r.body.id;
 assert.equal((await req('/api/contracts','POST',{...b,end:'2025-01-01'},admin)).status,400);
 assert.equal((await req('/api/contracts','POST',{...b,start:'2026-02-30'},admin)).status,400);
 assert.equal((await req(`/api/clients/${client}`,'DELETE',undefined,admin)).status,409);
});
test('T10 RF-5 documentos íntegros cifrados y aislados',async()=>{
 const bytes=Buffer.from('%PDF-1.4\nDocumento de prueba\n%%EOF');
 const r=await req('/api/documents','POST',{contract_id:contract,name:'prueba.pdf',base64:bytes.toString('base64')},admin);assert.equal(r.status,201);documentId=r.body.id;
 const d=await req(`/api/documents/${documentId}`,'GET',undefined,editor);assert.equal(d.status,200);assert.equal(digest(d.body),digest(bytes));
 const encrypted=app.db.prepare('SELECT content FROM documents WHERE id=?').get(documentId).content;assert.ok(!Buffer.from(encrypted).includes(bytes));
 assert.equal((await req(`/api/documents/${documentId}`,'GET',undefined,other)).status,404);
});
test('T11 SEG archivos inválidos y límite de tamaño',async()=>{
 const baseData={contract_id:contract,name:'f.pdf',base64:Buffer.from('no es pdf').toString('base64')};
 assert.equal((await req('/api/documents','POST',baseData,admin)).status,400);
 const bytes=Buffer.alloc(1048576,32);bytes.write('%PDF-');
 assert.equal((await req('/api/documents','POST',{...baseData,base64:bytes.toString('base64')},admin)).status,201);
 assert.equal((await req('/api/documents','POST',{...baseData,base64:Buffer.concat([bytes,Buffer.from('x')]).toString('base64')},admin)).status,413);
 assert.equal((await req('/api/documents','POST',{...baseData,name:'../ruta.pdf'},admin)).status,400);
});
test('T12 SEG-5 SQLi XSS y cabeceras',async()=>{
 const r=await req('/api/login','POST',{email:"' OR 1=1 --",password:pass});assert.equal(r.status,401);
 assert.equal((await req('/api/clients','POST',{name:'<script>alert(1)</script>',email:'x@x.test'},admin)).status,400);
 assert.equal((await req('/api/clients?q=%27%20OR%201%3D1--','GET',undefined,admin)).body.length,0);
 assert.match(r.headers.get('content-security-policy'),/script-src 'self'/);assert.equal(r.headers.get('x-content-type-options'),'nosniff');
});
test('T13 SEG-5 CSRF y origen ajeno rechazados',async()=>{
 const data={name:'CSRF',email:'a@x.test'};
 assert.equal((await req('/api/clients','POST',data,admin,{'X-CSRF-Token':''})).status,403);
 assert.equal((await req('/api/clients','POST',data,admin,{Origin:'https://otro.test'})).status,403);
});
test('T14 RF-6 auditoría sin secretos e inmutable por SQL normal',async()=>{
 const events=(await req('/api/audit','GET',undefined,admin)).body;
 assert.ok(events.some(e=>e.action==='cliente_creado'));assert.ok(events.some(e=>e.action==='documento_cargado'));
 assert.ok(!JSON.stringify(events).includes(pass));assert.ok(!JSON.stringify(events).includes(admin.csrf));
 assert.throws(()=>app.db.prepare('DELETE FROM audit WHERE id=?').run(events[0].id),/inmutable/);
 assert.throws(()=>app.db.prepare('UPDATE audit SET result=? WHERE id=?').run('otro',events[0].id),/inmutable/);
});
test('T15 RF-3 cambio de rol revoca sesión y baja impide ingreso',async()=>{
 const users=(await req('/api/users','GET',undefined,admin)).body;const e=users.find(u=>u.role==='editor');
 assert.equal((await req(`/api/users/${e.id}`,'PATCH',{role:'administrador',active:true},admin)).status,200);
 assert.equal((await req('/api/me','GET',undefined,editor)).status,401);
 const promoted=await login(e.email);assert.equal((await req('/api/me','GET',undefined,promoted)).body.role,'administrador');
 assert.equal((await req(`/api/users/${e.id}`,'PATCH',{role:'editor',active:false},admin)).status,200);
 assert.equal((await req('/api/login','POST',{email:e.email,password:pass})).status,401);
});
test('T16 RF-1 cierre revoca sesión',async()=>{
 const s=await login('admin@b.test');assert.equal((await req('/api/logout','POST',{},s)).status,200);assert.equal((await req('/api/me','GET',undefined,s)).status,401);
});
test('T17 SEG-9 expiración de sesión',async()=>{
 const s=await login('admin@b.test');now+=1800001;assert.equal((await req('/api/me','GET',undefined,s)).status,401);
});
test('T18 SEG control de intentos de acceso',async()=>{
 for(let i=0;i<10;i++)assert.equal((await req('/api/login','POST',{email:'admin@b.test',password:'incorrecta'})).status,401);
 assert.equal((await req('/api/login','POST',{email:'admin@b.test',password:pass})).status,429);
 now+=300001;assert.equal((await req('/api/login','POST',{email:'admin@b.test',password:pass})).status,200);
});
test('T19 manejo de JSON malformado sin revelar detalles',async()=>{
 const r=await fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{'});assert.equal(r.status,400);assert.deepEqual(await r.json(),{error:'JSON inválido'});
});
test('T20 persistencia e integridad referencial SQLite',()=>{
 assert.equal(app.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(app.db.prepare('PRAGMA foreign_key_check').all(),[]);
 assert.ok(app.db.prepare('SELECT count(*) AS n FROM clients').get().n>0);
});
