'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/api/managed-projects'){res.setHeader('Content-Type','application/json');return res.end('{"projects":[]}');}
 const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.addInitScript(()=>{
  if(localStorage.getItem('gustavo-performance-mode-v1')===null)localStorage.setItem('gustavo-performance-mode-v1','off');
  window.__transitionSeen=false;
  document.addEventListener('gustavo:pixels',e=>{if(e.detail.active)window.__transitionSeen=true;});
 });
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const url='http://127.0.0.1:'+server.address().port;
 await page.goto(url+'/',{waitUntil:'domcontentloaded'});
 await page.locator('.nav-shell').waitFor();
 const cover=page.locator('#reel-poster');
 await cover.waitFor({state:'visible'});
 assert.ok(await cover.evaluate(async img=>{await img.decode();return img.naturalWidth>=480;}),'Reel poster must decode in Chrome');
 const header=()=>page.locator('.nav-shell').evaluate(el=>({top:el.getBoundingClientRect().top,left:el.getBoundingClientRect().left,width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,radius:getComputedStyle(el).borderRadius,position:getComputedStyle(el).position}));
 const first=await header();assert.ok(Math.abs(first.top-17)<1,'Portfolio navbar must be 17px from viewport top: '+first.top);
 await page.locator('.nav-pack').click();
 await page.waitForURL('**/loja.html');
 await page.waitForFunction(()=>window.__transitionSeen===true);
 await page.waitForFunction(()=>!document.documentElement.classList.contains('page-morph-active')&&!document.querySelector('.px-layer'));
 const second=await header();assert.ok(Math.abs(second.top-17)<1,'Store navbar must be 17px from viewport top: '+second.top);
 assert.equal(second.position,'fixed');assert.ok(Math.abs(first.top-second.top)<2,'Header top mismatch '+JSON.stringify({first,second}));assert.ok(Math.abs(first.left-second.left)<2,'Header horizontal mismatch');assert.ok(Math.abs(first.width-second.width)<2);assert.ok(Math.abs(first.height-second.height)<3);assert.equal(first.radius,second.radius);
 const hero=page.locator('.storefront .hero');
 assert.match(await hero.evaluate(el=>getComputedStyle(el).backgroundImage),/^radial-gradient\(/,'Storefront should use its static CSS background');
 assert.equal(await hero.locator('canvas,.glass-stage').count(),0,'Storefront should not mount the decorative renderer');
 fs.mkdirSync(path.join(root,'out'),{recursive:true});await page.screenshot({path:path.join(root,'out/morph-store.png')});
 await page.locator('.nav-pack').click();await page.waitForURL(url+'/');await page.waitForFunction(()=>window.__transitionSeen===true);
 await page.waitForFunction(()=>!document.documentElement.classList.contains('page-morph-active')&&!document.querySelector('.px-layer'));
 assert.equal(await page.locator('#reel-title').count(),1,'Home reel missing after returning');
 await page.locator('[data-performance-toggle]').click();
 await page.locator('.nav-pack').click();await page.waitForURL('**/loja.html');
 assert.equal(await page.locator('.px-layer').count(),0,'Explicit performance mode must skip the pixel transition');
 assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('performance-mode')),true);
 assert.equal(await hero.evaluate(el=>getComputedStyle(el).backgroundImage),'none','Performance mode should use a solid storefront background');
 assert.deepEqual(errors,[]);
 console.log('Bidirectional home/store pixel transition, matched headers, decoded reel poster and static storefront verified');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
