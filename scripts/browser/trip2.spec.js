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

const model=require('../../trip2/model.js');
const key='svayb-trip-2-v1';
function demo(){
  const book=model.blank();
  const t=model.trip({name:'Демо Казань',city:'Казань',budget:5000000,reserve:500000,start:'2099-01-01',end:'2099-01-04'});
  t.obligations.push({id:'hotel',title:'Гостиница',category:'Жильё',amount:850000,date:'2099-01-01'});
  t.bookings.push({id:'booking',title:'Номер',type:'Проживание',date:'2099-01-01',time:'',address:'Казань',link:'',notes:'',status:'unpaid',obligationId:'hotel'});
  t.events.push({id:'museum',title:'Музей',date:'2099-01-02',time:'10:00',endTime:'12:00',address:'Казань',link:'',notes:'',done:false,obligationId:''});
  book.trips.push(t,model.trip({name:'Вторая поездка'}));book.active=t.id;
  return book;
}
async function seed(page,book=demo()){
  await page.goto('/trip2/');
  await page.evaluate(([key,book])=>localStorage.setItem(key,JSON.stringify(book)),[key,book]);
  await page.reload();
}
const nav=(page,key)=>page.locator(`#side-nav [data-nav="${key}"]`).click();
const action=(page,key)=>page.locator(`#app [data-action="${key}"]`).first();
const submit=page=>page.locator('dialog').getByRole('button',{name:'Сохранить'}).click();

test('edit trips, pay a booking in parts, plan a paid event and edit a template',async({page})=>{
  await seed(page);
  await nav(page,'trips');
  await action(page,'new').click();
  await page.locator('dialog').getByLabel('Название').fill('Создана через форму');
  await submit(page);
  await expect(page.getByRole('heading',{name:'Создана через форму'})).toBeVisible();
  await nav(page,'trips');
  page.once('dialog',d=>d.accept());
  await page.locator('.trip-card').filter({hasText:'Создана через форму'}).getByRole('button',{name:'Удалить'}).click();
  await expect(page.locator('.trip-card')).toHaveCount(2);
  await page.locator('.trip-card').filter({hasText:'Вторая поездка'}).getByRole('button',{name:'Открыть'}).click();
  await expect(page.getByRole('heading',{name:'Вторая поездка'})).toBeVisible();
  await action(page,'edit-trip').click();
  await page.locator('dialog').getByLabel('Название').fill('Новая поездка');
  await submit(page);
  await expect(page.getByRole('heading',{name:'Новая поездка'})).toBeVisible();
  await nav(page,'trips');
  await action(page,'duplicate').click();
  await expect(page.getByRole('heading',{name:'Демо Казань — копия'})).toBeVisible();
  await action(page,'archive').click();
  await expect(page.locator('.trip-card').first()).toContainText('В архиве');
  page.once('dialog',d=>d.accept());
  await page.locator('.trip-card').filter({hasText:'Демо Казань — копия'}).getByRole('button',{name:'Удалить'}).click();
  await expect(page.locator('.trip-card')).toHaveCount(2);
  await action(page,'open').click();
  await nav(page,'bookings');
  await action(page,'pay').click();
  await page.locator('dialog').getByLabel('Сумма, ₽').fill('1000');
  await submit(page);
  await expect(page.locator('#app')).toContainText('Частично оплачено');
  await action(page,'pay').click();
  await submit(page);
  await expect(page.locator('#app')).toContainText('Оплачено');
  await expect(action(page,'pay')).toHaveCount(0);
  await nav(page,'finance');
  await page.getByLabel('Поиск').fill('гостиница');
  await page.getByLabel('Тип',{exact:true}).selectOption('plan');
  await page.getByLabel('Сортировка').selectOption('amount');
  await page.getByRole('button',{name:'Применить фильтры'}).click();
  await expect(page.locator('.list-row')).toHaveCount(1);
  const csv=page.waitForEvent('download');await action(page,'csv').click();
  expect((await csv).suggestedFilename()).toMatch(/\.csv$/);
  await nav(page,'plan');
  await action(page,'add-event').click();
  const dialog=page.locator('dialog');
  for(const [label,value] of [['Название','Экскурсия'],['Дата','2099-01-02'],['Время начала','11:00'],['Время окончания','13:00'],['Новая плановая стоимость, ₽','400']])await dialog.getByLabel(label,{exact:true}).fill(value);
  await submit(page);
  await expect(page.locator('#app')).toContainText('Пересечение по времени');
  await nav(page,'lists');
  await page.getByRole('button',{name:'Документы',exact:true}).click();
  await action(page,'toggle-item').click();
  await expect(page.locator('#app')).toContainText('Готово 1 из 3');
  await action(page,'rename-item').click();
  await dialog.getByLabel('Название').fill('Проверено');
  await submit(page);
  await expect(page.getByText('Проверено',{exact:true})).toBeVisible();
});

test('recover corrupt storage, reject conflicts and keep form input on quota failure',async({page,context})=>{
  await page.goto('/trip2/');
  await page.evaluate(key=>localStorage.setItem(key,'{broken'),key);
  await page.reload();
  await nav(page,'settings');
  await expect(action(page,'export-damaged')).toBeVisible();
  page.once('dialog',d=>d.accept());
  await page.locator('#file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(demo()))});
  await expect(page.getByText('Копия восстановлена')).toBeVisible();
  const second=await context.newPage();
  await second.goto('/trip2/');
  await action(second,'archive').click();
  await expect(second.locator('.trip-card').first()).toContainText('В архиве');
  await action(page,'duplicate').click();
  await expect(page.locator('#notice')).toContainText('другой вкладке');
  await expect(page.locator('.trip-card')).toHaveCount(2);
  await page.reload();
  await page.evaluate(key=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,value){
      if(name===key)throw new DOMException('storage full','QuotaExceededError');
      return write.call(this,name,value);
    };
  },key);
  await nav(page,'trips');
  await action(page,'new').click();
  const name=page.locator('dialog').getByLabel('Название');
  await name.fill('Черновик');
  await submit(page);
  await expect(name).toHaveValue('Черновик');
  await expect(page.locator('#form-error')).toContainText('заполнено');
  await page.keyboard.press('Escape');
  await action(page,'delete-trip').click({trial:true});
  page.once('dialog',d=>d.accept());
  await action(page,'delete-trip').click();
  await expect(page.locator('.trip-card')).toHaveCount(2);
});

test('legacy migration preserves the original and exports a new backup',async({page})=>{
  await page.goto('/trip2/');
  const raw=JSON.stringify({version:1,name:'Старая поездка',budget:500,people:1,days:4,remaining:2,items:[]});
  await page.evaluate(raw=>localStorage.setItem('svayb-trip-v1',raw),raw);
  await nav(page,'settings');
  page.once('dialog',d=>d.accept());
  await action(page,'migrate').click();
  await expect(page.getByRole('heading',{name:'Старая поездка'})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('svayb-trip-v1'))).toBe(raw);
  await nav(page,'settings');
  const download=page.waitForEvent('download');await action(page,'export').click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);
});

test('mobile navigation, keyboard, accessibility and demo screenshots',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await seed(page);
  await page.getByRole('button',{name:'Светлая тема'}).click();
  for(const screen of ['trips','overview','finance','plan','bookings','lists','settings']){
    await nav(page,screen);
    await page.screenshot({path:`test-results/desktop-light-${screen}.png`,fullPage:true});
  }
  await nav(page,'overview');
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const accessibility=await page.evaluate(async()=>await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
  expect(accessibility.violations.map(v=>[v.id,v.nodes.map(n=>n.target)])).toEqual([]);
  await page.getByRole('button',{name:'Тёмная тема'}).click();
  await page.screenshot({path:'test-results/desktop-dark-overview.png',fullPage:true});
  for(const width of [320,360,390,412,768,1440]){
    await page.setViewportSize({width,height:900});
    for(const screen of ['overview','finance','plan','bookings']){
      await page.locator(`${width<=760?'#bottom-nav':'#side-nav'} [data-nav="${screen}"]`).click();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
    }
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('#bottom-nav').getByRole('button',{name:'Ещё'}).click();
  await page.keyboard.press('Tab');
  await page.getByRole('button',{name:'Чек-листы'}).press('Enter');
  await expect(page.getByRole('heading',{name:'Чек-листы'})).toBeVisible();
  await page.screenshot({path:'test-results/mobile-dark-list.png',fullPage:true});
  for(const screen of ['overview','finance','plan','bookings']){
    await page.locator(`#bottom-nav [data-nav="${screen}"]`).click();
    await page.screenshot({path:`test-results/mobile-dark-${screen}.png`,fullPage:true});
  }
  await page.goto('/');
  await page.screenshot({path:'test-results/mobile-landing.png',fullPage:true});
  await page.setViewportSize({width:1440,height:1000});
  await page.screenshot({path:'test-results/desktop-landing.png',fullPage:true});
  expect(errors).toEqual([]);
});

test('import a v1 backup from a file without replacing current trips',async({page})=>{
  await seed(page);
  await nav(page,'settings');
  // The chooser mode normally comes from the adjacent button.
  await page.evaluate(()=>document.querySelector('[data-action="import-legacy"]').click());
  page.once('dialog',d=>d.accept());
  const old={version:1,name:'Из файла',budget:500,people:1,days:2,remaining:0,items:[]};
  await page.locator('#file').setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});
  await expect(page.locator('.trip-card')).toHaveCount(3);
  await expect(page.getByRole('heading',{name:'Из файла'})).toBeVisible();
});
