// Firestore acknowledgement is the authoritative inquiry receipt.
// Email notification is best-effort and never blocks or replaces database storage.
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js';
import { getFirestore, collection, addDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js';

const config = {
  apiKey: "AIzaSyCu-eky497FAXQKwJly2ZS8SMYdy2MarA8",
  authDomain: "myvbrand.firebaseapp.com",
  projectId: "myvbrand",
  storageBucket: "myvbrand.firebasestorage.app",
  messagingSenderId: "88568118294",
  appId: "1:88568118294:web:c31000e615086ba1aa0937"
};
const app = getApps().length ? getApp() : initializeApp(config);
const db = getFirestore(app);

const form=document.querySelector('.contact-form');
if(form){
  const en=document.documentElement.lang==='en';
  const tr=(ko,eng)=>en?eng:ko;
  const submit=form.querySelector('[type="submit"]');
  const notice=form.querySelector('#inquiryReceipt')||document.createElement('p');
  notice.id='inquiryReceipt';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
  notice.style.cssText='font-size:14px;line-height:1.7;margin:12px 0;overflow-wrap:anywhere;';
  if(!notice.isConnected)submit.insertAdjacentElement('afterend',notice);
  let pending=false,received=false;
  const initial=submit.textContent;
  function show(message,kind='info'){
    notice.textContent=message;notice.style.color=kind==='error'?'#b42318':kind==='success'?'#236943':'#43566d';
  }
  for(const [name,max,min] of [['이름',80,1],['회사_브랜드명',120,0],['email',254,1],['연락처',40,7],['문의제목',200,1],['문의내용',5000,1]]){
    const field=form.elements.namedItem(name);if(!field)continue;field.maxLength=max;if(min)field.minLength=min;
  }
  submit.disabled=false;show('');
  async function notifyEmail(item,receipt){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),9000);
    try{
      const response=await fetch('https://formsubmit.co/ajax/info@myv.co.kr',{
        method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},
        body:JSON.stringify({_subject:'[MYV] '+item.type+' / '+item.subject,_template:'table',_captcha:'false',email:item.email,'접수번호':receipt,'문의유형':item.type,'이름':item.name,'회사_브랜드명':item.company,'연락처':item.phone,'문의제목':item.subject,'문의내용':item.message}),
        signal:controller.signal,keepalive:true
      });
      if(!response.ok)throw Error('notification-http-'+response.status);
      const result=await response.json();
      return result.success===true||result.success==='true';
    }catch(e){console.warn('MYV mail notification:',e?.name||'unknown');return false;}finally{clearTimeout(timer);}
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(pending||received||!form.reportValidity())return;
    const get=name=>String(form.elements.namedItem(name)?.value||'').trim();
    const item={type:form.querySelector('[name="문의유형"]:checked')?.value,name:get('이름'),company:get('회사_브랜드명'),email:get('email'),phone:get('연락처'),subject:get('문의제목'),message:get('문의내용'),privacyConsent:form.querySelector('[name="개인정보수집동의"]')?.checked===true,status:'new'};
    if(!['브이슈머 문의','입점제안','일반 문의'].includes(item.type)||!item.privacyConsent||!item.name||!item.subject||!item.message||item.phone.length<7||!(/^[^ @]+@[^ @]+\.[^ @]+$/).test(item.email)){
      show(tr('필수 항목 및 이메일·연락처를 확인해 주세요.','Please check the required fields, email and phone.'),'error');return;
    }
    pending=true;submit.disabled=true;submit.textContent=tr('문의 접수 중…','Submitting inquiry…');show(tr('관리 시스템에 문의를 저장하고 있습니다.','Saving your inquiry to the management system.'));
    const timer=setTimeout(()=>show(tr('네트워크 응답이 지연되고 있습니다. 중복 접수를 방지하기 위해 창을 닫지 말고 기다려 주세요.','Network response is delayed. Please keep this page open to avoid duplicate submissions.')),10000);
    try{
      const receipt=await addDoc(collection(db,'inquiries'),{...item,createdAt:serverTimestamp()});
      clearTimeout(timer);received=true;
      // Inform the applicant immediately after confirmed Firestore storage.
      form.reset();submit.textContent=tr('문의 접수 완료','Inquiry received');
      show(tr('문의가 정상 접수되었습니다. 접수번호: ','Your inquiry was received. Reference: ')+receipt.id,'success');
      const another=document.createElement('button');another.type='button';another.className='contact-submit';another.textContent=tr('새 문의 작성','Submit another inquiry');
      another.style.cssText='margin-top:12px;background:#fff;color:#1766dd;border:1px solid #1766dd;';
      another.onclick=()=>{another.remove();received=false;submit.disabled=false;submit.textContent=initial;show('');};
      notice.insertAdjacentElement('afterend',another);
      // Never send a notification for a record which failed to save.
      void notifyEmail(item,receipt.id);
    }catch(error){
      clearTimeout(timer);show(tr('문의가 저장되지 않았습니다. 입력하신 내용은 유지됩니다. 다시 시도해 주세요.','Your inquiry was not saved. Your details are unchanged. Please try again.')+' ('+String(error?.code||'connection-error')+')','error');
      console.warn('MYV inquiry storage:',error?.code||error?.name||'unknown');submit.textContent=initial;submit.disabled=false;
    }finally{pending=false;}
  });
}
