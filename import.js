/* 삼성헬스 "개인 데이터 다운로드", 가민 커넥트 "CSV 내보내기", 스트라바 "계정 다운로드" 파일에서 달리기만 꺼낸다.
   이 기기 안에서만 읽고, 운동 기록 파일이 아닌 것은 열지 않는다 */
window.RUNFILE=(()=>{
const NAME=/(^|\/)com\.samsung\.s?health\.exercise\.\d+[^/]*\.csv$/i,P='com.samsung.health.exercise.';
const err=c=>Object.assign(new Error(c),{code:c});
const WANT=n=>NAME.test(n)||/(^|\/)activities\.csv$/i.test(n);
/* 압축 파일이면 목록만 보고 운동 기록 파일만 푼다 */
async function unzip(file){const tail=await file.slice(Math.max(0,file.size-70000)).arrayBuffer(),t=new DataView(tail);let e=tail.byteLength-22;while(e>=0&&t.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw err('zip');
 const size=t.getUint32(e+12,true),off=t.getUint32(e+16,true),b=await file.slice(off,off+size).arrayBuffer(),d=new DataView(b),out=[];
 for(let i=0;i+46<=b.byteLength&&d.getUint32(i,true)===0x02014b50;){const flag=d.getUint16(i+8,true),how=d.getUint16(i+10,true),len=d.getUint32(i+20,true),n=d.getUint16(i+28,true),x=d.getUint16(i+30,true),c=d.getUint16(i+32,true),at=d.getUint32(i+42,true),name=new TextDecoder().decode(new Uint8Array(b,i+46,n));i+=46+n+x+c;if(!WANT(name))continue;
  if(flag&1)throw err('locked');const h=new DataView(await file.slice(at,at+30).arrayBuffer()),s=at+30+h.getUint16(26,true)+h.getUint16(28,true),raw=file.slice(s,s+len);
  if(how===0)out.push(await raw.text());else if(how===8&&window.DecompressionStream)out.push(await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());else throw err('zip')}
 return out}
function csv(t){const R=[];let r=[],v='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){v+='"';i++}else q=false}else v+=c}else if(c==='"'&&!v)q=true;else if(c===','){r.push(v);v=''}else if(c==='\n'){r.push(v.replace(/\r$/,''));R.push(r);r=[];v=''}else v+=c}if(v||r.length){r.push(v);R.push(r)}return R}
const head=r=>r.some(x=>/(^|\.)exercise_type$/.test(x.trim()))&&r.some(x=>/(^|\.)start_time$/.test(x.trim()));
/* 시각은 세계 표준시로 적혀 있어, 함께 적힌 시차를 더해 달린 곳의 날짜와 시각으로 바꾼다. 시차가 없으면 한국 시간으로 본다 */
function local(s,o){s=String(s||'').trim();let ms;if(/^\d{12,}$/.test(s))ms=+s;else{const m=s.match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/);if(!m)return null;ms=Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0))}
 let off=9*36e5;const z=String(o||'').trim(),m=z.match(/([+-])(\d\d):?(\d\d)$/);if(m)off=(m[1]==='-'?-1:1)*(+m[2]*60+ +m[3])*6e4;else if(/^-?\d+$/.test(z)&&Math.abs(+z)<=14*36e5)off=+z;else if(/^(UTC|GMT|Z)$/i.test(z))off=0;
 const d=new Date(ms+off);return isNaN(d)?null:{ms,date:d.toISOString().slice(0,10),start:d.toISOString().slice(11,16)}}
const rg=(v,a,b)=>v>=a&&v<=b?Math.round(v):null;
function samsung(R,h){const C={};R[h].forEach((x,i)=>{const k=x.trim();C[k.startsWith(P)?k.slice(P.length):k]??=i;if(k.startsWith(P))C[k.slice(P.length)]=i});
 const out=[];for(const r of R.slice(h+1)){const g=k=>C[k]==null?'':(r[C[k]]||'').trim(),n=k=>{const v=parseFloat(g(k));return Number.isFinite(v)&&v>0?v:0},ty=parseInt(g('exercise_type'));if(ty!==1002&&ty!==15005)continue;
  const w=local(g('start_time'),g('time_offset')),km=Math.round(n('distance')/10)/100,sec=Math.round(n('duration')/1000);if(!w||km<.3||km>500||!sec||sec/km<120)continue;
  /* 트레드밀은 걷기도 섞여 있어 1km에 9분보다 느리면 뺀다 */
  if(ty===15005&&sec/km>540)continue;
  const uid=g('datauuid').replace(/[^\w-]/g,'');out.push({id:'sh-'+(uid||w.ms),app:'삼성 헬스',ms:w.ms,date:w.date,start:w.start,km,sec,kind:ty===15005?'트레드밀':'이지',hr:rg(n('mean_heart_rate'),40,240),max:rg(n('max_heart_rate'),40,250),cad:rg(n('mean_cadence'),60,260),elev:rg(n('altitude_gain'),1,9000),kcal:rg(n('total_calorie')||n('calorie'),1,20000)})}
 return out}
/* 제목 줄에서 칸을 찾는다. 영어와 한국어 제목을 알고, 같은 제목이 둘이면 last 로 뒤의 것을 고른다 */
const col=(H,names,last)=>{const L=H.map((x,i)=>names.includes(x)?i:-1).filter(i=>i>=0);return L.length?L[last?L.length-1:0]:-1};
const norm=r=>r.map(x=>x.replace(/^\ufeff/,'').trim().toLowerCase());
const num=v=>{const n=parseFloat(String(v||'').replace(/,/g,''));return Number.isFinite(n)&&n>0?n:0};
const isStrava=r=>{const H=norm(r);return H.length>=13&&['activity id','활동 id'].includes(H[0])};
const isGarmin=r=>{const H=norm(r);return col(H,['activity type','활동 종류','활동 유형'])>=0&&col(H,['date','날짜'])>=0&&col(H,['distance','거리'])>=0&&!isStrava(r)};
const RUN=/\brun(ning)?\b|trailrun|virtualrun|달리기|러닝/i,IN=/treadmill|indoor|virtual|트레드밀|실내|가상/i;
const wall=ms=>{const d=new Date(ms+9*36e5);return{ms,date:d.toISOString().slice(0,10),start:d.toISOString().slice(11,16)}};
const MON=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
/* "Nov 17, 2023, 10:56:10 PM", "2023. 11. 17. 오후 10:56:10", "2023-11-17 22:56:10" 을 적힌 그대로의 시각으로 읽는다 */
function when(v){v=String(v||'').trim();let y,mo,d,m=v.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})/);if(m){y=+m[3];mo=MON.indexOf(m[1].toLowerCase())+1;d=+m[2]}else if(m=v.match(/^(\d{4})\D{1,3}(\d{1,2})\D{1,3}(\d{1,2})/)){y=+m[1];mo=+m[2];d=+m[3]}else return null;
 const t=v.slice(m[0].length).match(/(\d{1,2}):(\d\d)(?::(\d\d))?/);if(!t||mo<1||mo>12||d<1||d>31)return null;let h=+t[1];if(/pm|오후/i.test(v)&&h<12)h+=12;if(/am|오전/i.test(v)&&h===12)h=0;const x=Date.UTC(y,mo-1,d,h,+t[2],+(t[3]||0));return isNaN(x)?null:x}
/* 스트라바: 시각은 세계 표준시, 뒤쪽 거리 칸은 미터. 모르는 언어의 제목이면 정해진 자리로 읽는다 */
function strava(R,h){const H=norm(R[h]),at=(names,pos,last)=>{const i=col(H,names,last);return i>=0?i:H.length>=35?pos:-1},C={date:at(['activity date','활동 날짜'],1),type:at(['activity type','활동 유형'],3),m:at(['distance','거리'],17,true),mov:at(['moving time','이동 시간'],16),el:at(['elapsed time','경과 시간'],15,true),up:at(['elevation gain','고도 상승'],20),cad:at(['average cadence','평균 케이던스'],29),max:at(['max heart rate','최대 심박수'],30,true),hr:at(['average heart rate','평균 심박수'],31),kcal:at(['calories','칼로리'],34)},one=H.filter(x=>['distance','거리'].includes(x)).length===1,out=[];
 for(const r of R.slice(h+1)){const g=k=>r[C[k]]||'',ty=g('type');if(!RUN.test(ty))continue;const t=when(g('date')),km=Math.round(num(g('m'))/(one?1:1000)*100)/100,sec=Math.round(num(g('mov'))||num(g('el')));if(t==null||km<.3||km>500||!sec||sec/km<120)continue;
  let cad=num(g('cad'));if(cad&&cad<120)cad*=2;out.push({id:'st-'+(r[0].replace(/\W/g,'')||t),app:'스트라바',...wall(t),km,sec,kind:IN.test(ty)?'트레드밀':'이지',hr:rg(num(g('hr')),40,240),max:rg(num(g('max')),40,250),cad:rg(cad,60,260),elev:rg(num(g('up')),1,9000),kcal:rg(num(g('kcal')),1,20000)})}
 return out}
/* 가민: 시각은 달린 곳의 시각. 요즘 파일은 "시간"을 분까지만 적어 주기도 해서, 그때는 평균 페이스와 맞는 이동 시간이나 경과 시간을 쓴다 */
const hms3=v=>{const m=String(v||'').trim().match(/^(\d+):(\d\d):(\d\d)(?:[.,]\d+)?$/);return m?+m[1]*3600+ +m[2]*60+ +m[3]:0};
function garmin(R,h){const H=norm(R[h]),at=(...n)=>col(H,n),C={type:at('activity type','활동 종류','활동 유형'),date:at('date','날짜'),km:at('distance','거리'),t:at('time','시간'),pace:at('avg pace','평균 페이스'),mov:at('moving time','이동 시간'),el:at('elapsed time','경과 시간'),hr:at('avg hr','평균 심박','평균 심박수','평균심박'),max:at('max hr','최대심박','최대 심박','최대 심박수','최고 심박'),cad:at('avg run cadence','평균 달리기 케이던스'),up:at('total ascent','총 상승'),kcal:at('calories','칼로리')},out=[];let bad=0;
 for(const r of R.slice(h+1)){const g=k=>(r[C[k]]||'').trim(),ty=g('type');if(!RUN.test(ty))continue;const t=when(g('date'));if(t==null){bad++;continue}
  let km=num(g('km')),sec=hms3(g('t'));const p=g('pace').match(/^(\d+):(\d\d)$/),pace=p?+p[1]*60+ +p[2]:0,alt=[hms3(g('mov')),hms3(g('el'))].filter(Boolean);
  if(!sec){const est=pace*km,m=g('t').match(/^(\d+):(\d\d)$/);sec=est?alt.find(x=>Math.abs(x-est)<=Math.max(5,est*.01))||Math.round(est):alt[0]||(m?+m[1]*3600+ +m[2]*60:0)}
  if(sec&&sec/km<100&&sec/km*1000<1500)km/=1000;/* 트랙처럼 미터로 적힌 것 */
  km=Math.round(km*100)/100;if(km<.3||km>500||!sec||sec/km<120)continue;out.push({id:'ga-'+new Date(t).toISOString().replace(/\D/g,'').slice(0,14),app:'가민',...wall(t-9*36e5),km,sec,kind:IN.test(ty)?'트레드밀':'이지',hr:rg(num(g('hr')),40,240),max:rg(num(g('max')),40,250),cad:rg(num(g('cad')),60,260),elev:rg(num(g('up')),1,9000),kcal:rg(num(g('kcal')),1,20000)})}
 if(!out.length&&bad)throw err('date');return out}
const KIND=[[head,samsung],[isStrava,strava],[isGarmin,garmin]];
const find=R=>{for(const[f,g]of KIND){const h=R.slice(0,4).findIndex(f);if(h>=0)return[g,h]}return null};
const runs=t=>{const R=csv(t.replace(/^\ufeff/,'')),k=find(R);if(!k)throw err('format');return k[0](R,k[1])};
/* 시계와 폰이 같은 달리기를 따로 적어 둔 것은 하나만 남긴다 */
const uniq=a=>{const o=[];for(const x of a.sort((p,q)=>p.ms-q.ms||q.km-p.km))if(!o.some(y=>y.id===x.id||x.ms<y.ms+y.sec*1000&&Math.abs(x.ms-y.ms)<6e5&&Math.abs(x.km-y.km)<=Math.max(.1,y.km*.05)))o.push(x);return o};
async function read(files){const T=[];for(const f of files){if(NAME.test(f.name))T.push(await f.text());else if(/com\.samsung/i.test(f.name))continue;else if(/\.zip$/i.test(f.name))T.push(...await unzip(f));
  /* 이름으로 알 수 없는 파일은 첫 줄만 보고, 아는 형식일 때만 마저 읽는다 */
  else if(/\.(csv|txt)$/i.test(f.name)||files.length===1){if(find(csv((await f.slice(0,20000).text()).replace(/^\ufeff/,'')).slice(0,4)))T.push(await f.text())}}
 if(!T.length)throw err('nofile');return uniq(T.flatMap(runs))}
return{read}})();
