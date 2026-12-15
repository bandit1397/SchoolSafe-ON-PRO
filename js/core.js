/* 학교안심ON PRO — 공통 기능: 저장소, 유틸, 라우터, UI 도우미 */
'use strict';
const App = window.App = { pages: {}, routes: [] };

/* ---------- 유틸 ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const fmtTime = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fmtDate = t => { const d = new Date(t); return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}(${DAYS[d.getDay()]})`; };
const fmtDT = t => `${fmtDate(t)} ${fmtTime(t)}`;
const fmtShort = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${fmtTime(t)}`; };
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const todayKey = () => dayKey(Date.now());
const isToday = t => dayKey(t) === todayKey();
const sameDay = (t, key) => dayKey(t) === key;
const keyToTs = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const elapsed = t => {
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return '방금';
  if (m < 60) return `${m}분`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 ${m % 60}분`;
  return `${Math.floor(h / 24)}일`;
};
const daysSince = t => Math.floor((Date.now() - t) / 86400000);
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);

/* ---------- 저장소 (localStorage) ---------- */
const STORE_KEY = 'ssp.v1';
const LEGACY_ALERT_URL = 'https://schoolsafe-on-twy1b.web.app';
const blankState = () => ({
  version: 2,
  initialized: false,
  settings: {
    school: '', address: '', schoolPhone: '', guard: '', guardPhone: '', shift: '주간',
    retentionDays: 30, legacyAlertUrl: LEGACY_ALERT_URL, aiProvider: 'local'
  },
  contacts: [], checkpoints: [], aeds: [], schedule: [],
  rounds: [], logs: [], hazards: [], visitors: [], handovers: [], responses: [],
  activeAlert: null, badgeSeq: 1
});
let S = blankState();
const Store = App.Store = {
  get state() { return S; },
  load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) S = Object.assign(blankState(), JSON.parse(raw));
      S.settings = Object.assign(blankState().settings, S.settings);
      /* v1 → v2: 기존 학교안심ON 앱 주소를 기본으로 연결 (설정에서 지우면 그대로 유지) */
      if ((S.version || 1) < 2) { if (!S.settings.legacyAlertUrl) S.settings.legacyAlertUrl = LEGACY_ALERT_URL; S.version = 2; }
    } catch (e) { console.error(e); }
    return S;
  },
  save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
    catch (e) { toast('⚠️ 저장 공간이 부족합니다. 설정에서 백업 후 정리하세요.'); console.error(e); }
  },
  replace(next) { S = Object.assign(blankState(), next); S.settings = Object.assign(blankState().settings, S.settings); this.save(); },
  reset() { S = blankState(); localStorage.removeItem(STORE_KEY); }
};

/* ---------- 근무일지 기록 (모든 모듈 공통) ---------- */
App.addLog = (entry) => {
  const e = Object.assign({
    id: uid(), at: Date.now(), type: 'note', category: '', title: '', place: '',
    who: '', what: '', action: '', followup: '', raw: '', source: ''
  }, entry);
  S.logs.push(e);
  Store.save();
  return e;
};
App.LOG_TYPES = {
  alert: ['🚨', '위기알림', 't-red'], response: ['📘', '상황대응', 't-org'], patrol: ['📍', '순찰', 't-blu'],
  hazard: ['⚠️', '위험시설', 't-org'], firstaid: ['🚑', '응급대응', 't-red'], note: ['📝', '특이사항', 't-gry'],
  visit: ['🪪', '방문객', 't-gry'], handover: ['🔁', '인수인계', 't-gry']
};

/* ---------- 사진 (IndexedDB) ---------- */
const Photos = App.Photos = {
  _db: null,
  db() {
    if (this._db) return this._db;
    this._db = new Promise((res, rej) => {
      const r = indexedDB.open('ssp-photos', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return this._db;
  },
  async tx(mode, fn) {
    const db = await this.db();
    return new Promise((res, rej) => {
      const t = db.transaction('photos', mode);
      const req = fn(t.objectStore('photos'));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
    });
  },
  put(id, blob) { return this.tx('readwrite', s => s.put(blob, id)); },
  get(id) { return this.tx('readonly', s => s.get(id)); },
  del(id) { return this.tx('readwrite', s => s.delete(id)); },
  keys() { return this.tx('readonly', s => s.getAllKeys()); },
  async clear() { return this.tx('readwrite', s => s.clear()); },
  /* 파일 → 축소 JPEG Blob */
  compress(file, max = 1280, q = 0.72) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => { URL.revokeObjectURL(img.src); b ? res(b) : rej(new Error('압축 실패')); }, 'image/jpeg', q);
      };
      img.onerror = rej;
      img.src = URL.createObjectURL(file);
    });
  },
  async save(file) { const id = 'ph_' + uid(); await this.put(id, await this.compress(file)); return id; },
  /* data-photo 속성을 가진 img 에 사진 채우기 */
  async hydrate(root = document) {
    for (const img of $$('img[data-photo]', root)) {
      try {
        const b = await this.get(img.dataset.photo);
        if (b) { img.src = URL.createObjectURL(b); img.parentElement.classList.add('has'); }
        else img.replaceWith(document.createTextNode('📷'));
      } catch { /* 무시 */ }
    }
  }
};

/* ---------- UI 도우미 ---------- */
let toastTimer;
const toast = App.toast = (msg, ms = 2400) => {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
};

/* 아래에서 올라오는 시트. body 는 HTML, onMount(el, close) 로 이벤트 연결 */
const sheet = App.sheet = (title, body, onMount, opts = {}) => {
  const root = $('#sheetRoot');
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="sheet-h"><h2>${esc(title)}</h2><button aria-label="닫기">×</button></div><div class="sheet-b">${body}</div></div>`;
  root.appendChild(bg);
  const close = () => { if (!bg.isConnected) return; opts.onClose && opts.onClose(); bg.remove(); };
  bg.addEventListener('click', e => { if (e.target === bg) close(); });
  $('.sheet-h button', bg).onclick = close;
  onMount && onMount($('.sheet-b', bg), close);
  return close;
};
App.closeSheets = () => $$('#sheetRoot .sheet-bg').forEach(b => b.querySelector('.sheet-h button').click());

/* 확인 시트 (브라우저 confirm 대신) */
App.confirm = (msg, okText = '확인', danger = false) => new Promise(res => {
  let done = false;
  sheet('확인', `<p style="line-height:1.6;margin:4px 0 16px">${msg}</p><div class="btns"><button class="btn b-line" data-no>취소</button><button class="btn ${danger ? 'b-red' : 'b-navy'}" data-ok>${esc(okText)}</button></div>`,
    (el, close) => {
      $('[data-no]', el).onclick = () => { done = true; res(false); close(); };
      $('[data-ok]', el).onclick = () => { done = true; res(true); close(); };
    }, { onClose: () => { if (!done) res(false); } });
});

/* 칩 그룹: 단일 선택 */
App.bindChips = (group, onPick) => {
  $$('.chip', group).forEach(c => c.addEventListener('click', () => {
    $$('.chip', group).forEach(x => x.classList.remove('on'));
    c.classList.add('on');
    onPick && onPick(c.dataset.v ?? c.textContent.trim(), c);
  }));
};
App.chipVal = group => { const c = $('.chip.on', group); return c ? (c.dataset.v ?? c.textContent.trim()) : ''; };

/* 사진 입력 위젯 HTML + 바인딩 */
App.photoInput = (name = 'photo') => `
  <div class="photo-in" data-name="${name}">
    <label class="btn b-line block" style="cursor:pointer">📷 사진 촬영 / 선택
      <input type="file" accept="image/*" capture="environment" hidden></label>
    <div class="photo-prev mt8"></div>
  </div>`;
App.bindPhotoInput = (el) => {
  const box = $('.photo-in', el); if (!box) return () => null;
  let file = null;
  const input = $('input', box), prev = $('.photo-prev', box);
  input.onchange = () => {
    file = input.files[0] || null;
    prev.innerHTML = file ? `<img class="photo-lg" src="${URL.createObjectURL(file)}" alt="첨부 사진">` : '';
  };
  return async () => file ? Photos.save(file) : null;
};

/* 전화/문자 링크 */
App.tel = n => `tel:${String(n).replace(/[^0-9+]/g, '')}`;
App.smsLink = (numbers, body) => {
  const nums = numbers.map(n => String(n).replace(/[^0-9+]/g, '')).filter(Boolean).join(',');
  return isIOS ? `sms:/open?addresses=${nums}&body=${encodeURIComponent(body)}` : `sms:${nums}?body=${encodeURIComponent(body)}`;
};
App.share = async (title, text) => {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  try { await navigator.clipboard.writeText(text); toast('📋 내용을 복사했습니다. 메신저에 붙여넣으세요.'); return true; }
  catch { toast('공유를 지원하지 않는 브라우저입니다.'); return false; }
};

/* ---------- 라우터 ---------- */
App.route = (pattern, page) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  App.routes.push({ re, keys, page });
};
App.go = path => { if (location.hash === '#' + path) App.render(); else location.hash = path; };
App.render = () => {
  const path = (location.hash.slice(1) || '/').split('?')[0];
  let match = null;
  for (const r of App.routes) {
    const m = path.match(r.re);
    if (m) { match = { page: r.page, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) }; break; }
  }
  if (!match) { App.go('/'); return; }
  if (!S.initialized && match.page.id !== 'welcome') { match = { page: App.pages.welcome, params: {} }; }
  const p = match.page;
  const view = $('#view');
  $('#pageTitle').textContent = typeof p.title === 'function' ? p.title(match.params) : (p.title || '학교안심ON PRO');
  $('#backBtn').style.visibility = path === '/' || p.id === 'welcome' ? 'hidden' : 'visible';
  $$('#tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === (p.tab || p.id)));
  $('#tabbar').style.display = p.id === 'welcome' ? 'none' : '';
  if (App._cleanup) { try { App._cleanup(); } catch { } App._cleanup = null; }
  view.innerHTML = p.render(match.params);
  window.scrollTo(0, 0);
  const cleanup = p.mount && p.mount(view, match.params);
  if (typeof cleanup === 'function') App._cleanup = cleanup;
  Photos.hydrate(view);
  App.renderBanner();
};
App.rerender = () => {
  const y = window.scrollY; App.render(); window.scrollTo(0, y);
};

/* 활성 위기 상황 배너 */
App.renderBanner = () => {
  const b = $('#alertBanner');
  const a = S.activeAlert;
  if (!a) { b.innerHTML = ''; return; }
  b.innerHTML = `<div class="banner"><span>🚨</span><b>${esc(a.situation)} · ${esc(a.place)} (${fmtTime(a.at)}~, ${elapsed(a.at)} 경과)</b><button id="endAlert">상황 종료</button></div>`;
  $('#endAlert').onclick = async () => {
    if (!await App.confirm(`<b>${esc(a.situation)}</b> 상황을 종료하고 근무일지에 기록할까요?`, '상황 종료')) return;
    App.addLog({ type: 'alert', category: a.situation, title: `${a.situation} 상황 종료`, place: a.place, what: `${fmtTime(a.at)} 발생 → ${fmtTime(Date.now())} 종료 (${elapsed(a.at)})`, action: '상황 종료 선언 및 관계자 공유', source: 'alert' });
    S.activeAlert = null; Store.save(); App.renderBanner();
    App.share('상황 종료', `[학교안심 상황종료] ${S.settings.school} ${a.place} ${a.situation} 상황이 ${fmtTime(Date.now())}부로 종료되었습니다. 정상 수업 진행 바랍니다. -보안관 ${S.settings.guard}`);
  };
};

/* 장소 목록 (순찰지점 + 기본 장소) */
App.places = () => {
  const base = ['정문', '후문', '본관', '별관', '운동장', '체육관', '급식실', '주차장', '놀이터', '통학로'];
  const cps = S.checkpoints.map(c => c.name);
  return Array.from(new Set([...cps, ...base]));
};
