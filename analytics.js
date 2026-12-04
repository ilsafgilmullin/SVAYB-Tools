'use strict';
(function () {
  const ID = 114868810;
  const KEY = 'svayb-analytics-consent-v2';
  const VALID_FOR = 180 * 24 * 60 * 60 * 1000;
  const allow = document.getElementById('analytics-allow');
  const deny = document.getElementById('analytics-deny');
  const status = document.getElementById('analytics-status');
  const settings = document.getElementById('analytics-settings');
  if (!allow || !deny || !status || !settings) return;
  let loaded = false;
  function read() {
    try {
      const item = JSON.parse(localStorage.getItem(KEY));
      if (item && ['yes','no'].includes(item.choice) && Number.isFinite(item.expiresAt) && item.expiresAt > Date.now()) return item.choice;
    } catch (_) {}
    return null;
  }
  function write(choice) {
    try { localStorage.setItem(KEY, JSON.stringify({choice,expiresAt:Date.now()+VALID_FOR})); return read()===choice; } catch (_) { return false; }
  }
  function show(choice) {
    allow.setAttribute('aria-pressed', String(choice==='yes'));
    deny.setAttribute('aria-pressed', String(choice==='no'));
    status.textContent=choice==='yes'?'Статистика разрешена.':choice==='no'?'Статистика отключена.':'Выберите удобный вариант.';
  }
  function stop() {
    if (loaded) {
      try { window.ym(ID,'destruct'); } catch (_) {}
      location.reload();
    }
  }
  function start() {
    if (loaded || read()!=='yes' || location.hostname!=='svayb-tools.sourcecraft.site') return;
    loaded=true;
    window.ym=window.ym||function(){(window.ym.a=window.ym.a||[]).push(arguments);};
    window.ym.l=Date.now();
    const script=document.createElement('script');
    script.async=true;
    script.src='https://mc.yandex.ru/metrika/tag.js';
    script.onerror=function(){status.textContent='Статистика недоступна.';};
    window.ym(ID,'init',{webvisor:false,clickmap:false,trackLinks:false,accurateTrackBounce:false,ecommerce:false,sendTitle:false,disableYtm:true,defer:false});
    document.head.appendChild(script);
  }
  allow.addEventListener('click',function(){
    if(!write('yes')){status.textContent='Не удалось сохранить выбор. Статистика не включена.';return;}
    show('yes');settings.open=false;start();
  });
  deny.addEventListener('click',function(){
    if(!write('no')){
      try{localStorage.removeItem(KEY);}catch(_){}
      status.textContent='Не удалось сохранить отказ. Если статистика включена, закройте вкладку.';
      if(loaded){try{window.ym(ID,'destruct');}catch(_){}}
      return;
    }
    show('no');settings.open=false;stop();
  });
  const choice=read();
  show(choice);
  settings.open=choice===null;
  if(choice==='yes')start();
  window.addEventListener('storage',function(event){
    if(event.key!==KEY&&event.key!==null)return;
    const value=read();show(value);
    if(value!=='yes'){stop();settings.open=value===null;}else{settings.open=false;start();}
  });
  document.querySelectorAll('a[href="./trip/"]').forEach(function(link){
    link.addEventListener('click',function(event){
      if(!loaded||read()!=='yes'||typeof window.ym!=='function')return;
      if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0){
        window.ym(ID,'reachGoal','open_trip');return;
      }
      event.preventDefault();
      let done=false;
      const go=function(){if(!done){done=true;location.assign(link.href);}};
      try{window.ym(ID,'reachGoal','open_trip',undefined,go);}catch(_){go();}
      setTimeout(go,350);
    });
  });
})();
