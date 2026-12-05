'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');if(u.pathname==='/api/managed-projects'){res.setHeader('Content-Type','application/json');return res.end('{"projects":[]}');}
 if(u.pathname.startsWith('/api/')){res.writeHead(404);return res.end();}
 const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.addInitScript(()=>{
  if(localStorage.getItem('gustavo-performance-mode-v1')===null)localStorage.setItem('gustavo-performance-mode-v1','off');
  window.webglRequests=[];
  const getContext=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...options){
   if(/webgl/i.test(type))window.webglRequests.push(type);
   return getContext.call(this,type,...options);
  };
 });
 // The OS transparency setting must not override the explicit site preference.
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});
 assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-transparency: reduce)').matches),true);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
 const card=page.locator('#portfolio-grid .project-card').first();
 const thumb=card.locator('.thumb');
 const backdrop=locator=>locator.evaluate(el=>getComputedStyle(el).backdropFilter);
 const assertStaticSurface=async locator=>{
  assert.equal(await backdrop(locator),'none');
  assert.match(await locator.evaluate(el=>getComputedStyle(el).backgroundColor),/^rgb\(/,'Surface must have an opaque background');
 };
 const assertNoDecorativeRenderer=async()=>{
  assert.equal(await page.locator('.home-pattern-waves,.portfolio-aero-shards,.glass-stage,.liquid-refract').count(),0);
  assert.deepEqual(await page.evaluate(()=>window.webglRequests),[]);
 };
 await card.waitFor({state:'visible'});
 const toggle=page.locator('[data-performance-toggle]');
 assert.equal(await toggle.getAttribute('aria-pressed'),'false');
 await assertStaticSurface(card);
 assert.equal(await backdrop(page.locator('.nav-shell')),'none');
 assert.equal(await backdrop(thumb),'none');
 assert.equal(await thumb.locator('img').evaluate(el=>getComputedStyle(el).filter),'none');
 await assertNoDecorativeRenderer();
 await toggle.click();
 await page.waitForFunction(()=>document.documentElement.classList.contains('performance-mode'));
 assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 await assertStaticSurface(card);
 assert.equal(await card.evaluate(el=>getComputedStyle(el).animationName),'none');
 assert.equal(await page.evaluate(()=>localStorage.getItem('gustavo-performance-mode-v1')),'on');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.classList.contains('performance-mode'));
 await toggle.click();
 await page.waitForFunction(()=>!document.documentElement.classList.contains('performance-mode'));
 assert.equal(await toggle.getAttribute('aria-pressed'),'false');
 await card.scrollIntoViewIfNeeded();
 fs.mkdirSync(path.join(root,'out'),{recursive:true});await page.screenshot({path:path.join(root,'out/static-surfaces-gallery.png')});
 await thumb.click();
 const modal=page.locator('#video-modal[aria-hidden="false"]');
 await modal.locator('.vip-controlbar').waitFor({state:'visible'});
 await assertNoDecorativeRenderer();
 await page.screenshot({path:path.join(root,'out/static-surfaces-player.png')});
 await page.locator('#modal-close').click();
 await modal.waitFor({state:'detached'});
 await page.goto('http://127.0.0.1:'+server.address().port+'/loja.html',{waitUntil:'domcontentloaded'});
 await assertStaticSurface(page.locator('.storefront .order'));
 const tools=await page.locator('.storefront .tool-card').all();
 assert.ok(tools.length>0,'Storefront must show tool cards');
 for(const tool of tools)await assertStaticSurface(tool);
 await assertNoDecorativeRenderer();
 await page.screenshot({path:path.join(root,'out/static-surfaces-store.png')});
 console.log('Static gallery and storefront, working video player and persistent performance mode verified');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
