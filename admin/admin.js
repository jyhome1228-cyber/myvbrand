const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const REPOSITORY = 'jyhome1228-cyber/myvbrand';
const API = 'https://api.github.com/repos/' + REPOSITORY;
const STORAGE = 'myv-admin-workspace-v1';
const REVIEWS = [
  ['hero', 'P1', '입점제안 첫 화면 이미지', '이미지 크기·텍스트 겹침·아래 잘림과 남아 있는 손 배경을 정리합니다.', '수정 필요'],
  ['news', 'P1', '뉴스 본문·대표 이미지 보완', '본문 없는 기존 8건을 원문과 대조하고, 추가 소식의 제목·날짜·이미지를 확인합니다.', '수정 필요'],
  ['vpoint', 'P1', 'V.Point 안내와 운영 기준', '멘토·브이슈머 용어와 적립률 설명을 검토하고 지급·소멸·취소 기준을 회사 측에서 확정합니다.', '자료 필요'],
  ['navigation', 'P1', '메뉴 연결과 V.Point 노출', 'WITH US 직접 이동 방식, V.Point 상단 노출, 모바일 하위 메뉴 설명을 정리합니다.', '수정 필요'],
  ['inquiry', 'P1', '문의 수신·접수 관리 연결', '실제 메일 수신을 확인하고 인증이 적용된 문의 저장·조회 환경을 연결합니다.', '확인 필요'],
  ['privacy', 'P1', '개인정보 문구 확정', '현재 임시 문안을 실제 수집 항목·보관 기간·처리 서비스 기준으로 확정합니다.', '자료 필요'],
  ['message', 'P2', '메인 메시지와 가치 전달', '메인 제목을 가치소비·상생 중심으로 보강하고 모바일 첫 화면의 정보량을 점검합니다.', '수정 필요'],
  ['translation', 'P2', '영문 콘텐츠 마무리', '뉴스 본문 번역과 버튼·용어를 통일하고 영문 페이지를 검수합니다.', '수정 필요'],
  ['shop-return', 'P2', '쇼핑몰에서 브랜드 사이트로 돌아오기', '쇼핑몰 운영 화면에 브랜드 홈페이지 복귀 링크가 있는지 확인하고 연결 위치를 결정합니다.', '확인 필요'],
  ['calculator', 'P2', '계산 결과 이후 신청 동선 검토', '계산 결과 바로 아래 신청 버튼과 메인 간단 계산기 추가 여부를 검토합니다. AI 참고안의 추가 제안으로 범위 확정이 필요합니다.', '확인 필요'],
  ['mobile', 'P2', '모바일 전체 검수', '메뉴·이미지·계산기·버튼·줄바꿈을 실제 모바일 화면에서 점검합니다.', '확인 필요'],
  ['proof', 'P2', '브랜드·상품·성과 자료', '실제 입점 로고·제품·브이슈머 사례·검증된 성과 수치를 수급합니다. 따뜻한 포인트 색상은 방향 확정 후 반영합니다.', '자료 필요'],
  ['seo', 'P2', '검색·공유 미리보기·분석', '페이지별 검색 정보·공유 이미지·canonical·404 화면과 방문 분석 연결 범위를 확정합니다.', '수정 필요'],
  ['admin', 'P1', '관리자 운영 연결', '뉴스 게시, 문의 접수, 방문자 집계 기능의 정상 작동을 확인합니다.', '확인 필요']
];
const VIEWS = {
  overview: ['대시보드','운영 대시보드',''],
  news: ['뉴스 관리','뉴스 관리',''],
  inquiries: ['문의 관리','문의 관리',''],
  review: ['수정 체크리스트','수정 체크리스트',''],
  settings: ['연결 및 백업','연결 및 백업','']
};
let posts = [], base = [], changed = new Set(), trash = [], review = {}, activity = [], connected = null;
let view = 'overview', search = '', filter = 'all', category = 'ALL', page = 1, language = 'ko', pendingConfirm;
let operatorReady = false;
document.addEventListener('myv:admin-access', e=>{const ready=e.detail?.ready===true;if(operatorReady===ready)return;operatorReady=ready;if(!ready){connected=null;$('#githubToken').value='';for(const id of ['connectionDialog','publishDialog','editorDialog']){const d=$('#'+id);if(d?.open)d.close();}}render();});
let loaded = false, busy = false, editorDirty = false, editingOriginal = null, toastTimer;
const clone = value => JSON.parse(JSON.stringify(value));
const normalized = value => JSON.stringify(value);
const sorted = values => [...values].sort((a, b) => b.date.localeCompare(a.date));
const isMissing = post => !String(post.body || '').trim() && post.type !== 'external';
const needsBody = post => !String(post.body || '').trim();
function node(tag, text, className) { const n = document.createElement(tag); if (text != null) n.textContent = text; if (className) n.className = className; return n; }
function button(text, action, className = 'button') { const n = node('button', text, className); n.type = 'button'; n.addEventListener('click', action); return n; }
function tag(text, style = '') { return node('span', text, 'tag ' + style); }
function dateLabel(value) { return new Date(value).toLocaleString('ko-KR', {timeZone:'Asia/Seoul', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit'}); }
function toast(message) { $('#toast').textContent = message; $('#toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').hidden = true, 5000); }
function save() {
  try { localStorage.setItem(STORAGE, JSON.stringify({version:1, base, posts, changed:[...changed], trash, review, activity})); $('#saveStatus').textContent = '저장 · ' + dateLabel(Date.now()); return true; }
  catch { toast('저장 공간이 부족합니다. 백업 파일을 내려받아 주세요.'); return false; }
}
function log(message) { activity.unshift({message, at:Date.now()}); activity = activity.slice(0, 30); }
function webUrl(value) { if (!value) return ''; try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password ? u.href : ''; } catch { return ''; } }
function validateData(data) {
  if (!Array.isArray(data) || data.length > 2000) throw Error('뉴스 배열 형식의 JSON 파일을 선택해 주세요.');
  const ids = new Set();
  for (const item of data) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(item.id) || ids.has(item.id)) throw Error('뉴스 ID가 잘못되었거나 중복되었습니다.');
    if (typeof item.title !== 'string' || typeof item.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.date) || !['MYV','PARTNER','GLOBAL'].includes(item.category)) throw Error('제목·게시일·분류를 확인해 주세요.');
    for (const key of ['body','summary','titleEn','bodyEn','summaryEn','thumbnail','originalUrl','url']) if (item[key] != null && typeof item[key] !== 'string') throw Error('본문과 링크는 텍스트여야 합니다.');
    ids.add(item.id);
  }
  return data;
}
function panel(title, description, content, action) {
  const p = node('section', null, 'panel'); const head = node('div', null, 'panel-header'); const copy = node('div'); copy.append(node('h2', title)); if (description) copy.append(node('p', description)); head.append(copy); if (action) head.append(action); p.append(head, content); return p;
}
function navigate(target, nextFilter) { if (nextFilter) { filter = nextFilter; search = ''; category = 'ALL'; page = 1; } if (location.hash === '#' + target) { view = target; render(); } else location.hash = target; }
function confirmAction(title, message, action) { $('#confirmTitle').textContent = title; $('#confirmMessage').textContent = message; pendingConfirm = action; $('#confirmDialog').showModal(); }
function showConnection() { if(!operatorReady){toast('운영 계정 연결이 필요합니다.');return;} $('#connectionError').textContent = ''; $('#githubToken').value = ''; $('#connectionDialog').showModal(); }
function render() {
  const params = VIEWS[view]; $('#crumb').textContent = params[0]; $('#pageTitle').textContent = params[1]; $('#pageDescription').textContent = params[2]; $('#pageDescription').hidden = !params[2];
  $$('.sidebar [data-view]').forEach(a => { a.classList.toggle('active', a.dataset.view === view); if (a.dataset.view === view) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  $('#newsNavCount').textContent = posts.length; $('#sidebarStatus').textContent = connected ? '게시 준비됨' : ''; $('#modeBadge').textContent = changed.size ? '미반영 변경 ' + changed.size + '건' : '사이트 미반영 변경 없음'; $('#connectionButton').textContent = connected ? '게시 설정' : '게시 연결';
  $('#pageActions').replaceChildren(); $('#viewContent').replaceChildren();
  if (!loaded) return;
  if (view === 'overview') renderOverview();
  if (view === 'news') renderNews();
  if (view === 'inquiries') renderInquiries();
  if (view === 'review') { view='overview';location.hash='overview';return; }
  if (view === 'settings') renderSettings();
  queueMicrotask(() => window.MYVFirebaseAdmin?.mount(view));
}

// Display only actual, dated page-view aggregates generated by the analytics pipeline.
// The JSON is not a person-level visitor count, and contains no personal identifiers.
async function renderVisitorSummary(host,target) {
  try {
    const response=await fetch('../data/visitor-stats.json?v='+Date.now(),{cache:'no-store'});
    if(!response.ok)throw Error('fetch');
    const d=await response.json();
    if(!d.asOf || !d.today || d.connected===false || !['daily_browser_visits','page_views_not_unique_visitors'].includes(d.metric))throw Error('data');
    const fmt=v=>v!=null&&Number.isFinite(Number(v))?Number(v).toLocaleString('ko-KR'):'—';
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
    const daily=Array.isArray(d.days)?d.days:[];
    const previous=new Date(Date.now()-86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
    const actual=daily.find(x=>x.date===today)||(d.today.date===today?d.today:null);
    const unit=d.metric==='daily_browser_visits'?'방문':'페이지 조회';
    if(!host.isConnected || host.dataset.live==='true')return;
    target.textContent=fmt(actual?.views);
    target.parentElement.querySelector('.label').textContent='오늘 '+unit;
    const grid=node('div',null,'visitor-mini-grid');
    for(const [v,l] of [[(daily.find(x=>x.date===previous)|| (d.yesterday?.date===previous?d.yesterday:null))?.views,'전일 '+unit],[d.week,'집계 주간 '+unit],[d.month,'집계 월간 '+unit]]){
      const c=node('div',null,'visitor-mini-stat');c.append(node('strong',fmt(v)),node('span',l));grid.append(c);
    }
    const list=node('div',null,'compact-list');
    for(const day of daily.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,7)){
      const row=node('div',null,'compact-row');row.append(node('span',day.date),node('strong',fmt(day.views)+'건'));list.append(row);
    }
    host.replaceChildren(grid,node('p','최근 집계: '+new Date(d.asOf).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+(!actual?' · 오늘 집계 대기 중':''),'note'),list);
  }catch(_){if(host.isConnected && host.dataset.live!=='true')host.replaceChildren(node('p','방문 데이터를 불러오지 못했습니다.','note'),button('다시 불러오기',()=>renderVisitorSummary(host,target),'button'));}
}
function renderOverview() {
  $('#pageActions').append(button('+ 뉴스 작성', () => openEditor(), 'button primary'));
  const metrics=node('div',null,'metrics');
  [
    ['—','오늘 방문자'],
    ['—','브이슈머 신청'],
    ['—','입점제안'],
    ['—','일반 문의']
  ].forEach(([value,label])=>{
    const m=node('div',null,'metric metric-static');
    m.append(node('span',label,'label'),node('strong',value));
    metrics.append(m);
  });
  // Show a visitor card only when verified metrics are available.
  const recentInquiries=node('div',null,'admin-recent-inquiries');
  recentInquiries.id='adminRecentInquiries';
  const inquiriesPanel=panel('최근 문의','',recentInquiries,button('문의 전체보기 →',()=>navigate('inquiries'),'text-button'));
  recentInquiries.append(node('p','문의 내역 확인 중','note'));
  $('#viewContent').append(metrics);
  const visitorHost=node('div',null,'panel-body');
  visitorHost.id='adminVisitorSummary';
  visitorHost.append(node('p','방문 집계 확인 중','note'));
  const visitorLink=node('a','전체 통계','text-button');visitorLink.href='./visitors.html';
  $('#viewContent').append(panel('방문 통계','',visitorHost,visitorLink));
  inquiriesPanel.classList.add('section-gap');
  $('#viewContent').append(inquiriesPanel);
  renderVisitorSummary(visitorHost,metrics.querySelector('.metric strong'));
  const grid=node('div',null,'dashboard-grid'),list=node('div',null,'compact-list');
  sorted(posts).slice(0,5).forEach(p=>{const row=node('div',null,'compact-row'),copy=node('div');copy.append(button(p.title,()=>openEditor(p.id),'title'),node('small',p.date));row.append(copy,tag(needsBody(p)?'본문 미등록':changed.has(p.id)?'수정 초안':'본문 등록',needsBody(p)?'warn':''));list.append(row);});
  if(!posts.length)list.append(node('p','등록된 뉴스가 없습니다.','note'));
  grid.append(panel('최근 뉴스','',list,button('전체보기 →',()=>navigate('news'),'text-button')));
  grid.classList.add('section-gap');
  $('#viewContent').append(grid);
}

function renderNews() {
  $('#pageActions').append(button('백업 내보내기',downloadBackup),button('사이트 반영'+(changed.size?' · '+changed.size:''),openPublish),button('+ 뉴스 작성',()=>openEditor(),'button primary'));
  const section=node('section',null,'panel');const toolbar=node('div',null,'toolbar');const searchWrap=node('label',null,'search');const input=node('input');input.type='search';input.placeholder='제목, 요약으로 뉴스 검색';input.value=search;input.setAttribute('aria-label','뉴스 검색');input.addEventListener('input',()=>{search=input.value;page=1;renderNewsTable(section);});searchWrap.append(input);
  const cats=node('select');cats.setAttribute('aria-label','뉴스 분류');['ALL','MYV','PARTNER','GLOBAL'].forEach(v=>{const o=node('option',v==='ALL'?'전체 분류':v);o.value=v;cats.append(o);});cats.value=category;cats.addEventListener('change',()=>{category=cats.value;page=1;renderNewsTable(section);});
  const filters=node('select');filters.setAttribute('aria-label','뉴스 상태');[['all','전체 상태'],['missing','본문 미등록'],['changed','미반영 변경'],['translation','영문 본문 미등록'],['trash','보관함']].forEach(([v,l])=>{const o=node('option',l);o.value=v;filters.append(o);});filters.value=filter;filters.addEventListener('change',()=>{filter=filters.value;page=1;renderNewsTable(section);});toolbar.append(searchWrap,cats,filters);section.append(toolbar,node('div',null,'news-table'));$('#viewContent').append(section);renderNewsTable(section);
}
function renderNewsTable(section) {
  const host=$('.news-table',section);host.replaceChildren();const source=filter==='trash'?trash.map(v=>v.post):posts;
  const filtered=sorted(source).filter(p=>(category==='ALL'||p.category===category)&&(!search||(p.title+' '+(p.summary||'')).toLowerCase().includes(search.toLowerCase()))&&(filter!=='missing'||needsBody(p))&&(filter!=='changed'||changed.has(p.id))&&(filter!=='translation'||!p.bodyEn));
  const pages=Math.max(1,Math.ceil(filtered.length/10));page=Math.min(page,pages);const wrap=node('div',null,'table-wrap');const table=node('table');const thead=node('thead');const tr=node('tr');[['뉴스','news-title-col'],['분류','category-col'],['게시일','date-col'],['상태','status-col'],['관리','action-col']].forEach(([l,c])=>{const th=node('th',l,c);th.scope='col';tr.append(th);});thead.append(tr);table.append(thead);const tbody=node('tbody');
  filtered.slice((page-1)*10,page*10).forEach(p=>{const row=node('tr');const titleCell=node('td');const title=node('div',null,'table-title');if(p.thumbnail&&webUrl(p.thumbnail)){const image=node('img',null,'thumbnail');image.src=p.thumbnail;image.alt='';image.loading='lazy';image.referrerPolicy='no-referrer';image.addEventListener('error',()=>image.replaceWith(node('span','MYV','thumbnail')),{once:true});title.append(image);}else title.append(node('span','MYV','thumbnail'));const copy=node('div');copy.append(button(p.title||'제목 없는 초안',()=>openEditor(p.id),'table-title-button'),node('small',p.bodyEn?'한국어 · English':'한국어 · 영문 본문 미등록'));title.append(copy);titleCell.append(title);const cat=node('td');cat.append(tag(p.category));const state=node('td');state.append(tag(filter==='trash'?'보관 중':changed.has(p.id)?'수정 초안':needsBody(p)?'본문 미등록':'본문 등록',needsBody(p)?'warn':filter==='trash'?'muted':''));const actions=node('td');const actionsInner=node('div',null,'table-actions');if(filter==='trash')actionsInner.append(button('복원',()=>restorePost(p.id),''));else actionsInner.append(button('수정',()=>openEditor(p.id),''),button('보관',()=>archivePost(p.id),''));actions.append(actionsInner);row.append(titleCell,cat,node('td',p.date),state,actions);tbody.append(row);});table.append(tbody);wrap.append(table);host.append(wrap);
  if(!filtered.length)host.append(node('div',filter==='trash'?'보관한 뉴스가 없습니다.':'조건에 맞는 뉴스가 없습니다.','empty'));
  const footer=node('div',null,'table-footer');footer.append(node('span',filtered.length.toLocaleString('ko-KR')+'건 · 최신순'));const pagination=node('nav',null,'pagination');pagination.setAttribute('aria-label','뉴스 목록 페이지');for(let i=1;i<=pages;i++){const b=button(String(i),()=>{page=i;renderNewsTable(section);},'');b.setAttribute('aria-label',i+'페이지');if(i===page)b.setAttribute('aria-current','page');pagination.append(b);}footer.append(pagination);host.append(footer);
}
function renderInquiries() {
  const root=$('#viewContent');
  const wrapper=node('section',null,'panel inquiry-panel');
  const summary=node('div',null,'inquiry-overview');
  for(const [id,title] of [['prosumer','브이슈머 신청'],['partner','사업자 · 입점제안'],['general','일반 문의']]){
    const card=node('div',null,'inquiry-overview-card');
    card.append(node('span',title),node('strong','—'));
    card.dataset.inquiryType=id;
    summary.append(card);
  }
  wrapper.append(summary);
  const content=node('div',null,'inquiry-content');
  content.id='allInquiryContent';
  wrapper.append(content);
  root.append(wrapper);
}
function renderReview() {
  $('#pageActions').append(button('체크리스트 내보내기',()=>download('myv-review-checklist.json',REVIEWS.map(([id,priority,title,description,status])=>({id,priority,title,description,status:review[id]||status})))));
  const body=node('div',null,'checklist');REVIEWS.forEach(([id,priority,title,description,initial])=>{const row=node('div',null,'check-item');const copy=node('div');copy.append(node('h3',title),node('p',description));const select=node('select');select.setAttribute('aria-label',title+' 상태');['수정 필요','확인 필요','자료 필요','완료'].forEach(v=>{const o=node('option',v);o.value=v;select.append(o);});select.value=review[id]||initial;select.addEventListener('change',()=>{review[id]=select.value;log(title+' · '+select.value);save();toast('체크리스트를 저장했습니다.');});row.append(node('span',priority,'priority'),copy,select);body.append(row);});$('#viewContent').append(panel('수정 체크리스트','',body));
}
function renderSettings() {
  const grid=node('div',null,'settings-grid');
  const repo=node('div',null,'panel-body admin-settings-compact');
  const summary=node('div',null,'admin-settings-status');
  summary.append(node('strong','게시 상태'),tag(connected?'게시 준비됨':'설정 필요',connected?'success':'warn'));
  repo.append(summary);
  const actions=node('div',null,'setting-buttons');
  actions.append(button(connected?'게시 설정 변경':'게시 연결',showConnection,'button primary'));
  if(connected)actions.append(button('연결 해제',()=>{connected=null;render();toast('게시 연결을 해제했습니다.');}));
  const news=button('뉴스 관리',()=>navigate('news'));actions.append(news);repo.append(actions);
  grid.append(panel('뉴스 게시','',repo));
  const backup=node('div',null,'panel-body admin-settings-compact');
  const backupActions=node('div',null,'setting-buttons');
  backupActions.append(button('백업 내보내기',downloadBackup,'button primary'));
  const input=node('input');input.type='file';input.accept='.json,application/json';input.hidden=true;input.id='importFile';input.addEventListener('change',importBackup);
  backupActions.append(button('백업 가져오기',()=>input.click()),input);
  backup.append(backupActions,node('p','뉴스 초안과 운영 기록을 백업합니다. 고객 문의 정보는 포함되지 않습니다.','note'));
  grid.append(panel('백업','',backup));
  $('#viewContent').append(grid);
  const analytics=node('div',null,'panel-body admin-settings-compact');
  const link=node('a','방문 통계 보기 ↗','button');link.href='./visitors.html';
  analytics.append(link);
  $('#viewContent').append(panel('방문 통계','',analytics));
}
function openEditor(id) { if(!operatorReady){toast('운영 계정 연결이 필요합니다.');return;}
  const p=posts.find(p=>p.id===id);if(id&&!p)return;editingOriginal=p?clone(p):null;editorDirty=false;$('#editorForm').reset();$('#postId').value=p?.id||'myv-'+Date.now();$('#editorTitle').textContent=p?'뉴스 수정':'새 뉴스 작성';$('#postCategory').value=p?.category||'MYV';$('#postDate').value=p?.date||new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
  const fields={postTitle:'title',postSummary:'summary',postBody:'body',postTitleEn:'titleEn',postSummaryEn:'summaryEn',postBodyEn:'bodyEn',postThumbnail:'thumbnail'};for(const [key,value]of Object.entries(fields))$('#'+key).value=p?.[value]||'';$('#postOriginal').value=p?.originalUrl||(webUrl(p?.url)?p.url:'');$('#externalOnly').checked=p?.type==='external'&&!p?.body;$('#editorError').textContent='';setLanguage('ko');renderPreview();$('#editorDialog').showModal();
}
function setLanguage(locale) { language=locale;$('#koFields').hidden=locale!=='ko';$('#enFields').hidden=locale!=='en';$$('[data-language]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.language===locale)));renderPreview(); }
function formPost() {return {...(editingOriginal||{}),id:$('#postId').value,title:$('#postTitle').value.trim(),date:$('#postDate').value,category:$('#postCategory').value,summary:$('#postSummary').value.trim(),body:$('#postBody').value.trim(),titleEn:$('#postTitleEn').value.trim(),summaryEn:$('#postSummaryEn').value.trim(),bodyEn:$('#postBodyEn').value.trim(),thumbnail:$('#postThumbnail').value.trim(),originalUrl:$('#postOriginal').value.trim(),type:$('#externalOnly').checked?'external':'article',url:$('#externalOnly').checked?$('#postOriginal').value.trim():('./news.html?article='+encodeURIComponent($('#postId').value))};}
function renderRich(parent,text) {
  for(const paragraph of text.split(/\n\s*\n/)){const value=paragraph.trim();if(!value)continue;if(/^https?:\/\/\S+\.(webp|png|jpe?g)(\?\S*)?$/i.test(value)&&webUrl(value)){const image=node('img');image.src=value;image.alt='본문 이미지';image.referrerPolicy='no-referrer';parent.append(image);continue;}const h=value.startsWith('## ');const line=node(h?'h2':'p');const source=h?value.slice(3):value;const pattern=/\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;let end=0;for(const match of source.matchAll(pattern)){line.append(document.createTextNode(source.slice(end,match.index)));if(match[1])line.append(node('strong',match[1]));else {const a=node('a',match[2]);a.href=webUrl(match[3]);a.target='_blank';a.rel='noopener noreferrer';line.append(a);}end=match.index+match[0].length;}line.append(document.createTextNode(source.slice(end)));parent.append(line);}
}
function renderPreview() {const p=formPost();const target=$('#postPreview');target.replaceChildren();const english=language==='en';target.append(node('p',p.category+' · '+p.date,'preview-meta'),node('h1',(english?p.titleEn:p.title)|| (english?'English title':'뉴스 제목')));const summary=english?p.summaryEn:p.summary;if(summary)target.append(node('p',summary,'preview-summary'));if(webUrl(p.thumbnail)){const image=node('img');image.src=p.thumbnail;image.alt='대표 이미지 미리보기';image.referrerPolicy='no-referrer';image.addEventListener('error',()=>image.replaceWith(node('p','대표 이미지를 불러오지 못했습니다. 주소를 확인해 주세요.','note')),{once:true});target.append(image);}const body=english?p.bodyEn:p.body;if(body)renderRich(target,body);else target.append(node('p',p.type==='external'?'원문 링크로 안내합니다.':english?'영문 본문을 입력해 주세요.':'본문을 입력하면 여기에 표시됩니다.','note'));}
function editorErrors(p,forPublish=false) {const errors=[];if(!p.title)errors.push('제목을 입력해 주세요.');if(!p.date||!/^\d{4}-\d{2}-\d{2}$/.test(p.date)||!Number.isFinite(Date.parse(p.date+'T00:00:00Z'))||new Date(p.date+'T00:00:00Z').toISOString().slice(0,10)!==p.date)errors.push('게시일을 확인해 주세요.');if(p.thumbnail&&!webUrl(p.thumbnail))errors.push('대표 이미지 URL은 http 또는 https 주소로 입력해 주세요.');if(p.originalUrl&&!webUrl(p.originalUrl))errors.push('원문 URL을 확인해 주세요.');if(p.type==='external'&&!webUrl(p.originalUrl||p.url))errors.push('원문 안내를 사용하려면 원문 링크가 필요합니다.');if(forPublish&&p.type!=='external'&&!String(p.body||'').trim())errors.push('사이트 반영 전 본문을 작성하거나 원문 안내를 선택해 주세요.');return errors;}
function archivePost(id) {const p=posts.find(p=>p.id===id);confirmAction('뉴스를 보관함으로 옮길까요?','보관한 뉴스는 복원할 수 있습니다. 사이트 반영을 진행하기 전까지 공개 홈페이지는 유지됩니다.',()=>{posts=posts.filter(p=>p.id!==id);trash.unshift({post:p,at:Date.now()});changed.add(id);log('뉴스 보관 · '+p.title);save();render();toast('보관함으로 이동했습니다. 사이트에는 아직 반영되지 않았습니다.');});}
function restorePost(id) {const item=trash.find(t=>t.post.id===id);if(!item)return;posts.push(item.post);trash=trash.filter(t=>t.post.id!==id);changed.add(id);log('뉴스 복원 · '+item.post.title);save();render();toast('뉴스를 복원했습니다.');}
function download(name,value) {const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function downloadBackup() {download('myv-admin-backup-'+new Date().toISOString().slice(0,10)+'.json',{version:1,exportedAt:new Date().toISOString(),base,posts,changed:[...changed],trash,review,activity});toast('백업 파일을 내보냈습니다.');}
async function importBackup(event) {const file=event.target.files[0];if(!file)return;try{if(file.size>10000000)throw Error('10MB 이하 JSON 파일을 선택해 주세요.');const data=JSON.parse(await file.text());const imported=validateData(Array.isArray(data)?data:data.posts);if(data.trash)validateData(data.trash.map(t=>t.post));if(data.base)validateData(data.base);confirmAction('백업 데이터를 가져올까요?','현재 브라우저의 뉴스 초안이 선택한 파일로 바뀝니다. 공개 홈페이지는 사이트 반영 전까지 유지됩니다.',()=>{const original=clone(base);posts=clone(imported);base=data.base?clone(data.base):original;changed=new Set([...posts.map(p=>p.id),...base.map(p=>p.id)]);trash=Array.isArray(data.trash)?data.trash:[];review=data.review&&typeof data.review==='object'?data.review:{};activity=[];connected=null;log('백업 가져오기 · '+file.name);save();render();toast('백업을 가져왔습니다. 사이트 반영 전 내용을 확인해 주세요.');});}catch(error){toast(error.message);}finally{event.target.value='';}}
async function github(path,options={}) {const response=await fetch(API+path,{...options,headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10',Authorization:'Bearer '+connected.token,...options.headers},cache:'no-store'});if(!response.ok){if(response.status===409||response.status===422)throw Error('다른 변경이 먼저 반영됐습니다. 백업 후 최신 데이터를 다시 불러와 주세요.');if(response.status===401||response.status===403)throw Error('게시 인증키가 만료되었거나 게시 권한이 없습니다.');throw Error('게시 서버 요청에 실패했습니다. ('+response.status+')');}return response.json();}
function decodeContent(content) {return new TextDecoder().decode(Uint8Array.from(atob(content.replace(/\s/g,'')),c=>c.charCodeAt(0)));}
function encodeContent(content) {const bytes=new TextEncoder().encode(content);let binary='';for(let start=0;start<bytes.length;start+=32768)binary+=String.fromCharCode(...bytes.subarray(start,start+32768));return btoa(binary);}
function mergeRemote(remote) {const byBase=new Map(base.map(p=>[p.id,p]));const byRemote=new Map(remote.map(p=>[p.id,p]));for(const id of changed){if(normalized(byBase.get(id))!==normalized(byRemote.get(id)))throw Error('뉴스가 다른 곳에서 수정됐습니다. 최신 내용 확인 후 다시 반영해 주세요.');}const local=new Map(posts.map(p=>[p.id,p]));const result=remote.filter(p=>!changed.has(p.id));for(const id of changed){if(local.has(id))result.push(local.get(id));}return sorted(result);}
async function openPublish() {if(busy)return;if(!loaded){toast('뉴스 데이터를 먼저 불러와 주세요.');return;}if(!changed.size){toast('사이트에 반영할 변경사항이 없습니다.');return;}if(!connected){showConnection();toast('초안이 저장됐습니다. 게시 설정을 완료해 주세요.');return;}const items=posts.filter(p=>changed.has(p.id));const errors=items.flatMap(p=>editorErrors(p,true).map(m=>p.title+': '+m));if(errors.length){toast(errors[0]);return;}$('#publishSummary').replaceChildren();const list=node('ul');for(const id of changed){const p=posts.find(p=>p.id===id)||base.find(p=>p.id===id);if(p)list.append(node('li',(posts.some(p=>p.id===id)?'반영 · ':'목록 제외 · ')+p.title));}$('#publishSummary').append(node('strong','변경 '+changed.size+'건'),list);$('#publishError').textContent='';$('#publishDialog').showModal();}
async function publish() {if(!operatorReady||busy||!connected||!loaded||!changed.size)return;busy=true;$('#confirmPublish').disabled=true;try{const current=await github('/contents/news-posts.json?ref=main');const remote=validateData(JSON.parse(decodeContent(current.content)));const merged=mergeRemote(remote);for(const p of merged.filter(p=>changed.has(p.id))){const errors=editorErrors(p,true);if(errors.length)throw Error(errors[0]);}const response=await github('/contents/news-posts.json',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'content: update MYV news from admin',content:encodeContent(JSON.stringify(merged,null,2)+'\n'),sha:current.sha,branch:'main'})});posts=clone(merged);base=clone(merged);changed.clear();connected.sha=response.content.sha;log('뉴스 게시 · '+response.commit.sha.slice(0,7));save();$('#publishDialog').close();render();toast('뉴스 게시가 완료됐습니다. 사이트에 반영될 예정입니다.');}catch(error){$('#publishError').textContent=error.message;}finally{busy=false;$('#confirmPublish').disabled=false;}}
$('#editorForm').addEventListener('submit',event=>{event.preventDefault();if(!operatorReady)return;const p=formPost();const errors=editorErrors(p);if(errors.length){$('#editorError').textContent=errors.join('\n');return;}const i=posts.findIndex(item=>item.id===p.id);if(i<0)posts.push(p);else posts[i]=p;changed.add(p.id);log('뉴스 초안 저장 · '+p.title);if(!save()){ $('#editorError').textContent='브라우저 저장에 실패했습니다. 백업 후 다시 시도해 주세요.';return;}editorDirty=false;$('#editorDialog').close();render();toast('초안을 저장했습니다. 사이트에는 아직 반영되지 않았습니다.');});
$('#editorForm').addEventListener('input',()=>{editorDirty=true;renderPreview();});$('#editorForm').addEventListener('change',()=>{editorDirty=true;renderPreview();});$$('[data-language]').forEach(b=>b.addEventListener('click',()=>setLanguage(b.dataset.language)));
function closeDialog(id) {if(id==='editorDialog'&&editorDirty){confirmAction('저장하지 않고 닫을까요?','편집 중인 내용은 초안 저장을 누르기 전까지 보관되지 않습니다.',()=>{editorDirty=false;$('#editorDialog').close();});return;}if(id==='connectionDialog')$('#githubToken').value='';$('#'+id).close();}
$$('[data-close]').forEach(b=>b.addEventListener('click',()=>closeDialog(b.dataset.close)));$('#editorDialog').addEventListener('cancel',e=>{if(editorDirty){e.preventDefault();closeDialog('editorDialog');}});$('#connectionDialog').addEventListener('close',()=>$('#githubToken').value='');
$('#confirmAction').addEventListener('click',()=>{const action=pendingConfirm;pendingConfirm=null;$('#confirmDialog').close();action?.();});$('#confirmPublish').addEventListener('click',publish);$('#connectionButton').addEventListener('click',()=>connected?navigate('settings'):showConnection());
$('#connectForm').addEventListener('submit',async event=>{event.preventDefault();if(!operatorReady||busy)return;busy=true;$('#connectSubmit').disabled=true;$('#connectionError').textContent='';const previous=connected;try{connected={token:$('#githubToken').value.trim()};const current=await github('/contents/news-posts.json?ref=main');const remote=validateData(JSON.parse(decodeContent(current.content)));posts=mergeRemote(remote);base=clone(remote);connected.sha=current.sha;$('#githubToken').value='';save();$('#connectionDialog').close();render();toast('게시 연결이 완료됐습니다.');}catch(error){connected=previous;$('#connectionError').textContent=error.message;}finally{busy=false;$('#connectSubmit').disabled=false;}});
function setMobileNav(open) {
  const mobile=window.matchMedia('(max-width:760px)').matches;
  const expanded=mobile&&open;
  $('#sidebar').classList.toggle('open',expanded);
  $('#sidebar').inert=mobile&&!expanded;
  $('.workspace').inert=expanded;
  $('#navBackdrop').hidden=!expanded;
  $('#menuToggle').setAttribute('aria-expanded',String(expanded));
  if(expanded)$('#sidebarClose').focus();
}
$('#menuToggle').addEventListener('click',()=>setMobileNav(!$('#sidebar').classList.contains('open')));
$('#sidebarClose').addEventListener('click',()=>{setMobileNav(false);$('#menuToggle').focus();});
$('#navBackdrop').addEventListener('click',()=>setMobileNav(false));
$$('.sidebar a').forEach(a=>a.addEventListener('click',()=>setMobileNav(false)));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){setMobileNav(false);}});
window.addEventListener('resize',()=>{if(!window.matchMedia('(max-width:760px)').matches)setMobileNav(false);});
setMobileNav(false);
window.addEventListener('hashchange',()=>{view=VIEWS[location.hash.slice(1)]?location.hash.slice(1):'overview';setMobileNav(false);render();});window.addEventListener('beforeunload',e=>{if(editorDirty){e.preventDefault();e.returnValue='';}});
async function init() {
  view=VIEWS[location.hash.slice(1)]?location.hash.slice(1):'overview';render();
  try{const response=await fetch('../news-posts.json',{cache:'no-store'});if(!response.ok)throw Error('뉴스 데이터를 불러오지 못했습니다.');const current=validateData(await response.json());base=clone(current);posts=clone(current);
    const stored=localStorage.getItem(STORAGE);if(stored){try{const data=JSON.parse(stored);validateData(data.posts);validateData(data.base);if(data.trash)validateData(data.trash.map(t=>t.post));changed=new Set(data.changed||[]);posts=data.posts;base=data.base;trash=data.trash||[];review=data.review||{};activity=data.activity||[];if(!changed.size){posts=clone(current);base=clone(current);}else{try{const merged=mergeRemote(current);posts=merged;base=clone(current);}catch{toast('저장된 초안과 최신 사이트에 겹치는 변경이 있습니다. 백업 후 대조해 주세요.');}}}catch(error){toast('저장된 초안을 복원하지 못했습니다. 현재 사이트 데이터를 표시합니다.');changed.clear();posts=clone(current);base=clone(current);}}
    loaded=true;$('#loadState').hidden=true;render();
  }catch(error){$('#loadState').textContent=error.message+' 새로고침 후 다시 확인해 주세요.';}
}
init();
