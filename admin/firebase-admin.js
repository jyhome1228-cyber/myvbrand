import {setLiveVisits,refreshAnalytics} from './analytics-dashboard.js?v=20261215-cleanui1';
// MYV Firebase administrator read-only dashboard.
// Config contains Firebase web identifiers (not service account credentials).
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, setPersistence, browserLocalPersistence } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js';
import { getFirestore, doc, getDocFromServer, updateDoc, collection, onSnapshot, query, orderBy } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js';

const config = {
  apiKey: "AIzaSyCu-eky497FAXQKwJly2ZS8SMYdy2MarA8",
  authDomain: "myvbrand.firebaseapp.com",
  projectId: "myvbrand",
  storageBucket: "myvbrand.firebasestorage.app",
  messagingSenderId: "88568118294",
  appId: "1:88568118294:web:c31000e615086ba1aa0937"
};
const app = getApps().length ? getApp() : initializeApp(config);
const auth = getAuth(app);
const db = getFirestore(app);
let permission = 'checking';
let records = [];
let currentView = 'overview';
let unsubscribe = null;
let unsubscribeVisits = null;
let visits = [];
let visitsState = 'idle';
let visitsError = '';
let lastError = '';
let authGeneration = 0;
let inquiriesState = 'idle';
let inquiriesError = '';
// Inquiry categories follow the public contact form.
const q = (selector, root=document) => root.querySelector(selector);
const make = (tag, value, cls) => { const el=document.createElement(tag); if(value != null) el.textContent=value; if(cls) el.className=cls; return el; };
// One authenticated Firebase session gates every admin view.
let loginBusy=false,gateState='';
const loginScreen=q('#adminLoginScreen'),loginForm=q('#adminLoginForm'),loginStatus=q('#adminLoginStatus'),loginError=q('#adminLoginError'),loginSubmit=q('#adminLoginSubmit'),loginRecovery=q('#adminLoginRecovery');
function updateAccountButton(){
  const ready=permission==='ready',b=q('#accountButton');
  document.body.classList.toggle('admin-locked',!ready);
  if(loginScreen)loginScreen.hidden=ready;
  if(b){b.disabled=!ready;b.textContent='로그아웃';b.onclick=async()=>{try{await signOut(auth);}catch(e){alert('로그아웃에 실패했습니다. 다시 시도해 주세요.');}};}
  if(gateState!==permission){
    gateState=permission;
    if(loginForm)loginForm.hidden=permission!=='signed-out';
    if(loginRecovery)loginRecovery.hidden=permission!=='restricted';
    if(loginStatus)loginStatus.textContent=ready?'':permission==='checking'?'운영 계정 및 관리자 권한을 확인하고 있습니다.':permission==='restricted'?(lastError||'이 계정에는 관리자 권한이 없습니다.'):'운영 계정으로 로그인하면 모든 관리자 메뉴를 이용할 수 있습니다.';
    if(permission==='ready'&&loginForm){loginForm.reset();loginError.textContent='';}
    if(permission==='signed-out'&&!loginBusy&&loginError)loginError.textContent='';
  }else if(permission==='restricted'&&loginStatus)loginStatus.textContent=lastError||'관리자 권한을 확인해 주세요.';
  document.dispatchEvent(new CustomEvent('myv:admin-access',{detail:{ready}}));
}
function authErrorText(error){
 const code=String(error?.code||'auth/unknown');
 console.warn('MYV authentication:',code);
 if(['auth/invalid-credential','auth/invalid-login-credentials','auth/wrong-password','auth/user-not-found'].includes(code))return '로그인 정보가 일치하지 않습니다. 이메일과 비밀번호를 확인해 주세요.';
 const messages={
  'auth/invalid-email':'이메일 형식을 확인해 주세요.',
  'auth/user-disabled':'관리자 계정이 비활성화되어 있습니다. 운영 담당자에게 문의해 주세요.',
  'auth/network-request-failed':'네트워크 연결을 확인하고 다시 시도해 주세요.',
  'auth/too-many-requests':'로그인 요청이 많습니다. 잠시 후 다시 시도해 주세요.'
 };
 return messages[code]||'로그인 요청을 처리하지 못했습니다. 잠시 후 다시 시도하거나 운영 담당자에게 문의해 주세요.';
}
const resetButton=q('#adminPasswordReset');
resetButton?.addEventListener('click',async()=>{
 const email=q('#adminLoginEmail');
 if(!email.reportValidity())return;
 if(loginBusy)return;
 loginBusy=true;resetButton.disabled=true;loginSubmit.disabled=true;loginError.textContent='재설정 이메일 요청 중…';
 try{
  await sendPasswordResetEmail(auth,email.value.trim());
  loginError.textContent='해당 주소가 등록된 계정이면 비밀번호 재설정 이메일이 발송됩니다. 메일함을 확인해 주세요.';
 }catch(e){loginError.textContent=e?.code==='auth/user-not-found'?'해당 주소가 등록된 계정이면 비밀번호 재설정 이메일이 발송됩니다.':authErrorText(e);}
 finally{loginBusy=false;resetButton.disabled=false;loginSubmit.disabled=false;}
});
if(loginForm)loginForm.addEventListener('submit',async event=>{
  event.preventDefault();if(loginBusy||!loginForm.reportValidity())return;
  loginBusy=true;loginSubmit.disabled=true;loginSubmit.textContent='로그인 중…';loginError.textContent='';
  try{
    await signInWithEmailAndPassword(auth,q('#adminLoginEmail').value.trim(),q('#adminLoginPassword').value);
    q('#adminLoginPassword').value='';
  }catch(e){
    loginError.textContent=authErrorText(e);
  }finally{loginBusy=false;loginSubmit.disabled=false;loginSubmit.textContent='로그인';}
});
q('#adminLoginRetry')?.addEventListener('click',()=>location.reload());
q('#adminLoginSwitch')?.addEventListener('click',async()=>{try{await signOut(auth);}catch(e){loginStatus.textContent='계정 전환에 실패했습니다. 다시 확인해 주세요.';}});
function inquiryStateText(){
  if(permission==='checking')return '조회 권한 확인 중';
  if(permission==='signed-out')return '관리자 로그인 필요';
  if(permission==='restricted')return lastError||'운영 권한을 확인해 주세요.';
  if(inquiriesState==='error')return '문의 내역을 불러오지 못했습니다. 다시 시도해 주세요.';
  return '문의 내역을 불러오는 중입니다.';
}
function appendInquiryAccess(host){
  host.append(make('p',inquiryStateText(),'note'));
  if(permission==='ready'&&inquiriesState==='error'){
    const b=make('button','다시 불러오기','button');b.type='button';b.onclick=()=>location.reload();host.append(b);
  }
}

const inbox={type:'all',status:'all',range:'all',search:'',page:1,selected:null};
let inquiryRevision=0,inquirySyncAt=null,inquiryCached=false;
const TYPE_LIST=['브이슈머 문의','입점제안','일반 문의'];
const TYPE_ROUTE={prosumer:'브이슈머 문의',partner:'입점제안',general:'일반 문의',unclassified:'미분류 문의'};
const UNKNOWN_TYPE=TYPE_ROUTE.unclassified;
const TYPE_ALIASES={
 '브이슈머 문의':['브이슈머','브이슈머문의','브이슈머신청','프로슈머','프로슈머문의','프로슈머신청','prosumer','prosumerinquiry','prosumerapplication','vsumer','vsumerinquiry','vsumerapplication'],
 '입점제안':['입점','입점제안','입점문의','입점신청','브랜드입점','브랜드입점문의','파트너문의','partner','partnerinquiry','brand','brandinquiry','seller','sellerinquiry','vendor','vendorinquiry','brandpartnership'],
 '일반 문의':['일반','일반문의','general','generalinquiry','contact','contactinquiry','기타','기타문의','other','etc']
};
function typeRoute(t){return Object.keys(TYPE_ROUTE).find(key=>TYPE_ROUTE[key]===t)||'all';}
function inquiryHash(t){const key=typeRoute(t);return '#inquiries?type='+key;}
let lastRoute=null,pendingInquiry=null;
function resetInbox(type='all',selected=null){Object.assign(inbox,{type,status:'all',range:'all',search:'',page:1,selected});}
function syncInquiryRoute(){
 const hash=location.hash||'#overview';
 if(hash===lastRoute)return;
 lastRoute=hash;
 const [view,params='']=hash.slice(1).split('?');
 if(view!=='inquiries'){pendingInquiry=null;return;}
 const kind=new URLSearchParams(params).get('type');
 const type=Object.hasOwn(TYPE_ROUTE,kind)?TYPE_ROUTE[kind]:'all';
 resetInbox(type,pendingInquiry);pendingInquiry=null;
}
function openInquiryType(type){const hash=inquiryHash(type);if(location.hash===hash){resetInbox(type);const slot=q('#allInquiryContent');if(slot){delete slot.dataset.inboxSignature;applyInquiries();}}else location.hash=hash;}
const STATE_LABEL={new:'신규',reviewing:'확인 중',done:'처리 완료'};
function timestampMs(value){
  try{const n=value?.toMillis?.()??(value instanceof Date?value.getTime():typeof value==='number'?value:typeof value==='string'?Date.parse(value):NaN);return Number.isFinite(n)?n:0;}catch{return 0;}
}
function asDate(value){const ms=timestampMs(value);return ms?new Date(ms).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'날짜 미등록';}
function normalizeType(value){
 const t=String(value??'').normalize('NFKC').trim().toLowerCase().replace(/[\s_./-]+/g,'');
 for(const [label,aliases] of Object.entries(TYPE_ALIASES))if(aliases.includes(t))return label;
 return UNKNOWN_TYPE;
}
function normalizeStatus(v){const t=String(v||'').trim().toLowerCase();return ['done','completed','resolved','처리 완료','완료'].includes(t)?'done':['reviewing','read','in_progress','확인 중','확인중','처리중'].includes(t)?'reviewing':'new';}
function normalizeRecord(id,data){
 const pick=(...keys)=>{for(const k of keys){const v=data[k];if(v!==undefined&&v!==null&&String(v).trim()!=='')return v;}return '';};
 const rawType=pick('type','inquiryType','kind','문의유형','문의 유형','category');
 return {id,type:normalizeType(rawType),rawType:String(rawType),name:String(pick('name','customerName','이름','성명')),company:String(pick('company','brand','회사_브랜드명','회사명','회사 / 브랜드명')),email:String(pick('email','이메일')),phone:String(pick('phone','tel','contact','연락처','전화번호')),subject:String(pick('subject','title','문의제목','문의 제목','제목')),message:String(pick('message','content','body','문의내용','문의 내용','내용')),createdAt:pick('createdAt','submittedAt','timestamp','date','접수일'),status:normalizeStatus(pick('status','state','진행 상태'))};
}
function safeCount(type){return records.filter(x=>x.type===type).length;}
function filteredRecords(){
 const term=inbox.search.trim().toLowerCase(),today=todayKst();
 const first=inbox.range==='today'?today:inbox.range==='7'||inbox.range==='30'?new Date(Date.parse(today+'T00:00:00Z')-(Number(inbox.range)-1)*86400000).toISOString().slice(0,10):null;
 return records.filter(x=>{
   const stamp=timestampMs(x.createdAt),day=stamp?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date(stamp)):'';
   return (inbox.type==='all'||x.type===inbox.type)&&(inbox.status==='all'||x.status===inbox.status)&&(!first||(day&&day>=first&&day<=today))&&(!term||[x.name,x.company,x.email,x.phone,x.subject,x.message,x.id].some(v=>String(v||'').toLowerCase().includes(term)));
 });
}
function statusTag(status){return make('span',STATE_LABEL[status]||STATE_LABEL.new,'inbox-status '+status);}
function adminButton(label,handler,cls='button small'){const b=make('button',label,cls);b.type='button';b.onclick=handler;return b;}
function infoField(label,value){const item=make('div',null,'inbox-detail-field');item.append(make('dt',label),make('dd',value||'—'));return item;}
function renderInquiryDetail(host,item){
 host.replaceChildren();if(!item){host.append(make('p','문의 목록에서 확인할 문의를 선택해 주세요.','note inbox-placeholder'));return;}
 const head=make('div',null,'inbox-detail-head');head.append(statusTag(item.status),make('span',item.type,'inbox-type'),adminButton('닫기',()=>{inbox.selected=null;renderInquiryDetail(host,null);},'text-button'));
 const title=make('h2',item.subject||'(제목 없음)');const details=make('dl',null,'inbox-detail-fields');
 for(const [label,value] of [['보낸 사람',item.name],['회사 / 브랜드',item.company],['이메일',item.email],['연락처',item.phone],['접수 일시',asDate(item.createdAt)],['접수번호',item.id]])details.append(infoField(label,value));
 if(item.type===UNKNOWN_TYPE)details.append(infoField('기존 문의 유형',item.rawType||'미등록'));
 const body=make('div',item.message||'(문의 내용 없음)','inbox-message');const actions=make('div',null,'inbox-actions');
 const feedback=make('p',null,'note');feedback.setAttribute('role','status');
 for(const [status,label] of Object.entries(STATE_LABEL)){
   const b=adminButton(label,async()=>{
     if(permission!=='ready')return;
     actions.querySelectorAll('button').forEach(btn=>btn.disabled=true);feedback.textContent='저장 중…';
     try{await updateDoc(doc(db,'inquiries',item.id),{status});feedback.textContent='진행 상태가 저장되었습니다.';}
     catch(e){console.warn('MYV inquiry status:',e?.code||'unknown');feedback.textContent='상태를 저장하지 못했습니다. 다시 시도해 주세요.';actions.querySelectorAll('button').forEach(btn=>btn.disabled=btn.textContent===STATE_LABEL[item.status]);}
   },'button small'+(item.status===status?' primary':''));
   b.disabled=item.status===status;actions.append(b);
 }
 const categoryEditor=make('div',null,'inbox-category-editor');
 const categorySelect=make('select');categorySelect.setAttribute('aria-label','문의 유형 수정');
 for(const t of [UNKNOWN_TYPE,...TYPE_LIST]){const option=make('option',t);option.value=t;option.disabled=t===UNKNOWN_TYPE;categorySelect.append(option);}
 categorySelect.value=item.type;
 const categoryFeedback=make('p',null,'note');categoryFeedback.setAttribute('role','status');
 const saveType=adminButton('분류 저장',async()=>{
   const type=categorySelect.value;
   if(permission!=='ready'||!TYPE_LIST.includes(type)||type===item.type)return;
   categorySelect.disabled=true;saveType.disabled=true;categoryFeedback.textContent='저장 중…';
   try{await updateDoc(doc(db,'inquiries',item.id),{type});categoryFeedback.textContent='분류가 저장되었습니다.';}
   catch(e){console.warn('MYV inquiry category:',e?.code||'unknown');categoryFeedback.textContent='분류를 저장하지 못했습니다. 다시 시도해 주세요.';categorySelect.disabled=false;saveType.disabled=false;}
 });
 saveType.disabled=true;categorySelect.addEventListener('change',()=>{saveType.disabled=categorySelect.value===item.type||!TYPE_LIST.includes(categorySelect.value);});
 categoryEditor.append(categorySelect,saveType);
 host.append(head,title,details,make('h3','문의 내용'),body,make('h3','문의 유형'),categoryEditor,categoryFeedback,make('h3','진행 상태'),actions,feedback);
}
function applyOverview() {
  const metrics=q('.metrics'); if(!metrics)return;
  const cards=metrics.querySelectorAll('.metric');
  // Aggregate visitor counts are read from GitHub JSON, never from private
  // Firestore event records in an unauthenticated admin page.
  const values=[
    permission==='ready' && visitsState==='loaded' ? visits.filter(v=>v.date===todayKst()).length : null,
    permission==='ready' && inquiriesState==='loaded' ? safeCount('브이슈머 문의') : null,
    permission==='ready' && inquiriesState==='loaded' ? safeCount('입점제안') : null,
    permission==='ready' && inquiriesState==='loaded' ? safeCount('일반 문의') : null,
    permission==='ready' && inquiriesState==='loaded' ? safeCount(UNKNOWN_TYPE) : null
  ];
  values.forEach((value,i)=>{
    const number=cards[i]?.querySelector('strong');
    if(!number) return;
    // Unauthenticated Firestore must not erase independently loaded GitHub totals.
    if(i === 0 && value==null) return;
    number.textContent=value==null?'—':value.toLocaleString('ko-KR');
    if(cards[i].dataset.inquiryKind){
      const label=TYPE_ROUTE[cards[i].dataset.inquiryKind];
      cards[i].setAttribute('aria-label',label+' '+(value==null?'목록':value.toLocaleString('ko-KR')+'건')+' 보기');
    }
  });
  const unknownCard=metrics.querySelector('[data-inquiry-kind="unclassified"]');
  if(unknownCard){unknownCard.hidden=!(values[4]>0);metrics.classList.toggle('has-unclassified',!unknownCard.hidden);}
  refreshAnalytics();
  q('#fb-admin-auth')?.remove();
  const panel=q('#adminRecentInquiries')?.closest('.panel');
  const host=q('#adminRecentInquiries');
  if(!panel || !host)return;
  panel.hidden=false;
  host.replaceChildren();
  if(permission!=='ready' || inquiriesState!=='loaded'){appendInquiryAccess(host);return;}
  if(inquiryCached)host.append(make('p','최신 문의를 불러오지 못해 마지막 확인 내역을 표시합니다.','note'));
  const latest=records.slice(0,5);
  if(!latest.length){host.append(make('p','접수된 문의가 없습니다.','note'));return;}
  for(const item of latest){
    const row=make('div',null,'compact-row');
    const copy=make('div');
    const typeLabel=make('span',item.type||'일반 문의','fb-recent-type');
    const title=make('strong',item.subject||'(제목 없음)');
    const meta=make('small',[item.name||'',asDate(item.createdAt)].filter(Boolean).join(' · '));
    copy.append(typeLabel,title,meta);
    const link=make('button','문의 보기 →','text-button');
    link.type='button';
    link.addEventListener('click',()=>{
      pendingInquiry=item.id;
      location.hash=inquiryHash(item.type);
    });
    row.append(copy,link);host.append(row);
  }
}
function todayKst(){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const map=Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return map.year+'-'+map.month+'-'+map.day;
}
function showInquiryGroups(slot){
 const heading=make('div',null,'inquiry-group-heading');
 heading.append(make('h2','전체 문의 '+records.length.toLocaleString('ko-KR')+'건'));
 const all=make('a','전체 목록 보기','button');all.href='#inquiries?type=all';heading.append(all);slot.append(heading);
 const main=make('div',null,'inquiry-main-groups');const other=make('div',null,'inquiry-other-groups');
 function groupCard(type,label,primary){
   const list=records.filter(x=>x.type===type);
   const link=make('a',null,'inquiry-group-card'+(primary?' primary-group':''));link.href=inquiryHash(type);
   const title=make('div',null,'inquiry-group-title');title.append(make('span',label),make('span','›','inquiry-group-arrow'));
   const count=make('div',null,'inquiry-group-total');count.append(make('strong',list.length.toLocaleString('ko-KR')),make('span','건'));
   const states=make('div',null,'inquiry-group-states');
   for(const [key,text] of Object.entries(STATE_LABEL)){const item=make('span',null,'inquiry-group-state');item.append(make('span',text),make('strong',list.filter(x=>x.status===key).length.toLocaleString('ko-KR')));states.append(item);}
   link.append(title,count,states);return link;
 }
 main.append(groupCard('브이슈머 문의','브이슈머 신청',true),groupCard('입점제안','입점제안',true));
 other.append(groupCard('일반 문의','일반 문의',false));
 if(safeCount(UNKNOWN_TYPE)>0)other.append(groupCard(UNKNOWN_TYPE,UNKNOWN_TYPE,false));
 slot.append(main,other);
}
function applyInquiries(){
 const slot=q('#allInquiryContent');if(!slot)return;
 const signature=[location.hash,permission,inquiriesState,inquiryRevision,inquiriesError,inquiryCached].join(':');
 if(slot.dataset.inboxSignature===signature)return;
 slot.dataset.inboxSignature=signature;slot.replaceChildren();
 if(permission!=='ready'){appendInquiryAccess(slot);return;}
 if(inquiriesState!=='loaded'){appendInquiryAccess(slot);return;}
 if(!new URLSearchParams(location.hash.split('?')[1]||'').has('type')){
   if(inquiryCached)slot.append(make('p','최신 문의를 불러오지 못해 마지막 확인 내역을 표시합니다.','note'));
   showInquiryGroups(slot);return;
 }
 const group=records.filter(x=>inbox.type==='all'||x.type===inbox.type);
 const counts={all:group.length,new:group.filter(x=>x.status==='new').length,reviewing:group.filter(x=>x.status==='reviewing').length,done:group.filter(x=>x.status==='done').length};
 const summary=make('div',null,'inbox-metrics');
 const filters=make('div',null,'inbox-filters');
 const search=make('input');search.type='search';search.placeholder='이름, 회사, 이메일, 제목, 문의 내용 검색';search.value=inbox.search;search.setAttribute('aria-label','문의 검색');
 const status=make('select');status.setAttribute('aria-label','처리 상태');
 const range=make('select');range.setAttribute('aria-label','접수 기간');
 function options(select,data,selected){for(const [v,label] of data){const o=make('option',label);o.value=v;select.append(o);}select.value=selected;}
 options(status,[['all','전체 상태'],...Object.entries(STATE_LABEL)],inbox.status);
 options(range,[['all','전체 기간'],['today','오늘'],['7','최근 7일'],['30','최근 30일']],inbox.range);
 const tableArea=make('div',null,'inbox-table-area'),detail=make('aside',null,'inbox-detail');detail.setAttribute('aria-label','문의 상세');
 const section=make('div',null,'inbox-workspace');section.append(tableArea,detail);
 function renderList(){
   const matching=filteredRecords(),pageSize=15,totalPages=Math.max(1,Math.ceil(matching.length/pageSize));
   inbox.page=Math.min(Math.max(1,inbox.page),totalPages);
   const visible=matching.slice((inbox.page-1)*pageSize,inbox.page*pageSize);
   if(!inbox.selected||!visible.some(x=>x.id===inbox.selected))inbox.selected=visible[0]?.id||null;
   tableArea.replaceChildren();
   const bar=make('div',null,'inbox-list-heading');bar.append(make('strong',(inbox.type==='all'?'전체 문의':inbox.type)+' '+matching.length.toLocaleString('ko-KR')+'건'),make('span','최신 접수순'));
   tableArea.append(bar);
   if(!matching.length){tableArea.append(make('p',records.length?'조건에 맞는 문의가 없습니다.':'접수된 문의가 없습니다.','inbox-empty'));}
   else{
     const list=make('div',null,'inbox-list');for(const item of visible){
       const row=make('button',null,'inbox-row'+(item.id===inbox.selected?' selected':''));row.type='button';
       const left=make('div',null,'inbox-row-main');const labels=make('div',null,'inbox-labels');labels.append(statusTag(item.status),make('span',item.type,'inbox-type'));
       left.append(labels,make('strong',item.subject||'(제목 없음)'),make('small',[item.name,item.company].filter(Boolean).join(' · ')||'보낸 사람 미등록'));
       const right=make('div',null,'inbox-row-time');right.append(make('span',asDate(item.createdAt)),make('span','›'));
       row.append(left,right);row.onclick=()=>{inbox.selected=item.id;renderList();if(innerWidth<900)detail.scrollIntoView({block:'start',behavior:'smooth'});};list.append(row);
     }tableArea.append(list);
   }
   const pagination=make('div',null,'inbox-pagination');const prev=adminButton('이전',()=>{inbox.page--;inbox.selected=null;renderList();}),next=adminButton('다음',()=>{inbox.page++;inbox.selected=null;renderList();});
   prev.disabled=inbox.page===1;next.disabled=inbox.page===totalPages;pagination.append(prev,make('span',inbox.page+' / '+totalPages),next);tableArea.append(pagination);
   renderInquiryDetail(detail,matching.find(x=>x.id===inbox.selected)||null);
   for(const btn of summary.querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn.dataset.state===inbox.status));
 }
 for(const [state,label] of [['all','전체 문의'],['new','신규 문의'],['reviewing','확인 중'],['done','처리 완료']]){
   const card=adminButton('',()=>{inbox.status=state;status.value=state;inbox.page=1;inbox.selected=null;renderList();},'inbox-metric');card.dataset.state=state;card.append(make('span',label),make('strong',counts[state].toLocaleString('ko-KR')));summary.append(card);
 }
 const reset=adminButton('검색 초기화',()=>{inbox.search='';inbox.status='all';inbox.range='all';inbox.selected=null;inbox.page=1;search.value='';status.value=range.value='all';renderList();});
 for(const [control,key] of [[search,'search'],[status,'status'],[range,'range']])control.addEventListener(control===search?'input':'change',()=>{inbox[key]=control.value;inbox.page=1;inbox.selected=null;renderList();});
 filters.append(search,status,range,reset);
 if(inquiryCached){const notice=make('p','최신 문의를 불러오지 못해 마지막 확인 내역을 표시합니다.','note');notice.setAttribute('role','status');slot.append(notice);}
 slot.append(summary,filters,section);renderList();
}
function applySettingsDiagnostics(){
  const host=q('#viewContent');if(!host)return;
  q('#firebaseDiagnostics')?.remove();
  const box=make('section',null,'panel fb-auth-panel');
  box.id='firebaseDiagnostics';
  const inner=make('div',null,'panel-body');
  const title=make('h2','운영 현황');
  inner.append(title);
  const output=make('div',null,'fb-diagnostic-list');
  function row(label,value){
    const item=make('div',null,'connection-row');
    item.append(make('span',label),make('strong',value));
    output.append(item);
  }
  row('운영 계정',permission==='ready'?'로그인 완료':permission==='checking'?'확인 중':'로그인 필요');
  row('관리자 권한',permission==='ready'?'정상':permission==='restricted'?'확인 필요':'확인 중');
  row('누적 방문',permission!=='ready'?'—':visitsState==='loaded'?visits.length.toLocaleString('ko-KR')+'건':visitsState==='error'?'조회 실패':'확인 중');
  row('전체 문의',permission!=='ready'?'—':inquiriesState==='loaded'?records.length.toLocaleString('ko-KR')+'건':inquiriesState==='error'?'조회 실패':'확인 중');
  if(inquiryCached)row('문의 갱신','마지막 확인 내역');
  inner.append(output);
  const retry=make('button','새로고침','button');retry.type='button';retry.onclick=()=>location.reload();inner.append(retry);
  if(permission!=='ready')appendInquiryAccess(inner);
  box.append(inner);host.prepend(box);
}
function refresh() {
  syncInquiryRoute();
  const view=window.location.hash.slice(1).split('?')[0]||currentView;
  currentView=view;
  updateAccountButton();
  const inquiryBadge=q('#inquiryNavCount');if(inquiryBadge){inquiryBadge.hidden=permission!=='ready'||inquiriesState!=='loaded';inquiryBadge.textContent=records.filter(x=>x.status==='new').length.toLocaleString('ko-KR');}
  for(const badge of document.querySelectorAll('[data-inquiry-count]')){
    const kind=badge.dataset.inquiryCount,type=TYPE_ROUTE[kind],ready=permission==='ready'&&inquiriesState==='loaded',count=ready?safeCount(type):null;
    badge.textContent=count==null?'—':count.toLocaleString('ko-KR');
    if(kind==='unclassified')badge.closest('a').hidden=!(count>0||inbox.type===UNKNOWN_TYPE);
  }
  setLiveVisits(visits,permission==='ready'?visitsState:permission,visitsError);
  if(view==='overview')applyOverview();
  else if(view==='inquiries')applyInquiries();
  else if(view==='settings')applySettingsDiagnostics();
}
window.MYVFirebaseAdmin={mount(view){currentView=view;refresh();}};
document.addEventListener('click',event=>{
  if(event.target.closest('.inquiry-tabs button'))queueMicrotask(refresh);
});
function stopListener(){if(unsubscribe){unsubscribe();unsubscribe=null;}if(unsubscribeVisits){unsubscribeVisits();unsubscribeVisits=null;}}
// Persist only Firebase's authentication session, never account passwords or a custom login flag.
async function bootAuth(){
  try{await setPersistence(auth,browserLocalPersistence);}catch(e){console.warn('MYV Firebase persistence:',e?.code||'unavailable');}
  onAuthStateChanged(auth,async user=>{
  const generation=++authGeneration;
  stopListener();permission='checking';records=[];inquiryRevision++;inquirySyncAt=null;inquiryCached=false;inbox.selected=null;visits=[];visitsState='idle';visitsError='';inquiriesState='idle';inquiriesError='';lastError='';refresh();
  if(!user){permission='signed-out';refresh();return;}
  try{
    const admin=await getDocFromServer(doc(db,'admins',user.uid));
    if(generation!==authGeneration)return;
    if(!admin.exists() || admin.data().active!==true){permission='restricted';lastError='이 계정에는 관리자 권한이 없습니다. 운영 담당자에게 문의해 주세요.';refresh();return;}
    permission='ready';inquiriesState='loading';refresh();
    visitsState='loading';
    unsubscribeVisits=onSnapshot(query(collection(db,'visits'),orderBy('date','desc')),{includeMetadataChanges:true},snapshot=>{
      if(generation!==authGeneration||snapshot.metadata.fromCache)return;
      visits=snapshot.docs.map(item=>item.data());visitsState='loaded';visitsError='';
      refresh();
    },error=>{if(generation!==authGeneration)return;visits=[];visitsState='error';visitsError=String(error?.code||'unknown');console.error('MYV visits query:',visitsError);refresh();});
    // Query the full collection so legacy documents without createdAt are not silently excluded.
    unsubscribe=onSnapshot(collection(db,'inquiries'),{includeMetadataChanges:true},snapshot=>{
      if(generation!==authGeneration)return;
      if(snapshot.metadata.fromCache){if(inquiriesState==='loaded'){inquiryCached=true;refresh();}return;}
      if(snapshot.metadata.hasPendingWrites)return;
      records=snapshot.docs.map(item=>normalizeRecord(item.id,item.data())).sort((a,b)=>timestampMs(b.createdAt)-timestampMs(a.createdAt)||a.id.localeCompare(b.id));
      inquirySyncAt=new Date();inquiryCached=false;inquiryRevision++;
      inquiriesState='loaded';inquiriesError='';refresh();
    },error=>{
      if(generation!==authGeneration)return;
      inquiriesError=error?.code||'unknown';
      inquiriesState='error';records=[];inquiryRevision++;
      console.error('MYV inquiries query failed:',inquiriesError);
      refresh();
    });
  }catch(e){if(generation!==authGeneration)return;permission='restricted';console.warn('MYV access verification:',e?.code||'unknown');lastError='관리자 권한을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.';refresh();}
  },error=>{permission='restricted';console.warn('MYV session verification:',error?.code||'unknown');lastError='계정 상태를 확인하지 못했습니다. 다시 시도해 주세요.';refresh();});
}
refresh();void bootAuth();
