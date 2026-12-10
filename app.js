/* 카투가이드 — 앱 로직 (제조사 홈 → 브랜드 목록 → 상세)
   데이터는 제조사 취급설명서에서 현장 필수 항목만 간소화한 것. 근거 없는 값은 '확인 필요'. */
(function () {
  'use strict';

  const CARS = window.CARS || [];
  const APP_VERSION = 'v33';   // sw.js 의 캐시 이름(car-tow-guide-vNN)과 항상 같이 올린다 — tools/validate_cars.mjs 가 검사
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
    open: startView === 'detail' && (qs.get('open') === '1' || (!!qs.get('tab') && qs.get('tab') !== 'spec')),   // 좁은 화면: 상세 메뉴(false) / 항목 내용(true)
    query: ''
  };
  let listOpen = !saved.carId && !qCar;   // 2분할 왼쪽: 메뉴 / 차종 목록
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
    if (meta) meta.setAttribute('content', t === 'light' ? '#F4F5F7' : '#141517');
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
  const KEYS = ['view', 'backTo', 'brand', 'carId', 'year', 'tab', 'open', 'query'];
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
    if (state.view === 'detail' && state.open) { swap({ open: false }); return; }
    swap({ view: 'home', backTo: 'home', brand: null, query: '' });
  }
  function initNav() {
    if (split) { depth = 0; keep(); return; } // 2분할은 한 화면 — history 를 쌓지 않는다
    if (state.view !== 'home') {
      // 딥링크로 바로 연 경우: 아래에 홈 기록을 깔아 두어 뒤로가기 시 홈으로 오게 한다
      const cur = snap();
      const detailUrl = location.pathname + location.search;
      const wasOpen = state.open;
      try {
        history.replaceState({ s: { view: 'home', backTo: 'home', brand: null, carId: cur.s.carId, year: cur.s.year, tab: cur.s.tab, query: '' }, depth: 0, y: 0 }, '', location.pathname);
        depth = 1;
        state.open = false;
        history.pushState(snap(), '', detailUrl);
        if (wasOpen) { state.open = true; depth = 2; history.pushState(snap(), '', detailUrl); }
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

    app.innerHTML = body;
    stampFoot();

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
      const patch = { carId: b.dataset.car, year: +b.dataset.year || 0, tab: 'spec', open: false, view: 'detail', backTo: state.view === 'brand' ? 'brand' : (state.view === 'all' ? 'all' : 'home'), query: '' };
      if (b.dataset.from !== 'brand' && state.view !== 'all') { if (state.view !== 'detail') patch.brand = null; }
      go(patch);
    });
    app.querySelectorAll('[data-all]').forEach(b => b.onclick = () => go({ view: 'all', backTo: 'all', brand: null, query: '' }));
    app.querySelectorAll('[data-sec]').forEach(b => b.onclick = () => go({ tab: b.dataset.sec, open: true }));
    bindDetail();
  }

  /* 상세 공통 동작 (좁은 화면·2분할) */
  function bindDetail() {
    app.querySelectorAll('[data-trim]').forEach(b => b.onclick = () => {
      trimMap[state.carId] = +b.dataset.trim;
      localStorage.setItem(LS.trims, JSON.stringify(trimMap));
      swap({});
    });
    bindFam(app);
    const openMemo = () => {
      const box = $('#memoBox');
      if (!box) return;
      box.classList.add('open');
      const mt2 = $('#memoToggle');
      if (mt2) mt2.setAttribute('aria-expanded', 'true');
      box.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const ta2 = $('#memoText');
      if (ta2) ta2.focus({ preventScroll: true });
    };
    app.querySelectorAll('[data-memo]').forEach(b => b.onclick = openMemo);
    const mt = $('#memoToggle');
    if (mt) mt.onclick = () => {
      const box = $('#memoBox');
      box.classList.toggle('open');
      mt.setAttribute('aria-expanded', box.classList.contains('open'));
      if (box.classList.contains('open')) { const t2 = $('#memoText'); if (t2) t2.focus(); }
    };
    centerTrim();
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

  /* ── 상세 부품 ── */
  const IC_MOON = '<path d="M20.4 14.2A8.4 8.4 0 0 1 9.8 3.6 8.5 8.5 0 1 0 20.4 14.2Z"/>';
  const IC_SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/>';
  const IC_SHARE = '<path d="M12 15.5V4.2M8.2 8l3.8-3.8L15.8 8"/><path d="M6 12.5v6.3h12v-6.3"/>';
  const IC_LIST = '<path d="M5 7h14M5 12h14M5 17h14"/>';
  const IC_CAL = '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>';
  const IC_CALC = '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>';
  const TYPE_ICON = { '내연': ICON.gauge, '하이브리드': ICON.drive, '전기': ICON.bolt, '수소': ICON.info };

  const themeBtnHtml = () => `<button type="button" class="tbtn ring" data-theme-toggle aria-label="${theme === 'dark' ? '화이트' : '다크'} 테마로 전환">${svg(theme === 'dark' ? IC_MOON : IC_SUN)}</button>`;
  const toolsHtml = (full) => `<div class="vh-tools">${themeBtnHtml()}${full ? `<div class="vh-pill"><button type="button" class="tbtn" data-share aria-label="링크 공유">${svg(IC_SHARE)}</button><button type="button" class="tbtn" data-list aria-label="차종 목록">${svg(IC_LIST)}</button></div>` : ''}</div>`;
  const backBtnHtml = () => `<button type="button" class="vh-back" data-back aria-label="뒤로">${svg(ICON.back, 2)}</button>`;

  /* 구동륜 표시 — 위 두 칸이 앞바퀴, 아래 두 칸이 뒷바퀴 */
  function wheelsHtml(d) {
    d = String(d || '');
    const f = ['FF', 'AWD', '4WD', 'PT'].includes(d), r = ['FR', 'RR', 'AWD', '4WD', 'PT'].includes(d);
    return `<span class="wheels" aria-hidden="true"><i class="${f ? 'on' : ''}"></i><i class="${f ? 'on' : ''}"></i><i class="${r ? 'on' : ''}"></i><i class="${r ? 'on' : ''}"></i></span>`;
  }

  function carHeadHtml(c, t, o) {
    o = o || {};
    const ys = typeYears(famById[c.id], c.type);
    const nm = `<span>${esc(c.name)}</span>`;
    return `<header class="vh carhead">
      ${o.back ? backBtnHtml() : ''}
      <div class="vh-id">
        <h1 class="${c.name.length > 9 ? 'sm' : ''}">${ys.length > 1 ? `<button type="button" data-yearsheet aria-haspopup="dialog" aria-label="${esc(c.name)} 연식 선택, 지금 ${state.year}년형">${nm}${svg(ICON.down, 2.2)}</button>` : nm}</h1>
        <div class="vh-drive">${wheelsHtml(t.d)}<b>${esc(t.label)}</b><em>${esc(t.name)}</em></div>
        <div class="vh-sub">${esc([brandLabel(c.brand), c.code].filter(Boolean).join(' '))} · ${state.year}년형 ${STATUS(c)}</div>
      </div>
      ${o.tools ? toolsHtml(true) : ''}
    </header>`;
  }

  /* 무대 위 경고 — 4륜이면 2륜 견인 금지(is4wd 기준), 아니면 견인 방법의 첫 문장 */
  function stageWarnHtml(c, t) {
    const d4 = is4wd(t, c);
    if (d4) {
      const title = d4 === 'fixed' ? '2륜 견인 금지' : 'AWD·4WD면 2륜 견인 금지';
      const sub = d4 === 'fixed' ? '4륜 플랫베드(전체 적재)로만' : '4륜 플랫베드로만 · 트림 배지·하부 구동축 확인';
      return `<div class="st-warn danger" role="alert">${svg(ICON.warn, 2)}<b>${title}</b><span>${sub}</span></div>`;
    }
    const first = String(t.tow || '').split(/\.\s/)[0].replace(/\.$/, '');
    return `<div class="st-warn">${svg(ICON.tow, 1.8)}<b>${esc(first || '차종 매뉴얼 확인')}</b><span>견인 방법</span></div>`;
  }

  function stageHtml(c, t) {
    return `<div class="stage">${stageWarnHtml(c, t)}<div id="cartop">${carTopHtml(c, t)}</div></div>`;
  }

  /* 빠른 버튼 — 연식 · 파워트레인 · 메모. 세대 칩·트림 칩은 둘 이상일 때만 */
  function quickHtml(c) {
    const f = famById[c.id];
    const ys = typeYears(f, c.type);
    const yr = ys.length > 1
      ? `<button type="button" class="qk" data-yearsheet aria-haspopup="dialog">${svg(IC_CAL)}<span>${state.year}년형</span></button>`
      : `<span class="qk static">${svg(IC_CAL)}<span>${state.year}년형</span></span>`;
    const types = f.types.length > 1
      ? f.types.map(x => `<button type="button" class="qk ${x === c.type ? 'on' : ''}" data-ftype="${esc(x)}" aria-pressed="${x === c.type}">${svg(TYPE_ICON[x] || ICON.info)}<span>${esc(x)}</span></button>`).join('') : '';
    const cands = candidates(f, c.type, state.year);
    const gens = cands.length > 1
      ? `<div class="fgen" role="tablist" aria-label="세대">${cands.map(x => `<button class="${x.id === c.id ? 'on' : ''}" data-fgen="${x.id}" role="tab" aria-selected="${x.id === c.id}">${esc(genLabel(x))}</button>`).join('')}</div>` : '';
    return `<div class="quick">${yr}${types}<button type="button" class="qk" data-memo>${svg(ICON.pen)}<span>메모</span></button></div>
      ${gens}${c.trims.length > 1 ? trimBlockHtml(c) : ''}`;
  }

  /* 네 가지 항목 메뉴 */
  function menuHtml(c, t, current) {
    const ps = psiSummary(c, t);
    const b = (t && t.b12v) || c.b12v;
    const subs = {
      spec: `${t.label} · ${ps.unknown ? '공기압은 B필러 라벨' : ps.main}`,
      door: (c.door || []).slice(0, 2).map(x => x.t).join(' · '),
      jump: b && b.kind ? (b.label || B12_LABEL[b.kind] || '') : (c.jump && c.jump[0] ? c.jump[0].t : ''),
      tow: c.hook && c.hook.store ? '후크 ' + c.hook.store : '보관 위치는 차종 매뉴얼 확인'
    };
    const ic = { spec: ICON.drive, door: ICON.key, jump: ICON.bolt, tow: ICON.hook };
    return `<nav class="menu" aria-label="정보 항목">${TABS.map(x => `<button type="button" class="mrow ${x.k === current ? 'on' : ''}" data-sec="${x.k}">${svg(ic[x.k])}<span><b>${x.label}</b><em>${esc(subs[x.k] || '')}</em></span></button>`).join('')}</nav>`;
  }

  const noteHtml = c => c.note ? `<div class="notebox">${svg(ICON.info, 2)}<div><b>${c.status === '공식' ? '근거 메모' : '확인 중인 사항'}</b><p>${esc(c.note)}</p></div></div>` : '';
  const FOOT_CAR = '<div class="foot">현장 판단이 우선입니다. 구난고리·공기압은 실제 차량의 B필러 라벨과 트렁크 공구함을 마지막에 확인하세요.</div>';
  const d4BoxHtml = (c, t) => {
    const d4 = is4wd(t, c);
    return d4 ? `<div class="warnbox d4">${svg(ICON.warn, 2.1)}<div><b>${d4 === 'fixed' ? D4_LABEL : D4V_LABEL}</b><span>${d4 === 'fixed' ? D4_TEXT : D4V_TEXT}</span></div></div>` : '';
  };

  function renderDetail() {
    const c = car(), t = trim(c);
    if (state.open) {
      const label = (TABS.find(x => x.k === state.tab) || TABS[0]).label;
      return `
        <header class="vh sechead">
          ${backBtnHtml()}
          <div class="vh-id"><h1>${label}</h1><div class="vh-sub">${esc(c.name)} · ${state.year}년형 · ${esc(t.label)}</div></div>
          ${toolsHtml(false)}
        </header>
        ${state.tab === 'tow' ? d4BoxHtml(c, t) : ''}
        <section class="tabbody">${renderTab(c, t)}</section>
        ${FOOT_CAR}`;
    }
    return `
      ${carHeadHtml(c, t, { back: true, tools: true })}
      ${stageHtml(c, t)}
      ${quickHtml(c)}
      ${menuHtml(c, t, '')}
      ${noteHtml(c)}
      ${memoHtml(c)}
      ${sourcesBlock(c)}
      ${FOOT_CAR}`;
  }

  /* ───── 2분할 화면 ───── */
  function listPaneHtml() {
    return `
      <div class="lp-top"><button type="button" class="vh-back" data-closelist aria-label="메뉴로">${svg(ICON.back, 2)}</button>${searchBar()}</div>
      <div class="lbrands" id="lbrands" role="tablist" aria-label="제조사">${brandChipsHtml()}</div>
      <div class="listhead" id="lhead">${listHeadHtml()}</div>
      <div class="carlist" id="carlist" role="listbox" aria-label="차종 목록">${carListHtml()}</div>`;
  }

  function renderSplit() {
    const c = car(), t = trim(c);
    const pbOld = document.getElementById('panebody');
    const clOld = document.getElementById('carlist');
    const keepY = pbOld && pbOld.dataset.car === c.id ? pbOld.scrollTop : 0;
    const listY = clOld ? clOld.scrollTop : -1;
    const label = (TABS.find(x => x.k === state.tab) || TABS[0]).label;
    app.innerHTML = `
      <aside class="split-l">
        ${listOpen ? listPaneHtml() : `
          ${carHeadHtml(c, t)}
          ${menuHtml(c, t, state.tab)}
          <button type="button" class="mrow" data-openlist>${svg(ICON.search)}<span><b>다른 차종 찾기</b><em>${FAMS.length}종</em></span></button>
          ${calcLinkHtml()}
          <button type="button" class="verbtn" data-wn-open>앱 ${APP_VERSION} · 업데이트 내역</button>`}
      </aside>
      <section class="split-r" aria-label="차종 상세">
        ${toolsHtml(true)}
        <div class="panebody" id="panebody" data-car="${esc(c.id)}">
          ${listOpen ? carHeadHtml(c, t) : ''}
          ${stageHtml(c, t)}
          ${quickHtml(c)}
          <h2 class="sectitle" id="sectitle">${label}</h2>
          ${state.tab === 'tow' ? d4BoxHtml(c, t) : ''}
          <section class="tabbody">${renderTab(c, t)}</section>
          ${noteHtml(c)}
          ${memoHtml(c)}
          ${sourcesBlock(c)}
          ${FOOT_CAR}
        </div>
      </section>`;
    stampFoot();
    if (listOpen) bindList();
    bindDetail();
    app.querySelectorAll('[data-openlist]').forEach(b => b.onclick = () => { listOpen = true; render(); });
    app.querySelectorAll('[data-closelist]').forEach(b => b.onclick = () => { listOpen = false; state.query = ''; render(); });
    app.querySelectorAll('[data-sec]').forEach(b => b.onclick = () => {
      swap({ tab: b.dataset.sec });
      const h = document.getElementById('sectitle'), pb = document.getElementById('panebody');
      if (h && pb) pb.scrollTo({ top: Math.max(0, h.offsetTop - 8), behavior: 'smooth' });
    });
    const pb = document.getElementById('panebody');
    if (pb) pb.scrollTop = keepY;
    const cl = document.getElementById('carlist');
    if (cl) {
      if (listY >= 0) cl.scrollTop = listY;
      else {   // 처음 열 때는 보고 있는 차종이 가운데 오게
        const cur = cl.querySelector('.srow.on');
        if (cur) {
          const r = cur.getBoundingClientRect(), cr = cl.getBoundingClientRect();
          if (r.bottom > cr.bottom || r.top < cr.top) cl.scrollTop += (r.top - cr.top) - (cr.height - r.height) / 2;
        }
      }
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
  /* 사진 속 차의 앞이 어느 쪽인지 — 구난고리 표시가 뒤바뀌지 않게(컷아웃 파일 이름 기준) */
  const FACE_RIGHT = ['avanteMD', 'bmwx5', 'bongo', 'bongo3', 'casper', 'cayenne', 'ev3', 'ev6', 'glc', 'grandeurhev', 'k7premier', 'konahev', 'q7', 'ray', 'sclass', 'sonatahev', 'sportage', 'sportagehev', 'staria', 'taycan', 'tesla', 'wrangler'];
  const FACE_FRONT = ['es300h', 'torres', 'tucson', 'tucsonhev'];   // 거의 정면 — 지시선 없이 글자만
  /* 사진 방향을 확인해 둔 컷아웃. 새로 추가한 사진은 확인 전까지 지시선 없이 글자만 */
  const FACE_LEFT = ['a6', 'avante', 'avantehev', 'bmw3', 'bmw5', 'bmwix', 'cls450', 'eclass', 'eqe', 'ev9', 'gle', 'grandcherokee', 'grandeur', 'grandeurhev2', 'grandeurhg', 'gv80', 'ioniq5', 'ioniq6', 'k3', 'k5', 'k5hev', 'k5tf', 'k8', 'k8hev', 'kona', 'konasx2hev', 'niro', 'palisade', 'porter', 'porter2', 'q5', 'rayice', 'santafe', 'santafehev', 'sonata2020', 'sonatalf', 'sorento', 'sorentohev', 'tiguan', 'xc60', 'xc90'];
  function faceOf(p) {
    const k = String(p.cut || '').split('/').pop().replace(/\.\w+$/, '');
    return FACE_RIGHT.includes(k) ? 'right' : (FACE_LEFT.includes(k) ? 'left' : 'front');
  }
  function calloutHtml(c, face) {
    const h = c.hook || {};
    const one = (end, label, text) => {
      if (!text) return '';
      const side = face === 'right' ? (end === 'front' ? 'r' : 'l') : (end === 'front' ? 'l' : 'r');
      return `<button type="button" class="callout ${side}${face === 'front' ? ' nostem' : ''}" data-sec="tow" aria-label="${label}: ${esc(text)}"><em>${label}</em><b>${esc(text)}</b></button>`;
    };
    return one('front', '앞 구난고리', h.front) + one('rear', '뒤 구난고리', h.rear);
  }
  function carTopHtml(c, t) {
    const p = photoOf(c);
    if (p) {
      const cut = cutSrc(p);
      // 1순위 누끼(투명 WebP) → 실패하면 같은 차의 원본 사진(data-fallback) → 그것도 실패하면 도식
      if (cut) {
        return `<figure class="cartop cut">
          <div class="st-car">${calloutHtml(c, faceOf(p))}
            <img class="st-refl" src="${esc(cut)}" alt="" aria-hidden="true" width="${CUT_W}" height="${CUT_H}">
            <img class="st-img" src="${esc(cut)}" data-img-car="${esc(c.id)}" data-fallback="${esc(photoSrc(p))}" alt="${esc(c.brand + ' ' + c.name)} 사진 — 배경 제거한 컷아웃" decoding="async" width="${CUT_W}" height="${CUT_H}">
          </div>
          <figcaption class="ctcap">${photoCredit(p, true)}</figcaption>
        </figure>`;
      }
      return `<figure class="cartop">
        <div class="st-car flat"><img class="st-img" src="${esc(photoSrc(p))}" data-img-car="${esc(c.id)}" alt="${esc(c.brand + ' ' + c.name)} 사진" decoding="async" width="${p.w || 640}" height="${p.h || 360}"></div>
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
      <figure class="cartop dgm">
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
        if (!state.query) render();
      })
      .catch(() => {});
  }
  /* 파일이 깨졌거나 빠졌으면 한 단계씩 내려간다: 누끼 → 원본 사진 → 도식.
     기준은 '지금 고른 차'가 아니라 실패한 <img> 의 차종(data-img-car)이다. */
  app.addEventListener('error', e => {
    const img = e.target;
    if (!img || img.tagName !== 'IMG' || !img.getAttribute('data-img-car')) return;
    const id = img.getAttribute('data-img-car');
    const c = CARS.find(x => x.id === id) || car();

    const fallback = img.getAttribute('data-fallback');
    if (fallback) {                       // 누끼 실패 → 같은 차의 원본 사진
      img.removeAttribute('data-fallback');
      const box = img.closest('.st-car');
      if (box) {
        box.classList.add('flat');
        box.querySelectorAll('.callout,.st-refl').forEach(x => x.remove());
      }
      img.src = fallback;
      return;
    }

    if (id && PHOTOS[id]) {
      delete PHOTOS[id];
      try { localStorage.setItem('ctg.photos', JSON.stringify(PHOTOS)); } catch (err) {}
    }
    const f = document.getElementById('cartop');
    if (f && id === car().id) f.innerHTML = carDiagramHtml(c, trim(c));
  }, true);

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
  const calcLinkHtml = () => `<a class="mrow" href="https://zzghdwn0405-byte.github.io/tow-calc/" target="_blank" rel="noopener">${svg(IC_CALC)}<span><b>견인비 계산기</b><em>구난형 특수자동차 요금표 기준 · 별도 앱</em></span></a>`;

  const pageHeadHtml = (title, sub, back) => `<header class="vh pagehead">${back ? backBtnHtml() : ''}<div class="vh-id"><h1>${esc(title)}</h1><div class="vh-sub">${sub}</div></div>${toolsHtml(false)}</header>`;

  /* 첫 화면 큰 사진 — 최근 본 차종(사진이 있으면), 없으면 목록에서 가장 최신의 사진 있는 차 */
  function homeHeroHtml() {
    let c = CARS.find(x => x.id === saved.carId);
    const recent = !!c;
    if (!c) c = FAMS.map(f => carById(defaultSel(f).carId)).find(x => photoOf(x) && cutSrc(photoOf(x)));
    if (!c) return '';
    const p = photoOf(c), year = recent && saved.year ? saved.year : lastYear(c);
    const img = p && cutSrc(p) ? `<img src="${esc(cutSrc(p))}" alt="" width="${CUT_W}" height="${CUT_H}">` : '';
    return `<div class="hero-home">
      <button type="button" data-car="${c.id}" data-year="${year}">${img}<span><em>${recent ? '최근 본 차종' : '최신 모델'}</em><b>${esc(c.name)} · ${year}년형</b></span></button>
      ${img ? `<div class="ctcap">${photoCredit(p, true)}</div>` : ''}
    </div>`;
  }

  function renderHome() {
    const brands = allBrands();
    return `
      ${pageHeadHtml('카투가이드', `${FAMS.length}종 · 취급설명서 기준<button type="button" class="verbtn" data-wn-open>앱 ${APP_VERSION} · 업데이트 내역</button>`)}
      ${homeHeroHtml()}
      ${searchBar()}
      <div class="brandgrid2">
        ${brands.map(b => `<button type="button" class="mrow" data-brand="${esc(b)}">${svg(ICON.car)}<span><b>${esc(brandLabel(b))}</b><em>${famsOf(b).length}종</em></span></button>`).join('')}
      </div>
      <button type="button" class="mrow" data-all>${svg(IC_LIST)}<span><b>전체 최신순</b><em>${FAMS.length}종</em></span></button>
      ${calcLinkHtml()}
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
      ${pageHeadHtml(brandLabel(state.brand), `${rows.length}개 차종 · 최신 모델순`, true)}
      ${searchBar()}
      <div class="rows">
        ${rows.map(r => famRowHtml(r, 'brand')).join('')}
      </div>
      <div class="foot">같은 차종은 하나로 묶었습니다. 차종을 열고 위의 차 이름이나 연식 버튼에서 연식·세대를 고릅니다.</div>`;
  }

  function renderAll() {
    const rows = famRows(null);
    return `
      ${pageHeadHtml('전체 최신순', `${rows.length}개 차종 · 제조사 구분 없이`, true)}
      ${searchBar()}
      <div class="rows">
        ${rows.map(r => famRowHtml(r, 'all')).join('')}
      </div>
      <div class="foot">최신 판매 연식 기준 정렬입니다. 검색창에서 차종명·코드·연식(예: 그랜저 2019)을 바로 찾을 수 있습니다.</div>`;
  }

  function renderSearch() {
    const rows = famRows(null);
    return `
      ${pageHeadHtml('검색', `${rows.length}종 · 최신순`, true)}
      ${searchBar()}
      <div class="rows">
        ${rows.length ? rows.map(r => famRowHtml(r, 'search')).join('') : `<div class="empty">검색 결과가 없습니다.<br>차종명·브랜드·코드(예: G60)·연식(예: 그랜저 2019)으로 다시 검색해 보세요.</div>`}
      </div>`;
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
  function applySel(sel) {
    if (!sel) return;
    swap({ carId: sel.carId, year: sel.year });
  }
  /* 목록에서 고르기(2분할) — 이미 보고 있는 차종이면 보던 세대·연식을 그대로 둔다(검색으로 콕 집은 경우만 이동) */
  function pick(id, year, pin) {
    const same = famById[id] === famById[state.carId];
    if (!same || pin) {
      if (state.carId !== id) state.tab = 'spec';
      state.carId = id;
      state.year = year || 0;
      fixYear();
    }
    listOpen = false;
    state.query = '';
    swap({ view: 'detail' });
  }
  function centerTrim() {
    const at = app.querySelector('.trim.on');
    if (!at || !at.parentElement) return;
    const row = at.parentElement;
    const ar = at.getBoundingClientRect(), rr = row.getBoundingClientRect();
    row.scrollLeft = Math.max(0, row.scrollLeft + (ar.left - rr.left) - (rr.width - ar.width) / 2);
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
      if (state.open && !split) u.searchParams.set('open', '1');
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

  /* ── 화면 안 도구 버튼 ── */
  function showList() {
    if (split) {
      state.query = ''; state.brand = null; listOpen = true;
      render();
      return;
    }
    go({ view: 'home', backTo: 'home', brand: null, open: false, query: '' });
  }
  async function share() {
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
  }

  app.addEventListener('click', e => {
    if (e.target.closest('[data-theme-toggle]')) { toggleTheme(); render(); return; }
    if (e.target.closest('[data-share]')) { share(); return; }
    if (e.target.closest('[data-list]')) { showList(); return; }
    if (e.target.closest('[data-back]')) back();
  });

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

  /* 버전 표시 — 새 버전으로 바뀐 첫 실행에는 알림을 띄운다 */
  (function showVersion() {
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
