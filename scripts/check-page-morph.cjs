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
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.addInitScript(()=>{
  if(localStorage.getItem('gustavo-performance-mode-v1')===null)localStorage.setItem('gustavo-performance-mode-v1','off');
  window.__transitionSeen=false;
  addEventListener('pagereveal',e=>{window.__transitionSeen=!!e.viewTransition;});
 });
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const url='http://127.0.0.1:'+server.address().port;
 await page.goto(url+'/',{waitUntil:'domcontentloaded'});
 await page.locator('.nav-shell').waitFor();
 const header=()=>page.locator('.nav-shell').evaluate(el=>({top:el.getBoundingClientRect().top,left:el.getBoundingClientRect().left,width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,radius:getComputedStyle(el).borderRadius,position:getComputedStyle(el).position}));
 const first=await header();assert.ok(Math.abs(first.top-17)<1,'Portfolio navbar must be 17px from viewport top: '+first.top);
 await page.locator('.nav-pack').click();
 await page.waitForURL('**/loja.html');
 await page.waitForFunction(()=>window.__transitionSeen===true);
 await page.waitForFunction(()=>!document.documentElement.classList.contains('page-morph-active'));
 const second=await header();assert.ok(Math.abs(second.top-17)<1,'Store navbar must be 17px from viewport top: '+second.top);
 assert.equal(second.position,'fixed');assert.ok(Math.abs(first.top-second.top)<2,'Header top mismatch '+JSON.stringify({first,second}));assert.ok(Math.abs(first.left-second.left)<2,'Header horizontal mismatch');assert.ok(Math.abs(first.width-second.width)<2);assert.ok(Math.abs(first.height-second.height)<3);assert.equal(first.radius,second.radius);
 await page.waitForSelector('.glass-stage.is-rendered',{state:'attached',timeout:20000});
 const raster=await page.locator('.glass-stage canvas').evaluate(c=>({width:c.width,height:c.height,display:c.clientWidth}));
 const fade=await page.locator('.glass-stage canvas').evaluate(c=>({property:getComputedStyle(c).transitionProperty,duration:parseFloat(getComputedStyle(c).transitionDuration),visibility:getComputedStyle(c).visibility}));
 assert.equal(fade.property,'opacity');assert.ok(fade.duration>=.8);assert.equal(fade.visibility,'visible');
 const bg=await page.locator('.glass-stage').evaluate(el=>({image:getComputedStyle(el).backgroundImage,placeholder:getComputedStyle(el,'::before').display}));
 assert.match(bg.image,/store-ready-wide\.webp/);assert.equal(bg.placeholder,'none');
 assert.ok(raster.width>=raster.display*.55,'undersized tile render '+JSON.stringify(raster));
 fs.mkdirSync(path.join(root,'out'),{recursive:true});await page.screenshot({path:path.join(root,'out/morph-store.png')});
 await page.locator('.nav-pack').click();await page.waitForURL(url+'/');await page.waitForFunction(()=>window.__transitionSeen===true);
 await page.waitForFunction(()=>!document.documentElement.classList.contains('page-morph-active'));
 assert.equal(await page.locator('.hero-title .line>span').first().evaluate(e=>getComputedStyle(e).animationName),'none');
 await page.locator('[data-performance-toggle]').click();
 await page.locator('.nav-pack').click();await page.waitForURL('**/loja.html');
 assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('performance-mode')),true);
 assert.deepEqual(errors,[]);
 console.log('Morph home/store bidirectional, identical header geometry, refractive shader rendered, performance preference preserved',raster);
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
