/* 가입 신청 알림. 화면 파일은 저장하지 않는다 */
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(clients.claim()));
addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}e.waitUntil(registration.showNotification(d.title||'EVER-RUN',{body:d.body||'',icon:'icon-192.png?v=3',tag:'join',renotify:true,lang:'ko'}))});
addEventListener('notificationclick',e=>{e.notification.close();const u=new URL('./#mem',registration.scope).href;e.waitUntil((async()=>{const w=(await clients.matchAll({type:'window',includeUncontrolled:true})).find(c=>c.url.startsWith(registration.scope));if(w){await w.focus();try{return await w.navigate(u)}catch{}}return clients.openWindow(u)})())});
