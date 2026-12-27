'use strict';
/* Visual regression: no auth session, no actual upload, no external API calls. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright-core');
const root = path.resolve(__dirname,'..');
const fixture = path.join(root,'videos-360','abertura-keydrop-treino.mp4');
const source = fs.readFileSync(path.join(root,'api/admin-panel.js'),'utf8');
const match = /^const PANEL_HTML = (".*");$/m.exec(source);
if (!match) throw Error('Admin HTML not found');
const html = JSON.parse(match[1]);
let analyses = 0;
let session = true, catalogDown = false, aiDown = false;
const calls = {};
const BLOB='https://fixture.public.blob.vercel-storage.com/gustavo/videos/';
const store={projects:[
  {id:'11111111-1111-4111-8111-111111111111',title:'Cenario dakr',category:'cinematics',src:BLOB+'dark-1.mp4',poster:'x',description:'',position:18,rankingMode:'unrated',publishedAt:'2026-10-24T00:00:00Z'}
],hidden:['videos/flip-emerald-original.mp4'],enabled:true};
// Stands in for the storage library: slow enough to be cancelled, and it honours the abort signal.
const FAKE_BLOB=`export async function upload(path,file,o){for(let i=0;i<=10;i++){if(o.abortSignal?.aborted)throw new Error('Vercel Blob: The request was aborted.');o.onUploadProgress?.({percentage:i*10});await new Promise(r=>setTimeout(r,40));}
 return {url:'https://fixture.public.blob.vercel-storage.com/'+path};}export const uploadPresigned=upload;`;
function publishApi(req,res,body){
  const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  if(!session)return send(403,{error:'Acesso negado ou sessão expirada.'});
  if(req.method==='PATCH'&&body.id){const p=store.projects.find(x=>x.id===body.id);Object.assign(p,{title:body.title,category:body.category,description:body.description,quality:body.quality,qualityScore:body.quality?.overall,position:body.pin??p.position,rankingMode:body.pin===null?'auto':'manual',orderSet:true});return send(200,{projects:store.projects});}
  if(req.method==='PATCH'){const h=new Set(store.hidden);body.hidden?h.add(body.key):h.delete(body.key);store.hidden=[...h];return send(200,{hidden:store.hidden});}
  if(req.method==='DELETE'){store.projects=store.projects.filter(p=>p.id!==body.id);return send(200,{projects:store.projects,hidden:store.hidden});}
  const {uploadId,...rest}=body;store.projects=[...store.projects,{...rest,id:uploadId,qualityScore:body.quality?.overall,publishedAt:new Date().toISOString()}];
  return send(201,{projects:store.projects,renditions:'scheduled'});
}
const routeData = {
  '/api/admin-config':{storageReady:true,uploadMode:'token',visualAIReady:true,visualAIConfigured:true},
  '/api/admin-analyze':{title:'Cinematic da AWP',category:'cs2',description:'Revelação cinematográfica da AWP.',position:4,source:'ai',explanation:'Cenário CS2 visível nos quadros.'}
};
const server = http.createServer((req,res)=>{
  let pathname;
  try {pathname=new URL(req.url,'http://localhost').pathname;}catch(_){res.writeHead(400).end();return;}
  if (pathname==='/test-admin') {
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);return;
  }
  calls[pathname]=(calls[pathname]||0)+1;
  if (pathname==='/vendor/blob-client.js') {res.writeHead(200,{'Content-Type':'application/javascript'});res.end(FAKE_BLOB);return;}
  if (pathname==='/api/admin-config'&&!session) {res.writeHead(401,{'Content-Type':'application/json'});res.end('{"error":"Acesso privado."}');return;}
  if (pathname==='/api/managed-projects') {res.writeHead(catalogDown?503:200,{'Content-Type':'application/json'});res.end(JSON.stringify(catalogDown?{projects:[],hidden:[],error:'Fora'}:store));return;}
  if (pathname==='/api/admin-publish') {let raw='';req.on('data',c=>raw+=c).on('end',()=>publishApi(req,res,JSON.parse(raw)));return;}
  if (Object.hasOwn(routeData,pathname)) {
    let answer = routeData[pathname];
    if (pathname === '/api/admin-analyze') {
      analyses++;
      if (analyses === 1) answer = {...answer,quality:{production:84,complexity:80,professionalism:82,technical:95,confidence:'media',source:'ai'}};
      if (analyses === 2 || aiDown) answer = {category:'motion',
        title:'abertura-keydrop-treino',source:'filename',reasonCode:'credits',
        explanation:'A IA não conseguiu concluir por limite de créditos ou orçamento.'
      };
    }
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(answer));return;
  }
  if (pathname.startsWith('/api/')) {
    res.writeHead(403,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Not enabled during UI test'}));return;
  }
  const full=path.resolve(root,'.'+pathname);
  if (!full.startsWith(root+path.sep)) {res.writeHead(403).end();return;}
  fs.stat(full,(err,stat)=>{
    if (err||!stat.isFile()) {res.writeHead(404).end();return;}
    const ext=path.extname(full);
    res.writeHead(200,{'Content-Type':{'.js':'application/javascript','.css':'text/css','.json':'application/json','.mp4':'video/mp4'}[ext]||'application/octet-stream'});
    fs.createReadStream(full).pipe(res);
  });
});
(async()=>{
  if (!fs.existsSync(fixture)) throw Error('Video fixture missing');
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:1160,height:860}});
    const errors=[];
    page.on('pageerror',err=>errors.push(String(err)));
    await page.goto('http://127.0.0.1:'+server.address().port+'/test-admin',{waitUntil:'load'});
    assert.equal(await page.locator('#auto-editor').isVisible(),false);
    await page.locator('.site-video').first().waitFor();
    assert.equal(calls['/api/managed-projects'],1,'The catalog must be read only once on open');
    assert.equal(calls['/projetos.json'],1,'The originals must be read only once on open');
    assert.match(await page.locator('#site-videos-count').textContent(),/1 fora do ar/);
    assert.equal(await page.locator('#auto-feedback').textContent(),'');
    // Real file bytes exercise the browser video decoder and the thumbnail creator.
    await page.locator('#auto-file').setInputFiles(fixture);
    await page.locator('#auto-editor').waitFor({state:'visible',timeout:10000});
    await page.waitForFunction(()=>document.getElementById('auto-title-input')?.value==='Cinematic da AWP',{timeout:45000});
    assert.match(await page.locator('#auto-reason').textContent(),/Análise por IA de até 8 quadros/);
    await page.locator('#auto-poster').waitFor({state:'visible',timeout:10000});
    const original=await page.locator('#auto-poster').getAttribute('src');
    assert.ok(original?.startsWith('blob:'),'Generated poster should be a local image blob');
    await page.locator('#auto-pick-frame').click();
    await page.locator('#auto-cover-dialog').waitFor({state:'visible'});
    await page.waitForFunction(()=>!document.getElementById('auto-cover-range').disabled,{timeout:10000});
    await page.locator('#auto-cover-range').evaluate(el=>{
      el.value=String(Number(el.max)*0.75);
      el.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await page.waitForFunction(()=>!document.getElementById('auto-cover-confirm').disabled,{timeout:15000});
    const t=await page.locator('#auto-cover-time').textContent();
    assert.match(t,/\d+:\d{2}\.\d{2} \/ \d+:\d{2}\.\d{2}/);
    await page.locator('#auto-cover-confirm').click();
    await page.waitForFunction(old=>!document.getElementById('auto-cover-dialog').open &&
      document.getElementById('auto-poster').src!==old,original,{timeout:12000});
    assert.match(await page.locator('#auto-feedback').textContent(),/Thumbnail escolhida/);
    assert.equal(await page.locator('#auto-publish').isEnabled(),true);
    // Retry must show operational errors and recover on a subsequent attempt.
    await page.locator('#auto-regenerate-title').click();
    await page.waitForFunction(()=>document.getElementById('auto-title-ai-status').dataset.mode==='error',{timeout:10000});
    assert.match(await page.locator('#auto-reason').textContent(),/créditos/);
    await page.locator('#auto-regenerate-title').click();
    await page.waitForFunction(()=>document.getElementById('auto-title-ai-status').dataset.mode==='success',{timeout:10000});
    assert.equal(await page.locator('#auto-title-input').inputValue(),'Cinematic da AWP');
    await page.locator('#auto-pick-frame').click();
    await page.locator('#auto-cover-cancel').click();
    assert.equal(await page.locator('#auto-cover-dialog').isVisible(),false);
    assert.deepEqual(errors,[],'No client script should crash: '+errors.join('; '));

    // Text typed while the AI works is never overwritten.
    await page.locator('#auto-description').fill('Minha descrição');
    await page.locator('#auto-category').selectOption('youtube');
    await page.locator('#auto-regenerate-title').click();
    await page.waitForFunction(()=>!document.getElementById('auto-regenerate-title').disabled);
    assert.equal(await page.locator('#auto-description').inputValue(),'Minha descrição');
    assert.equal(await page.locator('#auto-category').inputValue(),'youtube');
    // Score sliders move the real place; a fixed place wins.
    const slide=(sel,v)=>page.locator(sel).evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},String(v));
    const status=()=>page.locator('#auto-ranking-status').textContent();
    for(const i of [0,1,2])await slide('#auto-qc input >> nth='+i,100);
    assert.match(await status(),/entra em 1º de 17/);
    for(const i of [0,1,2])await slide('#auto-qc input >> nth='+i,5);
    assert.match(await status(),/entra em 17º de 17/);
    await page.locator('#auto-position').fill('4');
    assert.match(await status(),/fica em 4º de 17/);
    await page.locator('#auto-ranking-mode').selectOption('auto');
    // Cancel really stops the upload and keeps the selection.
    await page.locator('#auto-publish').click();
    await page.getByRole('button',{name:'Cancelar envio'}).click();
    await page.waitForFunction(()=>/Envio cancelado/.test(document.getElementById('auto-feedback').textContent));
    assert.equal(store.projects.length,1);
    // Expired session: explained before sending, recovered without losing the video.
    session=false;
    await page.locator('#auto-publish').click();
    await page.locator('.session-banner').waitFor();
    assert.equal(await page.locator('#auto-editor').isVisible(),true);
    session=true;
    await page.getByRole('button',{name:'Já entrei'}).click();
    await page.waitForFunction(()=>/Sessão renovada/.test(document.getElementById('auto-feedback').textContent));
    await page.locator('#auto-publish:not([disabled])').click();
    await page.waitForFunction(()=>/Publicado! Entrou em 17º de 17/.test(document.getElementById('auto-feedback').textContent),{timeout:15000});
    assert.equal(store.projects.length,2);
    assert.equal(store.projects[1].rankingMode,'auto');
    assert.equal(await page.locator('.managed-line').count(),2);
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/painel.png',fullPage:true});
    // Edit without sending the file again.
    await page.locator('.managed-line').first().getByRole('button',{name:/Editar/}).click();
    await page.locator('#edit-title').fill('Cenário dark');
    await slide('.edit-dialog input[type=range] >> nth=0',95);
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/editar.png'});
    await page.getByRole('button',{name:'Salvar alterações'}).click();
    await page.waitForFunction(()=>!document.querySelector('.edit-dialog').open);
    assert.match(await page.locator('.managed-line').first().textContent(),/Cenário dark/);
    assert.match(await page.locator('#site-videos-list').textContent(),/Cenário dark/);
    // Hide, show and delete.
    page.on('dialog',d=>d.accept());
    await page.locator('.site-video').first().getByRole('button').click();
    await page.waitForFunction(()=>/2 fora do ar/.test(document.getElementById('site-videos-count').textContent));
    await page.locator('.managed-line').nth(1).getByRole('button',{name:/Excluir/}).click();
    await page.waitForFunction(()=>document.querySelectorAll('.managed-line').length===1);
    // A failed read never shows hidden videos as live.
    catalogDown=true;
    await page.reload();
    await page.waitForFunction(()=>/indisponível/.test(document.getElementById('site-videos-count').textContent));
    assert.equal(await page.locator('.site-video').count(),0);
    catalogDown=false;
    await page.locator('#site-videos-reload').click();
    await page.locator('.site-video').first().waitFor();
    // Without the AI: category from the file name, neutral score, publishing allowed.
    aiDown=true;
    await page.locator('#auto-file').setInputFiles(fixture);
    await page.waitForFunction(()=>document.getElementById('auto-title-ai-status').dataset.mode==='error',{timeout:45000});
    assert.equal(await page.locator('#auto-category').inputValue(),'motion');
    assert.match(await page.locator('.qc-source').textContent(),/começou no meio/);
    assert.equal(await page.locator('#auto-publish').isEnabled(),true);
    await page.setViewportSize({width:375,height:800});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal scroll on phones');
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/celular.png',fullPage:true});
    assert.deepEqual(errors,[],'No client script should crash: '+errors.join('; '));
    await page.close();
    console.log('Admin upload: AI title, native video frame timeline, thumbnail, score, cancel, session, edit, hide and delete PASSED.');
  }finally {
    if(browser) await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
