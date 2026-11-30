import http from 'node:http';
import {readFileSync, mkdirSync, existsSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {openDatabase} from './database.mjs';
import {token, digest, hashPassword, verifyPassword, encrypt, decrypt, contractStatus} from './security.mjs';
const root = fileURLToPath(new URL('../',import.meta.url));
class HttpError extends Error { constructor(status,message){super(message);this.status=status;} }
const fail=(status,message)=>{throw new HttpError(status,message);};
const clean=(v,name,max=120)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max||/[<>\x00-\x1f]/u.test(v))fail(400,`${name} inválido`);return v.trim();};
const email=v=>{const e=clean(v,'Correo',160).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(e))fail(400,'Correo inválido');return e;};
const password=v=>{if(typeof v!=='string'||v.length<12||v.length>128)fail(400,'Contraseña: entre 12 y 128 caracteres');return v;};
const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/u.test(v)||Number.isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fail(400,'Fecha inválida');return v;};
const integer=v=>{if(!Number.isSafeInteger(Number(v))||Number(v)<1)fail(400,'ID inválido');return Number(v);};
export function createApp({dataDir=path.join(root,'data'), clock=Date.now, secureCookie=false}={}){
 mkdirSync(dataDir,{recursive:true});
 const keyFile=path.join(dataDir,'documents.key');
 if(!existsSync(keyFile))writeFileSync(keyFile,Buffer.from(token(),'hex'),{mode:0o600});
 const key=readFileSync(keyFile), db=openDatabase(path.join(dataDir,'atlas.sqlite'));
 const attempts=new Map(), dummyHash=hashPassword(token());
 const audit=(u,action,id,result='ok')=>db.prepare('INSERT INTO audit(at,company_id,actor,action,object_id,result) VALUES(?,?,?,?,?,?)').run(new Date(clock()).toISOString(),u.company_id,u.id,action,String(id),result);
 const transaction=fn=>{db.exec('BEGIN');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}};
 function register(data){
   const mail=email(data.email), pass=password(data.password), company=clean(data.company,'Empresa');
   if(db.prepare('SELECT id FROM users WHERE email=?').get(mail))fail(409,'No fue posible registrar esa cuenta');
   return transaction(()=>{
    const companyId=Number(db.prepare('INSERT INTO companies(name) VALUES(?)').run(company).lastInsertRowid);
    const id=Number(db.prepare('INSERT INTO users(company_id,email,password_hash,role) VALUES(?,?,?,?)').run(companyId,mail,hashPassword(pass),'administrador').lastInsertRowid);
    audit({id,company_id:companyId},'registro',id);return {id,company_id:companyId};
   });
 }
 async function body(req){
  if(!req.headers['content-type']?.startsWith('application/json'))fail(415,'Se requiere JSON');
  let length=0;const chunks=[];
  for await(const c of req){length+=c.length;if(length>1500000)fail(413,'Solicitud demasiado grande');chunks.push(c);}
  try{const value=JSON.parse(Buffer.concat(chunks).toString());if(!value||Array.isArray(value)||typeof value!=='object')throw new Error();return value;}catch{fail(400,'JSON inválido');}
 }
 function session(req){
  const raw=req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith('atlas='))?.slice(6);
  if(!raw)fail(401,'Inicie sesión');
  const s=db.prepare('SELECT s.*,u.id,u.company_id,u.email,u.role,u.active,c.name AS company FROM sessions s JOIN users u ON u.id=s.user_id JOIN companies c ON c.id=u.company_id WHERE s.token_hash=?').get(digest(raw));
  if(!s||!s.active||s.expires<=clock())fail(401,'Sesión inválida o vencida');
  return s;
 }
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  res.setHeader('Cache-Control','no-store');
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  try{
   const url=new URL(req.url,'http://localhost'), route=url.pathname, method=req.method;
   if(['POST','PUT','PATCH','DELETE'].includes(method)&&req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`&&req.headers.origin!==`https://${req.headers.host}`)fail(403,'Origen no permitido');
   if(method==='GET'&&['/','/app.js','/style.css'].includes(route)){
    const map={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']};
    const [file,type]=map[route];res.writeHead(200,{'Content-Type':`${type}; charset=utf-8`});res.end(readFileSync(path.join(root,'public',file)));return;
   }
   if(route==='/api/health'&&method==='GET'){send(200,{status:'ok',version:'1.0.0'});return;}
   if(route==='/api/register'&&method==='POST'){send(201,register(await body(req)));return;}
   if(route==='/api/login'&&method==='POST'){
    const b=await body(req), ip=req.socket.remoteAddress, prior=attempts.get(ip);
    if(prior&&prior.until>clock()&&prior.count>=10)fail(429,'Demasiados intentos. Espere cinco minutos');
    const mail=typeof b.email==='string'?b.email.toLowerCase().trim():'';
    const pass=typeof b.password==='string'&&b.password.length<=128?b.password:'';
    const u=db.prepare('SELECT * FROM users WHERE email=?').get(mail);
    const valid=verifyPassword(pass,u?.password_hash??dummyHash);
    if(!valid||!u?.active){
     const entry=prior&&prior.until>clock()?prior:{count:0,until:clock()+300000};entry.count++;attempts.set(ip,entry);
     for(const [k,v] of attempts)if(v.until<=clock())attempts.delete(k);
     if(u)audit(u,'login',u.id,'denegado');fail(401,'Credenciales inválidas');
    }
    attempts.delete(ip);const raw=token(),csrf=token();
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(clock());
    db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest(raw),u.id,csrf,clock()+1800000);
    res.setHeader('Set-Cookie',`atlas=${raw}; HttpOnly; SameSite=Strict; Path=/; Max-Age=1800${secureCookie?'; Secure':''}`);
    audit(u,'login',u.id);send(200,{csrf});return;
   }
   if(!route.startsWith('/api/'))fail(404,'Ruta no encontrada');
   const u=session(req);
   if(['POST','PUT','PATCH','DELETE'].includes(method)&&req.headers['x-csrf-token']!==u.csrf)fail(403,'Token CSRF inválido');
   if(route==='/api/me'&&method==='GET'){send(200,{id:u.id,email:u.email,role:u.role,company:u.company,csrf:u.csrf});return;}
   if(route==='/api/logout'&&method==='POST'){
    db.prepare('DELETE FROM sessions WHERE token_hash=?').run(u.token_hash);audit(u,'logout',u.id);
    res.setHeader('Set-Cookie','atlas=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');send(200,{ok:true});return;
   }
   if((method!=='GET'||['/api/users','/api/audit'].includes(route))&&u.role!=='administrador'){
    audit(u,'permiso',route,'denegado');fail(403,'Solo administrador');
   }
   if(route==='/api/audit'&&method==='GET'){send(200,db.prepare('SELECT * FROM audit WHERE company_id=? ORDER BY id DESC LIMIT 200').all(u.company_id));return;}
   if(route==='/api/users'){
    if(method==='GET'){send(200,db.prepare('SELECT id,email,role,active FROM users WHERE company_id=? ORDER BY id').all(u.company_id));return;}
    if(method==='POST'){
     const b=await body(req),mail=email(b.email),pass=password(b.password);
     if(!['administrador','editor'].includes(b.role))fail(400,'Rol inválido');
     if(db.prepare('SELECT id FROM users WHERE email=?').get(mail))fail(409,'Cuenta no disponible');
     const id=transaction(()=>{const n=Number(db.prepare('INSERT INTO users(company_id,email,password_hash,role) VALUES(?,?,?,?)').run(u.company_id,mail,hashPassword(pass),b.role).lastInsertRowid);audit(u,'usuario_creado',n);return n;});send(201,{id});return;
    }
   }
   const userMatch=route.match(/^\/api\/users\/(\d+)$/u);
   if(userMatch&&method==='PATCH'){
    const id=integer(userMatch[1]),b=await body(req);
    if(id===u.id)fail(400,'No puede modificar su propia cuenta');
    if(!['administrador','editor'].includes(b.role)||typeof b.active!=='boolean')fail(400,'Rol o estado inválido');
    const other=db.prepare('SELECT id FROM users WHERE id=? AND company_id=?').get(id,u.company_id);if(!other)fail(404,'Usuario no encontrado');
    transaction(()=>{db.prepare('UPDATE users SET role=?,active=? WHERE id=? AND company_id=?').run(b.role,Number(b.active),id,u.company_id);db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);audit(u,'usuario_modificado',id);});send(200,{ok:true});return;
   }
   if(route==='/api/clients'&&method==='GET'){
    const q=url.searchParams.get('q')??'',page=Math.max(1,Number(url.searchParams.get('page'))||1);
    if(q.length>120||!Number.isSafeInteger(page))fail(400,'Filtro inválido');
    send(200,db.prepare('SELECT id,name,email FROM clients WHERE company_id=? AND deleted=0 AND name LIKE ? ORDER BY id DESC LIMIT 20 OFFSET ?').all(u.company_id,`%${q}%`,(page-1)*20));return;
   }
   if(route==='/api/clients'&&method==='POST'){
    const b=await body(req),name=clean(b.name,'Nombre'),mail=email(b.email);
    const id=transaction(()=>{const n=Number(db.prepare('INSERT INTO clients(company_id,name,email) VALUES(?,?,?)').run(u.company_id,name,mail).lastInsertRowid);audit(u,'cliente_creado',n);return n;});send(201,{id});return;
   }
   const cm=route.match(/^\/api\/clients\/(\d+)$/u);
   if(cm){
    const id=integer(cm[1]),client=db.prepare('SELECT id,name,email FROM clients WHERE id=? AND company_id=? AND deleted=0').get(id,u.company_id);
    if(!client)fail(404,'Cliente no encontrado');
    if(method==='GET'){send(200,client);return;}
    if(method==='PUT'){const b=await body(req),name=clean(b.name,'Nombre'),mail=email(b.email);transaction(()=>{db.prepare('UPDATE clients SET name=?,email=? WHERE id=? AND company_id=?').run(name,mail,id,u.company_id);audit(u,'cliente_editado',id);});send(200,{ok:true});return;}
    if(method==='DELETE'){
     if(db.prepare('SELECT id FROM contracts WHERE client_id=? AND company_id=?').get(id,u.company_id))fail(409,'Cliente con contratos: conservar para trazabilidad');
     transaction(()=>{db.prepare('UPDATE clients SET deleted=1 WHERE id=? AND company_id=?').run(id,u.company_id);audit(u,'cliente_eliminado',id);});send(200,{ok:true});return;
    }
   }
   if(route==='/api/contracts'&&method==='GET'){
    send(200,db.prepare('SELECT c.id,c.title,c.start,c.end,c.client_id,l.name AS client FROM contracts c JOIN clients l ON c.client_id=l.id WHERE c.company_id=? ORDER BY c.id DESC').all(u.company_id).map(c=>({...c,status:contractStatus(c.start,c.end)})));return;
   }
   if(route==='/api/contracts'&&method==='POST'){
    const b=await body(req),title=clean(b.title,'Título'),start=date(b.start),end=date(b.end),clientId=integer(b.client_id);
    if(start>end)fail(400,'El término no puede ser anterior al inicio');
    if(!db.prepare('SELECT id FROM clients WHERE id=? AND company_id=? AND deleted=0').get(clientId,u.company_id))fail(404,'Cliente no encontrado');
    const id=transaction(()=>{const n=Number(db.prepare('INSERT INTO contracts(company_id,client_id,title,start,end) VALUES(?,?,?,?,?)').run(u.company_id,clientId,title,start,end).lastInsertRowid);audit(u,'contrato_creado',n);return n;});send(201,{id});return;
   }
   if(route==='/api/documents'&&method==='GET'){send(200,db.prepare('SELECT id,contract_id,name,hash FROM documents WHERE company_id=? ORDER BY id DESC').all(u.company_id));return;}
   if(route==='/api/documents'&&method==='POST'){
    const b=await body(req),contractId=integer(b.contract_id),name=clean(b.name,'Archivo',100);
    if(!/^[\w .-]+\.pdf$/iu.test(name)||typeof b.base64!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/u.test(b.base64))fail(400,'Solo archivos PDF');
    const content=Buffer.from(b.base64,'base64');
    if(content.length>1048576)fail(413,'Máximo 1 MiB');
    if(content.subarray(0,5).toString()!=='%PDF-')fail(400,'Firma PDF inválida');
    if(!db.prepare('SELECT id FROM contracts WHERE id=? AND company_id=?').get(contractId,u.company_id))fail(404,'Contrato no encontrado');
    const id=transaction(()=>{const n=Number(db.prepare('INSERT INTO documents(company_id,contract_id,name,hash,content) VALUES(?,?,?,?,?)').run(u.company_id,contractId,name,digest(content),encrypt(content,key)).lastInsertRowid);audit(u,'documento_cargado',n);return n;});send(201,{id,hash:digest(content)});return;
   }
   const dm=route.match(/^\/api\/documents\/(\d+)$/u);
   if(dm&&method==='GET'){
    const d=db.prepare('SELECT * FROM documents WHERE id=? AND company_id=?').get(integer(dm[1]),u.company_id);if(!d)fail(404,'Documento no encontrado');
    const bytes=decrypt(Buffer.from(d.content),key);audit(u,'documento_descargado',d.id);
    res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${d.name}"`});res.end(bytes);return;
   }
   fail(404,'Ruta no encontrada');
  }catch(e){send(e.status??500,{error:e.status?e.message:'Error interno'});}
 });
 return {server,db,register,close:async()=>{await new Promise(resolve=>server.close(resolve));db.close();}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const app=createApp({secureCookie:process.env.COOKIE_SECURE==='1'});
 const host=process.env.ATLAS_HOST??'127.0.0.1',port=Number(process.env.PORT??3000);
 app.server.listen(port,host,()=>console.log(`Atlas disponible en http://${host}:${port}. Cree su empresa desde la pantalla inicial.`));
}
