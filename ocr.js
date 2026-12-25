/* 폰 안에서 스크린샷 글자를 읽어 달리기와 대회 기록으로 바꾼다. 사진은 밖으로 나가지 않는다 */
window.OCR=(()=>{
let worker=null;const err=(m,code)=>Object.assign(new Error(m),{code});
const base=()=>new URL('ocr/',document.baseURI).href;
const load=()=>new Promise((ok,no)=>{if(window.Tesseract)return ok();const s=document.createElement('script');s.src=base()+'tesseract.min.js';s.onload=ok;s.onerror=()=>{s.remove();no(err('load'))};document.head.append(s)});
/* 한글은 한글 모델이, 숫자와 단위는 영문 모델이 훨씬 잘 읽어서 둘 다 돌려 합친다 */
const getWorker=()=>worker??=(async()=>{await load();return Promise.all(['kor','eng'].map(async l=>{const w=await Tesseract.createWorker(l,1,{workerPath:base()+'worker.min.js',corePath:base(),langPath:base().replace(/\/$/,''),workerBlobURL:false});await w.setParameters({tessedit_pageseg_mode:'11'});return w}))})().catch(e=>{worker=null;throw e});
/* 배경이 복잡하거나 글자가 얇을 때 다시 읽을 그림: white는 흰 글자만, black은 검은 글자만, local은 둘레보다 뚜렷한 글자만 남긴다 */
function mask(src,mode,k=1){const W=Math.round(src.width*k),H=Math.round(src.height*k),c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(src,0,0,W,H);const im=g.getImageData(0,0,W,H),d=im.data,n=W*H,put=(i,v)=>{d[i*4]=d[i*4+1]=d[i*4+2]=v};
 if(mode==='white')for(let i=0;i<n;i++){const v=Math.min(d[i*4],d[i*4+1],d[i*4+2]);put(i,v>=235?0:v<=175?255:Math.round((235-v)*4.25))}
 else if(mode==='black')for(let i=0;i<n;i++){const v=Math.max(d[i*4],d[i*4+1],d[i*4+2]);put(i,v<=60?0:v>=130?255:Math.round((v-60)*3.64))}
 else{const y=new Uint8Array(n),S=new Float64Array((W+1)*(H+1)),R=Math.round(W*.035);let m=0;for(let i=0;i<n;i++)m+=y[i]=(d[i*4]*77+d[i*4+1]*150+d[i*4+2]*29)>>8;
  for(let j=0;j<H;j++)for(let i=0,t=0;i<W;i++){t+=y[j*W+i];S[(j+1)*(W+1)+i+1]=S[j*(W+1)+i+1]+t}
  const light=m/n<128;for(let j=0;j<H;j++)for(let i=0;i<W;i++){const a=Math.max(0,i-R),b=Math.min(W,i+R),e=Math.max(0,j-R),f=Math.min(H,j+R),q=(S[f*(W+1)+b]-S[e*(W+1)+b]-S[f*(W+1)+a]+S[e*(W+1)+a])/((b-a)*(f-e)),v=(y[j*W+i]-q)*(light?1:-1);put(j*W+i,255-Math.max(0,Math.min(255,(v-8)*5)))}}
 g.putImageData(im,0,0);return c}
async function open1(file){try{return await createImageBitmap(file)}catch{const u=URL.createObjectURL(file);try{const i=new Image();i.src=u;await i.decode();return await createImageBitmap(i)}catch{throw err('image','image')}finally{URL.revokeObjectURL(u)}}}
/* 확인 화면에서 기록 옆에 보일 작은 사진. 폰이 느려지지 않게 4KB쯤으로 줄인다 */
const thumb=c=>{const t=document.createElement('canvas');t.width=120;t.height=Math.max(40,Math.min(200,Math.round(c.height*120/c.width)));t.getContext('2d').drawImage(c,0,0,120,c.height*120/c.width);return t.toDataURL('image/jpeg',.7)};
async function prep(file,big){const b=await open1(file);
 const W=big?Math.min(2200,Math.max(1700,b.width)):Math.min(1200,Math.max(1000,b.width)),k=W/b.width,c=document.createElement('canvas');c.width=W;c.height=Math.min(6000,Math.round(b.height*k));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(b,0,0,W,b.height*k);b.close?.();if(big)unrule(c,g);return c}
/* 표의 괘선은 글자 읽기를 방해해서 긴 가로줄과 세로줄을 지운다 */
function unrule(c,g){const W=c.width,H=c.height,im=g.getImageData(0,0,W,H),d=im.data,n=W*H,ink=new Uint8Array(n),del=new Uint8Array(n);for(let i=0;i<n;i++)ink[i]=(d[i*4]*77+d[i*4+1]*150+d[i*4+2]*29)>>8<205?1:0;
 const run=(len,step,lines,jump,min)=>{for(let l=0;l<lines;l++){let a=0;for(let k=0;k<=len;k++){if(k<len&&ink[l*jump+k*step])continue;if(k-a>min)for(let q=a;q<k;q++)del[l*jump+q*step]=1;a=k+1}}};
 run(W,1,H,W,W*.14);run(H,W,W,1,W*.14);
 /* 색칠한 칸이나 어두운 화면은 줄이 아니므로, 지울 곳이 많으면 그대로 둔다 */
 let m=0;for(let i=0;i<n;i++)m+=del[i];if(!m||m>n*.06)return;for(let i=0;i<n;i++)if(del[i])for(const j of[i,i-1,i+1,i-W,i+W])if(j>=0&&j<n)d[j*4]=d[j*4+1]=d[j*4+2]=255;g.putImageData(im,0,0)}
const HAN=/[가-힣]/;
function lines(data){const L=[];for(const b of data.blocks||[])for(const p of b.paragraphs)for(const l of p.lines){const ws=l.words.filter(x=>x.confidence>20&&x.text.trim()).map(x=>({t:x.text,c:x.confidence,x0:x.bbox.x0,x1:x.bbox.x1,y0:x.bbox.y0,y1:x.bbox.y1}));if(ws.length)L.push(...split(ws))}return L}
const cover=(a,b)=>{const x=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),y=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0);return x>0&&y>0?x*y/Math.min((a.x1-a.x0)*(a.y1-a.y0),(b.x1-b.x0)*(b.y1-b.y0)):0};
async function read(file,signal,big){const stop=()=>err('cancelled','cancelled');if(signal?.aborted)throw stop();const w=await getWorker();if(signal?.aborted)throw stop();const c=await prep(file,big);let quit;
 const off=new Promise((_,no)=>{quit=()=>{no(stop());w.forEach(x=>x.terminate());worker=null};signal?.addEventListener('abort',quit,{once:true})});
 const scan=async c=>{const[k,e]=(await Promise.race([Promise.all(w.map(x=>x.recognize(c,{},{blocks:true,text:false}))),off])).map(r=>lines(r.data)),han=k.filter(l=>HAN.test(l.t)&&!e.some(n=>cover(n,l)>.5&&n.c>l.c+12&&/[a-z]{3}/i.test(n.t))),num=e.filter(l=>/\d/.test(l.t)&&!han.some(h=>cover(h,l)>.5&&/\d/.test(h.t))),word=e.filter(l=>!/\d/.test(l.t)&&/[a-z]{4}/i.test(l.t)&&!han.some(h=>cover(h,l)>.3)),rest=k.filter(l=>!HAN.test(l.t)&&/\d/.test(l.t)&&!num.some(n=>cover(n,l)>.3));
  return{W:c.width,H:c.height,lines:rows([...han,...num,...word,...rest])}};
 /* 한 번에 다 읽히면 그대로 쓰고, 빠진 값이 있을 때만 그림을 바꿔 다시 읽는다 */
 try{const p=await scan(c);p.th=thumb(c);if(full(p,big))return p;p.alts=[];for(const[m,k]of[['white',1],['local',1],['black',1],['local',1.5]]){if(k>1&&c.width*k>2300)continue;const q=await scan(mask(c,m,k));p.alts.push(q);if(full(big?q:best(p),big))break}return p}finally{signal?.removeEventListener('abort',quit)}}
/* 멀리 떨어진 낱말은 다른 칸으로 나눈다 */
function split(ws){const out=[];let cur=[];for(const w of ws){const p=cur[cur.length-1];if(p&&w.x0-p.x1>Math.max(p.y1-p.y0,w.y1-w.y0)*1.1){out.push(cur);cur=[]}cur.push(w)}out.push(cur);return out.map(box)}
const box=ws=>({c:ws.reduce((a,w)=>a+w.c,0)/ws.length,t:ws.map((w,i)=>{const q=ws[i-1];return(i&&!(/[가-힣]$/.test(q.t)&&/^[가-힣]/.test(w.t)&&w.x0-q.x1<Math.max(q.y1-q.y0,w.y1-w.y0)*.22)?' ':'')+w.t}).join(''),x0:Math.min(...ws.map(w=>w.x0)),x1:Math.max(...ws.map(w=>w.x1)),y0:Math.min(...ws.map(w=>w.y0)),y1:Math.max(...ws.map(w=>w.y1))});
const rows=L=>L.sort((a,b)=>(a.y0+a.y1)-(b.y0+b.y1)||a.x0-b.x0);
/* 흔한 오독 바로잡기 */
const fix=t=>t.normalize('NFC').replace(/([가-힣])\s(?=[가-힣](?:[\s\d]|$))/g,'$1').replace(/(?<=(?:^|\s)[가-힣])\s(?=[가-힣]{2})/g,'').replace(/[′’‘`´]/g,"'").replace(/[″“”]/g,'"').replace(/''/g,'"').replace(/(\d)\s*[.,]\s+(\d)/g,'$1.$2').replace(/(\d)\s*:\s*(\d)/g,'$1:$2').replace(/(?<=\d)[oO](?=[\d.:,]|\b)|(?<=[.:,])[oO](?=\d)/g,'0').replace(/(?<=[\d:.,])[lI|](?=[\d:.,]|\b)/g,'1').replace(/(\d)\s*(?:k\s?m|K\s?M|Km|㎞)(?![a-z])/g,'$1 km');
const p2=n=>String(n).padStart(2,'0'),pad=(y,m,d)=>{const q=new Date(y,m-1,d);return q.getMonth()===m-1&&q.getDate()===d?y+'-'+p2(m)+'-'+p2(d):''};
const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12},WD='일월화수목금토';
function date(t,today,past){const Y=+today.slice(0,4),near=(m,d)=>{let s=pad(Y,m,d);return s&&s>today?pad(Y-1,m,d):s};let m;const s=t.replace(/\s+/g,' ');
 if(m=s.match(/(20\d\d)\s?[년.\-/]\s?(\d{1,2})\s?[월.\-/]\s?(\d{1,2})(?!\d)/))return pad(+m[1],+m[2],+m[3]);
 if(m=s.match(/(?<!\d)(\d{2})[.\-/]\s?(\d{1,2})[.\-/]\s?(\d{1,2})(?!\d)/)){const q=pad(2000+ +m[1],+m[2],+m[3]);if(q&&q<=today)return q}
 if(m=s.match(/(?<!\d)(\d{1,2})\s?월\s?(\d{1,2})\s?일/))return near(+m[1],+m[2]);
 if(m=s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s(\d{1,2})(?:st|nd|rd|th)?(?:,?\s(20\d\d))?/i)){const M=MON[m[1].toLowerCase()];return m[3]?pad(+m[3],M,+m[2]):near(M,+m[2])}
 if(m=s.match(/\b(\d{1,2})\s(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s(20\d\d))?/i)){const M=MON[m[2].toLowerCase()];return m[3]?pad(+m[3],M,+m[1]):near(M,+m[1])}
 if(past)return'';const D=new Date(+today.slice(0,4),+today.slice(5,7)-1,+today.slice(8)),back=n=>{const q=new Date(D);q.setDate(q.getDate()-n);return pad(q.getFullYear(),q.getMonth()+1,q.getDate())};
 if(/(^|\s)(오늘|today)(\s|$|,|의)/i.test(s))return back(0);if(/(^|\s)(어제|yesterday)(\s|$|,)/i.test(s))return back(1);
 if(m=s.match(/(^|\s)([월화수목금토일])요일/))return back((D.getDay()-WD.indexOf(m[2])+7)%7);
 return''}
const clock=t=>{let m=t.match(/(오전|오후|am|pm)\s?(\d{1,2}):(\d\d)(?!:?\d)/i);if(!m){const n=t.match(/(?<![\d:])(\d{1,2}):(\d\d)\s?(am|pm)\b/i);if(n)m=[n[0],n[3],n[1],n[2]]}if(!m)return'';let h=+m[2]%12;if(/오후|pm/i.test(m[1]))h+=12;return+m[3]<60?p2(h)+':'+m[3]:''};
const secs=s=>{const a=s.split(':').map(Number);return a.length===3?a[0]*3600+a[1]*60+a[2]:a[0]*60+a[1]};
const LAB={km:/^(총\s?)?거리|distance|^킬로미터|kilomet/i,time:/시간|\btime\b|duration/i,pace:/페이스|pace/i,hr:/심박|heart|\bhr\b|bpm/i,cad:/케이던스|cadence|spm|보폭수|걸음 수\/분/i,elev:/고도|상승|elev|ascent|gain/i,kcal:/칼로리|kcal|calor|열량/i};
/* 이름표와 가장 가까운 값: 같은 줄 오른쪽이거나 바로 위아래 */
function near(L,lab,ok,not){let best=null;for(const a of L){if(!lab.test(a.t)||not?.test(a.t))continue;const h=a.y1-a.y0;for(const b of L){const v=ok(b.t);if(v==null)continue;let s;if(a===b)s=0;else{const ox=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),oy=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0),cx=Math.abs((a.x0+a.x1)-(b.x0+b.x1))/2;
   if(oy>0&&b.x0>=a.x1)s=(b.x0-a.x1)*.5+h;else if(ox>-h||cx<h*3){const gap=b.y0>a.y0?b.y0-a.y1:a.y0-b.y1;if(gap>h*4)continue;s=Math.max(0,gap)+Math.min(cx,Math.abs(a.x0-b.x0))*.3}else continue}
  if(!best||s<best.s)best={s,v,b}}}return best}
const rg=(re,lo,hi,f=Number)=>t=>{const m=t.match(re);if(!m)return null;const v=f(m[1]);return v>=lo&&v<=hi?v:null};
const dec=s=>+s.replace(',','.');
const APP=[[/garmin|가민|training effect|트레이닝 효과|body battery|바디 배터리/i,'가민'],[/strava|스트라바|상대적 노력|relative effort|kudos/i,'스트라바'],[/nike|나이키|\bnrc\b/i,'나이키 런'],[/samsung|삼성\s?헬스/i,'삼성 헬스'],[/coros|코로스/i,'코로스'],[/runday|런데이/i,'런데이'],[/suunto|순토/i,'순토'],[/polar|폴라/i,'폴라'],[/애플|apple|피트니스/i,'애플 피트니스']];
const KIND=[[/트레드밀|treadmill/i,'트레드밀'],[/트레일|trail/i,'트레일'],[/인터벌|interval/i,'인터벌'],[/템포|tempo/i,'템포'],[/회복|recovery/i,'회복'],[/장거리|\blsd\b|long run/i,'장거리']];
/* 화면 맨 위 상태 표시줄(시계, 배터리)은 뺀다 */
const body=p=>p.lines.map(l=>({...l,t:fix(l.t)})).filter(l=>!(l.y1<p.W*.09&&p.H>p.W*1.4));
function one(L,today){const txt=L.map(l=>l.t).join('\n'),o={type:'run',date:'',start:'',km:null,sec:null,hr:null,max:null,cad:null,elev:null,kcal:null,unsure:''};
 for(const l of L){o.date||=date(l.t,today,true);o.start||=clock(l.t)}
 /* 어제나 요일만 있으면 오늘을 기준으로 셈하므로, 예전에 찍은 캡처는 틀릴 수 있다 */
 if(!o.date){for(const l of L)o.date||=date(l.t,today);o.rel=!!o.date}
 let pace=null;for(const l of L){const m=l.t.match(/(?<!\d)(\d{1,2})'\s?(\d\d)(?!\d)/)||l.t.match(/(?<![\d:])(\d{1,2}):(\d\d)\s?(?:\/|per)\s?k?m/i);if(m&&+m[1]>=2&&+m[1]<16){pace=+m[1]*60+ +m[2];if(/평균|avg|average/i.test(l.t))break}}
 pace??=near(L,LAB.pace,t=>{const m=t.match(/(?<![\d:])(\d{1,2}):(\d\d)(?![:\d])/);return m&&+m[1]>=2&&+m[1]<16?secs(m[1]+':'+m[2]):null},/최고|최대|best|max/i)?.v??null;
 const T=[];for(const l of L){if(/오전|오후|\b[ap]m\b/i.test(l.t))continue;for(const m of l.t.matchAll(/(?<![\d:.])(\d{1,2}(?::\d\d){1,2})(?![\d:]|\s?\/)/g)){const v=secs(m[1]);if(v>=60&&m[1].split(':').slice(1).every(x=>+x<60))T.push({v,h:l.y1-l.y0})}for(const m of l.t.matchAll(/(?:(\d{1,2})\s?(?:시간|h)\s?)?(\d{1,2})\s?(?:분|m)\s?(\d{1,2})\s?(?:초|s)/g))T.push({v:(+m[1]||0)*3600+ +m[2]*60+ +m[3],h:l.y1-l.y0})}
 /* 거리 후보: km가 붙은 값, 이름표 옆의 값, 큰 숫자. 시간, 페이스와 맞는 것을 고른다 */
 const D=[];for(const l of L)for(const m of l.t.matchAll(/(?<![\d.,:'/])(\d{1,3}(?:[.,]\d{1,3})?)(\s?km(?!\s?\/?\s?h))?(?![\d:'"%])/g)){const v=dec(m[1]);if(v<.3||v>250||!m[2]&&!/[.,]\d\d$/.test(m[1])||/\/\s?$/.test(l.t.slice(0,m.index)))continue;D.push({v,s:(m[2]?3:0)+(/[.,]\d\d$/.test(m[1])?1.5:0)+(l.y1-l.y0)/45,h:l.y1-l.y0})}
 const lk=near(L,LAB.km,rg(/(?<![\d.,:])(\d{1,3}[.,]\d{1,2})(?![\d:])/,.3,250,dec));if(lk)D.forEach(d=>{if(d.v===lk.v)d.s+=2.5});
 for(const d of D)if(pace&&T.some(t=>Math.abs(t.v/d.v-pace)<8))d.s+=5;
 D.sort((a,b)=>b.s-a.s);const d=D[0];if(d&&(d.s>=3||pace&&d.s>=2)){o.km=d.v;o.q=d.s}
 if(o.km){const lt=near(L,LAB.time,t=>{const m=t.match(/(?<![\d:])(\d{1,2}(?::\d\d){1,2})(?![\d:])/);return m?secs(m[1]):null},/랩|lap|시작|start|회복/i)?.v,tt=near(L,/총 시간|경과|elapsed/i,t=>{const m=t.match(/(?<![\d:])(\d{1,2}(?::\d\d){1,2})(?![\d:])/);return m?secs(m[1]):null})?.v,fit=T.filter(t=>t.v/o.km>=140&&t.v/o.km<=1500);
  const good=v=>v&&v/o.km>=140&&v/o.km<=1500;let t=good(tt)?tt:good(lt)&&(!pace||Math.abs(lt/o.km-pace)<25)?lt:null;if(!t&&pace)t=fit.sort((a,b)=>Math.abs(a.v/o.km-pace)-Math.abs(b.v/o.km-pace)).find(x=>Math.abs(x.v/o.km-pace)<25)?.v;t??=fit.sort((a,b)=>b.h-a.h)[0]?.v??null;o.sec=t}
 o.pace=pace;const hr=rg(/(?<![\d.:])(\d{2,3})(?![\d.:])/,70,220);
 o.hr=near(L,/평균\s?심박|avg\.?\s?(hr|heart)|average heart|^심박수?$/i,hr,/최대|최고|max/i)?.v??null;o.max=near(L,/(최대|최고)\s?심박|max\.?\s?(hr|heart)/i,hr,/평균|avg/i)?.v??null;
 if(!o.hr){const b=L.flatMap(l=>[...l.t.matchAll(/(?<!\d)(\d{2,3})\s?bpm/gi)].map(m=>+m[1])).filter(v=>v>=70&&v<=220);if(b.length)o.hr=Math.min(...b)}if(o.max&&o.hr&&o.max<=o.hr)o.max=null;
 const cad=rg(/(?<![\d.:])(\d{3})(?![\d.:])/,120,230);o.cad=L.map(l=>rg(/(?<!\d)(\d{3})\s?spm/i,120,230)(l.t)).find(v=>v)??near(L,LAB.cad,cad,/최대|최고|max/i)?.v??null;
 o.elev=near(L,LAB.elev,rg(/(?<![\d.:])([\d,]{1,5})\s?m(?![a-z/])/i,0,5000,s=>+s.replace(/,/g,'')),/최[대고저]|max|min|하강|loss/i)?.v??null;
 o.kcal=L.map(l=>rg(/(?<![\d.])([\d,]{2,5})\s?(?:kcal|cal\b|칼로리)/i,20,6000,s=>+s.replace(/,/g,''))(l.t)).find(v=>v)??near(L,LAB.kcal,rg(/^\D{0,3}([\d,]{2,5})\D{0,3}$/,20,6000,s=>+s.replace(/,/g,'')))?.v??null;
 o.lab=/평균\s?심박/.test(txt);o.app=APP.find(([r])=>r.test(txt))?.[1]||'';o.kind=KIND.find(([r])=>r.test(txt))?.[1]||'이지';o.walk=/걷기|walking|자전거|사이클|cycling|수영|swim/i.test(txt)&&!/달리기|러닝|런닝|\brun/i.test(txt);return o}
const fits=o=>!o.pace||!o.km||!o.sec||Math.abs(o.sec/o.km-o.pace)<=15,now=()=>{const d=new Date;return pad(d.getFullYear(),d.getMonth()+1,d.getDate())};
const worth=o=>o.km?3+(o.q>=4)+(o.sec?2:0)+(o.date?1.5:0)+(o.pace&&o.sec&&fits(o)?2:0)+['hr','cad','elev','kcal'].filter(k=>o[k]).length*.3:0;
/* 여러 번 읽은 것 중 가장 잘 읽힌 것을 고르고, 빠진 칸만 다른 것에서 채운다 */
function best(p,today=now()){const A=[p,...(p.alts||[])].map(q=>{const o=parts0(q,today);return{o,w:Math.max(...o.map(worth))+(o.length>1?o.filter(x=>x.km&&x.sec).length*5:0)}}).sort((a,b)=>b.w-a.w),o=A[0].o;if(o.length>1)return o;const t=o[0];
 for(const{o:[x,y]}of A.slice(1)){if(y||x.km&&t.km&&Math.abs(x.km-t.km)>.06)continue;for(const k of EXTRA)if(!t[k]&&x[k]&&(k!=='sec'||!t.km||x.sec/t.km>=140&&x.sec/t.km<=1500&&fits({...t,sec:x.sec}))){t[k]=x[k];if(k==='date')t.rel=x.rel}t.pace??=x.pace;t.app||=x.app;t.walk||=x.walk}
 /* 거리가 시간, 페이스와 어긋나면 다른 그림에서 읽은 거리나 한 글자만 다른 거리 중 꼭 맞는 것으로 바꾼다 */
 if(t.km&&!fits(t)){const off=k=>Math.abs(t.sec/k-t.pace),s=String(t.km),C=A.flatMap(a=>a.o.map(x=>x.km)).filter(Boolean);let k=C.sort((a,b)=>off(a)-off(b))[0];if(off(k)>4){k=0;for(let i=0;i<s.length;i++)if(/\d/.test(s[i]))for(let n=0;n<10;n++){const v=+(s.slice(0,i)+n+s.slice(i+1));if(v>.3&&off(v)<=1.5&&(!k||off(v)<off(k)))k=v}}if(k&&k!==t.km){t.km=k;t.fixed=true}}
 if(t.max&&t.hr&&t.max<=t.hr)t.max=null;return o}
const full=(p,race)=>{if(race)return races([p],now(),'').races.length>0;const a=Array.isArray(p)?p:best(p);if(a.length>1)return a.every(o=>o.sec&&o.date);const o=a[0];return o.km?!!(o.sec&&o.date&&o.q>=4&&fits(o)&&!o.fixed&&!(o.lab&&!o.hr)):['hr','max','cad','elev','kcal'].filter(k=>o[k]).length>2};
const parts1=(p,today)=>best(p,today);
/* 활동 목록 화면: 거리가 붙은 줄이 여러 개이고 날짜도 여러 개면 날짜마다 나눈다 */
function parts0(p,today){const L=body(p),dl=L.filter(l=>date(l.t,today)),km=L.filter(l=>/(?<![\d.,])\d{1,3}[.,]\d{1,2}\s?km(?!\s?\/?\s?h)/.test(l.t));
 if(dl.length>1&&km.length>1&&new Set(dl.map(l=>date(l.t,today))).size>1){const ks=km.map(l=>l.y0),ds=dl.map(l=>l.y0),before=ds[0]<=ks[0]+5,out=[];for(let i=0;i<dl.length;i++){const a=before?ds[i]-25:i?ds[i-1]+25:0,b=before?(ds[i+1]??1e9)-25:ds[i]+25,o=one(L.filter(l=>l.y0>=a&&l.y0<b),today);if(o.km)out.push({...o,list:true})}if(out.length>1)return out}
 return[one(L,today)]}
const EXTRA=['date','start','sec','hr','max','cad','elev','kcal'];
function runs(ps,today){const out=[],note=[],miss=[];let bad=0,last=null;for(const p of ps){for(const o of parts1(p,today)){if(o.walk){note.push('걷기나 자전거 같은 활동은 넣지 않았어요.');continue}
   /* 거리가 없는 화면은 바로 앞 활동의 나머지 화면으로 본다 */
   if(!o.km){if(last&&!last.list&&['hr','max','cad','elev','kcal','date'].some(k=>o[k])&&(!o.date||!last.date||o.date===last.date)){for(const k of EXTRA)last[k]??=o[k],last[k]||=o[k];last.src.push(p.i)}else{bad++;miss.push(p.i)}continue}
   const same=last&&!last.list&&!o.list&&Math.abs(last.km-o.km)<.06&&(!last.date||!o.date||last.date===o.date);if(same){for(const k of EXTRA)last[k]||=o[k];last.src.push(p.i)}else{o.src=[p.i];out.push(last=o)}}}
 for(const o of out){const u=[];if(o.rel)u.push('날짜가 어제나 요일로만 나와서 오늘을 기준으로 넣었어요. 예전에 찍은 화면이면 날짜를 고쳐 주세요');if(!o.sec)u.push('시간을 못 읽었어요');else if(o.pace&&Math.abs(o.sec/o.km-o.pace)>15)u.push('거리와 시간이 페이스와 맞지 않아요');if(o.q<4||o.fixed)u.push('거리가 맞는지 봐 주세요');o.unsure=u.join('. ')}
 if(bad)note.push(`${bad}장에서는 거리를 찾지 못했어요.`);return{activities:out,miss,note:[...new Set(note)].join(' ')}}
/* 대회 */
const DS=[[/(?:42\.\d+|[풀폴둘포]\s?[코고]스|\bfull\b|(?<![가-힣])풀(?![가-힣]))/i,'full'],[/(?:21\.\d+|하프|\bhalf\b)/i,'half'],[/(?<![\d.])10\s?(?:km|k\b)/i,'10k'],[/(?<![\d.])5\s?(?:km|k\b)/i,'5k']],LIM={full:[7200,28800],half:[3500,14400],'10k':[1560,7200],'5k':[760,3600]};
const dist=t=>DS.find(([r])=>r.test(t))?.[1]||'',tms=t=>[...t.matchAll(/(?<![\d:])(\d{1,2}:\d\d(?::\d\d)?)(?:\.\d+)?(?![\d:])/g)].map(m=>secs(m[1])),title=t=>/마라톤|marathon|레이스|\brace\b|대회|(?<![가-힣])런(?![가-힣])|\brun\b/i.test(t)&&!/조직위|주최|주관|기록증|완주증|기록\s?조회|certificate/i.test(t);
/* 연도만 앞에 있고 날짜는 다른 줄에 있는 대회도 있어 먼저 온전한 날짜를 찾는다 */
const clean=t=>t.replace(/(20\d\d)\s?[년.\-/]\s?\d{1,2}\s?[월.\-/]\s?\d{1,2}\s?일?\.?/g,' ').replace(/(?<!\d)\d{1,2}[.\-/]\d{1,2}[.\-/]\d{1,2}(?!\d)/g,' ').replace(/\d{1,2}(:\d\d){1,2}(\.\d+)?/g,' ').replace(/^\s*20\d\d(?=\s)/,'').replace(/\s+/g,' ').replace(/^[\s|\-•·.,]+|[\s|\-•·.,]+$/g,'');
function races(ps,today,me){const out=[],note=[],miss=[];ps=ps.map(p=>{const q=p.alts?.find(q=>races([q],today,me).races.length);return q?{...q,i:p.i}:p});const key=s=>String(s||'').replace(/\s/g,''),K=key(me);let bad=0;for(const p of ps){const L=body(p),R=[];for(const l of [...L].sort((a,b)=>a.y0-b.y0)){const c=(l.y0+l.y1)/2,r=R.find(r=>Math.abs(r.c-c)<Math.max(r.h,l.y1-l.y0)*.5);r?r.a.push(l):R.push({c,h:l.y1-l.y0,a:[l]})}
  const rs=R.map(r=>r.a.sort((a,b)=>a.x0-b.x0).map(l=>l.t).join('  ')),okT=(t,d)=>t.filter(v=>d?v>=LIM[d][0]&&v<=LIM[d][1]:v>=760&&v<=28800);
  let tab=rs.filter(t=>okT(tms(t),dist(t)).length&&(date(t,today,true)||dist(t))&&(date(t,today,true)||title(t)||K&&key(t).includes(K)));if(K&&tab.some(t=>key(t).includes(K)))tab=tab.filter(t=>key(t).includes(K));
  if(tab.length>1){for(const t of tab){const d=dist(t);out.push({name:clean(t).replace(DS.find(([,k])=>k===d)?.[0]||/$^/,'').replace(/(?<![\d.])\d{1,2}\s?km/i,'').replace(/\s+/g,' ').trim().slice(0,60),date:date(t,today,true),dist:d||'etc',sec:Math.max(...okT(tms(t),d)),src:[p.i],place:'',unsure:d?'':'종목을 못 읽었어요'})}continue}
  const all=rs.join('\n'),scope=K?rs.filter(t=>key(t).includes(K)&&okT(tms(t),dist(t)||dist(all)).length):[],tx=scope.length===1?scope[0]:all,d=dist(tx)||dist(all),lab=near(L,/기록|net|완주\s?시간|chip|finish|record/i,t=>okT(tms(t),d)[0]??null,/기록증|기록\s?조회|출발|gun|건\s?타임/i)?.v,big=L.flatMap(l=>okT(tms(l.t),d).map(v=>({v,h:l.y1-l.y0}))).sort((a,b)=>b.h-a.h||b.v-a.v)[0]?.v;
  const sec=scope.length===1?Math.max(...okT(tms(tx),d)):lab??big;if(!sec){bad++;miss.push(p.i);continue}
  const nm=L.filter(l=>title(l.t)&&!tms(l.t).length).sort((a,b)=>(b.y1-b.y0)-(a.y1-a.y0))[0]?.t||'',pl=all.match(/(전체|종합|남자|여자|성별|연령별?|overall)?\s?(?:순위)?\s?[:：]?\s?(\d[\d,]*)\s?위/);
  out.push({name:clean(nm).slice(0,60),date:rs.map(t=>date(t,today,true)).find(Boolean)||'',dist:d||'etc',sec,src:[p.i],place:pl?`${pl[1]||''} ${pl[2]}위`.trim():'',unsure:d?'':'종목을 못 읽었어요'})}
 for(const o of out)if(o.dist==='10k'&&o.sec>5400||o.dist==='5k'&&o.sec>2700)o.unsure='종목이 맞는지 사진을 봐 주세요';
 if(bad)note.push(`${bad}장에서는 대회 기록을 찾지 못했어요.`);return{races:out,miss,note:note.join(' ')}}
return{read,runs,races}})();
