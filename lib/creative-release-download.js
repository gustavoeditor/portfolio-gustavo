'use strict';
const {createHash}=require('node:crypto');
const entries=require('./creative-release-registry.json');
const MAX_PART=3*1024*1024;
const cache=new Map();
const {parseRange}=require('./creative-hub-download')._test;
async function load(r,deps){
 if(cache.has(r.sha256))return cache.get(r.sha256);
 const token=deps.token||process.env.CREATIVE_RELEASE_BLOB_TOKEN;
 if(!token)throw Error('Release storage unavailable');
 const get=deps.get||require('@vercel/blob').get;
 const b=await get(r.path,{access:'private',token});
 if(!b||b.statusCode!==200||!b.stream)throw Error('Release unavailable');
 let size=0;const chunks=[];const hash=createHash('sha256');
 for await(const c of b.stream){const p=Buffer.from(c);size+=p.length;if(size>r.size)throw Error('Invalid size');hash.update(p);chunks.push(p);}
 if(size!==r.size||hash.digest('hex')!==r.sha256)throw Error('Invalid release integrity');
 const result=Buffer.concat(chunks,size);cache.set(r.sha256,result);return result;
}
async function handler(req,res,deps={}){
 res.setHeader('Cache-Control','no-store, max-age=0');res.setHeader('X-Content-Type-Options','nosniff');
 if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return res.status(405).end();}
 const i=String(req.query?.creative_release??'');
 const r=/^[0-9]+$/.test(i)?entries[Number(i)]:null;
 if(!r)return res.status(404).end();
 let body;try{body=await load(r,deps);}catch(e){console.error('Creative release delivery:',e.message);return res.status(503).end();}
 res.setHeader('Content-Type','application/octet-stream');res.setHeader('Content-Disposition','attachment; filename="'+r.fileName+'"');res.setHeader('Accept-Ranges','bytes');
 const range=parseRange(req.headers?.range,body.length);
 if(range===false){res.setHeader('Content-Range','bytes */'+body.length);return res.status(416).end();}
 if(range===null){res.setHeader('Content-Length',body.length);return req.method==='HEAD'?res.status(200).end():res.status(200).send(body);}
 const end=Math.min(range.end,range.start+MAX_PART-1);const part=body.subarray(range.start,end+1);
 res.setHeader('Content-Range','bytes '+range.start+'-'+end+'/'+body.length);res.setHeader('Content-Length',part.length);
 return req.method==='HEAD'?res.status(206).end():res.status(206).send(part);
}
module.exports=handler;
