// Dependency-free regression tests for SVAYB Trip's data rules and totals.
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../trip/index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const sandbox = {
  document: { getElementById: () => ({}) },
  Intl, Number, Math, JSON, Array, Object, String, confirm: () => true,
  localStorage: { getItem: () => null, setItem: () => {} },
  URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
  Blob: function () {}, setTimeout: () => {}, window: { print: () => {} },
};
vm.createContext(sandbox);
vm.runInContext(script.slice(0, script.indexOf("let state=fresh()")) + '\nglobalThis.testApi={fresh,validate,totals};', sandbox);
const check = (condition, name) => { if (!condition) throw new Error(`FAIL ${name}`); console.log(`PASS ${name}`); };
const {fresh,validate,totals}=sandbox.testApi;
const base = fresh();
check(validate(base), 'default state validates');
check(!validate({...base, remaining: 11}), 'remaining cannot exceed duration');
check(!validate({...base, items: [{description:'',category:'Еда',kind:'actual',amount:3}]}), 'empty description rejected');
const withExpenses = {...base, budget:100, people:2, remaining:2, items:[
  {description:'hotel',category:'Жильё',kind:'plan',amount:80},
  {description:'meal',category:'Еда',kind:'actual',amount:120},
]};
const t = totals(withExpenses);
check(t.planned===80 && t.spent===120 && t.balance===-20 && t.forecast===20, 'totals and overspend are calculated');
check(t.percent===100, 'progress percentage is capped');
console.log('PASS all Trip core tests');
