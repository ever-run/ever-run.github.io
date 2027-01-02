/* EVER-RUN 저장소 연결: 로그인, 내 기록, 회원 목록 */
window.RW=(()=>{
const C=window.RW_CONFIG||{},LS={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};
let token=LS.get('rw-token'),me=null,since=null,ver=null,timer,pulling=null,gone=false;
const docs=new Map,subs=new Set,crewSubs=new Set,onceSubs=new Set,errSubs=new Set;let crew=null;
async function rpc(name,args,ms=20000){const c=new AbortController,t=setTimeout(()=>c.abort(),ms);
 try{const r=await fetch(C.url+'/rest/v1/rpc/rw_'+name,{method:'POST',headers:{'Content-Type':'application/json',apikey:C.key},body:JSON.stringify(args),signal:c.signal});
  const b=await r.text(),v=b?JSON.parse(b):null;if(r.ok)return v;const e=new Error(v?.message||'http '+r.status);e.code=v?.message;if(e.code==='signed_out'||e.code==='not_approved')leave();throw e}finally{clearTimeout(t)}}
const call=(name,args={},ms)=>rpc(name,{p_token:token,...args},ms);
/* 로그인이 풀리면 기록이 섞이지 않게 화면을 처음부터 다시 연다 */
function leave(){if(gone||!me)return;gone=true;location.reload()}
const K=(c,i)=>c+'/'+i;
function apply(c,i,data,at){const k=K(c,i),o=docs.get(k);if(o&&o.at>at)return false;if(o&&o.at===at)return false;docs.set(k,{c,i,data,at});return true}
/* 돌려받은 시각은 마이크로초까지 있어 글자로 비교한다 */
const stamp=s=>{const m=String(s).match(/^(.*?)(?:\.(\d+))?([+-]\d\d:?\d\d|Z)$/);return Math.floor(Date.parse(m[1]+m[3])/1000)+'.'+(m[2]||'').padEnd(6,'0')};
const fire=c=>{for(const s of [...subs])if(!c||s.c===c)s.f()};
const pull=()=>pulling??=(async()=>{try{const r=await call('pull',{p_since:since});if(r.status!=='ok'){if(me)leave();return r}
  me=Object.assign(me||{},{id:r.id,name:r.name,role:r.role});const ch=new Set;for(const[c,i,d,at]of r.docs)if(apply(c,i,d,stamp(at)))ch.add(c);const first=since===null;since=r.now;if(first)fire();else ch.forEach(fire);
  if(r.ver!==ver){const v=r.ver;call('crew').then(x=>{crew=x;ver=v;crewSubs.forEach(f=>f(x));onceSubs.forEach(f=>f());onceSubs.clear()}).catch(()=>errSubs.forEach(f=>f(true)))}errSubs.forEach(f=>f(false));return r}finally{pulling=null}})();
const tick=()=>{clearTimeout(timer);timer=setTimeout(async()=>{if(!document.hidden)await pull().catch(()=>errSubs.forEach(f=>f(true)));tick()},60000)};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&me)pull().catch(()=>{})});
async function save(c,i,data){const at=await call('save',{p_col:c,p_id:i,p_data:data});if(at)apply(c,i,data,stamp(at));
 /* 서버가 이미 넣은 월목표를 지켜 값이 다를 수 있으니 설정은 저장된 것을 다시 받는다 */
 if(c==='settings'){if(pulling)await pulling.catch(()=>{});const o=docs.get(K(c,i));if(o)o.at='';await pull().catch(()=>{})}fire(c)}
const newId=()=>Date.now().toString(36)+[...crypto.getRandomValues(new Uint8Array(9))].map(x=>(x%36).toString(36)).join('');
const snap=o=>({id:o.i,data:()=>structuredClone(o.data)}),list=(c,w)=>{const a=[];for(const o of docs.values())if(o.c===c&&o.data&&(!w||o.data[w[0]]===w[1]))a.push(snap(o));return{docs:a,empty:!a.length,metadata:{fromCache:false}}};
const ref=(c,i)=>({id:i,set:d=>save(c,i,JSON.parse(JSON.stringify(d))),delete:()=>save(c,i,null),onSnapshot(cb){const f=()=>{const o=docs.get(K(c,i));cb({data:()=>o?.data?structuredClone(o.data):undefined,metadata:{fromCache:false}})},s={c,f};subs.add(s);f();return()=>subs.delete(s)}});
const query=(c,w)=>({where:(k,_,v)=>query(c,[k,v]),limit:()=>query(c,w),get:async()=>list(c,w),onSnapshot(cb){const s={c,f:()=>cb(list(c,w))};subs.add(s);s.f();return()=>subs.delete(s)},doc:i=>ref(c,i||newId())});
const db={collection:c=>query(c),doc:p=>{const[c,i]=p.split('/');return ref(c,i)}};
/* 파일 저장 */
const dl={async save({filename,data}){const b=data instanceof Blob?data:new Blob([data],{type:/csv$/.test(filename)?'text/csv':'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);await new Promise(r=>setTimeout(r,400))}};
/* 들어오는 화면 */
const MSG={wrong:l=>'이름이나 비밀번호가 맞지 않아요.'+(l.left&&l.left<4?` ${l.left}번 더 틀리면 잠시 잠겨요.`:''),locked:l=>`여러 번 틀려서 잠겼어요. ${l.minutes>=60?Math.ceil(l.minutes/60)+'시간':l.minutes+'분'} 뒤에 다시 해 보세요. 급하면 운영자에게 비밀번호 재설정을 부탁하세요.`,name_format:()=>'이름은 한글, 영문, 숫자로 2~20자까지 쓸 수 있어요.',name_taken:()=>'이미 있는 이름이에요. 예전에 가입했다가 탈퇴했으면 위의 "재가입 요청"을 눌러 주세요. 처음 가입하는데 이름이 같은 회원이 있으면 "홍길동77"처럼 실명 뒤에 숫자를 붙여 주세요.',pin_format:()=>'비밀번호는 숫자 네 자리예요.',pin_easy:()=>'1234, 1977이나 같은 숫자 네 개는 너무 쉬워요. 다른 번호로 정해 주세요.',crew_full:r=>`회원 ${r.max}명이 모두 차서 모집이 끝났어요. 자리가 나면 다시 신청해 주세요.`,full:()=>'가입 신청이 너무 많아요. 운영자에게 알려 주세요.',social:()=>'새로 가입하려면 카카오나 구글로 시작해 주세요. 화면을 새로고침하면 버튼이 나와요.',use_social:r=>{const w=(r.on||[]).map(p=>SN[p]).join('나 ');return `이 회원은 ${w}에 연결돼 있어요. 비밀번호 대신 ${w}로 로그인해 주세요. 그 계정을 쓸 수 없으면 운영자에게 비밀번호 재설정을 부탁하세요.`},ticket:()=>'시간이 지나 로그인이 풀렸어요. 카카오나 구글 버튼을 다시 눌러 주세요.',linked_other:()=>'이 계정은 이미 다른 회원에게 연결돼 있어요. 내 계정이 맞으면 운영자에게 문의해 주세요.'};
const say=r=>MSG[r.error]?.(r)||'처리하지 못했어요. 잠시 뒤 다시 해 주세요.';
const G=()=>document.getElementById('gate');
const pinBox=(id,label,auto)=>`<label>${label}<input id="${id}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="${auto}" required></label>`;
/* 카카오, 구글 로그인. 계정 확인은 서버(functions/social)가 하고, 여기로는 이 브라우저에서만 쓸 수 있는 표(ticket)가 돌아온다 */
const SN={kakao:'카카오',google:'구글'},ASK='https://open.kakao.com/me/77runner_bae12',askA='<p class="gh" style="text-align:center;margin-top:16px"><a href="'+ASK+'" target="_blank" rel="noopener" style="color:inherit">운영자에게 문의하기</a></p>';
let sOpen=/[?&]social\b/.test(location.search),tk=null,back=null;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const social={state:null,cb:null,name:SN,
 async go(p,act,re){const v=hex(crypto.getRandomValues(new Uint8Array(32)));LS.set('rw-sv',JSON.stringify({v,act,p,at:Date.now()}));location.href=C.url+'/functions/v1/social/start?p='+p+(re?'&re=1':'')+'&c='+hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))},
 async load(){social.state=await call('social',{p_act:'state'},8000).catch(()=>null);social.cb?.();return social.state}};
{const h=/^#sl(-error)?=(\w+)$/.exec(location.hash);if(h){let s=null;try{s=JSON.parse(LS.get('rw-sv'))}catch{}LS.set('rw-sv',null);history.replaceState(null,'',location.pathname+location.search+(s?.act==='link'?'#my':''));
 if(h[1])back={act:s?.act,err:h[2]==='cancel'?'로그인을 취소했어요.':h[2]==='setup'?'아직 준비 중이에요. 조금 뒤에 다시 해 주세요.':'계정을 확인하지 못했어요. 잠시 뒤 다시 해 주세요.'};
 else if(s?.v&&Date.now()-s.at<18e5){tk={p_ticket:h[2],p_ver:s.v};back={act:s.act,p:s.p}}else back={err:'로그인을 시작한 브라우저와 다른 곳에서 열렸어요. 여기서 카카오나 구글 버튼을 다시 눌러 주세요.'}}}
const last=()=>LS.get('rw-last'),sBtns=(verb,act)=>`<div class="sl">${['kakao','google'].map(p=>`<button type="button" class="${p}" data-s="${p}" data-a="${act}">${SN[p]}로 ${verb}${verb==='로그인'&&last()===p?'<em>최근에 쓴 방법</em>':''}</button>`).join('')}</div>`;
const wire=g=>g.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{g.querySelectorAll('[data-s]').forEach(x=>x.disabled=true);social.go(b.dataset.s,b.dataset.a).catch(()=>{g.querySelectorAll('[data-s]').forEach(x=>x.disabled=false)})});
const RULES='<ol class="gh" style="padding-left:20px;line-height:1.6;word-break:keep-all"><li>운영자가 실명을 보고 승인하면 쓸 수 있어요.</li><li>실명, 월목표, 달린 날짜와 거리, 시간은 모든 회원에게 보여요.</li><li>심박, 메모, 대회 기록, 부상 등록은 운영자 외 다른 회원에게 보이지 않아요.</li><li>3개월 동안 달리기 기록이 없으면 탈퇴 처리될 수 있어요. 기록은 지우지 않고 보관해요. 부상 중이면 My Page에서 등록해 주세요.</li></ol>';
function got(r,how){token=r.token;LS.set('rw-token',token);LS.set('rw-last',how);tk=null;enter()}
function gate(mode=0,note=''){const g=G(),join=mode===1,again=mode===2,only=join&&sOpen;g.hidden=false;g.innerHTML=`<div class="gb"><h1>EVER-RUN</h1><div class="gi"><strong>EVER-RUN은 함께 오래 달리는 사람들의 기록장이에요.</strong><ul><li>달리기와 보강운동 기록</li><li>회원들의 오늘·월간·연간 거리 함께 보기</li><li>대회 기록과 목표 관리</li><li>운영자가 승인하면 바로 시작</li></ul></div><form novalidate><div class="gs">${['로그인','처음 가입','재가입 요청'].map((t,i)=>`<button type="button" aria-pressed="${mode===i}" data-g="${i}">${t}</button>`).join('')}</div>${join?'<p class="gh" style="margin:0 0 12px"><b>예전에 가입한 적이 있나요?</b> 새로 가입하지 말고 위의 "재가입 요청"을 누르면 예전 기록이 그대로 이어져요.</p>':again?`<p class="gh" style="margin:0 0 12px">${sOpen?'카카오나 구글을 연결해 두었으면 같은 계정으로 들어오세요. 아니면 ':'탈퇴했던 회원은 '}<b>예전 이름과 비밀번호</b>로 요청해 주세요. 운영자가 승인하면 예전 기록이 그대로 이어져요.</p>`:''}
 ${sOpen?sBtns(join?'가입하기':'로그인','login'):''}${only?'<p class="gh" style="margin:8px 0 0">다음 화면에서 실명을 적어요. <b>실명을 안 적으면 가입되지 않아요.</b></p><p id="gm" role="alert" style="min-height:0"></p>':`${sOpen?`<p class="so">아직 연결하지 않았으면 이름과 비밀번호로${!mode&&last()==='pin'?' <em>최근에 쓴 방법</em>':''}</p>`:''}<label>${join?"이름 (실명)":"이름"}<input id="gn" maxlength="20" autocomplete="username" required></label>${pinBox('gp','비밀번호 (숫자 네 자리)',join?'new-password':'current-password')}${join?pinBox('gq','비밀번호 한 번 더','new-password')+'<p class="gh" style="margin:0 0 4px;color:var(--bad);font-weight:700">비밀번호를 잊으면 내 기록을 다시 못 볼 수 있어요. 꼭 기억해 두세요.</p>':''}<p id="gm" role="alert"></p><button class="go">${join?'가입 신청':again?'재가입 요청':'로그인'}</button>`}${again?'<p class="gh">비밀번호를 잊었으면 예전 기록을 이을 수 없어요. "처음 가입"으로 새로 시작해 주세요.</p>':''}${join?RULES:''}${askA}</form></div>`;
 const $=i=>document.getElementById(i),m=t=>$('gm').textContent=t;g.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{const n=$('gn')?.value||'';gate(+b.dataset.g);if($('gn'))$('gn').value=n});wire(g);if(note)m(note);
 g.querySelector('form').onsubmit=async e=>{e.preventDefault();if(only)return;const n=$('gn').value.trim(),p=$('gp').value,b=g.querySelector('.go');if(!n)return m('이름을 넣어 주세요.');if(!/^\d{4}$/.test(p))return m(MSG.pin_format());if(join&&p!==$('gq').value)return m('비밀번호 두 개가 서로 달라요.');b.disabled=true;m('');
  try{const r=await rpc(join?'join':again?'rejoin':'login',{p_name:n,p_pin:p});if(r.error){m(say(r));b.disabled=false;return}got(r,'pin')}catch{m('연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요.');b.disabled=false}}}
/* 카카오나 구글로 들어왔는데 바로 로그인할 수 없을 때. step: none 처음 보는 계정, old 탈퇴한 회원, bind 전에 쓰던 회원, lost 비밀번호를 잊은 회원(운영자가 이어 주지 않는다. 사용자, 2026-12-26), join 새 회원 */
function ask(step,r,name='',note=''){const g=G(),q=SN[r.provider],o=r.provider==='kakao'?'google':'kakao';g.hidden=false;
 const B=(v,t,go)=>`<button type="button" ${go?'class="go"':''} data-n="${v}">${t}</button>`,nm=l=>`<label>${l}<input id="gn" maxlength="20" autocomplete="username" required></label>`,err='<p id="gm" role="alert"></p>';
 g.innerHTML=`<div class="gb"><h1>EVER-RUN</h1><form novalidate>${step==='none'?`<h2>전에 EVER-RUN에 가입한 적이 있나요?</h2><p class="gh" style="margin:0 0 8px">이 ${q} 계정은 아직 연결된 회원이 없어요. 전에 가입했으면 새로 가입하지 말고 기록을 이어 주세요.</p>${err}<button type="button" class="${o}" data-s="${o}" data-a="login">${SN[o]}로 로그인해 보기</button>${B('bind','이름과 비밀번호로 이어 가기')}${B('join','처음 가입해요',1)}`
 :step==='old'?`<h2></h2><p class="gh" style="margin:0 0 8px">탈퇴 처리된 회원이고 예전 기록은 그대로 보관하고 있어요. 이어서 쓰려면 재가입을 요청해 주세요. 운영자가 승인하면 예전 기록이 그대로 보여요.</p>${err}${B('again','예전 기록 이어서 재가입',1)}${B('join','새 회원으로 시작')}`
 :step==='bind'?`<h2>쓰던 이름과 비밀번호를 넣어 주세요</h2><p class="gh" style="margin:0 0 12px">맞으면 이 ${q} 계정이 연결되고, 다음부터는 비밀번호 대신 ${q}로 들어와요. 기록은 그대로예요.</p>${nm('이름')}${pinBox('gp','비밀번호 (숫자 네 자리)','current-password')}${err}<button class="go">연결하고 들어가기</button>${B('lost','비밀번호를 잊었어요')}${B('none','뒤로')}`
 :step==='lost'?`<h2>비밀번호를 모르면 이을 수 없어요</h2><p class="gh" style="margin:0 0 8px">다른 분의 기록이 이어지지 않도록 비밀번호가 맞을 때만 이어 드려요. 기억나지 않으면 새 회원으로 가입해 주세요.</p>${err}${B('bind','비밀번호 다시 넣어 보기',1)}${B('join','새 회원으로 가입')}`
 :`<h2>실명을 적어 주세요</h2><p class="gh" style="margin:0 0 12px"><b>실명을 안 적으면 가입되지 않아요.</b> 운영자가 실명을 보고 승인해요.</p>${nm('이름 (실명)')}${err}<button class="go">가입 신청</button>${B(r.old?'old':'none','뒤로')}${RULES}`}${askA}</form></div>`;
 const $=i=>document.getElementById(i),m=t=>$('gm').textContent=t;if(step==='old')g.querySelector('h2').textContent=r.name+'님, 다시 오셨네요.';if(name&&$('gn'))$('gn').value=name;if(note)m(note);wire(g);
 const send=async(act,x={})=>{g.querySelectorAll('button').forEach(b=>b.disabled=true);m('');try{const y=await rpc('social',{p_act:act,...tk,...x});if(!y.error)return got(y,r.provider);if(y.error==='ticket'){tk=null;return gate(0,say(y))}
   if(y.error==='name_taken'){$('gn').value=y.next;m(`이미 있는 이름이에요. 이름이 같은 다른 분이면 "${y.next}"처럼 번호를 붙여 가입해 주세요. 전에 가입한 적이 있으면 뒤로 가서 기록을 이어 주세요.`)}else m(say(y))}catch{m('연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요.')}g.querySelectorAll('button').forEach(b=>b.disabled=false)};
 g.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>b.dataset.n==='again'?send('again'):ask(b.dataset.n,r,$('gn')?.value||name));
 g.querySelector('form').onsubmit=e=>{e.preventDefault();const n=$('gn')?.value.trim();if(!$('gn'))return;if(!n)return m('이름을 넣어 주세요.');if(step==='bind'&&!/^\d{4}$/.test($('gp').value))return m(MSG.pin_format());send(step,{p_name:n,...step==='bind'?{p_pin:$('gp').value}:{}})}}
/* 로그인 화면을 열 때: 카카오나 구글에서 돌아왔으면 그것부터 처리한다 */
async function door(){const g=G();if(!tk){if(!sOpen)sOpen=(await rpc('social',{p_act:'open'},8000).catch(()=>null))?.open||false;return gate(0,back?.err||'')}
 g.hidden=false;g.innerHTML='<div class="gb"><h1>EVER-RUN</h1><p>확인하는 중이에요.</p></div>';sOpen=true;
 try{const r=await rpc('social',{p_act:'login',...tk});if(r.error){tk=null;return gate(0,say(r))}if(r.token)return got(r,r.provider);ask(r.old?'old':'none',r)}catch{gate(0,'연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요.')}}
/* 연결하지 않은 기존 회원에게 안내한다. 미루면 일주일 뒤에 다시 묻고, 한 달이 지나면 연결해야 들어갈 수 있다 */
async function nudge(s){if(!s?.must)return;const late=s.now>=s.must,w=+LS.get('rw-later')||0;if(!late&&(back||Date.now()-w<6048e5))return;
 const d=new Date(s.must),g=G();return new Promise(ok=>{g.hidden=false;g.innerHTML=`<div class="gb"><h1>EVER-RUN</h1><form novalidate><h2>카카오나 구글 계정을 연결해 주세요</h2><p class="gh" style="margin:0 0 8px">${late?'이제 연결해야 쓸 수 있어요. 지금까지의 기록은 그대로 있어요.':`한 번만 연결하면 다음부터 비밀번호 대신 버튼 하나로 들어와요. <b>${d.getMonth()+1}월 ${d.getDate()}일</b>부터는 연결해야 쓸 수 있어요. 기록은 그대로예요.`}</p>${sBtns('연결하기','link')}<p class="gh">둘 다 연결해도 돼요. 이메일이나 전화번호는 받지 않아요.</p>${late?'':'<button type="button" id="gl">일주일 뒤에 다시 보기</button>'}${askA}</form></div>`;wire(g);
  const l=document.getElementById('gl');if(l)l.onclick=()=>{LS.set('rw-later',Date.now());g.hidden=true;g.innerHTML='';ok()}})}
/* 운영자가 실명을 다시 적어 달라고 하면 기다리는 화면 대신 이름 칸이 나온다. 적는 동안에는 화면을 다시 그리지 않는다 */
function wait(name,redo){const g=G();clearTimeout(timer);if(redo){timer=setTimeout(enter,30000);if(g.querySelector('#gn[data-redo]'))return;g.hidden=false;
 g.innerHTML=`<div class="gb"><h1>EVER-RUN</h1><form novalidate><h2>실명으로 다시 적어 주세요</h2><p class="gh" style="margin:0 0 12px">지금 이름은 <b id="go"></b>이에요. 실명만 적어 다시 신청하면 운영자가 보고 승인해요.</p><label>이름 (실명)<input id="gn" data-redo maxlength="20" autocomplete="name" required></label><p id="gm" role="alert"></p><button class="go">다시 신청</button><button type="button" id="gx">로그아웃</button>${askA}</form></div>`;
 const $=i=>document.getElementById(i),m=t=>$('gm').textContent=t;$('go').textContent='"'+name+'"';$('gx').onclick=logout;
 g.querySelector('form').onsubmit=async e=>{e.preventDefault();const n=$('gn').value.trim(),b=g.querySelector('.go');if(!n)return m('이름을 넣어 주세요.');b.disabled=true;m('');
  try{const r=await call('name',{p_act:'mine',p_name:n});if(r.error){m(r.error==='name_same'?'지금 이름과 같아요. 이 이름이 실명이면 아래에서 운영자에게 문의해 주세요.':r.error==='name_taken'?'이미 있는 이름이에요. 이름이 같은 다른 분이면 "홍길동77"처럼 실명 뒤에 숫자를 붙여 주세요.':say(r));b.disabled=false;return}g.innerHTML='';enter()}catch{if($('gm')){m('연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요.');b.disabled=false}}};return}
 g.hidden=false;g.innerHTML=`<div class="gb"><h1>EVER-RUN</h1><h2></h2><p>운영자에게 신청했다고 알려 주세요. 승인되면 이 화면이 저절로 바뀌어요.</p><button class="go" id="gr">다시 확인</button><button id="gx">다른 이름으로 들어가기</button></div>`;g.querySelector('h2').textContent=name+'님, 승인을 기다리고 있어요.';document.getElementById('gr').onclick=enter;document.getElementById('gx').onclick=logout;clearTimeout(timer);timer=setTimeout(enter,30000)}
/* 가입 신청 알림: 운영자와 부운영자가 이 기기에서 켜고 끈다. 로그아웃하거나 다른 회원이 들어오면 멈추고,
   운영자가 다시 들어오면 저절로 다시 켠다. 직접 끈 기기(rw-push 가 0)는 켜지 않는다. 'lost'는 켜 두었는데 허용이 풀린 상태 */
const lead=()=>me?.role==='admin'||me?.role==='sub',pushOK=()=>'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
const push={st:'',cb:null,set(v){if(v!==push.st){push.st=v;push.cb?.()}},
 async sub(){const g=await navigator.serviceWorker.getRegistration();return g?await g.pushManager.getSubscription():null},
 async sync(){let s=null;try{if(!pushOK())return push.set('none');s=await push.sub();if(!lead()){if(s)await push.drop();return}
  const p=Notification.permission,w=LS.get('rw-push');if(p==='denied')return push.set('denied');
  if(s&&(await call('push',{p_act:'has',p_sub:{endpoint:s.endpoint}})).on){LS.set('rw-push',1);return push.set('on')}
  if(p==='granted'&&w!=='0')return void await push.on();
  push.set(w==='1'?'lost':'off')}catch{push.set(s?'on':'off')}},
 async on(){if(await Notification.requestPermission()!=='granted'){push.set(Notification.permission==='denied'?'denied':'off');return false}
  const{key}=await call('push',{p_act:'key'});if(!key)throw new Error('no_key');await navigator.serviceWorker.register('sw.js');const g=await navigator.serviceWorker.ready;
  await(await g.pushManager.getSubscription())?.unsubscribe();
  const s=(await g.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})).toJSON();await call('push',{p_act:'on',p_sub:{endpoint:s.endpoint,p256dh:s.keys.p256dh,auth:s.keys.auth}});LS.set('rw-push',1);push.set('on');return true},
 async off(){LS.set('rw-push',0);await push.drop()},
 async drop(){if(!pushOK())return;const s=await push.sub();if(s){await call('push',{p_act:'off',p_sub:{endpoint:s.endpoint}}).catch(()=>{});await s.unsubscribe()}push.set('off')}};
let done;const ready=new Promise(r=>done=r);
async function enter(){clearTimeout(timer);let r,so=social.load();try{r=await pull()}catch{const g=G();g.hidden=false;g.innerHTML='<div class="gb"><h1>EVER-RUN</h1><p>연결하지 못했어요. 인터넷을 확인해 주세요.</p><button class="go" id="gr">다시 연결</button></div>';document.getElementById('gr').onclick=enter;return}
 if(r.status==='ok'){if(tk&&back?.act==='link'){const x=await call('social',{p_act:'link',...tk}).catch(()=>({error:'net'}));tk=null;so=social.load();back.msg=x.error?say(x):SN[x.provider]+' 계정을 연결했어요.';if(!x.error)LS.set('rw-last',x.provider)}else if(back?.act==='link')back.msg=back.err;G().hidden=true;G().innerHTML='';await nudge(await so);tick();push.sync();return done()}if(r.status==='pending')return wait(r.name,r.ask);token=null;LS.set('rw-token',null);door()}
async function logout(){try{await push.drop()}catch{}try{await call('logout')}catch{}LS.set('rw-token',null);location.reload()}
document.addEventListener('DOMContentLoaded',()=>{if(/KAKAOTALK/i.test(navigator.userAgent))location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(location.href);
 if(!C.url){G().hidden=false;G().innerHTML='<div class="gb"><h1>EVER-RUN</h1><p>아직 준비 중이에요.</p></div>';return}token&&!(tk&&back.act==='login')?enter():door()});
return{ready,social,get note(){const t=back?.msg;back=null;return t},db,dl,call,say,push,logout,newId,get me(){return me},async refresh(){await pulling?.catch(()=>{});ver=null;return pull()},onCrew:f=>{crewSubs.add(f);if(crew)f(crew)},once:f=>onceSubs.add(f),onError:f=>errSubs.add(f)}})();
