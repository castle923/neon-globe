import snapshot from './assets/quakes.json';
import {fetchQuakes, filterEvents, regions, summarize} from './quakes.js';
const el = id => document.getElementById(id);
const text = (id,value) => {el(id).textContent=value};
const date = ms => new Date(ms+9*3600000).toISOString().slice(0,16).replace('T',' ');
const size = event => 'M '+Number(event.mag).toFixed(2).replace(/(\.\d)0$/,'$1');
const coord = (v,positive,negative) => `${Math.abs(v).toFixed(2)}°${v>=0?positive:negative}`;
const pageSize = 10;
const num = n => n.toLocaleString('ko-KR');
const amount = km => km===null?'—':km.toFixed(1)+' km';
function node(tag,content,cls){
  const n=document.createElement(tag);
  if(content!=null)n.textContent=content;
  if(cls)n.className=cls;
  return n;
}
function bars(id,labels,values){
  const peak=Math.max(1,...values);
  el(id).replaceChildren(...labels.map((label,i)=>{
    const row=node('div',null,'bar-row'),track=node('div'),fill=node('i');
    fill.style.width=100*values[i]/peak+'%';
    track.append(fill);
    row.append(node('span',label),track,node('b',num(values[i])));
    return row;
  }));
}

export function createEarth(globe){
  let data=snapshot,days=7,events=[],ordered=[],page=0,selected=null,controller,hasLoaded=false;
  const search=el('search'),magnitude=el('magnitude'),region=el('region');
  for(const [key,name] of Object.entries(regions))region.add(new Option(name.split(' 경계')[0],key));
  const periodLabel=()=> days===1?'24시간':days+'일';
  function source(status){
    text('source',`${status} · ${date(data.generated)} KST 기준`);
  }
  function describe(event){
    const panel=el('selected');
    panel.replaceChildren();
    selected=event;
    if(!event){
      panel.append(node('strong',events.length?num(events.length)+'건 표시 중':'조건에 맞는 지진이 없습니다'));
      panel.append(node('p',events.length?'지구본의 점이나 목록을 선택하면 위치와 깊이가 표시됩니다.':'기간이나 지역, 최소 규모를 바꿔 보세요.'));
    }else{
      const link=node('a','USGS 원문 ↗');
      link.href=event.url;link.target='_blank';link.rel='noreferrer';
      panel.append(node('b',size(event)),node('strong',event.place),
        node('p',`${date(event.time)} KST · 깊이 ${amount(event.depth)}`),
        node('span',`${coord(event.lat,'N','S')}  ${coord(event.lon,'E','W')}`),link);
    }
    document.querySelectorAll('[data-event]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.event===event?.id));
  }
  function select(id,scroll=false){
    const event=events.find(q=>q.id===id);
    if(!event)return;
    globe.focus(event.lat,event.lon,id);
    describe(event);
    if(scroll)window.scrollTo({top:0,behavior:'instant'});
  }
  function entry(event,compact){
    const button=node('button',null,compact?'quake':'row');
    button.title=event.place;
    button.dataset.event=event.id;
    button.setAttribute('aria-pressed',selected?.id===event.id);
    button.append(node('b',size(event)),node('span',event.place));
    if(!compact)button.append(node('span',amount(event.depth)),node('span',date(event.time).slice(5)));
    button.onclick=()=>select(event.id,true);
    return button;
  }
  function showRows(){
    const pages=Math.ceil(ordered.length/pageSize);
    const rows=ordered.slice(page*pageSize,(page+1)*pageSize);
    el('rows').replaceChildren(...rows.map(q=>entry(q,false)));
    if(!rows.length)el('rows').append(node('p','조건과 일치하는 기록이 없습니다.','nothing'));
    text('page',pages?`${page+1} / ${pages}`:'0 / 0');
    el('prev').disabled=page===0;
    el('next').disabled=page+1>=pages;
  }
  function sort(){
    const key=el('order').value;
    ordered=[...events].sort((a,b)=>b[key]-a[key]);
    page=0;
    showRows();
  }
  function plot(){
    const bins=days===1?24:days;
    const step=days*86400000/bins,start=data.generated-step*bins;
    const times=Array(bins).fill(0),depths=[0,0,0],mags=[0,0,0,0,0];
    for(const {time,mag,depth} of events){
      times[Math.min(bins-1,Math.floor((time-start)/step))]++;
      depths[depth<70?0:depth<300?1:2]++;
      mags[mag<3?0:mag<4?1:mag<5?2:mag<6?3:4]++;
    }
    bars('distribution',['2.5 – <3','3 – <4','4 – <5','5 – <6','6 이상'],mags);
    bars('depthBars',['70 km 미만','70 – <300 km','300 km 이상'],depths);
    text('timeTitle',days===1?'시간별 발생 건수 · KST':'24시간 단위 발생 건수 · KST');
    const peak=Math.max(1,...times);
    el('trend').replaceChildren(...times.map((n,i)=>{
      const bar=node('div');
      bar.style.height=100*n/peak+'%';
      bar.title=`${date(start+i*step)} ~ ${date(start+(i+1)*step)} · ${num(n)}건`;
      bar.setAttribute('role','img');bar.setAttribute('aria-label',bar.title);
      if(bins<=7||n===peak)bar.append(node('span',num(n)));
      return bar;
    }));
    el('ticks').replaceChildren(node('span',date(start).slice(5)),node('span',date(data.generated).slice(5)));
  }
  function render(keep=false){
    const f={days,minMag:+magnitude.value,region:region.value,query:search.value};
    events=filterEvents(data,f);
    const {count,max,avgDepth}=summarize(events);
    text('periodLabel',region.selectedOptions[0].text+' 지진');
    text('bounds',`${periodLabel()} · M ${f.minMag.toFixed(1)} 이상`);
    region.title=regions[f.region];
    text('regionInfo',region.title.includes('(')?region.title.split('(')[1].replace(')',''):'');
    text('count',num(count));text('largest',max?size(max):'—');text('depth',amount(avgDepth));
    text('matches',num(count)+'건');
    el('period').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.days)===days));
    const strongest=[...events].sort((a,b)=>b.mag-a.mag).slice(0,3);
    el('strongest').replaceChildren(...strongest.map(q=>entry(q,true)));
    if(!count)el('strongest').append(node('p','조건에 맞는 기록이 없습니다.','nothing'));
    const prior=keep&&events.find(q=>q.id===selected?.id);
    globe.setEvents(events);
    if(prior){globe.focus(prior.lat,prior.lon,prior.id);describe(prior);}
    else {
      describe(null);
      if(max&&(f.region!=='all'||f.query.trim()))select(max.id);
    }
    plot();
    sort();
  }
  async function refresh(){
    if(controller)return;
    const active=new AbortController();
    controller=active;
    el('refresh').disabled=true;
    const stop=setTimeout(()=>active.abort(),12000);
    source('조회 중');
    try{
      const latest=await fetchQuakes(active.signal);
      if(controller!==active)return;
      if(latest.generated<data.generated)throw Error('Older feed');
      data=latest;
      hasLoaded=true;
      source('USGS 조회본');
      render(true);
    }catch{
      if(controller===active)source(hasLoaded?'갱신 실패 · 이전 조회본':'갱신 실패 · 저장본');
    }finally{
      clearTimeout(stop);
      if(controller===active){controller=null;el('refresh').disabled=false;}
    }
  }
  function leave(){
    controller?.abort();controller=null;
    el('refresh').disabled=false;
    globe.setEvents([]);
  }
  el('period').onclick=e=>{
    if(e.target.dataset.days){days=+e.target.dataset.days;render();window.scrollTo(0,0);}
  };
  el('resetFilters').onclick=()=>{
    days=7;magnitude.value='4';region.value='all';search.value='';el('order').value='time';render();
  };
  region.onchange=magnitude.onchange=search.oninput=()=>render();
  el('refresh').onclick=refresh;
  el('order').onchange=sort;
  el('prev').onclick=()=>{page--;showRows()};
  el('next').onclick=()=>{page++;showRows()};
  return {select,clearSelection:()=>describe(null),leave,open(){render();refresh()}};
}
