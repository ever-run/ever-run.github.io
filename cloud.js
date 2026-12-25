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
async function save(c,i,data){const at=await call('save',{p_col:c,p_id:i,p_data:data});if(at)apply(c,i,data,stamp(at));fire(c)}
const newId=()=>Date.now().toString(36)+[...crypto.getRandomValues(new Uint8Array(9))].map(x=>(x%36).toString(36)).join('');
const snap=o=>({id:o.i,data:()=>structuredClone(o.data)}),list=(c,w)=>{const a=[];for(const o of docs.values())if(o.c===c&&o.data&&(!w||o.data[w[0]]===w[1]))a.push(snap(o));return{docs:a,empty:!a.length,metadata:{fromCache:false}}};
const ref=(c,i)=>({id:i,set:d=>save(c,i,JSON.parse(JSON.stringify(d))),delete:()=>save(c,i,null),onSnapshot(cb){const f=()=>{const o=docs.get(K(c,i));cb({data:()=>o?.data?structuredClone(o.data):undefined,metadata:{fromCache:false}})},s={c,f};subs.add(s);f();return()=>subs.delete(s)}});
const query=(c,w)=>({where:(k,_,v)=>query(c,[k,v]),limit:()=>query(c,w),get:async()=>list(c,w),onSnapshot(cb){const s={c,f:()=>cb(list(c,w))};subs.add(s);s.f();return()=>subs.delete(s)},doc:i=>ref(c,i||newId())});
const db={collection:c=>query(c),doc:p=>{const[c,i]=p.split('/');return ref(c,i)}};
/* 파일 저장 */
const dl={async save({filename,data}){const b=data instanceof Blob?data:new Blob([data],{type:/csv$/.test(filename)?'text/csv':'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);await new Promise(r=>setTimeout(r,400))}};
/* 들어오는 화면 */
const MSG={wrong:l=>'이름이나 비밀번호가 맞지 않아요.'+(l.left&&l.left<4?` ${l.left}번 더 틀리면 잠시 잠겨요.`:''),locked:l=>`여러 번 틀려서 잠겼어요. ${l.minutes>=60?Math.ceil(l.minutes/60)+'시간':l.minutes+'분'} 뒤에 다시 해 보세요. 급하면 운영자에게 비밀번호 재설정을 부탁하세요.`,name_format:()=>'이름은 한글, 영문, 숫자로 2~20자까지 쓸 수 있어요.',name_taken:()=>'이미 있는 이름이에요. 이름이 같은 회원이 있으면 "홍길동77"처럼 실명 뒤에 숫자를 붙여 적어 주세요. 가입한 적이 있으면 로그인하세요.',pin_format:()=>'비밀번호는 숫자 네 자리예요.',pin_easy:()=>'1234, 1977이나 같은 숫자 네 개는 너무 쉬워요. 다른 번호로 정해 주세요.',crew_full:r=>`회원 ${r.max}명이 모두 차서 모집이 끝났어요. 자리가 나면 다시 신청해 주세요.`,full:()=>'가입 신청이 너무 많아요. 운영자에게 알려 주세요.'};
const say=r=>MSG[r.error]?.(r)||'처리하지 못했어요. 잠시 뒤 다시 해 주세요.';
const G=()=>document.getElementById('gate');
const pinBox=(id,label,auto)=>`<label>${label}<input id="${id}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="${auto}" required></label>`;
function gate(join){const g=G();g.hidden=false;g.innerHTML=`<div class="gb"><h1>EVER-RUN</h1><div class="gi"><strong>EVER-RUN은 함께 오래 달리는 사람들의 기록장이에요.</strong><ul><li>달리기와 보강운동 기록</li><li>회원들의 오늘·월간·연간 거리 함께 보기</li><li>대회 기록과 목표 관리</li><li>운영자가 승인하면 바로 시작</li></ul></div><form novalidate><div class="gs"><button type="button" aria-pressed="${!join}" data-g="0">로그인</button><button type="button" aria-pressed="${!!join}" data-g="1">처음 가입</button></div>
 <label>${join?"이름 (실명)":"이름"}<input id="gn" maxlength="20" autocomplete="username" required></label>${pinBox('gp','비밀번호 (숫자 네 자리)',join?'new-password':'current-password')}${join?pinBox('gq','비밀번호 한 번 더','new-password')+'<p class="gh" style="margin:0 0 4px;color:var(--bad);font-weight:700">비밀번호를 잊으면 내 기록을 다시 못 볼 수 있어요. 꼭 기억해 두세요.</p>':''}<p id="gm" role="alert"></p><button class="go">${join?'가입 신청':'로그인'}</button>${join?'<ol class="gh" style="padding-left:20px;line-height:1.6;word-break:keep-all"><li>운영자가 실명을 보고 승인하면 쓸 수 있어요.</li><li>실명, 월목표, 달린 날짜와 거리, 시간은 모든 회원에게 보여요.</li><li>심박, 메모, 대회 기록, 부상 등록은 운영자 외 다른 회원에게 보이지 않아요.</li><li>3개월 동안 달리기 기록이 없으면 탈퇴 처리될 수 있어요. 부상 중이면 My Page에서 등록해 주세요.</li></ol>':''}<p class="gh" style="text-align:center;margin-top:16px"><a href="https://open.kakao.com/me/77runner_bae12" target="_blank" rel="noopener" style="color:inherit">운영자에게 문의하기</a></p></form></div>`;
 const $=i=>document.getElementById(i),m=t=>$('gm').textContent=t;g.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{const n=$('gn').value;gate(b.dataset.g==='1');$('gn').value=n});
 g.querySelector('form').onsubmit=async e=>{e.preventDefault();const n=$('gn').value.trim(),p=$('gp').value,b=g.querySelector('.go');if(!n)return m('이름을 넣어 주세요.');if(!/^\d{4}$/.test(p))return m(MSG.pin_format());if(join&&p!==$('gq').value)return m('비밀번호 두 개가 서로 달라요.');b.disabled=true;m('');
  try{const r=await rpc(join?'join':'login',{p_name:n,p_pin:p});if(r.error){m(say(r));b.disabled=false;return}token=r.token;LS.set('rw-token',token);enter()}catch{m('연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요.');b.disabled=false}}}
function wait(name){const g=G();g.hidden=false;g.innerHTML=`<div class="gb"><h1>EVER-RUN</h1><h2></h2><p>운영자에게 가입했다고 알려 주세요. 승인되면 이 화면이 저절로 바뀌어요.</p><button class="go" id="gr">다시 확인</button><button id="gx">다른 이름으로 들어가기</button></div>`;g.querySelector('h2').textContent=name+'님, 승인을 기다리고 있어요.';document.getElementById('gr').onclick=enter;document.getElementById('gx').onclick=logout;clearTimeout(timer);timer=setTimeout(enter,30000)}
/* 가입 신청 알림: 운영자와 부운영자가 이 기기에서 켜고 끈다. 다른 회원이 이 기기로 들어오면 꺼진다 */
const lead=()=>me?.role==='admin'||me?.role==='sub',pushOK=()=>'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
const push={st:'',cb:null,set(v){if(v!==push.st){push.st=v;push.cb?.()}},
 async sub(){const g=await navigator.serviceWorker.getRegistration();return g?await g.pushManager.getSubscription():null},
 async sync(){try{if(!pushOK())return push.set('none');const s=await push.sub();if(!lead()){if(s)await push.off();return}
  push.set(Notification.permission==='denied'?'denied':s&&(await call('push',{p_act:'has',p_sub:{endpoint:s.endpoint}})).on?'on':'off')}catch{push.set('off')}},
 async on(){if(await Notification.requestPermission()!=='granted'){push.set(Notification.permission==='denied'?'denied':'off');return false}
  const{key}=await call('push',{p_act:'key'});if(!key)throw new Error('no_key');await navigator.serviceWorker.register('sw.js');const g=await navigator.serviceWorker.ready;
  await(await g.pushManager.getSubscription())?.unsubscribe();
  const s=(await g.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})).toJSON();await call('push',{p_act:'on',p_sub:{endpoint:s.endpoint,p256dh:s.keys.p256dh,auth:s.keys.auth}});push.set('on');return true},
 async off(){if(!pushOK())return;const s=await push.sub();if(s){await call('push',{p_act:'off',p_sub:{endpoint:s.endpoint}}).catch(()=>{});await s.unsubscribe()}push.set('off')}};
let done;const ready=new Promise(r=>done=r);
async function enter(){clearTimeout(timer);let r;try{r=await pull()}catch{const g=G();g.hidden=false;g.innerHTML='<div class="gb"><h1>EVER-RUN</h1><p>연결하지 못했어요. 인터넷을 확인해 주세요.</p><button class="go" id="gr">다시 연결</button></div>';document.getElementById('gr').onclick=enter;return}
 if(r.status==='ok'){G().hidden=true;G().innerHTML='';tick();push.sync();return done()}if(r.status==='pending')return wait(r.name);token=null;LS.set('rw-token',null);gate()}
async function logout(){try{await push.off()}catch{}try{await call('logout')}catch{}LS.set('rw-token',null);location.reload()}
document.addEventListener('DOMContentLoaded',()=>{if(/KAKAOTALK/i.test(navigator.userAgent))location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(location.href);
 if(!C.url){G().hidden=false;G().innerHTML='<div class="gb"><h1>EVER-RUN</h1><p>아직 준비 중이에요.</p></div>';return}token?enter():gate()});
return{ready,db,dl,call,say,push,logout,newId,get me(){return me},async refresh(){await pulling?.catch(()=>{});ver=null;return pull()},onCrew:f=>{crewSubs.add(f);if(crew)f(crew)},once:f=>onceSubs.add(f),onError:f=>errSubs.add(f)}})();
