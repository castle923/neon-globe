import {createGlobe} from './globe.js';
import {createAI} from './ai.js';
import {createEarth} from './earth.js';

const el = id => document.getElementById(id);
const clock = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const tick = () => { el('clock').textContent = clock.format(new Date()); };
tick();
setInterval(tick,1000);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const top = () => window.scrollTo({top:0,behavior:motion.matches?'instant':'smooth'});
let mode='ai', playbackFrame=0;
const globe = createGlobe(el('globe'), id => mode==='earth' ? earth.select(id) : chooseCity(id));
const rotation = el('rotate');
rotation.onchange = () => globe.setRotation(rotation.checked);
function syncRotation(){
  rotation.checked = !motion.matches;
  globe.setRotation(rotation.checked);
}
syncRotation();
motion.addEventListener('change',syncRotation);
const earth = createEarth(globe);
const ai = createAI(el('aiSide'),el('aiGrid'),{
  onAgent: chooseCity,
  onModel(name) {
    el('series').textContent = ['Neon','Hydrogen','Carbon'].includes(name) ? 'Gemini 4' : 'Model picker';
    el('model').textContent = name.toUpperCase();
    document.querySelector('.ai-rows b').textContent = name + ' · High';
    overview();
  },
  onPrompt(name) {
    pause();
    el('scenario').textContent = '/swarm · ' + name;
    setProgress(0);
    overview();
  }
});
const initialModel=document.querySelector('[data-model="Neon"]');
initialModel.classList.add('ai-selected');
initialModel.setAttribute('aria-pressed','true');
function chooseCity(id){
  const tokyo=id==='tokyo';
  ai.selectAgent(id);
  globe.focus(tokyo?35.6762:-33.8688,tokyo?139.6503:151.2093,id);
  el('subtitle').textContent = tokyo ? 'Tokyo · 35.68° N 139.65° E · remote agent' : 'Sydney · 33.87° S 151.21° E · remote agent';
  if(window.scrollY > 70) top();
}
function setProgress(n){
  const value=Math.max(0,Math.min(100,n));
  el('seek').value=value;
  el('seek').style.setProperty('--progress',value+'%');
  el('pct').textContent = value + '%';
  el('step').textContent = value===100?'검증 완료':value===0?'시작 대기':value<20?'작업 계획':value<72?'병렬 실행':'결과 검증';
  ai.update(value/100);
  if (value===100) pause();
}
function pause(){
  cancelAnimationFrame(playbackFrame);
  playbackFrame=0;
  el('play').innerHTML='<span aria-hidden="true">▶</span> '+(el('seek').value==='100'?'다시 재생':'시연 재생');
}
el('play').onclick=()=>{
  if(playbackFrame) return pause();
  if(el('seek').value==='100') setProgress(0);
  el('play').innerHTML='<span aria-hidden="true">Ⅱ</span> 일시 정지';
  let progress=Number(el('seek').value);
  let previous=performance.now();
  function playFrame(now){
    const next=Math.min(100,progress+Math.max(0,now-previous)/160);
    previous=now;
    if(Math.floor(next)!==Math.floor(progress)) setProgress(Math.floor(next));
    progress=next;
    if(progress<100) playbackFrame=requestAnimationFrame(playFrame);
  }
  playbackFrame=requestAnimationFrame(playFrame);
};
el('seek').oninput=()=>{pause();setProgress(+el('seek').value)};
setProgress(18);
function markTab(name){
  document.querySelectorAll('[data-tab]').forEach(b=>{
    if(b.dataset.tab===name)b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  });
}
function overview(){
  markTab('overview');
  document.querySelector('.ai-highlight')?.classList.remove('ai-highlight');
  top();
}
document.querySelectorAll('[data-tab]').forEach(button=>button.onclick=()=>{
  const tab=button.dataset.tab;
  if(tab==='overview')return overview();
  markTab(tab);
  ai.navigate(tab);
  document.querySelector('.ai-highlight .ai-card-title')?.focus({preventScroll:true});
});
function clearSelection(){
  if(mode==='ai'){
    ai.selectAgent('');
    el('subtitle').textContent='Agent teams · Mac · Windows · Linux';
  } else earth.clearSelection();
}
function switchMode(next){
  if(next===mode) return top();
  pause();
  mode=next;
  document.body.dataset.mode=next;
  const isAI=next==='ai';
  el('team').setAttribute('aria-pressed',isAI);
  el('seismic').setAttribute('aria-pressed',!isAI);
  el('brand').textContent=isAI?'AGY':'EARTH';
  el('brandText').textContent=isAI?'Antigravity · Agent Teams':'지구 분석 · 지진';
  globe.setMode(next);
  clearSelection();
  if(isAI){earth.leave();overview();}
  else {earth.open();top();}
}
el('team').onclick=()=>switchMode('ai');
el('seismic').onclick=()=>switchMode('earth');
el('home').onclick=()=>{globe.reset();clearSelection();};
el('plus').onclick=()=>globe.zoom(1.25);
el('minus').onclick=()=>globe.zoom(0.8);
el('about').onclick=el('credits').onclick=()=>el('help').showModal();
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
window.addEventListener('pagehide',event=>{
  pause();earth.leave();
  if(!event.persisted)globe.destroy();
});
window.addEventListener('pageshow',event=>{if(event.persisted&&mode==='earth')earth.open()});
