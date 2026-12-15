// Shared visitor dashboard: one data source per view, explicit snapshot/live state.
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n;};
const fmt=n=>n==null?'—':Number(n).toLocaleString('ko-KR');
export const kst=(d=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(d);
const add=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const monday=d=>add(d,-((new Date(d+'T00:00:00Z').getUTCDay()+6)%7));
const monthAt=(d,n)=>{const [y,m]=d.split('-').map(Number);return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,10);};
const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'');
let snapshot=null,live=null,liveState='checking',liveError='',pending=null,mode='day',offset=0,summaryMode='day',summaryOffset=0;
const labelTime=d=>new Date(d).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});
const sum=(days,a,b)=>days.filter(r=>r.date>=a&&r.date<=b).reduce((s,r)=>s+Number(r.views),0);
const aggregate=(rows,key)=>{const m=new Map();for(const r of rows){const k=r[key]||'기타';m.set(k,(m.get(k)||0)+1);}return [...m].sort((a,b)=>b[1]-a[1]);};
const dateRows=rows=>aggregate(rows,'date').filter(([d])=>valid(d)).map(([date,views])=>({date,views})).sort((a,b)=>a.date.localeCompare(b.date));
export function setLiveVisits(rows,state,error=''){
  liveState=state;liveError=error;
  live=state==='loaded'?{rows,days:dateRows(rows),asOf:new Date().toISOString(),metric:'daily_browser_visits'}:null;
  refreshAnalytics();
}
export async function loadSnapshot(force=false){
  if(pending)return pending;
  if(snapshot&&!force){refreshAnalytics();return;}
  pending=(async()=>{try{
    const r=await fetch('../data/visitor-stats.json?ts='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);
    const d=await r.json();if(!d.asOf||d.connected===false||!Array.isArray(d.days)||!['daily_browser_visits','page_views_not_unique_visitors'].includes(d.metric))throw Error('invalid');
    snapshot={...d,days:d.days.filter(x=>valid(x.date)&&Number.isFinite(Number(x.views))).sort((a,b)=>a.date.localeCompare(b.date))};
  }catch(e){snapshot=null;}finally{pending=null;refreshAnalytics();}})();return pending;
}
function info(){return live||snapshot;}
function unit(d){return d.metric==='daily_browser_visits'?'방문':'페이지 조회';}
function state(d){return live?'Firebase 실시간 조회 · '+labelTime(d.asOf):'저장된 집계 · '+labelTime(d.asOf)+' · '+(liveState==='error'?'실시간 조회 오류 ('+liveError+')':liveState==='signed-out'?'운영 계정 연결 시 실시간 표시':'실시간 연결 확인 필요');}
function countRange(d,a,b){
  const end=kst(new Date(d.asOf)),first=d.days[0]?.date;
  if(live&&!first)return a===end&&b===end?0:null;
  if(!first||a>end||b<first)return null;
  return sum(d.days,a,b>end?end:b);
}
function card(label,value,sub){const n=el('div',null,'visit-stat');n.append(el('span',label),el('strong',fmt(value)),el('small',sub));return n;}
function metrics(d){
  const t=kst(),m=monday(t),month=t.slice(0,7)+'-01',grid=el('div',null,'visit-metrics');
  grid.append(card('오늘 '+unit(d),countRange(d,t,t),t),card('이번 주 '+unit(d),countRange(d,m,t),m+' ~ '+t),card('이번 달 '+unit(d),countRange(d,month,t),month+' ~ '+t));
  return grid;
}
function table(headers,rows){const wrap=el('div',null,'visit-table-wrap');if(!rows.length){wrap.append(el('p','조회된 기록이 없습니다.','note'));return wrap;}
  const t=el('table'),h=el('thead'),tr=el('tr');headers.forEach(x=>{const th=el('th',x);th.scope='col';tr.append(th);});h.append(tr);t.append(h);const b=el('tbody');rows.forEach(r=>{const tr=el('tr');r.forEach(x=>tr.append(el('td',x)));b.append(tr);});t.append(b);wrap.append(t);return wrap;}
function panel(title,body){const p=el('section',null,'panel'),h=el('div',null,'panel-header');h.append(el('h2',title));p.append(h,body);return p;}
function periods(d,viewMode=mode,viewOffset=offset,dailyCount=30){
  const today=kst(),end=kst(new Date(d.asOf)),rows=[];
  for(let i=(viewMode==='day'?dailyCount-1:11);i>=0;i--){
    let a,b;
    if(viewMode==='day'){a=add(today,-viewOffset*dailyCount-i);b=a;}
    else if(viewMode==='week'){a=add(monday(today),-7*(viewOffset*12+i));b=add(a,6);}
    else{a=monthAt(today,-viewOffset*12-i);b=add(monthAt(a,1),-1);}
    if(a>today)continue;
    if(b>today)b=today;
    rows.push({a,b,label:viewMode==='month'?a.slice(0,7):viewMode==='week'?a.slice(5)+' ~ '+b.slice(5):a.slice(5),value:countRange(d,a,b)});
  }
  return rows;
}
function chart(rows){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const W=1000,H=260,L=44,R=15,T=30,B=40,plot=H-T-B,step=(W-L-R)/rows.length,max=Math.max(1,...rows.map(r=>r.value||0)),top=Math.ceil(max/4)*4;
  svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','기간별 방문 추이');svg.classList.add('visit-chart');
  const draw=(tag,attrs,txt)=>{const n=document.createElementNS(svg.namespaceURI,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(txt!=null)n.textContent=txt;svg.append(n);return n;};
  for(let i=0;i<=4;i++){const y=T+plot*i/4;draw('line',{x1:L,x2:W-R,y1:y,y2:y,stroke:'#e6ebf2'});draw('text',{x:L-8,y:y+4,'text-anchor':'end',fill:'#65748a','font-size':12},fmt(top*(4-i)/4));}
  rows.forEach((r,i)=>{
    const x=L+i*step+step/2,v=r.value,y=T+plot;
    if(v!=null){
      const h=v/top*plot;
      const bar=draw('rect',{x:x-Math.min(step*.33,23),y:y-Math.max(h,2),width:Math.min(step*.66,46),height:Math.max(h,2),rx:4,fill:'#2677ea'});
      const title=document.createElementNS(svg.namespaceURI,'title');title.textContent=r.a+' ~ '+r.b+': '+fmt(v)+'건';bar.append(title);
      if(rows.length<=14)draw('text',{x,y:Math.max(15,y-h-7),'text-anchor':'middle',fill:'#23344c','font-size':13,'font-weight':650},fmt(v));
    }else if(rows.length<=14)draw('text',{x,y:y-8,'text-anchor':'middle',fill:'#9aa7b7','font-size':13},'—');
    if(rows.length<=14||i%5===0||i===rows.length-1)draw('text',{x,y:H-13,'text-anchor':'middle',fill:'#65748a','font-size':13},r.label.split(' ~ ')[0]);
  });
  return svg;
}
function sourceName(s){return s==='direct'?'직접 방문':s;}
function pathName(s){return s==='/'?'홈':s;}
function deviceName(s){return ({desktop:'PC',mobile:'모바일',tablet:'태블릿'})[s]||s;}
function detail(host,d){
  const rows=periods(d),a=rows[0].a,b=rows.at(-1).b;
  const controls=el('div',null,'visit-controls'),tabs=el('div',null,'visit-tabs');
  for(const [v,label] of [['day','일별'],['week','주별'],['month','월별']]){const btn=el('button',label,'button small');btn.type='button';btn.setAttribute('aria-pressed',String(mode===v));btn.onclick=()=>{mode=v;offset=0;refreshAnalytics();};tabs.append(btn);}
  const range=el('div',null,'visit-range');for(const [label,delta] of [['이전',1],['다음',-1]]){const btn=el('button',label,'button small');btn.type='button';btn.disabled=delta<0&&offset===0;btn.onclick=()=>{offset=Math.max(0,offset+delta);refreshAnalytics();};range.append(btn);}range.prepend(el('strong',a+' ~ '+b));controls.append(tabs,range);
  const head=el('div',null,'visit-status');head.append(el('span',state(d)),el('a','연결 확인','text-button'));head.lastChild.href='#settings';
  const content=el('div',null,'panel-body');content.append(controls,chart(rows),el('p','기간 내 합계 '+fmt(countRange(d,a,b))+'건 · 기록 범위 '+(d.days[0]?.date||'없음')+' ~ '+kst(new Date(d.asOf))+' · 수집 범위 밖은 — 표시','note'),table(['기간',unit(d)],rows.slice().reverse().map(r=>[r.a+(r.a===r.b?'':' ~ '+r.b),fmt(r.value)])));
  const grid=el('div',null,'visit-layout section-gap');
  const selected=live?live.rows.filter(r=>r.date>=a&&r.date<=b):null;
  const dimension=(title,key,fallback,label)=>{const list=selected?aggregate(selected,key):((d[fallback]||[]).map(r=>[r[key],r.views]));const body=el('div');body.append(table([title,unit(d)],list.slice(0,25).map(([k,v])=>[label(k||'기타'),fmt(v)])));return panel(title,body);};
  grid.append(dimension('유입 경로','source','sources',sourceName),dimension('첫 방문 페이지','path','pages',pathName),dimension('접속 기기','device','devices',deviceName));
  host.replaceChildren(head,metrics(d),panel('방문 추이',content),el('p',live?'아래 분석은 선택 기간 기준입니다.':'아래 분석은 저장된 전체 집계 기준이며 기간 선택과 연동되지 않습니다.','note'),grid,el('p','KST 기준 · 브라우저당 하루 1회 방문을 기록합니다. 같은 브라우저의 다른 날짜 방문은 각각 집계되며, 페이지별 수치는 첫 방문 페이지입니다. 수집 시작 이전 데이터는 복원할 수 없습니다.','note'));
}
function summary(host,d){
  const rows=periods(d,summaryMode,summaryOffset,14),a=rows[0].a,b=rows.at(-1).b;
  const controls=el('div',null,'visit-controls summary-visit-controls'),tabs=el('div',null,'visit-tabs');
  for(const [v,label] of [['day','일별'],['week','주별'],['month','월별']]){
    const btn=el('button',label,'button small');btn.type='button';btn.setAttribute('aria-pressed',String(summaryMode===v));
    btn.onclick=()=>{summaryMode=v;summaryOffset=0;refreshAnalytics();};tabs.append(btn);
  }
  const range=el('div',null,'visit-range');range.append(el('strong',a+' ~ '+b));
  for(const [label,delta] of [['이전',1],['다음',-1]]){
    const btn=el('button',label,'button small');btn.type='button';btn.disabled=delta<0&&summaryOffset===0;
    btn.onclick=()=>{summaryOffset=Math.max(0,summaryOffset+delta);refreshAnalytics();};range.append(btn);
  }
  const heading=el('div',null,'summary-chart-heading');
  heading.append(el('strong',summaryMode==='day'?'일별 방문 추이':summaryMode==='week'?'주별 방문 추이':'월별 방문 추이'),el('span','선택 기간 '+fmt(countRange(d,a,b))+'건'));
  const wrap=el('div',null,'summary-chart-scroll');wrap.append(chart(rows));
  const section=el('section',null,'summary-chart-section');
  controls.append(tabs,range);section.append(heading,controls,wrap,el('p','— 미수집 기간 · 현재 기간은 최근 집계 시각까지의 기록','note'));
  host.replaceChildren(metrics(d),section,el('p',state(d),'note'));
  const target=document.querySelector('.metrics .metric strong');if(target){target.textContent=fmt(countRange(d,kst(),kst()));target.parentElement.querySelector('.label').textContent='오늘 '+unit(d);}
}
export function refreshAnalytics(){
  const d=info();for(const [id,render] of [['adminVisitorSummary',summary],['adminVisitorDetail',detail]]){
    const host=document.getElementById(id);if(!host)continue;
    if(d)render(host,d);else host.replaceChildren(el('p',pending?'방문 데이터를 불러오는 중입니다.':'방문 데이터를 확인할 수 없습니다. 연결 및 백업에서 상태를 확인해 주세요.','note'));
  }
}
