'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../analytics.js'),'utf8');
const KEY='svayb-analytics-consent-v2';
function app(initial,expired=false){
 const nodes=new Map(),storage=new Map(),scripts=[],links=['https://svayb-tools.sourcecraft.site/trip/','https://app.lava.top/products/8b0cf19b-5ecb-42d0-800c-8462332267cd'].map(href=>({href,addEventListener(_,f){this.click=f;}}));if(initial)storage.set(KEY,JSON.stringify({choice:initial,expiresAt:Date.now()+(expired?-1:100000)}));
 const node=id=>{if(!nodes.has(id))nodes.set(id,{setAttribute(){},addEventListener(_,f){this.click=f;}});return nodes.get(id)};
 const context={window:{addEventListener(_,f){this.storageEvent=f;}},document:{getElementById:node,createElement:()=>({}),head:{appendChild:s=>scripts.push(s)},querySelectorAll:()=>links},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},location:{hostname:'svayb-tools.sourcecraft.site',reload(){this.reloaded=true;},assign(url){this.url=url;}},setTimeout:f=>f()};
 vm.runInNewContext(source,context);return {context,node,scripts,links,storage};
}
let a=app();assert.equal(a.scripts.length,0);assert.equal(a.node('analytics-settings').open,true);
a.node('analytics-deny').click();assert.equal(a.scripts.length,0);assert.equal(a.node('analytics-settings').open,false);
a.node('analytics-allow').click();assert.equal(a.scripts.length,1);a.node('analytics-allow').click();assert.equal(a.scripts.length,1);
let args=a.context.window.ym.a[0];assert.equal(args[0],114868810);assert.equal(args[2].webvisor,false);assert.equal(args[2].clickmap,false);assert.equal(args[2].trackLinks,false);assert.equal(args[2].disableYtm,true);
let prevented=false;a.links[0].click({button:0,preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(a.context.window.ym.a[1][2],'open_trip');assert.equal(a.context.window.ym.a[1][3],undefined);assert.equal(a.context.location.url,a.links[0].href);
let buyPrevented=false;a.links[1].click({button:0,preventDefault(){buyPrevented=true;}});assert.equal(buyPrevented,true);assert.equal(a.context.window.ym.a[2][2],'open_pro');assert.equal(a.context.window.ym.a[2][3],undefined);assert.equal(a.context.location.url,a.links[1].href);
let denied=app('no');denied.links[1].click({button:0,preventDefault(){throw Error('Purchase link must work without analytics');}});assert.equal(denied.context.window.ym,undefined);
a.node('analytics-deny').click();assert.equal(a.context.location.reloaded,true);assert.equal(JSON.parse(a.storage.get(KEY)).choice,'no');
assert.equal(app('no').scripts.length,0);assert.equal(app('yes').scripts.length,1);assert.equal(app('yes',true).scripts.length,0);assert.equal(app('no',true).node('analytics-settings').open,true);
let b=app('yes');b.storage.set(KEY,JSON.stringify({choice:'no',expiresAt:Date.now()+10000}));b.context.window.storageEvent({key:KEY});assert.equal(b.context.location.reloaded,true);
console.log('PASS: consent gating, persistence, expiry, minimal analytics, goal navigation and revocation');
