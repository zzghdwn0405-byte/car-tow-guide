/* 카투가이드 — 앱 로직 (제조사 홈 → 브랜드 목록 → 상세)
   데이터는 제조사 취급설명서에서 현장 필수 항목만 간소화한 것. 근거 없는 값은 '확인 필요'. */
(function () {
  'use strict';

  const CARS = window.CARS || [];
  const APP_VERSION = 'v32';   // sw.js 의 캐시 이름(car-tow-guide-vNN)과 항상 같이 올린다 — tools/validate_cars.mjs 가 검사
  const LS = { theme: 'ctg.theme', last: 'ctg.last', trims: 'ctg.trims', memo: 'ctg.memo.' };
  const BRAND_LABEL = { 'KG모빌리티': 'KG모빌리티(쌍용)' };
  const BRAND_ORDER = ['현대', '기아', '제네시스', 'KG모빌리티', '테슬라', 'BMW', '벤츠', '아우디', '폭스바겐', '볼보', '렉서스', '포르쉐', '지프'];
  const SRC_LABEL = {
    owner_manual: '취급설명서', erg: 'ERG', service_manual: '정비지침서', catalog: '공식 카탈로그',
    field: '현장 확인(홍주)', community: '현장 노하우'
  };
  const FIELD_TYPES = ['field', 'community'];
  /* 4륜 고정 경고 — 트림의 구동 방식이 AWD·4WD 면 t.tow 유무와 상관없이 항상 노출 */
  const DRIVE_4 = ['AWD', '4WD'];
  const D4_RE = /AWD|4WD|4\s*륜/i;   // 노트·drivetrains 에 4륜 사양이 적힌 차종
  /* 4륜 판정 — 트림 구동이 AWD·4WD(고정) 이거나, 차종에 AWD/4WD 사양이 있으면(c.drivetrains 또는 노트) 경고.
     반환: 'fixed'(이 트림이 4륜) · 'variant'(이 트림은 2륜이지만 같은 차종에 4륜 사양 있음) · ''(해당 없음) */
  const is4wd = (t, c) => {
    if (DRIVE_4.indexOf(String((t && t.d) || '')) >= 0) return 'fixed';
    if (!c) return '';
    const dt = Array.isArray(c.drivetrains) ? c.drivetrains.map(String) : [];
    if (dt.some(d => DRIVE_4.indexOf(d) >= 0) || D4_RE.test(String(c.note || ''))) return 'variant';
    return '';
  };
  const D4_LABEL = '4WD·AWD';
  const D4_TEXT = '※ 2륜 견인 금지 — 4륜 플랫베드(전체 적재)로만';
  const D4V_LABEL = '4WD·AWD 사양 주의';
  const D4V_TEXT = '※ AWD·4WD 트림이면 2륜 견인 금지 — 4륜 플랫베드(전체 적재)로만. 트림 배지·하부 구동축으로 확인';
  /* 근거 배지 — 제조사 근거 카드와 일반 요령·현장 확인을 화면에서 구분한다 */
  const BASIS_GENERAL = '<span class="basis general">일반 요령 · 차종 근거 없음</span>';
  const BASIS_FIELD = n => `<span class="basis field">현장 확인(홍주)${n ? ` ${n}건` : ''}</span>`;

  const ICON = {
    bolt: '<path d="M13 2.5 4.8 13.6h5.6L10.4 21.5 19 10.4h-5.6L13 2.5Z"/>',
    key: '<circle cx="7.6" cy="16.4" r="3.4"/><path d="M10.3 13.9 19.6 4.6M16.9 7.3l1.8 1.8M14.1 10.1l1.8 1.8"/>',
    check: '<path d="m5 12.8 4.4 4.4L19 6.8"/>',
    warn: '<path d="M12 4.2 3.3 19.6h17.4L12 4.2Z"/><path d="M12 9.8v4.1"/><path d="M12 16.6h.01"/>',
    search: '<circle cx="11" cy="11" r="6.6"/><path d="m19.6 19.6-3.4-3.4"/>',
    arrow: '<path d="m9 6 6 6-6 6"/>',
    back: '<path d="m15 6-6 6 6 6"/>',
    drive: '<circle cx="6.2" cy="7" r="1.9"/><circle cx="17.8" cy="7" r="1.9"/><circle cx="6.2" cy="17" r="1.9"/><circle cx="17.8" cy="17" r="1.9"/><path d="M8.1 7h7.8M8.1 17h7.8"/>',
    gauge: '<path d="M4.6 18.4a8 8 0 1 1 14.8 0"/><path d="m12 13.6 3.2-3.2"/><circle cx="12" cy="14.2" r="1.2"/>',
    pin: '<path d="M12 21s6.4-5.6 6.4-11A6.4 6.4 0 0 0 5.6 10c0 5.4 6.4 11 6.4 11Z"/><circle cx="12" cy="10" r="2.3"/>',
    hook: '<path d="M15.5 4.5v7.2a3.8 3.8 0 1 1-7.6 0V9"/><path d="M15.5 4.5h3M12.4 4.5h3.1"/><path d="M4.6 16.8h4.2"/>',
    pen: '<path d="M4.5 19.5h4l10-10a2.7 2.7 0 0 0-3.8-3.8l-10 10v3.8Z"/><path d="m13.4 6.9 3.7 3.7"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    info: '<circle cx="12" cy="12" r="8.4"/><path d="M12 11v5M12 7.6h.01"/>',
    tow: '<path d="M3.5 18h9l2.2-6.5H20"/><circle cx="6" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/><path d="M12 18h3.5M3.5 18V9h4"/>',
    car: '<path d="M4 16v-3l2-5h12l2 5v3"/><path d="M4 16h16"/><circle cx="7.5" cy="17.5" r="1.6"/><circle cx="16.5" cy="17.5" r="1.6"/>',
    hand: '<path d="M8.5 12.5V5.8a1.7 1.7 0 0 1 3.4 0v5.4"/><path d="M11.9 11V4.6a1.7 1.7 0 0 1 3.4 0V11"/><path d="M15.3 11.4V7.2a1.6 1.6 0 0 1 3.2 0v7.2a6.4 6.4 0 0 1-6.4 6.4h-.6a6 6 0 0 1-4.8-2.4l-2.4-3.2a1.8 1.8 0 0 1 2.7-2.3l1.9 1.9"/>'
  };
  const svg = (p, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;

  const TABS = [
    { k: 'spec', label: '구동·공기압' },
    { k: 'door', label: '문열기·갈고리' },
    { k: 'jump', label: '12V 점프' },
    { k: 'tow', label: '구난고리·견인' }
  ];

  /* 상태값: 공식 / 2차 확인 / 확인 필요 — 모르는 값은 '2차 확인' 스타일로 */
  const STATUS_LABEL = c => (c.status === '공식' ? '공식 매뉴얼' : (c.status === '2차 확인' ? '2차 확인' : (c.status || '확인 필요')));
  const STATUS = c => c.status === '공식'
    ? `<span class="okbadge ok">${svg(ICON.check, 2.4)}공식 매뉴얼</span>`
    : `<span class="okbadge partial">${svg(ICON.warn, 2.2)}${esc(STATUS_LABEL(c))}</span>`;
  const statusTag = c => c.status === '공식' ? ''
    : `<span class="tag ${c.status === '2차 확인' ? 'warnT' : 'needT'}">${esc(STATUS_LABEL(c))}</span>`;

  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');

  /* 넓은 화면(≥720px) = 왼쪽 목록 / 오른쪽 상세 2분할 */
  const mqSplit = window.matchMedia('(min-width:720px)');
  let split = mqSplit.matches;
  document.documentElement.classList.toggle('split', split);
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const brandLabel = b => BRAND_LABEL[b] || b;
  const uniqueLabels = c => Array.from(new Set(c.trims.map(t => t.label)));

  /* ── 저장값 ── */
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(LS.last) || '{}') || {}; } catch (e) { saved = {}; }
  let trimMap = {};
  try { trimMap = JSON.parse(localStorage.getItem(LS.trims) || '{}') || {}; } catch (e) { trimMap = {}; }

  /* ── 차종 묶음 · 연식 ───────────────────────────────────────────
     CARS 는 세대·파워트레인별 항목 그대로 둔다. CAR_FAMILIES 로 같은 차종을 한 묶음으로 보여 주고,
     years 범위를 연도로 펼쳐서 '연식 선택 → 그 연도를 담은 항목'을 연결한다.
     예) 그랜저 → 2019년형 → 그랜저 IG(2016~2022) 데이터 */
  const TYPE_ORDER = ['내연', '하이브리드', '전기', '수소'];
  const TYPE_SHORT = { '하이브리드': 'HEV', '전기': 'EV', '수소': 'FCEV' };
  const typeRank = t => { const i = TYPE_ORDER.indexOf(t); return i < 0 ? 99 : i; };
  const yearCache = {};
  function yearsOf(c) {
    if (yearCache[c.id]) return yearCache[c.id];
    const raw = String(c.years || '').trim();
    let nums = (raw.match(/\d{4}/g) || []).map(Number);
    let from = nums[0], to;
    if (!nums.length) {                       // years 가 비었으면 code 의 연도(예: 테슬라 '하이랜드 2024+')
      nums = (String(c.code || '').match(/(?:19|20)\d{2}/g) || []).map(Number);
      from = nums.length ? Math.min.apply(null, nums) : (c.year || 2020);
      to = Math.max(from, c.year || from);
    } else if (nums.length >= 2) {
      to = nums[1];
    } else {                                  // '2024~' 처럼 열린 범위는 데이터의 최신 연식까지
      to = /[~\-–+]\s*$/.test(raw) ? Math.max(from, c.year || from) : from;
    }
    if (to < from) { const t = from; from = to; to = t; }
    to = Math.min(to, from + 40);
    const out = [];
    for (let y = from; y <= to; y++) out.push(y);
    return (yearCache[c.id] = out);
  }
  const lastYear = c => { const ys = yearsOf(c); return ys[ys.length - 1]; };

  const FAMS = [];
  const famById = {};
  (function buildFamilies() {
    const byId = {}, used = {};
    CARS.forEach(c => { byId[c.id] = c; });
    const add = (name, cars) => {
      const types = Array.from(new Set(cars.map(c => c.type))).sort((a, b) => typeRank(a) - typeRank(b));
      let lo = Infinity, hi = -Infinity;
      cars.forEach(c => { const ys = yearsOf(c); lo = Math.min(lo, ys[0]); hi = Math.max(hi, ys[ys.length - 1]); });
      const f = { key: cars[0].brand + '|' + name, brand: cars[0].brand, name, cars, types, from: lo, to: hi,
        year: Math.max.apply(null, cars.map(c => c.year || 0)) };
      FAMS.push(f);
      cars.forEach(c => { famById[c.id] = f; used[c.id] = 1; });
    };
    (window.CAR_FAMILIES || []).forEach(def => {
      const cars = (def.ids || []).map(id => byId[id]).filter(c => c && !used[c.id]);
      if (cars.length) add(def.name, cars);
    });
    CARS.forEach(c => { if (!used[c.id]) add(c.name, [c]); });   // 묶음에 없으면 혼자 한 차종
    FAMS.sort((a, b) => b.year - a.year || a.brand.localeCompare(b.brand, 'ko') || a.name.localeCompare(b.name, 'ko'));
  })();
  const famsOf = b => FAMS.filter(f => f.brand === b);            // 이미 최신순

  /* 선택 규칙 — 묶음의 기본값은 가장 최근 항목(같으면 내연 먼저)의 마지막 연식 */
  const byRecent = (a, b) => (b.year - a.year) || (typeRank(a.type) - typeRank(b.type));
  const defaultSel = f => { const c = f.cars.slice().sort(byRecent)[0]; return { carId: c.id, year: lastYear(c) }; };
  /* 그 파워트레인에서 그 연도를 담은 항목 — 세대가 겹치면 시작 연도가 늦은(새) 세대가 먼저 */
  const candidates = (f, type, y) => f.cars.filter(c => c.type === type && yearsOf(c).includes(y))
    .sort((a, b) => yearsOf(b)[0] - yearsOf(a)[0] || b.year - a.year);
  const typeYears = (f, type) => {                                // 내림차순 연도 목록
    const set = {};
    f.cars.forEach(c => { if (c.type === type) yearsOf(c).forEach(y => { set[y] = 1; }); });
    return Object.keys(set).map(Number).sort((a, b) => b - a);
  };
  const nearestYear = (ys, y) => ys.reduce((best, v) => {
    const dv = Math.abs(v - y), db = Math.abs(best - y);
    return (dv < db || (dv === db && v > best)) ? v : best;
  }, ys[0]);
  /* 파워트레인을 바꾸면 같은 연도를, 없으면 가장 가까운 연도(같은 거리면 새 연도)를 고른다 */
  function selFor(f, type, year) {
    const ys = typeYears(f, type);
    if (!ys.length) return null;
    const y = ys.includes(year) ? year : nearestYear(ys, year);
    const c = candidates(f, type, y)[0];
    return c ? { carId: c.id, year: y } : null;
  }
  const normYear = (c, y) => {
    const ys = yearsOf(c);
    y = +y;
    if (!y) return ys[ys.length - 1];
    return ys.includes(y) ? y : nearestYear(ys, y);
  };
  /* 같은 연도·파워트레인에 세대가 둘 이상일 때 구분하는 짧은 이름 */
  const genLabel = c => String(c.code || '').replace(/\s*(HEV|EV)$/i, '').trim() || c.name;

  /* 검색 — 묶음 단위. 4자리 연도('2019', '2019년형')는 그 연도를 담은 세대로 연결한다. */
  const famHay = f => (f.brand + f.name).toLowerCase().replace(/\s+/g, '');
  const carHay = c => (c.name + c.brand + c.code + c.years + ' ' + c.trims.map(t => t.name + t.label + t.sys).join(' ')).toLowerCase().replace(/\s+/g, '');
  function parseQuery(raw) {
    let year = null;
    const text = [];
    String(raw || '').trim().toLowerCase().split(/\s+/).filter(Boolean).forEach(t => {
      const m = t.match(/^((?:19|20)\d{2})(?:년형|년식|년)?$/);
      if (m) year = +m[1]; else text.push(t);
    });
    return { year, text: text.join('') };
  }
  /* 목록 행 — 검색어가 없으면 묶음의 기본 선택, 있으면 일치한 세대·연도를 가리킨다 */
  function famRows(brand) {
    const base = brand ? famsOf(brand) : FAMS;
    const pq = parseQuery(state.query);
    if (!pq.text && !pq.year) return base.map(f => ({ f, sel: defaultSel(f), hint: '' }));
    const rows = [];
    base.forEach(f => {
      const fHit = !pq.text || famHay(f).includes(pq.text);
      const ok = f.cars.filter(c => (!pq.year || yearsOf(c).includes(pq.year)) && (fHit || carHay(c).includes(pq.text)));
      if (!ok.length) return;
      const memberOnly = !!pq.text && !fHit;      // 이름이 아니라 세대 코드·트림으로 일치
      const byType = (a, b) => typeRank(a.type) - typeRank(b.type) || yearsOf(b)[0] - yearsOf(a)[0] || b.year - a.year;
      const pool = ok.slice().sort((memberOnly || pq.year) ? byType : byRecent);
      const c = pool[0];
      const hint = (memberOnly || pq.year) ? ((pq.year ? pq.year + '년형 · ' : '') + c.name) : '';
      rows.push({ f, sel: { carId: c.id, year: pq.year || lastYear(c) }, hint });
    });
    return rows;
  }

  const qs = new URLSearchParams(location.search);
  const qCar = qs.get('car');
  const qBrand = qs.get('brand');
  const qView = qs.get('view');
  const startView = CARS.some(c => c.id === qCar) ? 'detail'
    : (qView === 'all' ? 'all' : (qView === 'brand' && qBrand && CARS.some(c => c.brand === qBrand) ? 'brand' : 'home'));
  const state = {
    view: startView,
    backTo: startView === 'detail' ? 'home' : 'home',
    brand: startView === 'brand' ? qBrand : null,
    carId: CARS.some(c => c.id === qCar) ? qCar : (CARS.some(c => c.id === saved.carId) ? saved.carId : CARS[0].id),
    tab: TABS.some(t => t.k === (qs.get('tab') || saved.tab)) ? (qs.get('tab') || saved.tab) : 'spec',
    year: +(qs.get('year') || (!qCar && saved.year) || 0) || 0,
    query: ''
  };
  if (qs.get('trim') != null && /^\d+$/.test(qs.get('trim'))) trimMap[state.carId] = +qs.get('trim');

  const car = () => CARS.find(c => c.id === state.carId) || CARS[0];
  const carById = id => CARS.find(c => c.id === id) || CARS[0];
  state.year = normYear(car(), state.year);
  const fixYear = () => { state.year = normYear(car(), state.year); };
  const trimIndex = c => Math.min(trimMap[c.id] || 0, c.trims.length - 1);
  const trim = c => c.trims[trimIndex(c)];
  const allBrands = () => BRAND_ORDER.filter(b => CARS.some(c => c.brand === b))
    .concat(Array.from(new Set(CARS.map(c => c.brand))).filter(b => !BRAND_ORDER.includes(b)));

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.remove('show'), 1900);
  }

  /* ── 테마 ── */
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', t === 'light' ? '#F5F6F9' : '#090C12');
  }
  let theme = localStorage.getItem(LS.theme);
  if (theme !== 'light' && theme !== 'dark') theme = 'dark';
  applyTheme(theme);
  function toggleTheme() {
    theme = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(LS.theme, theme);
    applyTheme(theme);
  }

  /* ── 근거 표기 ── */
  const evidOf = (c, section) => ((c.evidence && c.evidence[section]) || []).filter(e => e && e.url && e.loc);
  const officialOf = (c, section) => evidOf(c, section).filter(e => !FIELD_TYPES.includes(e.type));
  const fieldOf = (c, section) => evidOf(c, section).filter(e => FIELD_TYPES.includes(e.type));
  const locShort = loc => String(loc || '').split('>').pop().trim();
  function srcLine(c, section) {
    let list = officialOf(c, section);
    if (!list.length && section === 'tow') list = officialOf(c, 'drive'); // 견인 근거는 구동 문서에 있는 경우가 많다
    if (list.length) {
      const more = list.length > 1 ? ` 외 ${list.length - 1}` : '';
      return `<div class="srcline">출처: ${esc(SRC_LABEL[list[0].type] || list[0].type)} · ${esc(locShort(list[0].loc))}${more}</div>`;
    }
    const s = (c.sources || [])[0];
    if (!s) return '';
    const hasPage = /p\.\s?\d+|\d+\s?p\b|페이지/.test(s);
    return `<div class="srcline pending">출처: ${esc(s)}${hasPage ? '' : ' <em>· 장·페이지 확인 전</em>'}</div>`;
  }

  /* ── helpers ── */
  function psiRowsOf(c, t) {
    if (t && t.psiUnknown) return null;
    return (t && t.psi) || c.psi;
  }
  function psiSummary(c, t) {
    const rows = psiRowsOf(c, t);
    if (!rows || !rows.length) return { main: 'B필러 라벨 확인', sub: c.psiNote || '제조사 라벨 기준', unknown: true };
    const span = arr => {
      const vals = arr.map(v => String(v));
      if (vals.some(v => v.includes('~'))) return vals[0].includes('~') ? vals[0] : vals.join('~');
      const nums = vals.map(Number).filter(n => !isNaN(n));
      if (!nums.length) return vals[0];
      const lo = Math.min(...nums), hi = Math.max(...nums);
      return lo === hi ? String(lo) : `${lo}~${hi}`;
    };
    const f = span(rows.map(p => p.f)), r = span(rows.map(p => p.r));
    const p = rows[0];
    const more = rows.length > 1 ? `${rows.length}개 규격` : p.s;
    return { main: `앞 ${f} / 뒤 ${r} psi`, sub: `${more} · ${c.psiNote || '냉간 · B필러 라벨 기준'}`, unknown: false };
  }
  function psiRows(rows) {
    return rows.map(p => `<div class="psirow"><span class="sz">${esc(p.s)}</span><span class="val"><i>앞</i><b>${esc(p.f)}</b></span><span class="val"><i>뒤</i><b>${esc(p.r)}</b></span>${p.n ? `<em>${esc(p.n)}</em>` : ''}</div>`).join('');
  }
  const memoKey = id => LS.memo + id;
  const getMemo = id => localStorage.getItem(memoKey(id)) || '';

  /* ── 뒤로가기 (안드로이드 백) ──
     go(): 새 화면을 history 에 쌓는다 (브랜드·차종·전체목록·홈 이동)
     swap(): 제자리에서 바꾼다 (탭·검색·트림)
     back(): 한 단계 뒤로. 기록이 없으면 홈으로(홈에서는 앱 종료 = 정상) */
  const KEYS = ['view', 'backTo', 'brand', 'carId', 'year', 'tab', 'query'];
  let depth = 0;
  const snap = () => ({ s: Object.fromEntries(KEYS.map(k => [k, state[k]])), depth, y: window.scrollY });
  const keep = () => { try { history.replaceState(snap(), ''); } catch (e) {} };
  function go(patch) {
    keep();
    Object.assign(state, patch);
    fixYear();
    depth++;
    try { history.pushState(snap(), ''); } catch (e) {}
    saveLast();
    render();
    window.scrollTo(0, 0);
  }
  function swap(patch) {
    Object.assign(state, patch);
    fixYear();
    keep();
    saveLast();
    render();
  }
  function back() {
    if (state.query) { swap({ query: '' }); return; }
    if (depth > 0) { history.back(); return; }
    swap({ view: 'home', backTo: 'home', brand: null, query: '' });
  }
  function initNav() {
    if (split) { depth = 0; keep(); return; } // 2분할은 한 화면 — history 를 쌓지 않는다
    if (state.view !== 'home') {
      // 딥링크로 바로 연 경우: 아래에 홈 기록을 깔아 두어 뒤로가기 시 홈으로 오게 한다
      const cur = snap();
      const detailUrl = location.pathname + location.search;
      try {
        history.replaceState({ s: { view: 'home', backTo: 'home', brand: null, carId: cur.s.carId, year: cur.s.year, tab: cur.s.tab, query: '' }, depth: 0, y: 0 }, '', location.pathname);
        depth = 1;
        history.pushState(snap(), '', detailUrl);
      } catch (e) {}
    } else {
      depth = 0;
      keep();
    }
  }
  window.addEventListener('popstate', e => {
    if (sheetOpen) {            // 연식 시트가 열려 있으면 뒤로가기는 시트만 닫는다
      hideSheet();
      if (!split) {
        depth = (e.state && e.state.depth) || 0;
        const cb = pendingSel; pendingSel = null;
        if (cb) cb();
        return;
      }
    }
    if (split) {
      /* 2분할은 한 화면 — 남아 있는 기록을 루트 하나로 접어 두고 화면은 그대로 둔다.
         이렇게 해야 회전 직후 뒤로가기가 빈 화면을 오가며 헐돌지 않는다. */
      const wasRewind = splitRewind;
      splitRewind = false;
      depth = 0;
      state.view = 'detail';
      try { history.replaceState(rootSnap(), ''); } catch (err) {}
      if (wasRewind) { render(); saveLast(); }
      return;
    }
    if (!e.state || !e.state.s) return;
    Object.assign(state, e.state.s);
    fixYear();
    depth = e.state.depth || 0;
    render();
    window.scrollTo(0, e.state.y || 0);
  });

  /* ── render ── */
  const stampFoot = () => app.querySelectorAll('.foot').forEach(f => { f.dataset.ver = '앱 ' + APP_VERSION; });
  function render() {
    if (split) { renderSplit(); return; }
    const searching = !!state.query.trim();
    let body;
    if (searching) body = renderSearch();
    else if (state.view === 'home') body = renderHome();
    else if (state.view === 'brand') body = renderBrand();
    else if (state.view === 'all') body = renderAll();
    else body = renderDetail();

    app.innerHTML = searchBar() + body;
    stampFoot();
    document.getElementById('listBtn').classList.toggle('active', state.view !== 'home' || searching);
    const nb = document.getElementById('navBack');
    if (nb) nb.hidden = (state.view === 'home' && !searching);

    const qi = $('#q');
    if (qi) {
      qi.oninput = e => {
        state.query = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const nq = $('#q');
        if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (err) {} }
      };
      qi.onkeydown = e => { if (e.key === 'Escape') { state.query = ''; render(); } };
    }
    const clr = $('#clearQ');
    if (clr) clr.onclick = () => { state.query = ''; render(); };

    app.querySelectorAll('[data-brand]').forEach(b => b.onclick = () => {
      go({ brand: b.dataset.brand, view: 'brand', backTo: 'brand', query: '' });
    });
    app.querySelectorAll('[data-car]').forEach(b => b.onclick = () => {
      const patch = { carId: b.dataset.car, year: +b.dataset.year || 0, tab: 'spec', view: 'detail', backTo: state.view === 'brand' ? 'brand' : (state.view === 'all' ? 'all' : 'home'), query: '' };
      if (b.dataset.from !== 'brand' && state.view !== 'all') { if (state.view !== 'detail') patch.brand = null; }
      go(patch);
    });
    app.querySelectorAll('[data-back]').forEach(b => b.onclick = () => back());
    app.querySelectorAll('[data-home]').forEach(b => b.onclick = () => go({ view: 'home', backTo: 'home', brand: null, query: '' }));
    app.querySelectorAll('[data-all]').forEach(b => b.onclick = () => go({ view: 'all', backTo: 'all', brand: null, query: '' }));
    app.querySelectorAll('[data-trim]').forEach(b => b.onclick = () => {
      trimMap[state.carId] = +b.dataset.trim;
      localStorage.setItem(LS.trims, JSON.stringify(trimMap));
      swap({});
    });
    app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => swap({ tab: b.dataset.tab }));
    bindFam(app);

    const mt = $('#memoToggle');
    if (mt) mt.onclick = () => {
      const box = $('#memoBox');
      box.classList.toggle('open');
      mt.setAttribute('aria-expanded', box.classList.contains('open'));
      if (box.classList.contains('open')) { const ta = $('#memoText'); if (ta) ta.focus(); }
    };
    const at = app.querySelector('.trim.on');
    if (at && at.parentElement) {
      const row = at.parentElement;
      const ar = at.getBoundingClientRect(), rr = row.getBoundingClientRect();
      row.scrollLeft = Math.max(0, row.scrollLeft + (ar.left - rr.left) - (rr.width - ar.width) / 2);
    }
    const ta = $('#memoText');
    if (ta) {
      ta.oninput = () => {
        const v = ta.value;
        if (v.trim()) localStorage.setItem(memoKey(car().id), v);
        else localStorage.removeItem(memoKey(car().id));
        const box = $('#memoBox');
        if (box) box.classList.toggle('has', !!v.trim());
        const st = $('#memoState');
        if (st) st.textContent = '저장됨';
      };
    }
  }

  /* ───── 2분할(넓은 화면): 왼쪽 목록 / 오른쪽 상세 ─────
     선택은 history 를 쌓지 않는다(swap) — 뒤로가기로 목록↔상세가 튀지 않게.
     선택 시 오른쪽(헤드·본문)만 다시 그린다. */
  function splitRows() { return famRows(state.brand); }

  function listHeadHtml() {
    return `<b>${esc(state.brand ? brandLabel(state.brand) : '전 차종')}</b><span>${splitRows().length}종</span>`;
  }

  /* 목록 행 공통 조각 — 묶음 하나 = 한 줄 */
  const typeTagsHtml = f => f.types.filter(t => t !== '내연').map(t => `<span class="ptag ${t === '전기' ? 'ev' : (t === '수소' ? 'fc' : 'hev')}">${esc(TYPE_SHORT[t] || t)}</span>`).join('');
  const famCodes = f => Array.from(new Set(f.cars.map(genLabel))).join(' · ');
  const famRange = f => (f.from === f.to ? f.from : f.from + '~' + f.to) + '년형';
  const famSub = r => {
    if (r.hint) return esc(r.hint);
    if (r.f.cars.length > 1) return esc(famCodes(r.f));
    return esc(uniqueLabels(carById(r.sel.carId)).join(' / '));
  };
  const isCur = f => famById[state.carId] === f;

  function srowHtml(r) {
    const f = r.f, on = isCur(f), one = f.cars.length === 1, c = carById(r.sel.carId);
    return `<button class="srow ${on ? 'on' : ''}" data-pick="${r.sel.carId}" data-year="${r.sel.year}"${r.hint ? ' data-pin="1"' : ''} role="option" aria-selected="${on}">
      <span class="sic">${svg(ICON.car, 1.7)}</span>
      <span class="sname">${esc(f.name)} ${typeTagsHtml(f)}<em>${esc(r.hint || famRange(f))}</em></span>
      ${one ? b12Tag(c) : ''}
    </button>`;
  }

  function carListHtml() {
    const rows = splitRows();
    if (!rows.length) return `<div class="empty">검색 결과가 없습니다.<br>차종명·브랜드·코드·연식(예: 그랜저 2019)으로 다시 검색해 보세요.</div>`;
    return rows.map(srowHtml).join('');
  }

  function brandChipsHtml() {
    return `<button class="brand ${state.brand ? '' : 'on'}" data-lbrand="" role="tab" aria-selected="${!state.brand}"><span class="bd"></span>전체</button>`
      + allBrands().map(b => `<button class="brand ${state.brand === b ? 'on' : ''}" data-lbrand="${esc(b)}" role="tab" aria-selected="${state.brand === b}"><span class="bd"></span>${esc(brandLabel(b))}</button>`).join('');
  }

  function paneHeadHtml() {
    const c = car(), t = trim(c);
    return `
      ${famBarHtml(c)}
      <div class="ph-top">
        <div class="eyebrow"><span class="dot"></span>${esc(c.brand)} · ${esc(c.type)} · ${state.year}년형</div>
        ${STATUS(c)}
      </div>
      <h1 class="${c.name.length > 9 ? 'sm' : ''}">${esc(c.name)}</h1>
      <div class="ph-chips"><span class="db" data-d="${esc(t.d)}">${svg(ICON.drive, 1.8)}${esc(t.label)}</span><span class="ph-trim">${esc(t.name)}</span></div>
      ${driveWarnHtml(t, c)}`;
  }

  /* 구동 경고 묶음 — 4WD/AWD 고정 경고가 먼저, 그다음 트림의 견인 안내.
     좁은 높이(폰 가로)에서는 이 묶음을 한 줄로 접고 탭하면 펼친다(styles.css). */
  function driveWarnHtml(t, c) {
    const rows = [];
    const d4 = is4wd(t, c);
    if (d4 === 'fixed') rows.push(`<div class="warnbox d4">${svg(ICON.warn, 2.1)}<div><b>${D4_LABEL}</b><span>${D4_TEXT}</span></div></div>`);
    else if (d4 === 'variant') rows.push(`<div class="warnbox d4">${svg(ICON.warn, 2.1)}<div><b>${D4V_LABEL}</b><span>${D4V_TEXT}</span></div></div>`);
    if (t && t.tow) rows.push(`<div class="warnbox">${svg(ICON.warn, 2.1)}<div><b>견인 방법</b><span>${esc(t.tow)}</span></div></div>`);
    return rows.length ? `<div class="ph-warns">${rows.join('')}</div>` : '';
  }

  function paneCardsHtml(c, t) {
    const pad = n => String(n).padStart(2, '0');
    const b12k = (b12Of(c) || {}).kind;
    const tow = `<section class="scard c-tow" data-sec="tow">
          <div class="schead">${svg(ICON.tow, 1.9)}<span>견인</span><em>${esc(t.label)}</em></div>
          <div class="scbody">
            ${c.load && c.load.length ? `<div class="sl"><b>적재·견인 방법</b><span>${c.load.length}가지 · 위에서부터</span></div><div class="steps">${steps(c.load)}</div>${srcLine(c, 'tow')}` : ''}
            <div class="sl"><b>중립(N) · 견인 절차</b><span>${pad(c.tow.length)} STEP</span></div>
            <div class="steps">${steps(c.tow)}</div>
            ${c.load && c.load.length ? '' : srcLine(c, 'tow')}
          </div>
        </section>`;
    const b12 = `<section class="scard c-b12" data-sec="b12">
          <div class="schead">${svg(ICON.bolt, 1.9)}<span>12V</span><em>${esc((b12Of(c) || {}).tag || B12_TAG[b12k] || '미확인')}</em></div>
          <div class="scbody">
            ${b12Block(c, t)}
            <div class="sl"><b>12V 점프</b><span>${pad(c.jump.length)} STEP</span></div>
            <div class="steps">${steps(c.jump)}</div>
            ${srcLine(c, 'jump')}
            <div class="tip"><span class="k">SAFE</span><p>${BASIS_GENERAL} (+) 먼저, (-)는 마지막. 두 차량은 닿지 않게. 점프 후 바로 출발하지 말고 10~30분 충전하세요.</p></div>
          </div>
        </section>`;
    const psi = `<section class="scard c-psi" data-sec="psi">
          <div class="schead">${svg(ICON.gauge, 1.9)}<span>공기압</span><em>${esc(t.label)} · 냉간</em></div>
          <div class="scbody">${psiBlockHtml(c, t)}${srcLine(c, 'psi')}</div>
        </section>`;
    const door = `<section class="scard c-door" data-sec="door">
          <div class="schead">${svg(ICON.key, 1.9)}<span>문열기</span><em>공식 ${pad(c.door.length)} STEP</em></div>
          <div class="scbody">
            <div class="steps">${steps(c.door)}</div>
            ${srcLine(c, 'door')}
            <div class="sl fieldhead"><b>강제 문개방 노하우</b>${doorBasisTag(c)}</div>
            ${fieldCardHtml(c)}
          </div>
        </section>`;
    const hook = `<section class="scard c-hook" data-sec="hook">
          <div class="schead">${svg(ICON.hook, 1.9)}<span>구난고리</span><em>HOOK</em></div>
          <div class="scbody">${hookCardHtml(c)}${srcLine(c, 'hook')}</div>
        </section>`;
    /* 화면이 넓으면 두 칸으로 나뉜다(좌: 견인·공기압·구난고리 / 우: 12V·문열기).
       좁을 때는 .scol 이 display:contents 라 order 순서(견인→12V→공기압→문열기→구난고리)로 한 줄에 쌓인다. */
    return `<div class="splitcards">
        <div class="scol">${tow}${psi}${hook}</div>
        <div class="scol">${b12}${door}</div>
      </div>`;
  }

  /* ── 차종 사진(imgs/photos.json) — 있으면 실사 hero, 없으면 SVG 도식 ──
     사진 파일은 다른 작업이 만들어 두는 압축본이라 그대로 쓴다(변환 금지).
     `cut`(배경 제거본, imgs/cars_cut)이 있으면 어두운 그라데이션 위에 투명 컷아웃을 얹는다.
     컷아웃은 1000×435 고정 캔버스(2.3:1)라 width/height 를 박아 CLS 0. */
  const CUT_W = 1000, CUT_H = 435;
  let PHOTOS = {};
  try { PHOTOS = JSON.parse(localStorage.getItem('ctg.photos') || '{}') || {}; } catch (e) { PHOTOS = {}; }
  function normPhotos(raw) {
    const out = {};
    const take = (id, v) => {
      if (!id || !v || typeof v !== 'object') return;
      const file = v.file || v.src || v.url;
      if (!file) return;
      out[id] = { file, cut: v.cut || '', source: v.source || '', author: v.author || '', license: v.license || '', page: v.page || '', model: v.model || '', w: v.w || v.width || 0, h: v.h || v.height || 0 };
    };
    if (Array.isArray(raw)) raw.forEach(v => take(v && (v.id || v.carId || v.car), v));
    else if (raw && typeof raw === 'object') {
      const src = raw.cars && typeof raw.cars === 'object' ? raw.cars : raw;
      Object.keys(src).forEach(k => take(k, src[k]));
    }
    return out;
  }
  function photoOf(c) { return PHOTOS[c.id] || null; }
  function photoSrc(p) {
    const f = String(p.file || '');
    return /^(https?:)?\/\/|^\.?\/|^imgs\//.test(f) ? f : 'imgs/cars/' + f;
  }
  function cutSrc(p) {
    const f = String(p.cut || '');
    if (!f) return '';
    return /^(https?:)?\/\/|^\.?\/|^imgs\//.test(f) ? f : 'imgs/cars_cut/' + f;
  }
  /* 사진 캡션 — photos.json 의 model 에 연식(2025·2020 등)이 있으면 '사진: …' 줄을 함께 적는다.
     연식이 없는 model 은 지금처럼 출처 한 줄만 — 캡션 높이가 고정이라 줄이 늘면 잘린다. */
  function photoShot(p) {
    const m = String((p && p.model) || '').trim();
    if (!m || !/(19|20)\d{2}/.test(m)) return '';
    return `<span class="ctshot">사진: ${esc(m)}</span>`;
  }
  function photoCredit(p, cut) {
    const txt = '출처: ' + [p.source || '사진', p.author, p.license].filter(Boolean).join(' · ') + (cut ? ' · 배경 제거(변형)' : '');
    const link = p.page
      ? `<a class="ctsrc" href="${esc(p.page)}" target="_blank" rel="noopener">${esc(txt)}</a>`
      : `<span class="ctsrc">${esc(txt)}</span>`;
    return photoShot(p) + link;
  }
  function carTopHtml(c, t) {
    const p = photoOf(c);
    if (p) {
      const cut = cutSrc(p);
      // 1순위 누끼(투명 WebP) → 실패하면 같은 차의 원본 사진(data-fallback) → 그것도 실패하면 도식
      if (cut) {
        return `<figure class="cartop hasphoto cut" id="cartop">
          <div class="ctimg cut"><img class="ctcut" src="${esc(cut)}" data-car="${esc(c.id)}" data-fallback="${esc(photoSrc(p))}" alt="${esc(c.brand + ' ' + c.name)} 사진 — 배경 제거한 컷아웃" loading="lazy" decoding="async" width="${CUT_W}" height="${CUT_H}"></div>
          <figcaption class="ctcap">${photoCredit(p, true)}</figcaption>
        </figure>`;
      }
      return `<figure class="cartop hasphoto" id="cartop">
        <div class="ctimg"><img src="${esc(photoSrc(p))}" data-car="${esc(c.id)}" alt="${esc(c.brand + ' ' + c.name)} 사진" loading="lazy" decoding="async" width="${p.w || 640}" height="${p.h || 360}"></div>
        <figcaption class="ctcap">${photoCredit(p)}</figcaption>
      </figure>`;
    }
    return carDiagramHtml(c, t);
  }

  /* 도식 — 공통 실루엔 + 데이터 기반 하이라이트(구동륜·리프트 축·12V·구난고리) */
  function carDiagramHtml(c, t) {
    const d = String(t.d || '');
    const drvF = d === 'FF' || d === 'AWD' || d === '4WD' || d === 'PT';
    const drvR = d === 'FR' || d === 'RR' || d === 'AWD' || d === '4WD' || d === 'PT';
    const lift = d === 'FF' ? 'f' : ((d === 'FR' || d === 'RR') ? 'r' : '');
    const b = t.b12v || c.b12v || {};
    const jp = String(b.jump_pos || '');
    const jump = /엔진룸|본넷|후드|모터룸/.test(jp) ? 'f' : (/트렁크|적재함|화물|집칸/.test(jp) ? 'r' : '');
    const cap = lift
      ? `${t.label} · 2륜 견인 시 ${lift === 'f' ? '앞' : '뒤'}축을 들어 올림`
      : (d === 'PT' ? '파트타임 4WD · 견인 방법은 아래 카드 문구 우선' : `${t.label} · 플랫베드(전체 적재) 우선`);
    const wheels = (x, cls) => `<rect class="dg-w ${cls}" x="${x}" y="24" width="32" height="15" rx="7"/><rect class="dg-w ${cls}" x="${x}" y="109" width="32" height="15" rx="7"/>`;
    const hot = (x, y, glyph) => `<g class="dg-hot" transform="translate(${x} ${y})"><circle class="dg-hotbg" r="9.5"/><g class="dg-ic" transform="translate(-7 -7) scale(.58)">${glyph}</g></g>`;
    return `
      <figure class="cartop dgm" id="cartop">
        <div class="ctimg">
          <svg viewBox="0 0 340 148" role="img" aria-label="${esc(c.name)} ${esc(t.label)} 도식 — 구동륜과 견인 시 들어 올릴 축">
            <text class="dg-t" x="30" y="15">앞</text>
            <text class="dg-t" x="310" y="15" text-anchor="end">뒤</text>
            <rect class="dg-body" x="30" y="40" width="280" height="70" rx="22"/>
            <path class="dg-line" d="M112 40 L98 110 M228 40 L242 110"/>
            ${wheels(68, drvF ? 'on' : '')}
            ${wheels(240, drvR ? 'on' : '')}
            ${lift ? `<rect class="dg-lift" x="${lift === 'f' ? 62 : 234}" y="18" width="44" height="113" rx="16"/>` : ''}
            ${jump ? hot(jump === 'f' ? 72 : 268, 75, ICON.bolt) : ''}
            ${hot(25, 75, ICON.hook)}
            ${hot(315, 75, ICON.hook)}
          </svg>
          <span class="ctbadge">도식 · 실제 위치와 다를 수 있음 — 실차 확인</span>
        </div>
        <figcaption class="ctcap">
          <p class="dg-cap">${esc(cap)}</p>
          <div class="dg-leg">
            <span><i class="dgi on"></i>구동륜</span>
            ${lift ? '<span><i class="dgi lift"></i>리프트 축</span>' : ''}
            ${jump ? '<span><i class="dgi hot"></i>12V 점프</span>' : ''}
            <span><i class="dgi hot"></i>구난고리</span>
          </div>
        </figcaption>
      </figure>`;
  }

  /* 세로 화면 상세 상단 — 사진이 있을 때만(없으면 기존 화면 그대로) */
  function narrowPhotoHtml(c) {
    const p = photoOf(c);
    if (!p) return '';
    return `<figure class="carphoto" id="carphoto">
      <img src="${esc(photoSrc(p))}" alt="${esc(c.brand + ' ' + c.name)} 사진" loading="lazy" decoding="async" width="${p.w || 640}" height="${p.h || 360}">
      <figcaption>${photoCredit(p)}</figcaption>
    </figure>`;
  }
  function refreshTop() {
    // 좁은 화면은 여기서 끼워 넣지 않는다 — 아래 내용이 밀려 CLS 가 생긴다.
    // 대신 매니페스토를 localStorage 에 저장해 두고, 다음 화면부터 첫 렌더에 바로 그린다.
    // (캡션만은 사진 아래라 밀리지 않으므로 바로 고친다 — 새로 받은 model 의 연식이 보이게)
    if (!split) {
      const fig = document.getElementById('carphoto');
      const cap = fig && fig.querySelector('figcaption');
      const p = photoOf(car());
      if (cap && p) cap.innerHTML = photoCredit(p);
      return;
    }
    const f = document.getElementById('cartop');
    if (!f) return;
    const box = document.createElement('div');
    box.innerHTML = carTopHtml(car(), trim(car()));
    const next = box.firstElementChild;
    if (next) f.replaceWith(next);
  }
  function loadPhotos() {
    if (location.protocol.indexOf('http') !== 0) return;
    fetch('imgs/photos.json', { cache: 'no-cache' })
      .then(r => (r.ok ? r.json() : null))
      .then(raw => {
        if (!raw) return;
        const next = normPhotos(raw);
        if (JSON.stringify(next) === JSON.stringify(PHOTOS)) return;
        PHOTOS = next;
        try { localStorage.setItem('ctg.photos', JSON.stringify(next)); } catch (e) {}
        refreshTop();
      })
      .catch(() => {});
  }
  /* 파일이 깨졌거나 빠졌으면 한 단계씩 내려간다: 누끼 → 원본 사진 → 도식.
     기준은 '지금 고른 차'가 아니라 실패한 <img> 의 차종(data-car)이다. */
  app.addEventListener('error', e => {
    const img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    const id = img.getAttribute('data-car') || (car() && car().id);
    const c = CARS.find(x => x.id === id) || car();

    const fallback = img.getAttribute('data-fallback');
    if (fallback) {                       // 누끼 실패 → 같은 차의 원본 사진
      img.removeAttribute('data-fallback');
      img.classList.remove('ctcut');
      const box = img.closest('.ctimg');
      if (box) box.classList.remove('cut');
      const fig = img.closest('.cartop');
      if (fig) fig.classList.remove('cut');
      img.src = fallback;
      return;
    }

    if (id && PHOTOS[id]) {
      delete PHOTOS[id];
      try { localStorage.setItem('ctg.photos', JSON.stringify(PHOTOS)); } catch (err) {}
    }
    if (split && id === (car() && car().id)) {
      const f = document.getElementById('cartop');
      if (f && (f.classList.contains('hasphoto') || f.classList.contains('dgm'))) {
        const box = document.createElement('div');
        box.innerHTML = carDiagramHtml(c, trim(c));
        const next = box.firstElementChild;
        if (next) f.replaceWith(next);
      }
    } else if (!split) {
      const f = document.getElementById('carphoto');
      if (f) f.remove();
    }
  }, true);

  function paneBodyHtml() {
    const c = car(), t = trim(c);
    return `
      ${trimBlockHtml(c)}
      ${carTopHtml(c, t)}
      ${c.note ? `<div class="notebox">${svg(ICON.info, 2)}<div><b>${c.status === '공식' ? '근거 메모' : '확인 중인 사항'}</b><p>${esc(c.note)}</p></div></div>` : ''}
      ${paneCardsHtml(c, t)}
      ${memoHtml(c)}
      ${sourcesBlock(c)}
      <div class="foot">현장 판단이 우선입니다. 구난고리·공기압은 실제 차량의 B필러 라벨과 트렁크 공구함을 마지막에 확인하세요.</div>`;
  }

  function renderSplit() {
    const rail = [['tow', ICON.tow, '견인'], ['b12', ICON.bolt, '12V'], ['psi', ICON.gauge, '공기압'], ['door', ICON.key, '문열기'], ['hook', ICON.hook, '구난고리']];
    app.innerHTML = `
      <aside class="split-l">
        ${searchBar()}
        ${calcLinkHtml()}
        <div class="lbrands" id="lbrands" role="tablist" aria-label="제조사">${brandChipsHtml()}</div>
        <div class="listhead" id="lhead">${listHeadHtml()}</div>
        <div class="carlist" id="carlist" role="listbox" aria-label="차종 목록">${carListHtml()}</div>
      </aside>
      <section class="split-r" aria-label="차종 상세">
        <div class="pane-main">
          <div class="panehead" id="panehead">${paneHeadHtml()}</div>
          <div class="panebody" id="panebody">${paneBodyHtml()}</div>
        </div>
        <nav class="quickrail" id="quickrail" aria-label="카드 바로가기">
          ${rail.map(r => `<button class="qbtn" data-jump="${r[0]}" aria-label="${r[2]} 카드로 이동">${svg(r[1], 1.9)}<span>${r[2]}</span></button>`).join('')}
        </nav>
      </section>`;

    stampFoot();
    const nb = document.getElementById('navBack');
    if (nb) nb.hidden = true;
    const lb = document.getElementById('listBtn');
    if (lb) lb.classList.toggle('active', !!(state.query || state.brand));
    const top = document.querySelector('.top');
    if (top) top.classList.remove('stuck');
    bindList();
    bindPane();
    // 마지막에 본 차종이 목록 밖에 있으면 가운데로 — 오른쪽이 무엇을 보여 주는지 바로 보이게
    const cl = document.getElementById('carlist');
    const cur = cl && cl.querySelector('.srow.on');
    if (cur) {
      const r = cur.getBoundingClientRect(), cr = cl.getBoundingClientRect();
      if (r.bottom > cr.bottom || r.top < cr.top) cl.scrollTop += (r.top - cr.top) - (cr.height - r.height) / 2;
    }
  }

  function bindList() {
    const qi = $('#q');
    const sb = app.querySelector('.search');
    if (qi) {
      qi.oninput = e => {
        state.query = e.target.value;
        if (sb) sb.classList.toggle('hasq', !!state.query);
        refreshList();
      };
      qi.onkeydown = e => {
        if (e.key !== 'Escape') return;
        state.query = ''; qi.value = '';
        if (sb) sb.classList.remove('hasq');
        refreshList();
      };
    }
    const clr = $('#clearQ');
    if (clr) clr.onclick = () => {
      state.query = '';
      if (qi) { qi.value = ''; qi.focus(); }
      if (sb) sb.classList.remove('hasq');
      refreshList();
    };
    app.querySelectorAll('#lbrands [data-lbrand]').forEach(b => b.onclick = () => {
      const want = b.dataset.lbrand || '';
      state.brand = (want && want !== state.brand) ? want : null;
      app.querySelectorAll('#lbrands [data-lbrand]').forEach(x => {
        const on = (x.dataset.lbrand || '') === (state.brand || '');
        x.classList.toggle('on', on);
        x.setAttribute('aria-selected', String(on));
      });
      refreshList();
    });
    bindRows();
  }

  function bindRows() {
    app.querySelectorAll('#carlist [data-pick]').forEach(b => b.onclick = () => pick(b.dataset.pick, +b.dataset.year || 0, !!b.dataset.pin));
  }

  function refreshList() {
    const cl = document.getElementById('carlist');
    if (!cl) return;
    cl.innerHTML = carListHtml();
    bindRows();
    const h = document.getElementById('lhead');
    if (h) h.innerHTML = listHeadHtml();
    cl.scrollTop = 0;
  }

  function bindPane() {
    app.querySelectorAll('#panebody [data-trim]').forEach(b => b.onclick = () => {
      trimMap[state.carId] = +b.dataset.trim;
      localStorage.setItem(LS.trims, JSON.stringify(trimMap));
      keep(); saveLast();
      refreshPane(true);
    });
    const mt = $('#memoToggle');
    if (mt) mt.onclick = () => {
      const box = $('#memoBox');
      box.classList.toggle('open');
      mt.setAttribute('aria-expanded', box.classList.contains('open'));
      if (box.classList.contains('open')) { const t2 = $('#memoText'); if (t2) t2.focus(); }
    };
    const ta = $('#memoText');
    if (ta) ta.oninput = () => {
      const v = ta.value;
      if (v.trim()) localStorage.setItem(memoKey(car().id), v);
      else localStorage.removeItem(memoKey(car().id));
      const box = $('#memoBox');
      if (box) box.classList.toggle('has', !!v.trim());
      const st = $('#memoState');
      if (st) st.textContent = '저장됨';
    };
    centerTrim();
    bindRail();
    bindFam(app);
    app.querySelectorAll('#panehead .ph-warns').forEach(w => {
      w.onclick = () => w.classList.toggle('opn');
    });
  }

  /* 오른쪽 가장자리 퀵 액션 — 누르면 그 카드로 스크롤, 스크롤 스파이로 현재 카드 표시 */
  function bindRail() {
    const pb = document.getElementById('panebody');
    const rail = document.getElementById('quickrail');
    if (!pb || !rail) return;
    const cards = Array.from(pb.querySelectorAll('.scard'));
    let lastJump = '', jumping = false, jt = 0;
    const mark = () => {
      if (jumping || !rail.offsetParent) return;
      let best = -Infinity;
      let cands = [];
      const top = pb.getBoundingClientRect().top;
      cards.forEach(el => {
        const y = el.getBoundingClientRect().top - top;
        if (y > 14) return;
        if (y > best) { best = y; cands = [el]; } else if (y === best) cands.push(el);
      });
      // 가로 2열이면 같은 높이의 카드가 둘이다 — 마지막에 누른 카드를 우선
      const cur = cands.find(e => e.dataset.sec === lastJump) || cands[0] || cards[0] || null;
      const sec = cur ? cur.dataset.sec : '';
      rail.querySelectorAll('.qbtn').forEach(b => b.classList.toggle('on', b.dataset.jump === sec));
    };
    rail.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => {
      const el = pb.querySelector('.scard[data-sec="' + b.dataset.jump + '"]');
      if (!el) return;
      const y = el.getBoundingClientRect().top - pb.getBoundingClientRect().top + pb.scrollTop - 8;
      lastJump = b.dataset.jump;
      jumping = true;
      clearTimeout(jt);
      jt = setTimeout(() => { jumping = false; }, 700);
      try { pb.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); } catch (e) { pb.scrollTop = Math.max(0, y); }
      rail.querySelectorAll('.qbtn').forEach(x => x.classList.toggle('on', x === b));
    });
    let raf = 0;
    pb.onscroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; mark(); });
    };
    mark();
  }

  function centerTrim() {
    const at = app.querySelector('#panebody .trim.on');
    if (!at || !at.parentElement) return;
    const row = at.parentElement;
    const ar = at.getBoundingClientRect(), rr = row.getBoundingClientRect();
    row.scrollLeft = Math.max(0, row.scrollLeft + (ar.left - rr.left) - (rr.width - ar.width) / 2);
  }

  function refreshPane(keepScroll) {
    const ph = document.getElementById('panehead');
    const pb = document.getElementById('panebody');
    if (!ph || !pb) return;
    const y = pb.scrollTop;
    ph.innerHTML = paneHeadHtml();
    pb.innerHTML = paneBodyHtml();
    bindPane();
    pb.scrollTop = keepScroll ? y : 0;
  }

  /* 목록에서 고르기 — 이미 보고 있는 차종이면 보던 세대·연식을 그대로 둔다(검색으로 콕 집은 경우만 이동) */
  function pick(id, year, pin) {
    const same = famById[id] === famById[state.carId];
    if (!same || pin) {
      if (state.carId !== id) state.tab = 'spec';
      state.carId = id;
      state.year = year || 0;
      fixYear();
    }
    state.view = 'detail';
    keep();
    saveLast();
    markRows();
    refreshPane(same && !pin);
  }
  function markRows() {
    const cur = famById[state.carId];
    app.querySelectorAll('#carlist .srow').forEach(r => {
      const on = famById[r.dataset.pick] === cur;
      r.classList.toggle('on', on);
      r.setAttribute('aria-selected', String(on));
    });
  }

  function searchBar() {
    return `
      <div class="search ${state.query ? 'hasq' : ''}" role="search">
        ${svg(ICON.search, 1.9)}
        <input id="q" type="search" inputmode="search" autocomplete="off" placeholder="차종 · 연식 검색" value="${esc(state.query)}" aria-label="차종 검색">
        <button class="clear" id="clearQ" aria-label="검색 지우기">${svg(ICON.x, 2)}</button>
        <span class="cnt">${FAMS.length}종</span>
      </div>`;
  }

  const legend = `
    <div class="legend">
      <span class="lg"><i class="sw ok"></i>공식</span>
      <span class="lg"><i class="sw partial"></i>2차 확인</span>
      <span class="lg"><i class="sw need"></i>확인 필요</span>
      <em>취급설명서로 확인된 값만 확정 표기</em>
    </div>`;

  /* 견인비 계산기(별도 앱·별도 저장소 zzghdwn0405-byte/tow-calc)로 가는 링크 */
  const calcLinkHtml = () => `<a class="calclink" href="https://zzghdwn0405-byte.github.io/tow-calc/" target="_blank" rel="noopener">${svg('<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>', 1.9)}<span><b>견인비 계산기</b><em>구난형 특수자동차 요금표 기준 · 별도 앱</em></span>${svg(ICON.arrow, 2)}</a>`;

  function renderHome() {
    const brands = allBrands();
    const recent = CARS.find(c => c.id === saved.carId);
    return `
      <div class="homehead">
        <div class="eyebrow"><span class="dot"></span>전 차종 ${FAMS.length}종 · 앱 ${APP_VERSION}<button type="button" class="verbtn" data-wn-open>업데이트 내역</button></div>
        <h2>제조사별 차종</h2>
        <p>신차 출고 때 받는 제조사 취급설명서에서 현장 필수 항목만 남겼습니다. 구동·견인·12V 점프·문열기·구난고리·공기압을 한 화면에서 봅니다.</p>
      </div>
      ${recent ? `<button class="recent" data-car="${recent.id}" data-year="${saved.year || ''}">
        <span class="ric">${svg(ICON.car, 1.8)}</span>
        <span class="rtxt"><em>최근 본 차종</em><b>${esc(recent.name)} <i>${esc(brandLabel(recent.brand))}${saved.year ? ` · ${esc(saved.year)}년형` : ''}</i></b></span>
        <span class="chev">${svg(ICON.arrow, 2)}</span>
      </button>` : ''}
      <div class="allrow top">
        <button class="allbtn" data-all>${svg(ICON.search, 1.9)} 전체 차종 최신순으로 보기</button>
      </div>
      ${calcLinkHtml()}
      <div class="brandgrid">
        ${brands.map(b => {
          const list = famsOf(b);
          const names = list.slice(0, 3).map(f => f.name).join(' · ');
          return `<button class="bcard" data-brand="${esc(b)}">
            <div class="bctop"><span class="bcname">${esc(brandLabel(b))}</span><span class="bcount">${list.length}</span></div>
            <div class="bcmodels">${esc(names)}${list.length > 3 ? ' 외' : ''}</div>
            <div class="bcfoot"><span>최신 ${list[0] ? list[0].year : '—'}</span>${svg(ICON.arrow, 2)}</div>
          </button>`;
        }).join('')}
      </div>
      ${legend}
      <div class="foot">제조사 취급설명서·공식 제원에서 현장 필수 항목만 간소화했습니다. 실제 차량의 B필러 라벨과 트렁크 공구함을 마지막에 확인하세요.</div>`;
  }

  /* 좁은 화면 목록 행 — 차종 하나(세대·내연/하이브리드는 상세에서 고른다) */
  function famRowHtml(r, from) {
    const f = r.f, one = f.cars.length === 1, c = carById(r.sel.carId);
    const em = from === 'brand' ? (one && c.code ? c.code : '') : brandLabel(f.brand);
    return `<button class="row" data-car="${r.sel.carId}" data-year="${r.sel.year}" data-from="${from}">
      <div class="rmain">
        <div class="rname">${esc(f.name)} ${em ? `<em>${esc(em)}</em>` : ''} ${typeTagsHtml(f)} ${one ? b12Tag(c) + ' ' + statusTag(c) : ''}</div>
        <div class="rsub"><span class="ryear">${esc(famRange(f))}</span> ${famSub(r)}</div>
      </div>
      <span class="chev">${svg(ICON.arrow, 2)}</span>
    </button>`;
  }

  function renderBrand() {
    const rows = famRows(state.brand);
    return `
      <div class="brandhead">
        <div class="eyebrow"><span class="dot"></span>제조사</div>
        <h2>${esc(brandLabel(state.brand))}</h2>
        <p>${rows.length}개 차종 · 최신 모델순</p>
      </div>
      <div class="rows brandrows">
        ${rows.map(r => famRowHtml(r, 'brand')).join('')}
      </div>
      <div class="foot">같은 차종은 하나로 묶었습니다. 차종을 열면 맨 위 [연식 선택]에서 연식·세대를 고릅니다.</div>`;
  }

  function renderAll() {
    const rows = famRows(null);
    return `
      <div class="brandhead">
        <div class="eyebrow"><span class="dot"></span>전 차종</div>
        <h2>최신 모델순</h2>
        <p>${rows.length}개 차종 · 제조사 구분 없이</p>
      </div>
      <div class="rows brandrows">
        ${rows.map(r => famRowHtml(r, 'all')).join('')}
      </div>
      <div class="foot">최신 판매 연식 기준 정렬입니다. 검색창에서 차종명·코드·연식(예: 그랜저 2019)을 바로 찾을 수 있습니다.</div>`;
  }

  function renderSearch() {
    const rows = famRows(null);
    return `
      <div class="listhead"><b>검색 결과</b><span>${rows.length}종 · 최신순</span></div>
      <div class="rows">
        ${rows.length ? rows.map(r => famRowHtml(r, 'search')).join('') : `<div class="empty">검색 결과가 없습니다.<br>차종명·브랜드·코드(예: G60)·연식(예: 그랜저 2019)으로 다시 검색해 보세요.</div>`}
      </div>`;
  }

  function renderDetail() {
    const c = car();
    const t = trim(c);
    const ps = psiSummary(c, t);
    return `
      <div class="detailnav">
        <button class="backbtn" data-back>${svg(ICON.back, 2)} ${state.brand ? esc(brandLabel(state.brand)) : '목록'}</button>
        <button class="homebtn" data-home>제조사</button>
      </div>
      ${famBarHtml(c)}
      ${narrowPhotoHtml(c)}
      <section class="hero">
        <div class="eyebrow"><span class="dot"></span>${esc(c.brand)} · ${esc(c.type)} · ${state.year}년형</div>
        <h1 class="${c.name.length > 9 ? 'sm' : ''}">${esc(c.name)}</h1>
        <div class="meta"><span>${esc([c.code, c.years].filter(Boolean).join(' · '))}</span><span class="sep"></span>${STATUS(c)}</div>

        ${trimBlockHtml(c)}

        <div class="drive">
          <div class="dhead"><span class="lb">구동</span><span class="db" data-d="${esc(t.d)}">${svg(ICON.drive, 1.8)}${esc(t.label)}</span><span class="tag">${esc(t.d)}</span></div>
          <div class="sys">${esc(t.sys)}</div>
          ${driveWarnHtml(t, c)}
        </div>

        ${c.note ? `<div class="notebox">${svg(ICON.info, 2)}<div><b>${c.status === '공식' ? '근거 메모' : '확인 중인 사항'}</b><p>${esc(c.note)}</p></div></div>` : ''}

        <div class="psi ${ps.unknown ? 'unknown' : ''}">
          <span class="pic">${svg(ICON.gauge, 1.8)}</span>
          <span class="ptxt"><span class="pmain">${esc(ps.main)}</span><span class="psub">${esc(ps.sub)}</span></span>
        </div>

        <div class="tabs" role="tablist" aria-label="정보 탭">
          ${TABS.map(x => `<button class="tab ${x.k === state.tab ? 'on' : ''}" data-tab="${x.k}" role="tab" aria-selected="${x.k === state.tab}">${x.label}</button>`).join('')}
        </div>
      </section>

      <section class="tabbody">${renderTab(c, t)}</section>

      ${memoHtml(c)}

      ${sourcesBlock(c)}
      <div class="foot">현장 판단이 우선입니다. 구난고리·공기압은 실제 차량의 B필러 라벨과 트렁크 공구함을 마지막에 확인하세요.</div>`;
  }

  function trimBlockHtml(c) {
    return `<div class="trimblock">
          <div class="trimlabel"><b>트림 · 등급 선택</b><span>${c.trims.length}개</span></div>
          <div class="trims" role="tablist" aria-label="트림">
            ${c.trims.map((tt, i) => `<button class="trim ${i === trimIndex(c) ? 'on' : ''}" data-trim="${i}" role="tab" aria-selected="${i === trimIndex(c)}">
              <span class="tname">${esc(tt.name)}</span><span class="tdrive">${esc(tt.label)}</span>
            </button>`).join('')}
          </div>
        </div>`;
  }

  function memoHtml(c) {
    const mem = getMemo(c.id);
    return `<div class="memo ${mem ? 'has open' : ''}" id="memoBox">
        <button class="mhead" id="memoToggle" aria-expanded="${!!mem}">
          <span class="mi">${svg(ICON.pen, 1.9)}</span><b>내 현장 메모</b><span class="dot"></span><span class="sp"></span>
          <span class="st">${mem ? '저장됨' : '이 차종에만 저장'}</span>
        </button>
        <div class="mbody">
          <textarea id="memoText" placeholder="예: 23년식 20인치 · 앞범퍼 커버 오른쪽 · 구난고리 트렁크 오른쪽 수납함">${esc(mem)}</textarea>
          <div class="savehint"><span>이 기기에 자동 저장</span><span id="memoState">${mem ? '저장됨' : ''}</span></div>
        </div>
      </div>`;
  }

  function evidenceList(c) {
    const rows = [];
    Object.keys(c.evidence || {}).forEach(section => {
      (c.evidence[section] || []).forEach(e => {
        if (!e || !e.url) return;
        const isField = FIELD_TYPES.includes(e.type);
        rows.push(`<li class="evrow">
          <span class="evtag ${isField ? 'field' : 'official'}">${esc(SRC_LABEL[e.type] || e.type)}</span>
          <a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.loc || '원문')}</a>
          ${e.quote ? `<q>${esc(e.quote)}</q>` : ''}
          ${e.value ? `<em>값 ${esc(e.value)}</em>` : ''}
        </li>`);
      });
    });
    return rows;
  }

  function sourcesBlock(c) {
    const rows = evidenceList(c);
    return `
      <details class="sources">
        <summary>${svg(ICON.info, 2)} 근거 · 출처 ${c.sources.length + rows.length}건</summary>
        <ul>${c.sources.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
        ${rows.length ? `<div class="evtitle">장·페이지 근거</div><ul class="evlist">${rows.join('')}</ul>` : ''}
      </details>`;
  }

  function renderTab(c, t) {
    if (state.tab === 'spec') {
      return `
        <div class="sl"><b>구동방식</b><span>${esc(t.d)}</span></div>
        <div class="speccard">
          <div class="spectop"><span class="bigdb" data-d="${esc(t.d)}">${svg(ICON.drive, 1.9)}${esc(t.label)}</span><span class="specname">${esc(t.name)}</span></div>
          <p>${esc(t.sys)}</p>
          <div class="kv"><span>허용 견인</span><b>${esc(t.tow || '차종 매뉴얼 확인')}</b></div>
          ${is4wd(t, c) === 'fixed' ? `<div class="d4note">${svg(ICON.warn, 2.1)} ${D4_TEXT}</div>` : is4wd(t, c) === 'variant' ? `<div class="d4note">${svg(ICON.warn, 2.1)} ${D4V_TEXT}</div>` : ''}
        </div>
        ${srcLine(c, 'drive')}
        <div class="sl"><b>권장 공기압</b><span>${esc(t.label)} · 냉간 psi</span></div>
        ${psiBlockHtml(c, t)}
        ${srcLine(c, 'psi')}
        <div class="sl"><b>차량 정보</b><span>확인 상태</span></div>
        <div class="factgrid">
          <div><span>브랜드</span><b>${esc(brandLabel(c.brand))}</b></div>
          <div><span>코드</span><b>${esc(c.code || '—')}</b></div>
          <div><span>연식</span><b>${esc(c.years || '—')}</b></div>
          <div><span>구동</span><b>${esc(t.d)}</b></div>
          <div><span>검증</span><b>${esc(c.status)}</b></div>
          <div><span>트림</span><b>${c.trims.length}개</b></div>
        </div>
        <div class="tip"><span class="k">FIELD</span><p>구동방식은 트림 배지(xDrive·4MATIC·quattro·4MOTION·AWD)로 최종 확인. 배지가 없으면 실차 하부 구동축을 보세요.</p></div>`;
    }
    if (state.tab === 'door') {
      return `
        <div class="sl"><b>비상키 · 키홀</b><span>공식 · ${String(c.door.length).padStart(2, '0')} STEP</span></div>
        <div class="steps">${steps(c.door)}</div>
        ${srcLine(c, 'door')}

        <div class="sl fieldhead"><b>강제 문개방 노하우</b>${doorBasisTag(c)}</div>
        ${fieldCardHtml(c)}`;
    }
    if (state.tab === 'jump') {
      return `
        ${b12Block(c, t)}
        <div class="sl"><b>12V 점프</b><span>${String(c.jump.length).padStart(2, '0')} STEP</span></div>
        <div class="steps">${steps(c.jump)}</div>
        ${srcLine(c, 'jump')}
        <div class="tip"><span class="k">SAFE</span><p>${BASIS_GENERAL} (+) 먼저, (-)는 마지막. 두 차량은 닿지 않게. 점프 후 바로 출발하지 말고 10~30분 충전하세요.</p></div>`;
    }
    const loadBlock = c.load && c.load.length ? `
      <div class="sl"><b>적재·견인 방법</b><span>${c.load.length}가지 · 위에서부터</span></div>
      <div class="steps">${steps(c.load)}</div>
      ${srcLine(c, 'tow')}` : '';
    return `
      ${loadBlock}
      <div class="sl"><b>구난고리 보관 · 장착</b><span>HOOK</span></div>
      ${hookCardHtml(c)}
      ${srcLine(c, 'hook')}
      <div class="towcard">
        <div class="th">${svg(ICON.tow, 1.9)} 이 트림의 허용 견인</div>
        <div class="tbadge">${svg(ICON.warn, 2.1)} ${esc(t.label)}</div>
        <div class="tbody">${esc(t.tow || '차종 매뉴얼 확인')}</div>
      </div>
      <div class="sl"><b>중립(N) · 견인 절차</b><span>${String(c.tow.length).padStart(2, '0')} STEP</span></div>
      <div class="steps">${steps(c.tow)}</div>
      ${c.load && c.load.length ? '' : srcLine(c, 'tow')}
      <div class="tip"><span class="k">HOOK</span><p>구난고리는 <b>견인 전용</b>입니다. 차체를 들어올리거나 옆으로 당기는 용도로 쓰지 마세요. 커버는 탈거 방향을 확인하고, 재장착 시 딸깍 소리까지 눌러 끼웁니다.</p></div>`;
  }

  /* 탭·2분할 카드가 함께 쓰는 블록 */
  function psiBlockHtml(c, t) {
    const rows = psiRowsOf(c, t);
    if (rows && rows.length) {
      return `<div class="psitable">${psiRows(rows)}</div><div class="psinote">${svg(ICON.info, 2)} ${esc(c.psiNote || '냉간 기준 · 운전석 B필러 라벨 우선')}</div>`;
    }
    return `<div class="unknownbox">${svg(ICON.gauge, 1.9)}<div><b>운전석 B필러 라벨 확인</b><span>${esc(c.psiNote || '휠 인치·적재에 따라 값이 달라 제조사 라벨을 우선합니다.')}</span></div></div>`;
  }

  function doorBasisTag(c) {
    const n = fieldOf(c, 'door').length;
    return n ? BASIS_FIELD(n) : BASIS_GENERAL;
  }

  function fieldCardHtml(c) {
    const doorField = fieldOf(c, 'door');
    return `<div class="fieldcard">
          <div class="fh">${svg(ICON.hand, 1.9)} 현장 노하우 · 웨지 · 롱리치 갈고리</div>
          <div class="basisrow">${BASIS_GENERAL}</div>
          <ol>
            <li><b>에어웨지</b>는 도어 뒤쪽(래치 쪽) 창틀과 도어 사이에 천을 대고 3~5cm만 넣어 2~3초 간격으로 천천히 팽창. 도어를 벌린 채 오래 두지 않습니다.</li>
            <li><b>롱리치 갈고리</b>는 유리 안쪽으로 넣어 실내 핸들 또는 잠금 노브를 걸어 당깁니다. 잠금 상태에서는 1번 당겨 해제, 2번 당겨 개방하는 차종이 많으니 <b>두 번 당겨</b> 확인.</li>
            <li><b>실내 잠금해제 버튼</b>(센터페시아·도어 트림)은 전원이 살아 있을 때만 작동. 방전이면 12V 점프를 먼저 합니다.</li>
            <li><b>수동 비상 레버</b>는 있는 차종만(테슬라 앞문 등). 없으면 유리 파손은 최후 수단 — 유리 각인의 <b>Laminated</b>를 먼저 확인.</li>
          </ol>
          ${doorField.length ? `<ul class="evlist field">${doorField.map(e => `<li class="evrow">
            <span class="evtag field">${esc(SRC_LABEL[e.type] || '현장 확인(홍주)')}</span>
            <a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.loc || '원문')}</a>
            ${e.quote ? `<q>${esc(e.quote)}</q>` : ''}
          </li>`).join('')}</ul>` : ''}
          ${c.wedge && c.wedge.note ? `<p class="fnote">${svg(ICON.warn, 2.1)} ${esc(c.wedge.note)}</p>` : ''}
          ${c.wedge && (c.wedge.frameless || c.wedge.laminated) ? `<div class="flagrow">${c.wedge.frameless ? '<span class="flag">프레임리스</span>' : ''}${c.wedge.laminated ? '<span class="flag">접합유리</span>' : ''}</div>` : ''}
          <p class="fnote strong">${svg(ICON.warn, 2.1)} 차종·연식·잠금 상태에 따라 다를 수 있음 — 실차 확인</p>
        </div>`;
  }

  function hookCardHtml(c) {
    const h = c.hook || {};
    return `<div class="hookcard">
        <div class="hrow"><span class="hi">${svg(ICON.pin, 1.9)}</span><div><b>보관 위치</b><p>${esc(h.store || '차종 매뉴얼/트렁크 공구함 확인')}</p></div></div>
        <div class="hrow"><span class="hi">${svg(ICON.tow, 1.9)}</span><div><b>앞 범퍼</b><p>${esc(h.front || '차종 매뉴얼/범퍼 커버 확인')}</p></div></div>
        <div class="hrow"><span class="hi">${svg(ICON.tow, 1.9)}</span><div><b>뒤 범퍼</b><p>${esc(h.rear || '차종 매뉴얼/범퍼 커버 확인')}</p></div></div>
        <div class="hrow"><span class="hi">${svg(ICON.warn, 1.9)}</span><div><b>나사 방향</b><p>${esc(h.thread || '실물 나사산 확인')}</p></div></div>
      </div>`;
  }

  /* 12V 배터리 방전 대응 — 하이브리드 리셋 버튼 / 점프 단자 / 일반 배터리 */
  const B12_LABEL = { reset: '12V 리셋 버튼 있음', jump_only: '리셋 버튼 없음 · 점프 단자로', normal: '일반 12V 배터리', unknown: '미확인 — 실차 확인' };
  const B12_TAG = { reset: '리셋', jump_only: '리셋없음', normal: '일반 12V' };
  const B12_ICON = { reset: ICON.bolt, jump_only: ICON.warn, normal: ICON.bolt, unknown: ICON.info };

  /* 목록·카드 공통 — 트림 중 대표 b12v (리셋 있는 트림을 우선) */
  function b12Of(c) {
    if (c.b12v && c.b12v.kind) return c.b12v;
    const list = (c.trims || []).map(t => t && t.b12v).filter(b => b && b.kind);
    if (!list.length) return null;
    return list.find(b => b.kind === 'reset') || list[0];
  }
  function b12Tag(c) {
    const b = b12Of(c);
    if (!b || !B12_TAG[b.kind]) return '';
    return `<span class="b12tag ${esc(b.kind)}">${b.kind === 'reset' ? svg(ICON.bolt, 2.6) : ''}${esc(b.tag || B12_TAG[b.kind])}</span>`;
  }
  const shortLoc = s => String(s || '').split('(')[0].split('—')[0].trim();

  function b12Hero(kind, b, o) {
    o = o || {};
    const label = o.label || (b && b.label) || B12_LABEL[kind] || kind;   // b.label·b.tag: 차종별 문구 덮어쓰기(예: 설명서에 리셋 안내 없음)
    let sub = o.sub || '';
    if (!o.sub) {
      if (kind === 'reset') sub = shortLoc(b && b.reset_loc) || '리셋 버튼 위치는 실차 확인';
      else if (kind === 'jump_only') sub = shortLoc(b && b.jump_pos) || '리셋 버튼 없이 점프 단자로만 시동';
      else if (kind === 'normal') sub = shortLoc(b && b.jump_pos) || '리셋 버튼 없음 — 일반 12V 배터리 점프';
    }
    const chip = (kind === 'reset' && b && b.reset_window)
      ? `<span class="b12chip">${esc(b.reset_window)} 안에 시동</span>` : '';
    return `
      <div class="b12hero ${esc(kind)}">
        <div class="b12hero-top">
          <span class="b12hero-ic">${svg(B12_ICON[kind] || ICON.info, 2.2)}</span>
          <span class="b12hero-t">${esc(label)}</span>
          ${chip}
        </div>
        ${sub ? `<div class="b12hero-sub">${esc(sub)}</div>` : ''}
      </div>`;
  }

  function b12Block(c, t) {
    const b = (t && t.b12v) || c.b12v;
    if (!b || !b.kind) {
      return `
        <div class="b12card">
          ${b12Hero('unknown', b, { label: '12V 리셋 유무 미확인', sub: '실차 확인 — 리셋 버튼부터 보세요' })}
          <div class="b12body">
            <div class="b12empty">${BASIS_GENERAL}<div>이 차종의 12V 방전 대응은 아직 취급설명서로 확인하지 못했습니다. 하이브리드 중에는 리셋 버튼이 있는 차가 있으니 실차에서 먼저 확인하세요.</div></div>
          </div>
        </div>`;
    }
    const kind = B12_LABEL[b.kind] ? b.kind : 'unknown';
    const rows = [];
    if (b.kind === 'reset' && b.reset_loc) {
      rows.push(`<div class="b12row"><span class="b12k">${svg(ICON.bolt, 1.8)}리셋 버튼</span><div><b>${esc(b.reset_loc)}</b>${b.reset_how ? `<p>${esc(b.reset_how)}</p>` : (b.reset_window ? `<p>누른 뒤 <b>${esc(b.reset_window)}</b> 안에 시동</p>` : '')}</div></div>`);
    }
    if (b.charge) rows.push(`<div class="b12row"><span class="b12k">${svg(ICON.check, 1.8)}충전</span><div><b>${esc(b.charge)}</b></div></div>`);
    if (b.jump_pos) rows.push(`<div class="b12row"><span class="b12k">${svg(ICON.bolt, 1.8)}점프 +</span><div><b>${esc(b.jump_pos)}</b></div></div>`);
    if (b.jump_neg) rows.push(`<div class="b12row"><span class="b12k">${svg(ICON.bolt, 1.8)}점프 −</span><div><b>${esc(b.jump_neg)}</b></div></div>`);
    const warn = b.hv_warn || b.warn;
    return `
        <div class="b12card">
          ${b12Hero(kind, b)}
          <div class="b12body">
            ${rows.join('')}
            ${warn ? `<p class="b12warn">${svg(ICON.warn, 2.1)} ${esc(warn)}</p>` : ''}
            ${b.field ? `<p class="b12field">${svg(ICON.pen, 1.9)} ${BASIS_FIELD(0)} ${esc(b.field)}</p>` : ''}
          </div>
        </div>
        ${srcLine(c, 'b12v')}`;
  }

  function steps(list) {
    return (list || []).map((s, i) => {
      const tag = s.tag ? `<span class="tagchip ${s.tag === '견인' ? 'tow' : ''}">${esc(s.tag)}</span>` : '';
      return `<div class="step ${s.warn ? 'warn' : ''}"><div class="n">${String(i + 1).padStart(2, '0')}</div><div>${s.warn ? `<div class="wtag">${svg(ICON.warn, 2.2)}주의</div>` : ''}<h3>${tag}${esc(s.t)}</h3><p>${esc(s.d)}</p></div></div>`;
    }).join('');
  }

  /* ───── 연식 선택 (네이버 자동차 방식) ─────
     맨 위 [연식] 버튼 → 아래에서 올라오는 시트에 '2026년형, 2025년형…'.
     파워트레인(내연/하이브리드/전기)은 막대의 탭, 같은 연도에 세대가 겹치면 세대 칩으로 고른다. */
  function famBarHtml(c) {
    const f = famById[c.id];
    const ys = typeYears(f, c.type);
    const multi = f.cars.length > 1;
    const cands = candidates(f, c.type, state.year);
    const gen = multi ? genLabel(c) : '';
    const yr = ys.length > 1
      ? `<button class="yrbtn" data-yearsheet aria-haspopup="dialog" aria-label="연식 선택, 지금 ${state.year}년형"><span class="yl">연식 선택</span><b>${state.year}년형</b>${gen ? `<span class="yg">${esc(gen)}</span>` : ''}${svg(ICON.down, 2.2)}</button>`
      : `<span class="yrbtn static"><span class="yl">연식</span><b>${state.year}년형</b>${gen ? `<span class="yg">${esc(gen)}</span>` : ''}</span>`;
    const seg = f.types.length > 1
      ? `<div class="fseg" role="tablist" aria-label="파워트레인">${f.types.map(t => `<button class="${t === c.type ? 'on' : ''}" data-ftype="${esc(t)}" role="tab" aria-selected="${t === c.type}">${esc(t)}</button>`).join('')}</div>` : '';
    const gens = cands.length > 1
      ? `<div class="fgen" role="tablist" aria-label="세대">${cands.map(x => `<button class="${x.id === c.id ? 'on' : ''}" data-fgen="${x.id}" role="tab" aria-selected="${x.id === c.id}">${esc(genLabel(x))}</button>`).join('')}</div>` : '';
    return `<div class="fambar">${yr}${seg}${gens}</div>`;
  }

  function applySel(sel) {
    if (!sel) return;
    if (split) {
      state.carId = sel.carId; state.year = sel.year; state.view = 'detail';
      fixYear(); keep(); saveLast(); markRows(); refreshPane(true);
    } else swap({ carId: sel.carId, year: sel.year });
  }
  function bindFam(root) {
    root.querySelectorAll('[data-yearsheet]').forEach(b => b.onclick = openSheet);
    root.querySelectorAll('[data-ftype]').forEach(b => b.onclick = () => {
      const f = famById[state.carId];
      applySel(selFor(f, b.dataset.ftype, state.year));
    });
    root.querySelectorAll('[data-fgen]').forEach(b => b.onclick = () => applySel({ carId: b.dataset.fgen, year: state.year }));
  }

  let sheetOpen = false, pendingSel = null, sheetEl = null, sheetFrom = null;
  function sheetHtml() {
    const c = car(), f = famById[c.id];
    const have = typeYears(f, c.type);                 // 내림차순 — 자료가 있는 연도
    const all = [];
    for (let y = have[0]; y >= have[have.length - 1]; y--) all.push(y);   // 사이가 비면 흐리게 보여 준다
    const rows = all.map(y => {
      if (!have.includes(y)) return `<button class="yrow off" disabled aria-disabled="true"><b>${y}년형</b><span>자료 없음</span></button>`;
      const cs = candidates(f, c.type, y);
      const pick1 = cs.find(x => x.id === c.id) || cs[0];
      const on = y === state.year && pick1.id === c.id;
      const lab = f.cars.length > 1 ? [pick1].concat(cs.filter(x => x !== pick1)).map(genLabel).join(' / ') : '';
      return `<button class="yrow ${on ? 'on' : ''}" data-yr="${y}" data-yrcar="${pick1.id}" role="option" aria-selected="${on}"><b>${y}년형</b><span>${esc(lab)}</span>${on ? svg(ICON.check, 2.4) : ''}</button>`;
    }).join('');
    return `<div class="ysback" data-ysclose></div>
      <div class="yspanel" role="dialog" aria-modal="true" aria-label="연식 선택">
        <div class="yshead"><div><b>연식 선택</b><span>${esc(brandLabel(f.brand))} ${esc(f.name)}${f.types.length > 1 ? ' · ' + esc(c.type) : ''}</span></div><button class="ysx" data-ysclose aria-label="닫기">${svg(ICON.x, 2)}</button></div>
        <div class="yslist" role="listbox">${rows}</div>
      </div>`;
  }
  function openSheet() {
    if (sheetOpen) return;
    if (!sheetEl) {
      sheetEl = document.createElement('div');
      sheetEl.id = 'ysheet';
      sheetEl.className = 'ysheet';
      sheetEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(sheetEl);
      sheetEl.addEventListener('click', e => {
        if (e.target.closest('[data-ysclose]')) { closeSheet(); return; }
        const r = e.target.closest('[data-yr]');
        if (!r) return;
        const sel = { carId: r.dataset.yrcar, year: +r.dataset.yr };
        closeSheet(() => applySel(sel));
      });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetOpen) closeSheet(); });
    }
    sheetEl.innerHTML = sheetHtml();
    sheetEl.setAttribute('aria-hidden', 'false');
    sheetEl.classList.add('open');
    sheetOpen = true;
    sheetFrom = document.activeElement;
    document.documentElement.classList.add('sheetopen');
    if (!split) {                    // 안드로이드 뒤로가기 = 시트 닫기
      keep(); depth++;
      try { history.pushState(Object.assign(snap(), { sheet: 1 }), ''); } catch (e) {}
    }
    const on = sheetEl.querySelector('.yrow.on');
    const list = sheetEl.querySelector('.yslist');
    if (on && list) list.scrollTop = Math.max(0, on.offsetTop - list.clientHeight / 2 + on.offsetHeight / 2);
    const x = sheetEl.querySelector('.ysx');
    if (x) x.focus({ preventScroll: true });
  }
  function hideSheet() {
    sheetOpen = false;
    document.documentElement.classList.remove('sheetopen');
    if (sheetEl) { sheetEl.classList.remove('open'); sheetEl.setAttribute('aria-hidden', 'true'); }
    if (sheetFrom && sheetFrom.focus && document.contains(sheetFrom)) { try { sheetFrom.focus({ preventScroll: true }); } catch (e) {} }
    sheetFrom = null;
  }
  function closeSheet(cb) {
    if (!sheetOpen) { if (cb) cb(); return; }
    if (split) { hideSheet(); if (cb) cb(); return; }
    pendingSel = cb || null;
    try { history.back(); } catch (e) { hideSheet(); pendingSel = null; if (cb) cb(); }
  }

  function saveLast() {
    try { localStorage.setItem(LS.last, JSON.stringify({ carId: state.carId, year: state.year, tab: state.tab })); } catch (e) {}
    const u = new URL(location.href);
    u.search = '';
    if (state.view === 'detail') {
      const c = car();
      u.searchParams.set('car', c.id);
      u.searchParams.set('year', String(state.year));
      u.searchParams.set('trim', String(trimIndex(c)));
      u.searchParams.set('tab', state.tab);
    } else if (state.view === 'brand' && state.brand) {
      u.searchParams.set('view', 'brand');
      u.searchParams.set('brand', state.brand);
    } else if (state.view === 'all') {
      u.searchParams.set('view', 'all');
    }
    try { history.replaceState(history.state, '', u.pathname + (u.search || '')); } catch (e) {
      history.replaceState(null, '', u.pathname);
    }
  }

  /* ── header ── */
  document.getElementById('themeBtn').onclick = toggleTheme;
  document.getElementById('navBack').onclick = back;
  document.getElementById('listBtn').onclick = () => {
    if (split) {
      state.query = '';
      state.brand = null;
      const qi = $('#q');
      if (qi) qi.value = '';
      const sb = app.querySelector('.search');
      if (sb) sb.classList.remove('hasq');
      app.querySelectorAll('#lbrands [data-lbrand]').forEach(x => {
        const on = !x.dataset.lbrand;
        x.classList.toggle('on', on);
        x.setAttribute('aria-selected', String(on));
      });
      refreshList();
      return;
    }
    if (state.view === 'home' && !state.query) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    go({ view: 'home', backTo: 'home', brand: null, query: '' });
  };
  document.getElementById('shareBtn').onclick = async () => {
    const c = car();
    const isDetail = split || state.view === 'detail';
    const u = new URL(location.href);
    if (isDetail) {
      u.searchParams.set('car', c.id);
      u.searchParams.set('year', String(state.year));
      u.searchParams.set('trim', String(trimIndex(c)));
      u.searchParams.set('tab', state.tab);
    } else {
      u.search = '';
    }
    const url = u.toString();
    const title = isDetail ? `카투가이드 · ${c.brand} ${c.name} ${state.year}년형 ${trim(c).label}` : '카투가이드 — 차종별 구동·점프·문열기';
    try {
      if (navigator.share) { await navigator.share({ title, text: '현장 견인·긴급출동 차종 가이드', url }); return; }
      await navigator.clipboard.writeText(url);
      toast('링크를 복사했습니다');
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      try { await navigator.clipboard.writeText(url); toast('링크를 복사했습니다'); }
      catch (err) { toast('주소창의 링크를 복사해 주세요'); }
    }
  };

  window.addEventListener('scroll', () => {
    const top = document.querySelector('.top');
    if (top) top.classList.toggle('stuck', window.scrollY > 6);
  }, { passive: true });

  /* 화면 폭이 720px을 넘나들면 목록/상세 2분할을 켜고 끈다 */
  let splitRewind = false;
  const rootSnap = () => ({ s: { view: 'detail', backTo: 'home', brand: state.brand, carId: state.carId, year: state.year, tab: state.tab, query: state.query }, depth: 0, y: 0 });
  /* 좁은 화면에서 차종을 눌러 depth 가 쌓인 채 2분할로 회전하면 뒤로가기가 헐돈다.
     진입 시 쌓인 기록을 되감고(go(-depth)) 현재 기록을 루트(depth 0)로 바꿔 둔다. */
  function normalizeHistoryForSplit() {
    const st = history.state;
    const d = Math.max(depth, (st && st.depth) || 0);
    depth = 0;
    state.view = 'detail';
    if (d > 0) {
      splitRewind = true;
      try { history.go(-d); return; } catch (e) { splitRewind = false; }
    }
    splitRewind = false;
    try { history.replaceState(rootSnap(), ''); } catch (e) {}
    saveLast();
  }
  function onSplitChange() {
    const on = mqSplit.matches;
    if (on === split) return;
    if (sheetOpen) hideSheet();
    split = on;
    document.documentElement.classList.toggle('split', split);
    window.scrollTo(0, 0);
    if (split) normalizeHistoryForSplit();
    else { depth = 0; keep(); }
    render();
  }
  if (mqSplit.addEventListener) mqSplit.addEventListener('change', onSplitChange);
  else if (mqSplit.addListener) mqSplit.addListener(onSplitChange);

  initNav();
  render();
  loadPhotos();

  /* 버전 표시 — 로고 아래에 항상 보이고, 새 버전으로 바뀐 첫 실행에는 알림을 띄운다 */
  (function showVersion() {
    document.querySelectorAll('.top span').forEach(sp => { if (/CAR TOW GUIDE/.test(sp.textContent)) sp.textContent = 'CAR TOW GUIDE · ' + APP_VERSION; });
    if (window.WhatsNew && window.APP_CHANGELOG) WhatsNew.init({ list: window.APP_CHANGELOG, version: APP_VERSION, key: 'ctg.ver' });
  })();

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    // 새 서비스워커가 일을 넘겨받으면(= 새 버전 설치 완료) 한 번 다시 불러와 새 코드로 바꾼다.
    // 처음 설치될 때는 reload 하지 않는다(hadCtl).
    const hadCtl = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadCtl || reloaded) return;
      reloaded = true;
      location.reload();
    });
    window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
  }
})();
