'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../analytics.js'),'utf8');
function app(initial){
 const nodes=new Map(),storage=new Map(),scripts=[],links=[{addEventListener(_,f){this.click=f;}}];if(initial)storage.set('svayb-analytics-consent-v1',initial);
 const node=id=>{if(!nodes.has(id))nodes.set(id,{setAttribute(){},addEventListener(_,f){this.click=f;}});return nodes.get(id)};
 const context={window:{},document:{getElementById:node,createElement:()=>({}),head:{appendChild:s=>scripts.push(s)},querySelectorAll:()=>links},sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},location:{hostname:'svayb-tools.sourcecraft.site',reload(){this.reloaded=true;}}};
 vm.runInNewContext(source,context);return {context,node,scripts,links,storage};
}
let a=app();assert.equal(a.scripts.length,0);a.node('analytics-deny').click();assert.equal(a.scripts.length,0);
a.node('analytics-allow').click();assert.equal(a.scripts.length,1);a.node('analytics-allow').click();assert.equal(a.scripts.length,1);
let args=a.context.window.ym.a[0];assert.equal(args[0],114868810);assert.equal(args[2].webvisor,false);assert.equal(args[2].clickmap,false);assert.equal(args[2].trackLinks,false);
a.links[0].click();assert.equal(a.context.window.ym.a[1][2],'open_trip');assert.equal(a.context.window.ym.a[1].length,3);
a.node('analytics-deny').click();assert.equal(a.context.location.reloaded,true);assert.equal(a.storage.get('svayb-analytics-consent-v1'),'no');
assert.equal(app('no').scripts.length,0);assert.equal(app('yes').scripts.length,1);
console.log('PASS: consent gating, initialization, minimal goal, and revocation');
