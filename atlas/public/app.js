const $=id=>document.getElementById(id);
let me=null,csrf='',page=1,query='';
const notice=text=>{$('notice').textContent=text;};
async function api(url,method='GET',data){
 const r=await fetch(url,{method,headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:data===undefined?undefined:JSON.stringify(data)});
 const result=await r.json();if(!r.ok)throw new Error(result.error);return result;
}
const values=form=>Object.fromEntries(new FormData(form));
function action(label,fn){const b=document.createElement('button');b.textContent=label;b.addEventListener('click',()=>Promise.resolve().then(fn).catch(e=>notice(e.message)));return b;}
function row(parent,items){const tr=document.createElement('tr');for(const x of items){const td=document.createElement('td');if(x instanceof Node)td.append(x);else td.textContent=x;tr.append(td);}parent.append(tr);}
function selectOptions(id,items,label){const s=$(id);s.replaceChildren();for(const item of items){const opt=document.createElement('option');opt.value=item.id;opt.textContent=label(item);s.append(opt);}}
async function refresh(){
 const clients=await api(`/api/clients?page=${page}&q=${encodeURIComponent(query)}`);$('clientRows').replaceChildren();
 for(const c of clients){const actions=document.createElement('div');if(me.role==='administrador')actions.append(action('Editar',()=>{const f=$('clientForm');for(const k of ['id','name','email'])f.elements[k].value=c[k];f.elements.name.focus();}),action('Eliminar',async()=>{if(confirm(`¿Eliminar a ${c.name}?`)){await api(`/api/clients/${c.id}`,'DELETE');await refresh();notice('Cliente eliminado');}}));row($('clientRows'),[c.name,c.email,actions]);}
 if(!clients.length)row($('clientRows'),['Sin clientes en esta página','','']);
 $('page').textContent=`Página ${page}`;$('prev').disabled=page===1;$('next').disabled=clients.length<20;
 // Paginar también el selector evita limitar contratos a los primeros 20 clientes.
 const all=[];for(let p=1;;p++){const list=await api(`/api/clients?page=${p}`);all.push(...list);if(list.length<20)break;}
 selectOptions('clientSelect',all,c=>c.name);
 const contracts=await api('/api/contracts');$('contractRows').replaceChildren();for(const c of contracts)row($('contractRows'),[c.title,c.client,c.start,c.end,c.status]);
 selectOptions('contractSelect',contracts,c=>c.title);
 const docs=await api('/api/documents');$('documentRows').replaceChildren();for(const d of docs){const line=document.createElement('div');line.className='record';const title=document.createElement('span');title.textContent=d.name;line.append(title,action('Descargar',()=>{window.location.assign(`/api/documents/${d.id}`);}));$('documentRows').append(line);}
 if(me.role==='administrador'){
  const users=await api('/api/users');$('userRows').replaceChildren();for(const u of users){const line=document.createElement('div');line.className='record';const t=document.createElement('span');t.textContent=`${u.email} · ${u.role} · ${u.active?'Activo':'Inactivo'}`;line.append(t);if(u.id!==me.id){line.append(action(u.active?'Desactivar':'Activar',async()=>{await api(`/api/users/${u.id}`,'PATCH',{role:u.role,active:!u.active});await refresh();}),action('Cambiar rol',async()=>{await api(`/api/users/${u.id}`,'PATCH',{role:u.role==='editor'?'administrador':'editor',active:!!u.active});await refresh();}));}$('userRows').append(line);}
  const logs=await api('/api/audit');$('auditRows').replaceChildren();for(const a of logs)row($('auditRows'),[a.at,a.actor,a.action,a.object_id,a.result]);
 }
}
function tab(name){document.querySelectorAll('.tab').forEach(s=>s.hidden=s.id!==name);document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===name?'page':'false'));}
async function enter(){me=await api('/api/me');csrf=me.csrf;$('auth').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;$('company').textContent=me.company;$('identity').textContent=`${me.email} · ${me.role}`;document.querySelectorAll('.admin').forEach(e=>e.hidden=me.role!=='administrador');tab('clients');await refresh();}
function submit(id,fn){$(id).addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{await fn(e.target);}catch(err){notice(err.message);}finally{b.disabled=false;}});}
submit('login',async f=>{const result=await api('/api/login','POST',values(f));csrf=result.csrf;f.reset();await enter();notice('Sesión iniciada');});
submit('register',async f=>{await api('/api/register','POST',values(f));$('login').elements.email.value=f.elements.email.value;f.reset();notice('Empresa creada. Ahora inicia sesión.');});
submit('clientForm',async f=>{const d=values(f);await api(d.id?`/api/clients/${d.id}`:'/api/clients',d.id?'PUT':'POST',d);f.reset();await refresh();notice('Cliente guardado');});
submit('filter',async f=>{query=values(f).q;page=1;await refresh();});
submit('contractForm',async f=>{await api('/api/contracts','POST',values(f));f.reset();await refresh();notice('Contrato creado');});
submit('userForm',async f=>{await api('/api/users','POST',values(f));f.reset();await refresh();notice('Usuario creado');});
submit('documentForm',async f=>{const file=f.elements.file.files[0];if(file.size>1048576)throw new Error('Máximo 1 MiB');const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(const n of bytes)binary+=String.fromCharCode(n);await api('/api/documents','POST',{contract_id:f.elements.contract_id.value,name:file.name,base64:btoa(binary)});f.reset();await refresh();notice('Documento cargado');});
$('logout').addEventListener('click',async()=>{try{await api('/api/logout','POST',{});location.reload();}catch(e){notice(e.message);}});
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{tab(b.dataset.tab);refresh().catch(e=>notice(e.message));}));
$('prev').addEventListener('click',()=>{page=Math.max(1,page-1);refresh().catch(e=>notice(e.message));});$('next').addEventListener('click',()=>{page++;refresh().catch(e=>notice(e.message));});
enter().catch(()=>{$('auth').hidden=false;$('workspace').hidden=true;});
