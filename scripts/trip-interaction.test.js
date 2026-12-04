// Lightweight DOM interaction regression tests without third-party dependencies.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../trip/index.html'), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const assert = (v, m) => { if (!v) throw new Error(`FAIL ${m}`); console.log(`PASS ${m}`); };
const store = new Map();
let lastBlob;
function makeApp() {
  const els = new Map();
  const el = id => {
    if (!els.has(id)) els.set(id, {id, value:'', textContent:'', className:'', style:{}, children:[], files:[],
      addEventListener(type, fn){this[`on${type}`]=fn;}, append(...nodes){this.children.push(...nodes);}, replaceChildren(...nodes){this.children=[...nodes];},
      setAttribute(k,v){this[k]=v;}, click(){this.clicked=true;}, get valueAsNumber(){return this.value===''?NaN:Number(this.value);}, set valueAsNumber(v){this.value=String(v);}});
    return els.get(id);
  };
  const document={getElementById:el,createElement:tag=>({tag,children:[],style:{},append(...nodes){this.children.push(...nodes);},setAttribute(k,v){this[k]=v;},click(){this.clicked=true;}})};
  const ctx={document,Intl,Number,Math,JSON,Array,Object,String,confirm:()=>true,
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
    URL:{createObjectURL:b=>{lastBlob=b;return 'blob:test';},revokeObjectURL(){}}, Blob, setTimeout, window:{print(){this.printed=true;}}};
  vm.createContext(ctx); vm.runInContext(source+'\nglobalThis.test={state:()=>state,fields,render,totals};',ctx);
  return {ctx,el};
}
const app=makeApp();
app.el('name').value='QA trip'; app.el('name').onchange();
app.el('budget').value='1000'; app.el('budget').onchange();
app.el('description').value='Train'; app.el('category').value='Транспорт'; app.el('kind').value='actual'; app.el('amount').value='125.50';
app.el('add').onsubmit({preventDefault(){}});
assert(app.el('spent').textContent.includes('125,5'), 'expense add and total calculation');
const saved=JSON.parse(store.get('svayb-trip-v1'));
assert(saved.name==='QA trip' && saved.items.length===1, 'localStorage persistence');
app.el('backup').onclick();
lastBlob.text().then(text=>assert(JSON.parse(text).items.length===1,'JSON backup payload'));
const reloaded=makeApp();
assert(reloaded.el('name').value==='QA trip' && reloaded.el('items').children.length===1,'restore persisted state after reinitialization');
const file={size:10,text:async()=>JSON.stringify({...saved,name:'Imported'})};
reloaded.el('file').files=[file];
reloaded.el('file').onchange().then(()=>{
  assert(reloaded.el('name').value==='Imported','JSON import and replacement');
  reloaded.el('print').onclick(); assert(reloaded.ctx.window.printed,'print/PDF action');
  reloaded.el('reset').onclick(); assert(reloaded.ctx.test.state().items.length===0,'reset action');
  store.set('svayb-trip-v1','{invalid-json');
  const damaged=makeApp();
  assert(store.get('svayb-trip-v1')==='{invalid-json','corrupt saved data is preserved');
  assert(damaged.el('notice').textContent.includes('повреждены'),'corruption recovery notice');
  damaged.el('reset').onclick();
  assert(JSON.parse(store.get('svayb-trip-v1')).items.length===0,'explicit reset recovers storage');
  console.log('PASS all Trip interaction tests');
}).catch(e=>{console.error(e);process.exitCode=1;});
