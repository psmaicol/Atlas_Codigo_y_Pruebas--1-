import {chromium} from 'playwright';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createApp} from '../src/server.mjs';
const dir=mkdtempSync(path.join(tmpdir(),'atlas-ui-')),app=createApp({dataDir:dir});
await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
let browser;const checks=[];
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLAS_BROWSER});const page=await browser.newPage({viewport:{width:1366,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${app.server.address().port}`);
 const register=page.locator('#register');await register.locator('[name=company]').fill('Atlas Demostración');await register.locator('[name=email]').fill('demo@atlas.test');await register.locator('[name=password]').fill('AtlasDemostracion2026!');await register.locator('button').click();await page.getByText('Empresa creada. Ahora inicia sesión.').waitFor();checks.push('Registro de empresa');
 const login=page.locator('#login');await login.locator('[name=password]').fill('AtlasDemostracion2026!');await login.locator('button').click();await page.locator('#workspace').waitFor({state:'visible'});
 const form=page.locator('#clientForm');await form.locator('[name=name]').fill('Cliente de demostración');await form.locator('[name=email]').fill('cliente@demo.test');await form.locator('button[type=submit],button:not([type])').click();await page.getByText('Cliente guardado').waitFor();checks.push('Login y creación de cliente');
 assert.equal(await page.locator('#clientRows tr').count(),1);
 await page.getByRole('button',{name:'Editar',exact:true}).click();await form.locator('[name=name]').fill('Cliente actualizado');await form.locator('button:not([type])').click();await page.locator('#clientRows').getByText('Cliente actualizado').waitFor();checks.push('Edición de cliente');
 await page.getByRole('button',{name:'Contratos',exact:true}).click();const cf=page.locator('#contractForm');await cf.locator('[name=title]').fill('Servicio anual');await cf.locator('[name=start]').fill('2026-01-01');await cf.locator('[name=end]').fill('2026-12-31');await cf.locator('button').click();await page.locator('#contractRows').getByText('Servicio anual').waitFor();checks.push('Creación de contrato');
 // Imágenes solo para revisión interna del desarrollo; no son evidencia entregada.
 if(process.env.ATLAS_QA_SCREENSHOT)await page.screenshot({path:process.env.ATLAS_QA_SCREENSHOT,fullPage:true});
 for(const width of [320,768,1366]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));checks.push(`Sin desborde global a ${width}px`);}
 await page.getByRole('button',{name:'Cerrar sesión'}).click();await page.locator('#auth').waitFor({state:'visible'});checks.push('Cierre de sesión');assert.deepEqual(errors,[]);
 writeFileSync(new URL('../evidencias/interfaz.json',import.meta.url),JSON.stringify({date:new Date().toISOString(),browser:browser.version(),checks,status:'aprobado'},null,2));console.log('Interfaz:',checks.length,'comprobaciones aprobadas');
}catch(e){writeFileSync(new URL('../evidencias/interfaz.json',import.meta.url),JSON.stringify({date:new Date().toISOString(),status:'fallido o bloqueado',checks,error:e.message},null,2));throw e;}
finally{await browser?.close();await app.close();rmSync(dir,{recursive:true,force:true});}
