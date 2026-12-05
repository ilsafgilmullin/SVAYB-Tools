const { test, expect } = require('@playwright/test');

test('trip creation, finance, persistence and themes', async ({page}) => {
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/trip2/');
  await page.getByRole('button',{name:'Создать путешествие'}).first().click();
  const d=page.locator('dialog');
  await d.getByLabel('Название').fill('Казань');
  await d.getByLabel('Начало').fill('2099-01-01');
  await d.getByLabel('Окончание').fill('2099-01-04');
  await d.getByLabel('Общий бюджет, ₽').fill('50000');
  await d.getByLabel('Резерв, ₽').fill('5000');
  await d.getByRole('button',{name:'Сохранить'}).click();
  await expect(page.getByRole('heading',{name:'Казань'})).toBeVisible();
  await page.locator('#side-nav').getByRole('button',{name:'Финансы'}).click();
  await page.getByRole('button',{name:'Добавить операцию'}).click();
  await d.getByLabel('Название').fill('Расходы');
  await d.getByLabel('Сумма, ₽').fill('18500');
  await d.getByRole('button',{name:'Сохранить'}).click();
  await page.getByRole('button',{name:'Добавить операцию'}).click();
  await d.getByLabel('Тип').selectOption('plan');
  await d.getByLabel('Название').fill('Отель');
  await d.getByLabel('Сумма, ₽').fill('8500');
  await d.getByRole('button',{name:'Сохранить'}).click();
  await expect(page.locator('.metric').filter({hasText:'Свободно'})).toContainText('18 000');
  await expect(page.locator('.metric').filter({hasText:'В день'})).toContainText('4 500');
  await page.reload();
  await expect(page.getByRole('heading',{name:'Казань'})).toBeVisible();
  await page.getByRole('button',{name:'Светлая тема'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  expect(errors).toEqual([]);
});
for (const width of [320,360,390,412,768,1440]) test(`viewport ${width} has no page overflow`,async({page})=>{
  await page.setViewportSize({width,height:900});await page.goto('/trip2/');
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  await page.screenshot({path:`test-results/trip2-${width}.png`,fullPage:true});
});
