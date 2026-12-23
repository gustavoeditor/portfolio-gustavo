'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.resolve(__dirname,'../performance-mode.js'),'utf8');
function setup(stored,mobile,navigator={}){
 const classes=new Set(),data=new Map(stored?[['gustavo-performance-mode-v1',stored]]:[]),listeners={},windowEvents={},attrs={},events=[];
 const button={setAttribute:(k,v)=>attrs[k]=v,querySelector:()=>({textContent:''})};
 const doc={documentElement:{classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k)}},querySelectorAll:()=>[button],createElement:()=>({getContext:()=>({getExtension:()=>null})}),addEventListener:(k,f)=>listeners[k]=f,dispatchEvent:e=>events.push(e)};
 const win={navigator,localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},matchMedia:()=>({matches:mobile,addEventListener(){}}),CustomEvent:class{constructor(type,o){this.type=type;this.detail=o.detail;}},addEventListener:(k,f)=>windowEvents[k]=f};
 vm.runInNewContext(src,{window:win,document:doc});return {win,doc,classes,data,events,attrs,click:()=>listeners.click({target:{closest:()=>button}})};
}
const desktop=setup(null,false);assert.equal(desktop.win.GustavoPerformance.enabled(),false);desktop.click();assert.ok(desktop.classes.has('performance-mode'));assert.equal(desktop.attrs['aria-pressed'],'true');assert.equal(desktop.data.get('gustavo-performance-mode-v1'),'on');desktop.click();assert.ok(!desktop.classes.has('performance-mode'));assert.equal(desktop.data.get('gustavo-performance-mode-v1'),'off');desktop.win.GustavoPerformance.autoDetectSlow();assert.ok(!desktop.classes.has('performance-mode'));
const mobile=setup(null,true);assert.ok(mobile.classes.has('performance-mode'));mobile.click();assert.ok(!mobile.classes.has('performance-mode'));
const persisted=setup('on',false);assert.ok(persisted.classes.has('performance-mode'));assert.equal(persisted.attrs['aria-pressed'],'true');
const full=setup('off',true);assert.ok(!full.classes.has('performance-mode'));
const weak=setup(null,false,{deviceMemory:2,hardwareConcurrency:8});assert.ok(weak.classes.has('performance-mode'));
const fewCores=setup(null,false,{deviceMemory:8,hardwareConcurrency:4});assert.ok(fewCores.classes.has('performance-mode'));
const strong=setup(null,false,{deviceMemory:8,hardwareConcurrency:12});assert.ok(!strong.classes.has('performance-mode'));
const weakOptOut=setup('off',false,{deviceMemory:2});assert.ok(!weakOptOut.classes.has('performance-mode'));
const slow=setup(null,false);slow.win.GustavoPerformance.autoDetectSlow();assert.ok(slow.classes.has('performance-mode'));
console.log('Desktop/mobile automatic default, manual override, persistence and accessibility state passed');
