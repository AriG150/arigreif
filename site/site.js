/* Ari Greif portfolio v.11: nav, scroll reveals, password gate, encrypted media, prototype player. */
(function(){
  document.documentElement.classList.add('js');
  var nav=document.getElementById('navbar');
  if(nav){var f=function(){nav.classList.toggle('scrolled',window.scrollY>8)};f();window.addEventListener('scroll',f,{passive:true})}

  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var io='IntersectionObserver' in window&&!reduce?new IntersectionObserver(function(es){
    es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})
  },{rootMargin:'0px 0px -8% 0px',threshold:.08}):null;
  function watch(root){(root||document).querySelectorAll('.reveal').forEach(function(el){io?io.observe(el):el.classList.add('in')})}
  watch();

  /* play muted looping videos only while on screen */
  var vio='IntersectionObserver' in window?new IntersectionObserver(function(es){
    es.forEach(function(e){var v=e.target;if(!v.src)return;if(e.isIntersecting&&!reduce){var p=v.play();if(p&&p.catch)p.catch(function(){})}else v.pause()})
  },{threshold:.35}):null;

  var P=window.PAGE;if(!P)return;
  var enc=new TextEncoder(),dec=new TextDecoder();
  function b64(s){return Uint8Array.from(atob(s),function(c){return c.charCodeAt(0)})}
  var TYPES={webp:'image/webp',jpg:'image/jpeg',png:'image/png',mp4:'video/mp4'};
  var store={get:function(){try{return sessionStorage.getItem('pf-pw')}catch(e){return null}},set:function(v){try{sessionStorage.setItem('pf-pw',v)}catch(e){}}};
  var key=null,urls={};
  async function derive(pw){
    var base=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt:b64(P.salt),iterations:P.iter,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
  }
  function asset(name){
    if(!urls[name])urls[name]=fetch('assets/p/'+P.slug+'/'+name+'.bin').then(function(r){if(!r.ok)throw new Error(name);return r.arrayBuffer()})
      .then(function(buf){var iv=new Uint8Array(buf,0,12),ct=new Uint8Array(buf,12);return crypto.subtle.decrypt({name:'AES-GCM',iv:iv},key,ct)})
      .then(function(pt){return URL.createObjectURL(new Blob([pt],{type:TYPES[name.split('.').pop()]||'application/octet-stream'}))});
    return urls[name];
  }
  function hydrate(root){
    root.querySelectorAll('[data-asset]').forEach(function(el){
      asset(el.getAttribute('data-asset')).then(function(u){el.src=u;if(el.tagName==='VIDEO'){el.load();vio&&vio.observe(el)}})
    });
    root.querySelectorAll('.proto').forEach(proto);
  }
  async function open(pw){
    try{
      key=await derive(pw);
      var html=dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(P.iv)},key,b64(P.ct)));
      store.set(pw);
      var a=document.getElementById('article');a.innerHTML=html;a.hidden=false;document.getElementById('gate').hidden=true;
      hydrate(a);watch(a);return true;
    }catch(e){key=null;return false}
  }
  var form=document.getElementById('gate-form'),pwi=document.getElementById('gate-pw'),err=document.getElementById('gate-err');
  var saved=store.get();if(saved)open(saved);
  form.addEventListener('submit',async function(e){e.preventDefault();err.textContent='';
    var ok=await open(pwi.value.trim());
    if(!ok)err.textContent="That password didn't open it. Check for extra spaces, or email me for it."});

  /* clickable prototype: screens with % hotspots */
  function proto(el){
    var cfg=JSON.parse(el.getAttribute('data-proto')),flow=0,cur=null,step=1,idle=null;
    el.innerHTML='<div class="proto-bar"><div class="proto-tabs" role="group" aria-label="Flows"></div><div class="proto-ctl"><span class="proto-step"></span><button type="button" data-act="hint">Show clickable areas</button><button type="button" data-act="restart">Restart</button></div></div>'+
      '<div class="proto-stage"><img alt=""></div><p class="proto-hint" aria-live="polite"></p>';
    var tabs=el.querySelector('.proto-tabs'),stage=el.querySelector('.proto-stage'),img=stage.querySelector('img'),hint=el.querySelector('.proto-hint'),stepEl=el.querySelector('.proto-step');
    cfg.flows.forEach(function(f,i){var b=document.createElement('button');b.type='button';b.textContent=f.name;b.onclick=function(){flow=i;start()};tabs.appendChild(b)});
    if(cfg.flows.length<2)tabs.hidden=true;
    function flash(){el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash');setTimeout(function(){el.classList.remove('flash')},2300)}
    function arm(){clearTimeout(idle);idle=setTimeout(flash,4000)}
    function show(id){
      var f=cfg.flows[flow],s=f.screens[id];cur=id;
      img.classList.add('swap');
      asset(id+'.webp').then(function(u){img.src=u;img.alt=s.alt||'';img.onload=function(){img.classList.remove('swap')}});
      stage.querySelectorAll('.hot').forEach(function(h){h.remove()});
      (s.spots||[]).forEach(function(sp){
        var b=document.createElement('button');b.type='button';b.className='hot';b.setAttribute('aria-label',sp[5]||'Next');
        b.style.cssText='left:'+sp[0]+'%;top:'+sp[1]+'%;width:'+sp[2]+'%;height:'+sp[3]+'%';
        b.onclick=function(ev){ev.stopPropagation();step=sp[4]===f.start?1:step+1;show(sp[4])};stage.appendChild(b)});
      hint.innerHTML=s.hint||'';stepEl.textContent='Step '+step;arm();
    }
    function start(){step=1;tabs.querySelectorAll('button').forEach(function(b,i){b.setAttribute('aria-pressed',i===flow)});show(cfg.flows[flow].start)}
    stage.addEventListener('click',flash);
    el.querySelector('[data-act=restart]').onclick=start;
    el.querySelector('[data-act=hint]').onclick=flash;
    start();
  }
})();
