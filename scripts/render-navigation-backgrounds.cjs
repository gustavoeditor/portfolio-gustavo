'use strict';
// Capture real WebGL output at its complete, deterministic first frame.
// Do not capture the page, placeholders, masks or UI.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const sharp=require('sharp'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),out=path.join(root,'backgrounds');
const variants={wide:[1920,650],medium:[1200,600],mobile:[480,760]};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/pattern-waves.js'||u.pathname==='/creative-glass.js'){res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync(path.join(root,u.pathname.slice(1))));}
 const store=u.searchParams.get('type')==='store',stage=store?'glass-stage':'home-pattern-waves',script=store?'creative-glass.js':'pattern-waves.js';
 res.setHeader('Content-Type','text/html');
 res.end('<!doctype html><style>html,body,section,.'+stage+',canvas{margin:0;width:100%;height:100%;display:block}html,body{background:transparent}</style><section class="hero"><div class="'+stage+'"><canvas></canvas></div></section><script type="module" src="/'+script+'"></script>');
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  fs.mkdirSync(out,{recursive:true});
  for(const kind of ['portfolio','store'])for(const [variant,[width,height]] of Object.entries(variants)){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto('http://127.0.0.1:'+server.address().port+'/?type='+kind);
   await page.waitForSelector('.is-rendered',{state:'attached',timeout:30000});
   const data=await page.locator('canvas').evaluate(c=>c.toDataURL('image/png'));
   assert.ok(data.startsWith('data:image/png;base64,'));assert.deepEqual(errors,[]);
   const source=Buffer.from(data.split(',')[1],'base64'),image=sharp(source),stats=await image.stats();
   assert.ok(stats.channels.some(c=>c.stdev>3),'Empty or uniform GPU frame');
   const file=path.join(out,kind+'-ready-'+variant+'.webp');
   await image.webp({quality:94,alphaQuality:100,effort:5}).toFile(file);
   console.log('Captured completed shader:',file,fs.statSync(file).size);
   await page.close();
  }
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
