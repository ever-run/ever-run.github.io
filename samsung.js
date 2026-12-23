/* 삼성헬스 "개인 데이터 다운로드" 파일에서 달리기만 꺼낸다. 이 기기 안에서만 읽고, 운동 기록 파일이 아닌 것은 열지 않는다 */
window.SHEALTH=(()=>{
const NAME=/(^|\/)com\.samsung\.s?health\.exercise\.\d+[^/]*\.csv$/i,P='com.samsung.health.exercise.';
const err=c=>Object.assign(new Error(c),{code:c});
/* 압축 파일이면 목록만 보고 운동 기록 파일 하나만 푼다 */
async function unzip(file){const tail=await file.slice(Math.max(0,file.size-70000)).arrayBuffer(),t=new DataView(tail);let e=tail.byteLength-22;while(e>=0&&t.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw err('zip');
 const size=t.getUint32(e+12,true),off=t.getUint32(e+16,true),b=await file.slice(off,off+size).arrayBuffer(),d=new DataView(b),out=[];
 for(let i=0;i+46<=b.byteLength&&d.getUint32(i,true)===0x02014b50;){const flag=d.getUint16(i+8,true),how=d.getUint16(i+10,true),len=d.getUint32(i+20,true),n=d.getUint16(i+28,true),x=d.getUint16(i+30,true),c=d.getUint16(i+32,true),at=d.getUint32(i+42,true),name=new TextDecoder().decode(new Uint8Array(b,i+46,n));i+=46+n+x+c;if(!NAME.test(name))continue;
  if(flag&1)throw err('locked');const h=new DataView(await file.slice(at,at+30).arrayBuffer()),s=at+30+h.getUint16(26,true)+h.getUint16(28,true),raw=file.slice(s,s+len);
  if(how===0)out.push(await raw.text());else if(how===8&&window.DecompressionStream)out.push(await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());else throw err('zip')}
 return out}
function csv(t){const R=[];let r=[],v='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){v+='"';i++}else q=false}else v+=c}else if(c==='"'&&!v)q=true;else if(c===','){r.push(v);v=''}else if(c==='\n'){r.push(v.replace(/\r$/,''));R.push(r);r=[];v=''}else v+=c}if(v||r.length){r.push(v);R.push(r)}return R}
const head=r=>r.some(x=>/(^|\.)exercise_type$/.test(x.trim()))&&r.some(x=>/(^|\.)start_time$/.test(x.trim()));
/* 시각은 세계 표준시로 적혀 있어, 함께 적힌 시차를 더해 달린 곳의 날짜와 시각으로 바꾼다. 시차가 없으면 한국 시간으로 본다 */
function local(s,o){s=String(s||'').trim();let ms;if(/^\d{12,}$/.test(s))ms=+s;else{const m=s.match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/);if(!m)return null;ms=Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0))}
 let off=9*36e5;const z=String(o||'').trim(),m=z.match(/([+-])(\d\d):?(\d\d)$/);if(m)off=(m[1]==='-'?-1:1)*(+m[2]*60+ +m[3])*6e4;else if(/^-?\d+$/.test(z)&&Math.abs(+z)<=14*36e5)off=+z;else if(/^(UTC|GMT|Z)$/i.test(z))off=0;
 const d=new Date(ms+off);return isNaN(d)?null:{ms,date:d.toISOString().slice(0,10),start:d.toISOString().slice(11,16)}}
function runs(t){const R=csv(t.replace(/^\ufeff/,'')),h=R.slice(0,4).findIndex(head);if(h<0)throw err('format');const C={};R[h].forEach((x,i)=>{const k=x.trim();C[k.startsWith(P)?k.slice(P.length):k]??=i;if(k.startsWith(P))C[k.slice(P.length)]=i});
 const out=[];for(const r of R.slice(h+1)){const g=k=>C[k]==null?'':(r[C[k]]||'').trim(),n=k=>{const v=parseFloat(g(k));return Number.isFinite(v)&&v>0?v:0},ty=parseInt(g('exercise_type'));if(ty!==1002&&ty!==15005)continue;
  const w=local(g('start_time'),g('time_offset')),km=Math.round(n('distance')/10)/100,sec=Math.round(n('duration')/1000);if(!w||km<.3||km>500||!sec||sec/km<120)continue;
  /* 트레드밀은 걷기도 섞여 있어 1km에 9분보다 느리면 뺀다 */
  if(ty===15005&&sec/km>540)continue;
  const rg=(v,a,b)=>v>=a&&v<=b?Math.round(v):null;out.push({uid:g('datauuid').replace(/[^\w-]/g,''),ms:w.ms,date:w.date,start:w.start,km,sec,kind:ty===15005?'트레드밀':'이지',hr:rg(n('mean_heart_rate'),40,240),max:rg(n('max_heart_rate'),40,250),cad:rg(n('mean_cadence'),60,260),elev:rg(n('altitude_gain'),1,9000),kcal:rg(n('total_calorie')||n('calorie'),1,20000)})}
 return out}
/* 시계와 폰이 같은 달리기를 따로 적어 둔 것은 하나만 남긴다 */
const uniq=a=>{const o=[];for(const x of a.sort((p,q)=>p.ms-q.ms||q.km-p.km))if(!o.some(y=>y.uid&&y.uid===x.uid||x.ms<y.ms+y.sec*1000&&Math.abs(x.ms-y.ms)<6e5&&Math.abs(x.km-y.km)<=Math.max(.1,y.km*.05)))o.push(x);return o};
async function read(files){let T=[],seen=false;for(const f of files){if(NAME.test(f.name)){seen=true;T.push(await f.text())}else if(/\.zip$/i.test(f.name)){const z=await unzip(f);if(z.length)seen=true;T.push(...z)}}
 /* 폰이 파일 이름을 바꿔 준 경우: 하나만 골랐으면 첫 줄을 보고 운동 기록인지 확인한다 */
 if(!seen&&files.length===1&&!/com\.samsung/i.test(files[0].name)&&!/\.zip$/i.test(files[0].name)&&head(csv(await files[0].slice(0,20000).text()).slice(0,4).flat())){seen=true;T.push(await files[0].text())}
 if(!seen)throw err('nofile');return uniq(T.flatMap(runs))}
return{read}})();
