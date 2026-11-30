import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);mkdirSync('evidencias',{recursive:true});
const files=['package.json','package-lock.json','eslint.config.mjs',...['src','public','tests','scripts'].flatMap(d=>readdirSync(d).filter(f=>/\.(mjs|js|html|css)$/u.test(f)).map(f=>`${d}/${f}`))].sort();
const hashes=Object.fromEntries(files.map(f=>[f,createHash('sha256').update(readFileSync(f)).digest('hex')]));
const id=createHash('sha256').update(JSON.stringify(hashes)).digest('hex');
const command=(args,file)=>{const r=spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',timeout:180000});writeFileSync(path.join('evidencias',file),(r.stdout??'')+(r.stderr??''));return {exit:r.status,error:r.error?.message};};
const tests=command(['--test','--test-reporter=tap','tests/atlas.test.mjs'],'pruebas.tap');
const lint=command(['node_modules/eslint/bin/eslint.js','src','public','scripts','tests','--format','json'],'eslint.json');
let analysis;try{const r=JSON.parse(readFileSync('evidencias/eslint.json'));analysis={files:r.length,errors:r.reduce((n,x)=>n+x.errorCount,0),warnings:r.reduce((n,x)=>n+x.warningCount,0)};}catch{analysis={error:'Sin resultado de análisis válido. Ejecute npm ci.'};}
const summary={date:new Date().toISOString(),timezone:'UTC',node:process.version,platform:process.platform,release:id,hashes,tests,lint,analysis};
writeFileSync('evidencias/resumen.json',JSON.stringify(summary,null,2));
console.log(`Evidencia guardada. Pruebas exit=${tests.exit}; análisis: ${JSON.stringify(analysis)}. Versión ${id.slice(0,12)}`);
if(tests.exit!==0||lint.exit!==0)process.exitCode=1;
