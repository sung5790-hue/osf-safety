// 입구 페이지만 저장해 두는 작은 서비스 워커입니다.
// 안전확인 화면(구글)은 저장하지 않고 늘 새로 받습니다.
const CACHE = 'osf-safety-v63';
const PUSH_C = 'osf-push';   // 출문 알림 토큰 (지우지 않음)
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'admin/', 'admin/admin.webmanifest', 'logo-white.png', 'splash-ko.woff2', 'splash-en.woff2', 'splash-ost.woff2', 'splash-tl.woff2', 'splash-s500.woff2', 'icon-192.png', 'icon-512.png', 'icon-admin-192.png', 'icon-admin-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== PUSH_C).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;           // 구글 쪽은 손대지 않음
  if (e.request.method !== 'GET') return;            // 저장은 GET 만 (2026-12-16)
  // 새것 먼저, 안 되면 저장본. 브라우저가 10분씩 붙잡아 두는 옛 파일도 건너뛰고 늘 새로 확인합니다
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(r => {
    if (!r.ok) return caches.match(e.request).then(c => c || r);   // 서버 오류(404, 5xx) 땐 저장본 먼저, 없으면 받은 화면
    const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)).catch(() => {});   // 정상 화면만 저장
    return r;
  }).catch(() => caches.match(e.request)));
});

// ── 출문 알림 ──
// 서버는 「알림 보내라」 신호만 보냅니다. 글은 여기서 날짜(한국 시간)에 맞춰 정합니다.
const EXIT_TITLE = '[보안] 멈춰! MDM 확인했는가?';
const EXIT_Q = ['소지품에 반출 금지 물품 없는가?', '문서 감응기 앞, 그냥 지나쳤는가?', '가방, 주머니까지 확인했는가?', '감응기 앞에서 폰 화면 확인했는가?',
  '반출 금지 물품, 정말 없는가?', '보는 사람 없어도 확인했는가?', '급하다고 건너뛰지 않았는가?', '퇴근 서두르다 놓친 것 없는가?'];
function exitBody() {
  const k = new Date(Date.now() + 9 * 3600000), day = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate());
  const i = ((Math.round((day - Date.UTC(2026, 11, 21)) / 864e5) % 8) + 8) % 8;   // 매일 한 칸씩
  return EXIT_Q[i] + '\n이상 시 PJT 리더, 부재 시 팀장 보고';   // 2줄 : 갤럭시가 접어도 다 보이게
}
function pushId() {
  return caches.open(PUSH_C).then(c => c.match('push-id')).then(r => r ? r.json() : null).catch(() => null);
}
function pushHit(kind) {
  return pushId().then(id => {
    if (!id || !id.app || !id.t) return;
    const u = id.app + '?pa=' + kind + '&t=' + id.t, go = () => fetch(u, {mode: 'no-cors', cache: 'no-store'});
    return go().catch(() => new Promise(r => setTimeout(r, 4000)).then(go)).catch(() => {});   // 한 번 실패하면 4초 뒤 한 번 더
  });
}
// ⚠ 매달 사고 주의 (관리자, PJT 리더, 7:30 ~ 10:00), 미제출 알림 (같은 시간과 12:00 ~ 15:00, 22:00 ~ 23:30) : 이 시간에 온 신호만 서버에 글을 물어봄. 글이 없으면 출문 알림 그대로 (2026-12-24 mc, 2026-12-30 nk)
const ASK_WIN = [[450, 600], [720, 900], [1320, 1410]];   // 서버 Push.gs NEED_WIN_ 과 같게
function mcaGet() {
  const k = new Date(Date.now() + 9 * 3600000), m = k.getUTCHours() * 60 + k.getUTCMinutes();
  if (!ASK_WIN.some(w => m >= w[0] && m < w[1])) return Promise.resolve(null);
  return pushId().then(id => {
    if (!id || !id.app || !id.t) return null;
    const ac = typeof AbortController === 'function' ? new AbortController() : null, tm = setTimeout(() => ac && ac.abort(), 9000);
    return fetch(id.app + '?pa=mca&t=' + id.t, {cache: 'no-store', signal: ac ? ac.signal : undefined}).then(r => r.json()).then(j => { clearTimeout(tm); return j && j.t ? j : null; });
  }).catch(() => null);
}
self.addEventListener('push', e => {
  e.waitUntil(mcaGet().then(j => j ? self.registration.showNotification(j.t, {body: j.b || '', tag: j.k === 'need' ? 'osf-need' : 'osf-mca', timestamp: Date.now()}) : exitPush()));
});
function exitPush() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  // 큰 그림(icon)은 넣지 않음 : 갤럭시에서 오른쪽에 그림이 붙어 제목이 잘림
  const opt = {body: exitBody(), tag: 'osf-exit', renotify: true, requireInteraction: true, timestamp: Date.now(), data: {at: Date.now()}};
  if (!ios) opt.actions = [{action: 'ok', title: '확인'}, {action: 'close', title: '닫기'}];
  // 도착 기록은 0~12초 사이 아무 때나 : 수십 대가 같은 초에 서버를 부르면 구글이 일부를 거절해 「미도착」 으로 잘못 남음 (아이폰은 바로)
  const ack = new Promise(r => setTimeout(r, ios ? 0 : Math.floor(Math.random() * 12000))).then(() => pushHit('ack'));
  // 다시 보낸 알림 (2026-12-18 sd) : 3시간 안에 받은 알림이 있으면 소리, 진동 없이 화면만 바꿔 끼움 (도착 신호만 다시 보냄)
  //   앞 알림이 아직 떠 있으면 (11시간 안) 도 소리 없이. 도착 신호가 안 올라가는 폰이 밤새 울리지 않게
  const prev = caches.open(PUSH_C).then(c => c.match('last-push')).then(r => r ? r.json() : null).catch(() => null);
  const show = prev.then(p => {
    if (p && p.at && Date.now() - p.at < 3 * 3600000) { opt.renotify = false; opt.silent = true; }
    return self.registration.getNotifications({tag: 'osf-exit'}).then(L => { if (L.some(n => n.data && Date.now() - n.data.at < 11 * 3600000)) opt.renotify = false; }).catch(() => {});
  }).then(() => self.registration.showNotification(EXIT_TITLE, opt));
  // 받은 시각 남김 : 앱이 다시 등록할 때 근거로 서버에 보냄 (폰에 닿았는데 도착 신호만 빠졌는지 구분). 앞 시각을 읽은 뒤에 씀
  const seen = prev.then(() => caches.open(PUSH_C)).then(c => c.put('last-push', new Response(JSON.stringify({at: Date.now()}), {headers: {'Content-Type': 'application/json'}}))).catch(() => {});
  return Promise.all([show, ack, seen]);
}
// 알림을 밀어서 지움 : 「닫기」 와 같이 기록 (본 알림이라 다시 보내기 멈춤, 2026-12-18 sd)
self.addEventListener('notificationclose', e => {
  if (e.notification && e.notification.tag === 'osf-exit') e.waitUntil(pushHit('close'));
});
// 폰(브라우저)이 알림 주소를 스스로 바꾼 경우 : 새 주소를 받아 서버에 바로 알림 (예전 주소로 계속 보내 「미도착」 되는 것 막음)
self.addEventListener('pushsubscriptionchange', e => {
  const k = e.oldSubscription && e.oldSubscription.options && e.oldSubscription.options.applicationServerKey;
  const sub = e.newSubscription ? Promise.resolve(e.newSubscription) : k ? self.registration.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: k}) : Promise.resolve(null);
  e.waitUntil(sub.then(s => s && pushId().then(id => {
    if (!id || !id.app || !id.t) return;
    return fetch(id.app + '?pa=resub&t=' + id.t + '&ep=' + encodeURIComponent(s.endpoint), {mode: 'no-cors', cache: 'no-store'});
  })).catch(() => {}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.notification.tag === 'osf-mca' || e.notification.tag === 'osf-need') { e.waitUntil(self.clients.openWindow(new URL('./', self.registration.scope).href)); return; }   // 사고 주의, 미제출 알림 : 앱 첫 화면
  if (e.action === 'ok' || e.action === 'close') { e.waitUntil(pushHit(e.action)); return; }
  // 알림 본문을 누름 (아이폰은 늘 이쪽) : 기록하고 앱을 「출문 확인 기록」 화면으로 엶
  const url = new URL('./?exit=1', self.registration.scope).href;
  e.waitUntil(Promise.all([pushHit('open'), self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(ws => {
    const w = ws.find(c => c.url.indexOf(self.registration.scope) === 0 && c.url.indexOf('admin') < 0);
    if (w) return w.navigate(url).then(x => (x || w).focus()).catch(() => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  })]));
});
