/* All amounts are safe integer kopecks. No browser dependencies. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TripFinance = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const LIMIT = 100000000000;
  function amount(n) {
    if (!Number.isSafeInteger(n) || n < 0 || n > LIMIT) throw new RangeError('Некорректная сумма');
    return n;
  }
  function sum(a, b) { const result = a + b; if (!Number.isSafeInteger(result)) throw new RangeError('Слишком большая сумма'); return result; }
  function parseMoney(value) {
    if (typeof value !== 'string' || !/^\d{1,10}(?:[.,]\d{1,2})?$/.test(value.trim())) throw new TypeError('Введите сумму с точностью до копейки');
    const [whole, fraction = ''] = value.trim().replace(',', '.').split('.');
    return amount(Number(whole) * 100 + Number(fraction.padEnd(2, '0')));
  }
  function calculate({budget, reserve, daysLeft, people, obligations, expenses}) {
    amount(budget); amount(reserve);
    if (!Number.isSafeInteger(daysLeft) || daysLeft < 0 || daysLeft > 3650 || !Number.isSafeInteger(people) || people < 1 || people > 1000 || !Array.isArray(obligations) || !Array.isArray(expenses)) throw new TypeError('Некорректные данные');
    const debts = new Map();
    for (const o of obligations) { if (!o || typeof o.id !== 'string' || !o.id || debts.has(o.id)) throw new TypeError('Некорректное обязательство'); debts.set(o.id,{amount: amount(o.amount), paid: 0}); }
    let spent = 0;
    for (const e of expenses) {
      if (!e) throw new TypeError('Некорректный расход');
      spent = sum(spent, amount(e.amount));
      if (e.obligationId != null && e.obligationId !== '') {
        const debt = debts.get(e.obligationId);
        if (!debt) throw new TypeError('Обязательство не найдено');
        debt.paid = sum(debt.paid, e.amount);
      }
    }
    let outstanding = 0;
    for (const debt of debts.values()) outstanding = sum(outstanding, Math.max(0, debt.amount - debt.paid));
    const free = budget - spent - outstanding - reserve;
    if (!Number.isSafeInteger(free)) throw new RangeError('Слишком большая сумма');
    return {spent, outstanding, free, daily: daysLeft ? Math.floor(Math.max(0, free) / daysLeft) : 0, perPerson: Math.floor(spent / people), forecast: sum(spent,outstanding), overspent: free < 0};
  }
  function settlement(obligation, expenses) {
    const paid = expenses.filter(e => e.obligationId === obligation.id)
      .reduce((total, expense) => sum(total, amount(expense.amount)), 0);
    return {paid, remaining: Math.max(0, amount(obligation.amount) - paid)};
  }
  function csv(rows) {
    const cell = value => {
      let text = String(value ?? '');
      if (typeof value !== 'number' && /^[\s\uFEFF]*[=+@\-]|^[\t\r\n]/u.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    };
    return '\uFEFF' + rows.map(row => row.map(cell).join(';')).join('\r\n');
  }
  return {parseMoney, calculate, settlement, csv};
});
