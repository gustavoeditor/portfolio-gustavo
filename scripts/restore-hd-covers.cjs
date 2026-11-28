'use strict';
// Restore existing poster compositions from higher-resolution source frames.
// Never upscale a poster, overwrite a chosen cover, or change project metadata.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const sharp=require('sharp');
const root=path.resolve(__dirname,'..'),out=path.join(root,'capas-hd'),manifest=path.join(root,'cover-hd.js');
fs.mkdirSync(out,{recursive:true});
const projects=JSON.parse(fs.readFileSync(path.join(root,'projetos.json'),'utf8'));
const ladder=JSON.parse(fs.readFileSync(path.join(root,'video-renditions/managed.json'),'utf8')).sources;
const prefix='window.GustavoHDCovers=';
let mapping={};
try{const text=fs.readFileSync(manifest,'utf8');mapping=JSON.parse(text.slice(text.indexOf(prefix)+prefix.length).trim().replace(/;$/,''));}catch{}
const W=48,H=27,STRIDE=W*H*3;
const safeBlob=u=>{try{const x=new URL(u);return x.protocol==='https:'&&x.hostname.endsWith('.public.blob.vercel-storage.com')&&!x.username&&!x.password;}catch{return false}};
function run(cmd,args,maxBuffer=128*1024*1024){
 const p=spawnSync(cmd,args,{encoding:null,maxBuffer,timeout:120000});
 if(p.status!==0)throw Error(cmd+' failed: '+String(p.stderr||'').slice(-500));return p.stdout;
}
function probe(file){return JSON.parse(run('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','json',file]).toString()).streams[0];}
async function readRemote(url,max){
 if(!safeBlob(url))throw Error('Unapproved media origin');
 const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(60000)});
 if(!res.ok||Number(res.headers.get('content-length'))>max)throw Error('Unavailable or oversized media');
 const reader=res.body.getReader(),chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw Error('Media exceeds cap');}chunks.push(Buffer.from(value));}
 return Buffer.concat(chunks);
}
function bestLocal(name){
 const candidates=[2160,1440,1080,720,480,360].map(n=>path.join(root,'videos-'+n,name+'.mp4')).concat(path.join(root,'videos',name+'.mp4'));
 let best=null,area=0;
 for(const file of candidates){if(!fs.existsSync(file))continue;try{const m=probe(file);if(m.width*m.height>area){area=m.width*m.height;best=file;}}catch{}}
 return best;
}
async function restore({key,name,poster,video}){
 if(!/^[a-z0-9-]+$/i.test(name)||!video)return;
 const metadata=await sharp(poster).metadata(),source=probe(video);
 if(!source||source.width*source.height<=metadata.width*metadata.height*1.30){console.log('KEEP',name,metadata.width+'x'+metadata.height,'no higher-resolution source');return;}
 const old=await sharp(poster).rotate().resize(W,H,{fit:'fill'}).removeAlpha().toColourspace('srgb').raw().toBuffer();
 // Compare every decoded frame at small resolution, not just arbitrary timestamps.
 const frames=run('ffmpeg',['-hide_banner','-loglevel','error','-threads','2','-i',video,'-map','0:v:0','-an','-sn','-vf','scale='+W+':'+H+':flags=area','-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','pipe:1']);
 const count=Math.floor(frames.length/STRIDE);let best=-1,score=Infinity;
 for(let n=0;n<count;n++){let sum=0,off=n*STRIDE;for(let i=0;i<STRIDE;i++)sum+=Math.abs(frames[off+i]-old[i]);const error=sum/STRIDE;if(error<score){score=error;best=n;}}
 if(best<0||score>13){console.log('KEEP',name,'unconfirmed frame',score.toFixed(2));return;}
 const target=path.join(out,name+'.webp'),tmp=target+'.tmp.webp';
 run('ffmpeg',['-hide_banner','-loglevel','error','-threads','2','-y','-i',video,'-map','0:v:0','-vf','select=eq(n\\,'+best+')','-frames:v','1','-c:v','libwebp','-quality','96','-compression_level','6',tmp]);
 const result=await sharp(tmp).metadata();
 if(result.width*result.height<=metadata.width*metadata.height||result.width!==source.width||result.height!==source.height){fs.rmSync(tmp,{force:true});console.log('KEEP',name,'size check');return;}
 const check=await sharp(tmp).resize(W,H,{fit:'fill'}).removeAlpha().toColourspace('srgb').raw().toBuffer();
 let verify=0;for(let i=0;i<STRIDE;i++)verify+=Math.abs(check[i]-old[i]);verify/=STRIDE;
 if(verify>14){fs.rmSync(tmp,{force:true});console.log('KEEP',name,'failed encoded frame check',verify.toFixed(2));return;}
 fs.renameSync(tmp,target);mapping[key]='/capas-hd/'+name+'.webp';console.log('RESTORED',name,metadata.width+'x'+metadata.height,'->',result.width+'x'+result.height,'frame',best,'error',verify.toFixed(2));
}
(async()=>{
 for(const p of projects){
  const name=path.basename(p.poster,'.webp');
  try{await restore({key:name,name,poster:path.join(root,p.poster),video:bestLocal(name)});}catch(e){console.warn('SKIP',name,e.message);}
 }
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'portfolio-hd-'));
 try{
  const res=await fetch('https://portfolio-gustavo-chi.vercel.app/api/managed-projects',{signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Error('Public catalog unavailable');
  const data=await res.json();
  for(const p of Array.isArray(data.projects)?data.projects:[]){
   if(!safeBlob(p.poster)||!safeBlob(p.src)||!ladder[p.src])continue;
   const name=ladder[p.src].id;
   if(!/^up-[a-z0-9]+$/.test(name))continue;
   try{const poster=await readRemote(p.poster,8*1024*1024);await restore({key:p.poster,name,poster,video:bestLocal(name)});}catch(e){console.warn('SKIP',name,e.message);}
  }
 }catch(e){console.warn('Managed catalog:',e.message);}finally{fs.rmSync(temp,{recursive:true,force:true});}
 fs.writeFileSync(manifest,'/* High resolution posters, verified against the original selected frame. */\n'+prefix+JSON.stringify(mapping,null,2)+';\n');
 console.log('High-resolution posters mapped:',Object.keys(mapping).length);
})().catch(e=>{console.error(e);process.exitCode=1;});
