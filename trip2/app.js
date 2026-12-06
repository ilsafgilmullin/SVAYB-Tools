'use strict';
(()=>{
const M=TripModel,S=TripStorage,F=TripFinance,$=id=>document.getElementById(id),app=$('app'),modal=$('modal'),form=$('dialog-form');
let book,screen='trips',blocked=false,handler=null,filter='all', financeFilters={query:'',category:'',from:'',to:'',sort:'date'},submitting=false,expectedRaw=null,planDay='all';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'}).format(n/100), val=n=>(n/100).toFixed(2),notice=s=>{$('notice').textContent=s}, current=()=>book.trips.find(t=>t.id===book.active);
try {
  expectedRaw = localStorage.getItem(S.KEY);
  book = S.decode(expectedRaw);
} catch (_) {
  book = M.blank();
  blocked = true;
  notice('Не удалось открыть поездки. Исходная запись сохранена. Откройте настройки, чтобы скачать её или восстановить резервную копию.');
}
let theme='dark';try{theme=localStorage.getItem('svayb-theme')||'dark'}catch(_){}function setTheme(){document.documentElement.dataset.theme=theme;$('theme').textContent=theme==='dark'?'Светлая тема':'Тёмная тема'}setTheme();$('theme').onclick=()=>{theme=theme==='dark'?'light':'dark';setTheme();try{localStorage.setItem('svayb-theme',theme)}catch(_){}};
function persist(next, restore = false) {
  if (blocked && !restore) throw Error('Сначала восстановите данные в настройках.');
  if (localStorage.getItem(S.KEY) !== expectedRaw) throw Error('Данные изменились в другой вкладке. Обновите страницу перед сохранением.');
  try {
    expectedRaw = S.save(localStorage, next);
  } catch (error) {
    if (error.name === 'QuotaExceededError') throw Error('Хранилище заполнено. Освободите место и повторите сохранение.');
    throw Error('Не удалось записать данные в браузере. Повторите попытку.');
  }
}
function save() {
  persist(book);
  notice('');
}
function withWriteLock(action) {
  return navigator.locks?.request ? navigator.locks.request(S.KEY, action) : Promise.resolve().then(action);
}
const navs=[['trips','Поездки'],['overview','Обзор'],['finance','Финансы'],['plan','План'],['bookings','Бронирования'],['lists','Списки'],['settings','Настройки']];
const mobileNav=[['overview','Обзор'],['plan','План'],['finance','Финансы'],['bookings','Бронирования'],['more','Ещё']];
const iconPaths={overview:'M3 11 12 3l9 8v9h-6v-6H9v6H3z',plan:'M4 6h16v14H4z M8 3v6m8-6v6M4 11h16',finance:'M4 6h16v14H4z M4 10h16m-6 5h3',bookings:'M3 7h18v4a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z',more:'M4 12h2m5 0h2m5 0h2'};
function nav(){
  const markup=items=>items.map(([key,label])=>`<button data-nav="${key}" ${screen===key?'aria-current="page"':''}>${iconPaths[key]?`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${iconPaths[key]}"/></svg>`:''}<span>${label}</span></button>`).join('');
  $('side-nav').innerHTML=markup(navs);
  $('bottom-nav').innerHTML=markup(mobileNav);
  $('trip-name').textContent=current()?.name||'Ваши путешествия';
}
const heading=(k,title,desc,btn='')=>`<div class="page-head"><div><span class="eyebrow">${esc(k)}</span><h1>${esc(title)}</h1><p>${esc(desc)}</p></div>${btn}</div>`,button=(action,label,cls='ghost',id='')=>`<button type="button" class="${cls}" data-action="${action}" data-id="${esc(id)}">${esc(label)}</button>`,row=(title,sub,actions)=>`<div class="list-row"><div><strong>${esc(title)}</strong><br><small>${esc(sub)}</small></div><div class="actions">${actions}</div></div>`,field=(label,name,value='',type='text',extra='')=>`<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`,textarea=(label,name,value='')=>`<label>${label}<textarea name="${name}" maxlength="2000">${esc(value)}</textarea></label>`,select=(label,name,options,value)=>`<label>${label}<select name="${name}" aria-label="${esc(label)}">${options.map(([v,t])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
function dialog(title,content,fn){$('dialog-content').innerHTML=`<h2 id="dialog-title">${esc(title)}</h2><p id="form-error" role="alert" class="bad"></p>${content}`;handler=fn;modal.showModal()};$('cancel').onclick=()=>modal.close();function reconcile(target,snapshot){if(Array.isArray(target)){while(target.length>snapshot.length)target.pop();snapshot.forEach((v,i)=>{if(v&&typeof v==='object'&&target[i]&&typeof target[i]==='object')reconcile(target[i],v);else target[i]=v});return}for(const k of Object.keys(target))if(!(k in snapshot))delete target[k];for(const k of Object.keys(snapshot)){const v=snapshot[k];if(v&&typeof v==='object'&&target[k]&&typeof target[k]==='object')reconcile(target[k],v);else target[k]=v}}
form.onsubmit = async event => {
  event.preventDefault();
  if (submitting) return;
  const data = new FormData(form), submit = form.querySelector('[type=submit]');
  submitting = true;
  submit.disabled = true;
  try {
    await withWriteLock(() => {
      const before = structuredClone(book), previousScreen = screen;
      try { handler(data); }
      catch (error) { reconcile(book, before); screen = previousScreen; throw error; }
    });
    modal.close();
    render();
  } catch (error) {
    $('form-error').textContent = error.message || 'Проверьте введённые данные';
  } finally {
    submitting = false;
    submit.disabled = false;
  }
};
function days(t){if(!t.start||!t.end)return Number.isInteger(t.legacyRemaining)?t.legacyRemaining:0;const now=new Date(),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()),start=Date.parse(t.start),end=Date.parse(t.end);return Math.max(0,Math.min(3650,Math.floor((end-Math.max(today,start))/86400000)+1))}
function calc(t){return F.calculate({budget:t.budget,reserve:t.reserve,people:t.people,daysLeft:days(t),expenses:t.expenses,obligations:t.obligations})}
function render(){nav();const t=current();if(!t&& !['trips','settings','more'].includes(screen)){screen='trips';nav()}if(screen==='more'){
app.innerHTML=heading('СЕРВИС','Ещё','Поездки, подготовка и данные')+`<div class="card actions">${[['trips','Мои путешествия'],['lists','Чек-листы'],['settings','Настройки']].filter(([key])=>key!=='lists'||t).map(([key,title])=>`<button class="ghost" data-nav="${key}">${title}</button>`).join('')}</div>`;return;
}if(screen==='trips'){
app.innerHTML=heading('ВАШИ ПЛАНЫ','Мои путешествия','Все ваши поездки в одном месте',button('new','Создать путешествие','primary'))+(book.trips.length?`<div class="grid">${book.trips.map(x=>`<article class="card trip-card"><span class="eyebrow">${x.archived?'В архиве':'Путешествие'}</span><h2>${esc(x.name)}</h2><p class="muted">${esc([x.city,x.country].filter(Boolean).join(', ')||'Направление не указано')}</p><p class="muted">${esc(x.start||'Дата не указана')} ${x.end?'— '+esc(x.end):''}</p><strong>${money(x.budget)}</strong><div class="actions">${button('open','Открыть','primary',x.id)}${button('duplicate','Дублировать','ghost',x.id)}${button('archive',x.archived?'Вернуть':'В архив','ghost',x.id)}${button('delete-trip','Удалить','danger',x.id)}</div></article>`).join('')}</div>`:`<div class="card empty"><h2>Пора спланировать поездку</h2><p>Добавьте место, даты и бюджет. Все записи сохранятся в этом браузере.</p>${button('new','Создать путешествие','primary')}</div>`);return}
if(screen==='settings'){let legacy=false;try{legacy=!!S.legacy(localStorage)}catch(_){} app.innerHTML=heading('ДАННЫЕ','Настройки','Резервная копия и перенос данных')+`<div class="grid"><section class="card"><h2>Резервная копия</h2><p class="muted">Копия содержит все поездки и не зашифрована. Храните её в надёжном месте.</p><div class="actions">${button('export','Скачать копию','primary')}${button('import','Восстановить')}${button('import-legacy','Добавить старую поездку из файла')}${blocked&&expectedRaw!==null?button('export-damaged','Скачать исходную запись'):''}</div></section><section class="card"><h2>Перенос из прежней версии</h2><p class="muted">Прежние данные останутся в браузере. Плановые и фактические расходы переносятся отдельно.</p><div class="actions">${legacy&&!book.legacyImported?button('migrate','Перенести поездку','primary'):esc(book.legacyImported?'Поездка уже перенесена.':'Данные прежней версии не найдены.')}</div></section></div>`;return}
if(!t)return;
if(screen==='overview'){const c=calc(t);app.innerHTML=heading('ОБЗОР ПУТЕШЕСТВИЯ',t.name,[t.city,t.country,t.start,t.end].filter(Boolean).join(' · ')||'Ваши планы и бюджет',button('edit-trip','Изменить поездку'))+`<div class="grid"><div class="card metric"><small>Свободные средства</small><b class="${c.free<0?'bad':'good'}">${money(c.free)}</b></div><div class="card metric"><small>Доступно в день</small><b>${money(c.daily)}</b></div><div class="card metric"><small>Оплачено</small><b>${money(c.spent)}</b></div><div class="card metric"><small>Будущие платежи</small><b>${money(c.outstanding)}</b></div></div><div class="separator"></div><div class="grid"><section class="card"><h2>План поездки</h2><p class="muted">${t.events.length} мероприятий · ${t.bookings.length} бронирований</p><div class="actions">${button('go-plan','Открыть план')}</div></section><section class="card"><h2>Подготовка</h2><p class="muted">${t.lists.length} списков подготовки</p><div class="actions">${button('go-lists','Открыть списки')}</div></section></div>`+upcoming(t);return}
if(screen==='finance'){
  const c=calc(t), operations=allOperations(t), f=financeFilters;
  const list=operations.filter(x=>(filter==='all'||x.kind===filter)
    && (!f.query || x.title.toLocaleLowerCase('ru').includes(f.query.trim().toLocaleLowerCase('ru')))
    && (!f.category||x.category===f.category)
    && (!f.from||(x.date||'')>=f.from) && (!f.to||(x.date&&x.date<=f.to)))
    .sort((a,b)=>f.sort==='amount'?b.amount-a.amount:f.sort==='name'?a.title.localeCompare(b.title,'ru'):(b.date||'').localeCompare(a.date||''));
  const totals=new Map();
  t.expenses.forEach(x=>totals.set(x.category,(totals.get(x.category)||0)+x.amount));
  app.innerHTML=heading('ФИНАНСЫ','Бюджет поездки','План, расходы и будущие платежи',button('add-operation','Добавить операцию','primary'))
    +`<div class="grid">${[['Бюджет',t.budget],['Оплачено',c.spent],['Будущие платежи',c.outstanding],['Резерв',t.reserve],['Свободно',c.free],['В день',c.daily],['На человека',c.perPerson],['Прогноз расходов',c.forecast]].map(([label,n])=>`<div class="card metric"><small>${label}</small><b class="${n<0?'bad':''}">${money(n)}</b></div>`).join('')}</div>
    ${c.overspent?'<p class="bad" role="status">Бюджета не хватает с учётом будущих платежей и резерва.</p>':''}
    <div class="actions">${button('csv','Скачать CSV')}${button('print','Печать / PDF')}</div>
    <div class="separator"></div><section class="card"><h2>Операции</h2>
    <form id="finance-filter" class="grid">${field('Поиск','query',f.query,'search')}${select('Категория','category',[['','Все категории'],...Array.from(new Set(operations.map(x=>x.category)),x=>[x,x])],f.category)}
    ${field('С даты','from',f.from,'date')}${field('По дату','to',f.to,'date')}
    ${select('Тип','type',[['all','Все'],['actual','Расходы'],['plan','Обязательства']],filter)}
    ${select('Сортировка','sort',[['date','По дате'],['amount','По сумме'],['name','По названию']],f.sort)}
    <button class="ghost">Применить фильтры</button></form>
    ${list.length?list.map(x=>row(x.title,operationSummary(t,x),
      (x.kind==='plan'?payButton(t,x):'')+button('edit-operation','Изменить','ghost',x.id)+button('delete-operation','Удалить','danger',x.id))).join(''):'<p class="muted">Нет операций по выбранным условиям.</p>'}
    </section><div class="separator"></div><section class="card"><h2>Расходы по категориям</h2>
    ${totals.size?[...totals].sort((a,b)=>b[1]-a[1]).map(([category,n])=>`<p>${esc(category)} · ${money(n)}</p><meter min="0" max="${c.spent}" value="${n}" aria-label="${esc(category)}"></meter>`).join(''):'<p class="muted">Добавьте расходы, чтобы увидеть распределение.</p>'}</section>`;
  $('finance-filter').onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    filter=data.get('type');
    financeFilters={query:data.get('query'),category:data.get('category'),from:data.get('from'),to:data.get('to'),sort:data.get('sort')};
    render();
    $('finance-filter').querySelector('[type=search]').focus();
  };
  return;
}
if(screen==='plan'){
  const group=Map.groupBy ? Map.groupBy(t.events,x=>x.date) : t.events.reduce((map,event)=>map.set(event.date,[...(map.get(event.date)||[]),event]),new Map());
  const dates=[...group.keys()].sort();
  if(planDay!=='all'&&!dates.includes(planDay))planDay='all';
  app.innerHTML=heading('МАРШРУТ','План по дням','Составьте программу путешествия',button('add-event','Добавить событие','primary'))
    +`<section class="card">${dates.length?select('День программы','plan-day',[['all','Все дни'],...dates.map(x=>[x,x||'Без даты'])],planDay):'<p class="muted">Добавьте первое мероприятие.</p>'}
    ${dates.filter(x=>planDay==='all'||x===planDay).map(date=>`<section class="day-group"><h2>${esc(date||'Без даты')}</h2>
      ${group.get(date).map((event,index,entries)=>{
        const conflict=event.time&&event.endTime&&entries.some(other=>other!==event&&other.time&&other.endTime&&event.time<other.endTime&&other.time<event.endTime);
        const obligation=t.obligations.find(o=>o.id===event.obligationId);
        const duration=event.endTime?timeMinutes(event.endTime)-timeMinutes(event.time):0;
        return '<article>'+row(event.title,[event.done?'Выполнено':'',event.time,event.endTime,duration?duration+' мин':'',event.address,obligation?money(obligation.amount):'',conflict?'Пересечение по времени':''].filter(Boolean).join(' · '),
          (index>0?button('event-up','Раньше','ghost',event.id):'')+(index<entries.length-1?button('event-down','Позже','ghost',event.id):'')+
          button('toggle-event',event.done?'Вернуть':'Выполнено','ghost',event.id)+button('edit-event','Изменить','ghost',event.id)+button('delete-event','Удалить','danger',event.id))
          +externalLink(event.link)+'</article>';
      }).join('')}</section>`).join('')}</section>`;
  const day=app.querySelector('[name=plan-day]');
  if(day)day.onchange=()=>{planDay=day.value;render();app.querySelector('[name=plan-day]').focus()};
  return;
}
if(screen==='bookings'){app.innerHTML=heading('ОРГАНИЗАЦИЯ','Бронирования','Сохраните сведения о билетах и проживании. Сервис не выполняет бронирование.',button('add-booking','Добавить запись','primary'))+`<section class="card">${t.bookings.length?[...t.bookings].sort((a,b)=>((a.date||'9999')+a.time).localeCompare((b.date||'9999')+b.time)).map(x=>row(x.title,[x.type,x.date,x.address,bookingPayment(t,x)].filter(Boolean).join(' · '),(x.obligationId?payButton(t,t.obligations.find(o=>o.id===x.obligationId)):'')+button('edit-booking','Изменить','ghost',x.id)+button('delete-booking','Удалить','danger',x.id))+externalLink(x.link)).join(''):'<p class="muted">Добавьте сведения о бронировании.</p>'}</section>`;return}
if(screen==='lists'){
  app.innerHTML=heading('ПОДГОТОВКА','Чек-листы','Всё важное перед путешествием',button('add-list','Создать список','primary'))
    +`<section class="card"><h2>Готовые шаблоны</h2><div class="actions">${templates.map(([name],i)=>button('list-template',name,'ghost',i)).join('')}</div></section><div class="separator"></div>
    <div class="grid">${t.lists.map(l=>{
      const done=l.items.filter(x=>x.done).length;
      return `<section class="card"><h2>${esc(l.title)}</h2><p class="muted">Готово ${done} из ${l.items.length}</p>
      <progress aria-label="Готовность: ${esc(l.title)}" value="${done}" max="${l.items.length||1}"></progress>
      ${l.items.map((x,index)=>{
        const id=l.id+'|'+x.id;
        return row(x.title,x.done?'Выполнено':'',
          button('toggle-item',x.done?'Вернуть':'Готово','ghost',id)+button('rename-item','Изменить','ghost',id)+
          (index>0?button('item-up','Выше','ghost',id):'')+(index<l.items.length-1?button('item-down','Ниже','ghost',id):'')+
          button('delete-item','Удалить','danger',id));
      }).join('')}
      <div class="actions">${button('add-item','Добавить пункт','primary',l.id)}${button('rename-list','Переименовать','ghost',l.id)}
      ${button('duplicate-list','Дублировать','ghost',l.id)}${button('delete-list','Удалить список','danger',l.id)}</div></section>`;
    }).join('')||'<section class="card empty"><p>Выберите шаблон или создайте свой список.</p></section>'}</div>`;
  return;
}}
const templates=[
  ['Вещи',['Одежда по погоде','Зарядные устройства','Аптечка']],
  ['Документы',['Проверить срок действия документов','Сохранить билеты','Проверить страховку']],
  ['Подготовка к поездке',['Проверить расписание','Уточнить время заселения','Подготовить резерв денег']],
  ['Автопутешествие',['Проверить шины','Заправиться','Спланировать остановки']],
  ['Путешествие с детьми',['Собрать перекусы','Взять сменную одежду','Подготовить занятия в дороге']],
  ['Возвращение домой',['Проверить обратные билеты','Осмотреть номер','Подвести итог расходов']]
];
function renameEntry(entry){
  dialog('Изменить название',field('Название','title',entry.title,'text','required maxlength="200"'),data=>{
    const title=data.get('title').trim();
    if(!title)throw Error('Введите название');
    entry.title=title;
    save();
  });
}
function tripDialog(t){let x=t||M.trip();dialog(t?'Изменить путешествие':'Новое путешествие',field('Название','name',x.name,'text','required maxlength="100"')+field('Страна','country',x.country,'text','maxlength="200"')+field('Город','city',x.city,'text','maxlength="200"')+field('Начало','start',x.start,'date')+field('Окончание','end',x.end,'date')+field('Участники','people',x.people,'number','min="1" max="1000" required')+field('Общий бюджет, ₽','budget',val(x.budget),'text','inputmode="decimal" required')+field('Резерв, ₽','reserve',val(x.reserve),'text','inputmode="decimal" required')+textarea('Описание','description',x.description),d=>{let next={...x,name:d.get('name').trim(),country:d.get('country').trim(),city:d.get('city').trim(),start:d.get('start'),end:d.get('end'),people:Number(d.get('people')),budget:F.parseMoney(d.get('budget')),reserve:F.parseMoney(d.get('reserve')),description:d.get('description').trim()};if(!M.validTrip(next))throw Error('Проверьте название, даты и параметры путешествия');if(t)Object.assign(t,next);else{book.trips.push(next);book.active=next.id;screen='overview'}save()})}
const allOperations=t=>[...t.obligations.map(x=>({...x,kind:'plan'})),...t.expenses.map(x=>({...x,kind:'actual'}))];
function operationSummary(t,x){
  const detail=x.kind==='plan'?F.settlement(x,t.expenses):null;
  return [x.date,x.category,money(x.amount),detail?`Оплачено ${money(detail.paid)} · Осталось ${money(detail.remaining)}`:'Расход'].filter(Boolean).join(' · ');
}
function payButton(t,obligation){
  return F.settlement(obligation,t.expenses).remaining>0?button('pay','Внести оплату','ghost',obligation.id):'';
}
function payDialog(t,obligation){
  const {remaining}=F.settlement(obligation,t.expenses);
  dialog('Оплата: '+obligation.title,field('Сумма, ₽','amount',val(remaining),'text','inputmode="decimal" required')+field('Дата','date','','date'),data=>{
    const amount=F.parseMoney(data.get('amount'));
    if(!amount||amount>remaining)throw Error('Введите сумму от одной копейки до остатка обязательства');
    t.expenses.push({id:M.id(),title:'Оплата: '+obligation.title.slice(0,192),category:obligation.category,amount,date:data.get('date'),obligationId:obligation.id});
    save();
  });
}
function financeReport(t){
  const c=calc(t);
  return [['Путешествие',t.name],['Бюджет, коп.',t.budget],['Оплачено, коп.',c.spent],['Осталось оплатить, коп.',c.outstanding],['Резерв, коп.',t.reserve],['Свободно, коп.',c.free],['Прогноз, коп.',c.forecast],[],
    ['Дата','Тип','Операция','Категория','Сумма, коп.','Остаток, коп.'],
    ...allOperations(t).map(x=>[x.date,x.kind==='plan'?'Обязательство':'Расход',x.title,x.category,x.amount,x.kind==='plan'?F.settlement(x,t.expenses).remaining:''])];
}
function printReport(t){
  const report=document.createElement('section');
  report.className='print-report';
  report.innerHTML='<h1>Финансовый отчёт</h1>'+financeReport(t).map(r=>'<p>'+r.map(esc).join(' · ')+'</p>').join('');
  document.body.append(report);
  try{window.print()}finally{report.remove()}
}
function operationDialog(t,obj){const isPlan=obj&&t.obligations.includes(obj);dialog(obj?'Изменить операцию':'Новая операция',(obj?'':select('Тип','kind',[['actual','Расход'],['plan','Обязательство']],'actual'))+field('Название','title',obj?.title||'','text','required maxlength="200"')+field('Категория','category',obj?.category||'Прочее','text','required maxlength="200"')+field('Сумма, ₽','amount',obj?val(obj.amount):'','text','inputmode="decimal" required')+field('Дата','date',obj?.date||'','date')+(isPlan?'':select('Связь с обязательством','obligationId',[['','Без связи'],...t.obligations.map(o=>[o.id,o.title])],obj?.obligationId||'')),d=>{let kind=obj?(isPlan?'plan':'actual'):d.get('kind');let x={id:obj?.id||M.id(),title:d.get('title').trim(),category:d.get('category').trim(),amount:F.parseMoney(d.get('amount')),date:d.get('date')||''};if(!x.title||!x.category||!x.amount)throw Error('Укажите название, категорию и сумму');if(kind==='actual'){x.date=d.get('date')||'';x.obligationId=d.get('obligationId')||''}let a=kind==='plan'?t.obligations:t.expenses;let previous=obj?{...obj}:null;if(obj)Object.assign(obj,x);else a.push(x);if(!M.validTrip(t)){if(obj)Object.assign(obj,previous);else a.pop();throw Error('Проверьте данные операции')}save()})}
const timeMinutes=time=>Number(time.slice(0,2))*60+Number(time.slice(3));
function bookingPayment(t,booking){
  const obligation=t.obligations.find(x=>x.id===booking.obligationId);
  if(!obligation)return {paid:'Оплачено',unpaid:'Не оплачено',partial:'Частично оплачено'}[booking.status];
  const {paid,remaining}=F.settlement(obligation,t.expenses);
  const status=remaining===0?'Оплачено':paid?'Частично оплачено':'Не оплачено';
  return status+' · '+money(obligation.amount)+' · Осталось '+money(remaining);
}
function upcoming(t){
  const now=new Date();
  const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  const next=entries=>[...entries].filter(x=>x.date>=today&&!x.done).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,3);
  const section=(title,entries)=>`<div><h3>${title}</h3>${entries.map(x=>`<p>${esc(x.date)} · ${esc(x.title)}</p>`).join('')||'<p class="muted">Пока ничего нет</p>'}</div>`;
  const payments=t.obligations.filter(x=>F.settlement(x,t.expenses).remaining>0).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')).slice(0,3);
  const items=t.lists.flatMap(x=>x.items);
  return `<div class="separator"></div><section class="card"><h2>Ближайшее</h2><div class="grid">
  ${section('События',next(t.events))}${section('Бронирования',next(t.bookings))}
  <div><h3>Предстоящие платежи</h3>${payments.map(x=>`<p>${esc(x.title)} · ${money(F.settlement(x,t.expenses).remaining)}</p>`).join('')||'<p class="muted">Открытых платежей нет</p>'}</div>
  <div><h3>Готовность к поездке</h3><p>${items.filter(x=>x.done).length} из ${items.length} пунктов выполнено</p></div></div></section>`;
}
function externalLink(url){
  if(!url||!/^https?:\/\//i.test(url))return '';
  return `<a class="external" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Открыть ссылку</a>`;
}
function moveEntry(entries,index,target){
  if(index<0||target<0||target>=entries.length)return;
  [entries[index],entries[target]]=[entries[target],entries[index]];
}
function itemDialog(kind,t,obj){const event=kind==='event',label=event?'Мероприятие':'Бронирование';dialog((obj?'Изменить: ':'Добавить: ')+label,field('Название','title',obj?.title||'','text','required maxlength="200"')+(!event?select('Тип','type',['Авиабилет','Поезд','Проживание','Ресторан','Мероприятие','Транспорт','Другое'].map(x=>[x,x]),obj?.type||'Другое'):'')+field('Дата','date',obj?.date||(event&&planDay!=='all'?planDay:''),'date')+field('Время начала','time',obj?.time||'','time')+(event?field('Время окончания','endTime',obj?.endTime||'','time'):'')+field('Адрес','address',obj?.address||'','text','maxlength="200"')+field('Ссылка','link',obj?.link||'','url','maxlength="1000"')+(!event?select('Статус оплаты','status',[['unpaid','Не оплачено'],['partial','Частично оплачено'],['paid','Оплачено']],obj?.status||'unpaid'):'')+select('Связанное обязательство','obligationId',[['','Без связи'],...t.obligations.map(o=>[o.id,o.title])],obj?.obligationId||'')+field('Новая плановая стоимость, ₽','cost','','text','inputmode=decimal')+textarea('Заметки','notes',obj?.notes||''),d=>{let x={id:obj?.id||M.id(),title:d.get('title').trim(),date:d.get('date'),time:d.get('time'),address:d.get('address').trim(),link:d.get('link').trim(),notes:d.get('notes').trim(),obligationId:d.get('obligationId')};if(!x.title)throw Error('Введите название');const cost=d.get('cost').trim();
if(cost){
  if(x.obligationId)throw Error('Выберите существующее обязательство или укажите новую стоимость.');
  const amount=F.parseMoney(cost);
  if(!amount)throw Error('Укажите стоимость больше нуля');
  x.obligationId=M.id();
  t.obligations.push({id:x.obligationId,title:x.title,category:event?'Мероприятия':'Бронирования',date:x.date,amount});
}
if(event){x.done=obj?.done||false;x.endTime=d.get('endTime');if(x.endTime&&(!x.time||x.endTime<=x.time))throw Error('Окончание должно быть позже начала.');}else{x.type=d.get('type');x.status=d.get('status')}let a=event?t.events:t.bookings;if(obj)Object.assign(obj,x);else a.push(x);save()})}
function exportBook(raw=JSON.stringify(book,null,2),name='svayb-trip-2-backup.json',type='application/json'){const a=document.createElement('a');let u=URL.createObjectURL(new Blob([raw],{type}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000)}
$('file').onchange = async event => {
  try {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 20000000) throw Error('Файл слишком большой');
    const raw = await file.text();
    const legacy = event.target.dataset.mode === 'legacy';
    const oldTrip = legacy ? S.importLegacy(raw) : null;
    const next = legacy ? structuredClone(book) : S.importBook(raw);
    if (oldTrip) {
      next.trips.push(oldTrip);
      next.active = oldTrip.id;
    }
    if (!confirm(legacy ? 'Добавить поездку из старой копии?' : 'Заменить все поездки содержимым резервной копии?')) return;
    await withWriteLock(() => {
      persist(next, !legacy);
      book = next;
      blocked = false;
      screen = 'trips';
    });
    notice('Копия восстановлена');
    render();
  } catch (error) { notice('Не удалось восстановить копию: ' + error.message); }
  finally { event.target.value = ''; }
};
window.addEventListener('storage', event => {
  if (event.key === S.KEY || event.key === null) notice('Данные изменились в другой вкладке. Обновите страницу перед редактированием.');
});
document.addEventListener('click',async e=>{let n=e.target.closest('[data-nav]');if(n){screen=n.dataset.nav;render();const h=app.querySelector('h1');h?.setAttribute('tabindex','-1');h?.focus();return}let b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action,id=b.dataset.id;
const action = () => {
const t=current(), before=structuredClone(book), previousScreen=screen;
try {
if(a==='new')tripDialog();else if(a==='open'){book.active=id;screen='overview';save();render()}else if(a==='edit-trip')tripDialog(t);else if(a==='duplicate'){let x=JSON.parse(JSON.stringify(book.trips.find(y=>y.id===id)));x.id=M.id();x.name=(x.name+' — копия').slice(0,100);book.trips.push(x);book.active=x.id;save();render()}else if(a==='archive'){let x=book.trips.find(y=>y.id===id);x.archived=!x.archived;save();render()}else if(a==='delete-trip'){if(confirm('Удалить путешествие и все его данные?')){book.trips=book.trips.filter(x=>x.id!==id);if(book.active===id)book.active=book.trips[0]?.id||null;save();render()}}else if(a==='go-plan'||a==='go-lists'){screen=a==='go-plan'?'plan':'lists';render()}else if(a==='pay')payDialog(t,t.obligations.find(x=>x.id===id));else if(a==='csv')exportBook(F.csv(financeReport(t)),'svayb-trip-finance.csv','text/csv;charset=utf-8');else if(a==='print')printReport(t);else if(a==='add-operation')operationDialog(t);else if(a==='edit-operation')operationDialog(t,[...t.obligations,...t.expenses].find(x=>x.id===id));else if(a==='delete-operation'){let o=t.obligations.find(x=>x.id===id);if(o&&(t.expenses.some(x=>x.obligationId===id)||t.events.some(x=>x.obligationId===id)||t.bookings.some(x=>x.obligationId===id))){notice('Сначала отвяжите связанные расходы, мероприятия и бронирования.');return}if(confirm('Удалить операцию?')){t.obligations=t.obligations.filter(x=>x.id!==id);t.expenses=t.expenses.filter(x=>x.id!==id);save();render()}}else if(a==='filter'){filter=id;render()}else if(a==='add-event'||a==='add-booking')itemDialog(a==='add-event'?'event':'booking',t);else if(a==='edit-event'||a==='edit-booking')itemDialog(a==='edit-event'?'event':'booking',t,(a==='edit-event'?t.events:t.bookings).find(x=>x.id===id));else if(a==='event-up'||a==='event-down'){const index=t.events.findIndex(x=>x.id===id),date=t.events[index].date,direction=a==='event-up'?-1:1;let other=index+direction;while(other>=0&&other<t.events.length&&t.events[other].date!==date)other+=direction;moveEntry(t.events,index,other);save();render()}else if(a==='toggle-event'){let x=t.events.find(x=>x.id===id);x.done=!x.done;save();render()}else if(a==='delete-event'||a==='delete-booking'){if(confirm('Удалить запись?')){let key=a==='delete-event'?'events':'bookings';t[key]=t[key].filter(x=>x.id!==id);save();render()}}else if(a==='list-template'||a==='duplicate-list'){
const [title,entries]=a==='list-template'?templates[Number(id)]:[t.lists.find(l=>l.id===id).title+' — копия',t.lists.find(l=>l.id===id).items.map(x=>x.title)];
t.lists.push({id:M.id(),title:title.slice(0,200),items:entries.map(title=>({id:M.id(),title,done:false}))});save();render()
}else if(a==='rename-list')renameEntry(t.lists.find(l=>l.id===id));else if(['rename-item','item-up','item-down'].includes(a)){
const list=t.lists.find(l=>l.items.some(x=>l.id+'|'+x.id===id));
const index=list.items.findIndex(x=>list.id+'|'+x.id===id);
if(a==='rename-item')renameEntry(list.items[index]);else{moveEntry(list.items,index,index+(a==='item-up'?-1:1));save();render()}
}else if(a==='add-list'){dialog('Новый список',field('Название','title','','text','required maxlength="200"'),d=>{let title=d.get('title').trim();if(!title)throw Error('Введите название');t.lists.push({id:M.id(),title,items:[]});save()})}else if(a==='add-item'){let list=t.lists.find(x=>x.id===id);dialog('Новый пункт',field('Название','title','','text','required maxlength="200"'),d=>{let title=d.get('title').trim();if(!title)throw Error('Введите название');list.items.push({id:M.id(),title,done:false});save()})}else if(a==='toggle-item'||a==='delete-item'){let l=t.lists.find(l=>l.items.some(x=>l.id+'|'+x.id===id)),x=l.items.find(x=>l.id+'|'+x.id===id);if(a==='toggle-item')x.done=!x.done;else if(confirm('Удалить пункт?'))l.items=l.items.filter(i=>i.id!==x.id);save();render()}else if(a==='delete-list'){if(confirm('Удалить список и все его пункты?')){t.lists=t.lists.filter(x=>x.id!==id);save();render()}}else if(a==='export')exportBook();else if(a==='export-damaged'&&expectedRaw!==null)exportBook(expectedRaw,'svayb-trip-2-recovery.json');else if(a==='import'||a==='import-legacy'){$('file').dataset.mode=a==='import-legacy'?'legacy':'restore';$('file').click()}else if(a==='migrate'){if(blocked)throw Error('Сначала восстановите данные из резервной копии');if(!confirm('Перенести поездку из бесплатной версии? Исходные данные сохранятся.'))return;let copy=S.legacy(localStorage);if(!copy||book.legacyImported)throw Error('Перенос недоступен');let next=JSON.parse(JSON.stringify(book));next.trips.push(copy);next.active=copy.id;next.legacyImported=true;persist(next);book=next;screen='overview';render();notice('Поездка перенесена. Прежняя копия сохранена.')}}catch(error){book=before;screen=previousScreen;render();notice(error.message||'Не удалось выполнить действие')}
};
const writes = ['open','duplicate','archive','delete-trip','delete-operation','event-up','event-down','toggle-event','delete-event','delete-booking','toggle-item','delete-item','delete-list','duplicate-list','list-template','item-up','item-down','migrate'];
try { if(writes.includes(a)) await withWriteLock(action); else action(); }
catch(error) { notice(error.message || 'Не удалось сохранить данные'); }
});
render();
})();
