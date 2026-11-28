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
 await page.addInitScript(()=>{if(localStorage.getItem('gustavo-performance-mode-v1')===null)localStorage.setItem('gustavo-performance-mode-v1','off');});
 // Regression: Windows/Chrome reduced-transparency must not silently override
 // the explicit site choice. Test the actual media query, not a mocked JS result.
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});
 assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-transparency: reduce)').matches),true);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#portfolio-grid .project-card.liquid-surface',{state:'attached'});
 await page.locator('#portfolio-grid').scrollIntoViewIfNeeded();
 await page.waitForFunction(()=>document.querySelector('#portfolio-grid .project-card')?.classList.contains('liquid-refract'));
 const snapshot=()=>page.locator('#portfolio-grid .project-card').first().evaluate(el=>({filter:getComputedStyle(el).backdropFilter,background:getComputedStyle(el).backgroundColor,scale:document.querySelector(el.style.getPropertyValue('--liquid-lens').match(/#([^"]+)/)?.[0]||'#no-filter')?.querySelector('feDisplacementMap')?.getAttribute('scale')}));
 const normal=await snapshot();assert.equal(await page.locator('[data-performance-toggle]').getAttribute('aria-pressed'),'false');assert.notEqual(normal.background,'rgb(25, 27, 32)');assert.match(normal.filter,/^url\(.*blur\(/);assert.ok(Number(normal.background.match(/,\s*([\d.]+)\)$/)?.[1])<.10,'Glass must remain transparent: '+normal.background);assert.ok(Number(normal.scale)>=12);
 await page.waitForFunction(()=>[...document.querySelectorAll('#portfolio-grid .thumb')].every(x=>x.classList.contains('liquid-media-surface')&&x.classList.contains('liquid-refract')));
 assert.equal(await page.locator('.liquid-optical-rim,.liquid-media-rim').count(),0);
 assert.match(normal.filter,/blur\(14px\)/);
 assert.match(await page.locator('.nav-shell').evaluate(el=>getComputedStyle(el).backdropFilter),/blur\(18px\)/);
 assert.equal(await page.locator('#portfolio-grid .thumb img').first().evaluate(el=>getComputedStyle(el).filter),'none');
 await page.evaluate(()=>document.documentElement.classList.add('lite'));const lite=await snapshot();assert.match(lite.filter,/url\(/);assert.equal(lite.background,normal.background);
 const toggle=page.locator('[data-performance-toggle]');
 await toggle.click();
 await page.waitForFunction(()=>document.documentElement.classList.contains('performance-mode')&&getComputedStyle(document.querySelector('.project-card')).backdropFilter==='none');
 assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('.portfolio-aero-shards').evaluate(el=>getComputedStyle(el).display),'none');
 assert.equal(await page.evaluate(()=>localStorage.getItem('gustavo-performance-mode-v1')),'on');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.classList.contains('performance-mode'));
 await toggle.click();
 await page.waitForFunction(()=>!document.documentElement.classList.contains('performance-mode')&&document.querySelector('.project-card')?.classList.contains('liquid-refract'));
 assert.equal(await toggle.getAttribute('aria-pressed'),'false');
 await page.locator('#portfolio-grid').scrollIntoViewIfNeeded();
 await page.waitForTimeout(1100);
 fs.mkdirSync(path.join(root,'out'),{recursive:true});await page.screenshot({path:path.join(root,'out/liquid-glass-gallery.png')});
 await page.locator('#portfolio-grid .thumb').first().click();
 await page.waitForFunction(()=>document.querySelector('#video-modal[aria-hidden="false"] .vip-player.liquid-media-surface.liquid-refract'));
 for(const sel of ['.modal-panel','.modal-top','.modal-foot','.vip-controlbar']){
  assert.match(await page.locator('#video-modal '+sel).evaluate(el=>getComputedStyle(el).backdropFilter),/url\(/);
 }
 await page.screenshot({path:path.join(root,'out/liquid-glass-player.png')});
 await page.locator('#modal-close').click();
 await page.goto('http://127.0.0.1:'+server.address().port+'/loja.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>[...document.querySelectorAll('.order,.tool-card')].every(x=>x.classList.contains('liquid-refract')&&!x.querySelector('.liquid-optical-rim')));
 assert.match(await page.locator('.order').evaluate(el=>getComputedStyle(el).backdropFilter),/^url\(.*blur\(20px\)/);
 await page.screenshot({path:path.join(root,'out/liquid-glass-store.png')});
 console.log('Liquid glass computed in normal and lite modes:',normal,lite);
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
