import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import path from 'node:path';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const q=read('releases/creative-hub-request.json');
const products={'creative-beat':'Creative_Beat','creative-text':'Creative_Text','creative-tools':'Creative_Tools','creative-hub':'Creative_Hub'};
if(!Object.hasOwn(products,q.product)||!/^\d+\.\d+\.\d+$/.test(q.version)||!Number.isSafeInteger(q.runId)||!Number.isSafeInteger(q.artifactId)||!Array.isArray(q.changes)||!q.changes.length||!q.changes.every(x=>typeof x==='string'&&x.trim()))throw Error('Invalid release request');
const repo='gustavoeditor/'+q.product;
const fileName=products[q.product]+'_Setup_'+q.version+'.exe';
const dir=path.join(process.env.RUNNER_TEMP||tmpdir(),'creative-hub-release');
const file=path.join(dir,fileName);
const feedPath='updates/'+q.product+'/'+(q.product==='creative-hub'?'manifest.json':'hub-manifest.json');
const url='/downloads/'+q.product+'/'+fileName;
const blobPath='creative-releases/'+q.product+'/'+q.version+'/'+fileName;
const base='https://portfolio-gustavo-chi.vercel.app';
const hash=b=>createHash('sha256').update(b).digest('hex');
const compare=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2];};
function gh(endpoint){return execFileSync('gh',['api',endpoint],{maxBuffer:32*1024*1024});}
function download(){
  const run=JSON.parse(gh('repos/'+repo+'/actions/runs/'+q.runId));
  if(run.conclusion!=='success'||run.head_branch!=='main'||run.repository.full_name!==repo)throw Error('Build must succeed on product main branch');
  const artifact=JSON.parse(gh('repos/'+repo+'/actions/artifacts/'+q.artifactId));
  if(artifact.expired||artifact.workflow_run?.id!==q.runId)throw Error('Artifact not from selected successful build');
  fs.mkdirSync(dir,{recursive:true});
  const zip=path.join(dir,'artifact.zip');
  fs.writeFileSync(zip,gh('repos/'+repo+'/actions/artifacts/'+q.artifactId+'/zip'));
  const entries=execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).split(/\r?\n/);
  if(entries.filter(x=>path.posix.basename(x)===fileName).length!==1)throw Error('Expected one installer');
  const entry=entries.find(x=>path.posix.basename(x)===fileName);
  const b=execFileSync('unzip',['-p',zip,entry],{maxBuffer:32*1024*1024});
  if(b.subarray(0,2).toString()!=='MZ'||b.length<1024)throw Error('Invalid Windows executable');
  if(q.sha256&&hash(b)!==q.sha256)throw Error('Installer hash does not match release request');
  fs.writeFileSync(file,b);
}
async function publish(){
  const token=process.env.CREATIVE_RELEASE_BLOB_TOKEN;
  if(!token)throw Error('Configure CREATIVE_RELEASE_BLOB_TOKEN in GitHub Actions secrets');
  const body=fs.readFileSync(file),sha256=hash(body),size=body.length;
  const feed=read(feedPath),registry=read('lib/creative-release-registry.json'),config=read('vercel.json');
  if(feed.product!==q.product||!feed.latest||compare(q.version,feed.latest)<0)throw Error('Invalid product or downgrade');
  const previous=feed.releases.find(r=>r.version===feed.latest);
  if(!previous)throw Error('No current release template');
  const existing=registry.find(r=>r.product===q.product&&r.version===q.version);
  if(existing&&(existing.sha256!==sha256||existing.size!==size||existing.path!==blobPath))throw Error('Version is immutable; increment version');
  const old=feed.releases.find(r=>r.version===q.version);
  if(old&&(old.sha256!==sha256||old.size!==size))throw Error('Feed version is immutable');
  const {put,get}=await import('@vercel/blob');
  try{await put(blobPath,body,{access:'private',token,addRandomSuffix:false,allowOverwrite:false,contentType:'application/octet-stream'});}catch(e){console.log('Checking existing blob or upload result');}
  const b=await get(blobPath,{access:'private',token});
  if(!b||b.statusCode!==200||!b.stream)throw Error('Private installer missing');
  const chunks=[];let bytes=0;
  for await(const c of b.stream){bytes+=c.length;if(bytes>size)throw Error('Blob too large');chunks.push(Buffer.from(c));}
  if(bytes!==size||hash(Buffer.concat(chunks))!==sha256)throw Error('Blob verification failed');
  const date=new Date().toISOString().slice(0,10);
  if(!existing)registry.push({product:q.product,version:q.version,fileName,size,sha256,path:blobPath});
  const index=registry.findIndex(r=>r.product===q.product&&r.version===q.version);
  const destination='/api/managed-projects?creative_release='+index;
  const route=config.rewrites.find(r=>r.source===url);
  if(route&&route.destination!==destination)throw Error('Conflicting download route');
  if(!route)config.rewrites.push({source:url,destination});
  if(!old)feed.releases.unshift({...previous,version:q.version,date,status:'published',changes:q.changes,downloadUrl:url,sha256,size,fileName,detectVersion:q.version});
  feed.latest=q.version;feed.updatedAt=date;
  const store=fs.readFileSync('loja.html','utf8');
  const cards=/<article class="tool-card" data-app="([^"]+)">[\s\S]*?<\/article>/g;
  const next=store.replace(cards,(card,id)=>id===q.product?card.replace(/<b data-version>v[\d.]+<\/b>/,'<b data-version>v'+q.version+'</b>'):card);
  write('lib/creative-release-registry.json',registry);write('vercel.json',config);write(feedPath,feed);
  if(next!==store)fs.writeFileSync('loja.html',next);
  console.log('Verified '+fileName+' '+sha256);
}
async function verify(){
  const local=read(feedPath).releases.find(r=>r.version===q.version);
  if(!local)throw Error('Release not in local feed');
  for(let i=0;i<30;i++){
    try{
      const f=await fetch(base+'/'+feedPath+'?verify='+Date.now(),{cache:'no-store'});
      const feed=await f.json();
      if(!f.ok||feed.latest!==q.version||!feed.releases.some(r=>r.version===q.version&&r.sha256===local.sha256))throw Error('Feed not deployed');
      const chunks=[];let total=0;
      while(total<local.size){
        const end=Math.min(total+local.rangeChunkSize-1,local.size-1);
        const r=await fetch(base+url,{headers:{Range:'bytes='+total+'-'+end},cache:'no-store'});
        if(r.status!==206)throw Error('Range download unavailable');
        const b=Buffer.from(await r.arrayBuffer());
        if(b.length!==end-total+1)throw Error('Invalid download range');
        total+=b.length;chunks.push(b);
      }
      if(hash(Buffer.concat(chunks))!==local.sha256)throw Error('Public download hash mismatch');
      console.log('Official Creative Hub release verified: '+q.product+' '+q.version);return;
    }catch(e){console.log('Waiting for official deployment: '+e.message);}
    await new Promise(r=>setTimeout(r,10000));
  }
  throw Error('Production release not verified');
}
const mode=process.argv[2];
if(mode==='download')download();else if(mode==='publish')await publish();else if(mode==='verify')await verify();else throw Error('Invalid mode');
