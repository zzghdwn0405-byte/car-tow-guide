#!/usr/bin/env node
/* 카투가이드 데이터 검증 — 배포 게이트
 *
 * 실행: node tools/validate_cars.mjs
 *   읽기: ../data.js (window.CARS)
 *   쓰기: tools/validate_report.json
 *   종료코드: FAIL 이 하나라도 있으면 1, 없으면 0
 *
 * 근거 규칙 (work_car_guide/GUIDE.md 상단 규칙과 같다)
 *   1. 구동방식·공기압·12V 점프·구난고리·비상키/키홀 = 공식 제원/안전 정보.
 *      인정 근거: owner_manual(취급설명서, 1순위) > erg · service_manual > catalog(공식 카탈로그/제원).
 *      field · community(블로그·카페·해외 구글 등 현장 노하우)는 여기서 근거로 인정하지 않는다.
 *   2. 강제 문개방 노하우(웨지·롱리치·에어웨지 등)만 field · community 근거를 허용하고, 화면에는 '현장 노하우'로 분리 표기한다.
 *   3. 근거 항목은 {type,url,loc,quote,value} 가 모두 있어야 유효하다.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..');
const DATA = process.argv[2] || join(REPO, 'data.js');
const OUT = process.argv[3] || join(HERE, 'validate_report.json');

const OFFICIAL = ['owner_manual', 'erg', 'service_manual', 'catalog']; // 구동·공기압·점프·고리·비상키 근거
const FIELD = ['field', 'community'];                                  // 문열기 노하우 전용
const DRIVE_OK = ['FF', 'FR', 'RR', 'AWD', '4WD', 'PT'];   // 허용 구동 코드 화이트리스트
// 신규 차종 공개 조건(취급설명서 또는 공식 카탈로그로 구동 확정). 아래는 이 규칙 이전에 들어간 기존 차종.
const LEGACY = new Set([
  'ioniq5', 'ev6', 'tesla', 'porter', 'bongo', 'ray', 'casper', 'torres', 'eclass', 'eqe', 'bmw5', 'bmwix',
  'bmwx5', 'bmw3', 'sclass', 'glc', 'gle', 'a6', 'q5', 'q7', 'tiguan', 'xc60', 'xc90', 'es300h', 'cayenne',
  'taycan', 'wrangler', 'grandcherokee', 'gv80', 'ev9', 'ev3'
]);

/* ── data.js 로드 ── */
function loadCars() {
  const src = readFileSync(DATA, 'utf8');
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'data.js' });
  if (!Array.isArray(sandbox.window.CARS)) throw new Error('data.js 에서 window.CARS 를 읽지 못했습니다');
  return sandbox.window.CARS;
}

/* ── 근거 판정 ── */
const hasAll = e => e && ['type', 'url', 'loc', 'quote', 'value'].every(k => typeof e[k] === 'string' && e[k].trim().length > 0);
const urlOk = e => /^https?:\/\//.test(e.url || '');

function judge(sectionEntries, { allowField = false } = {}) {
  const list = Array.isArray(sectionEntries) ? sectionEntries : [];
  const official = [], field = [], broken = [];
  for (const e of list) {
    if (!hasAll(e) || !urlOk(e)) { broken.push(e); continue; }
    if (OFFICIAL.includes(e.type)) official.push(e);
    else if (FIELD.includes(e.type)) field.push(e);
    else broken.push(e);
  }
  const usedField = field.filter(() => !allowField);
  const values = Array.from(new Set(official.map(e => String(e.value).trim())));
  const state = values.length === 0 ? 'unverified' : values.length === 1 ? 'confirmed' : 'conflict';
  return { official, field, broken, misusedField: usedField, values, state,
    officialCount: official.length, fieldCount: field.length };
}

const fmtVal = v => (typeof v === 'string' ? v : JSON.stringify(v));

/* ── 공기압 범위 ── */
function psiNumbers(car) {
  const rows = [];
  const push = (arr, where) => (arr || []).forEach(r => {
    if (r && r.f != null) rows.push({ where: `${where} 앞`, raw: r.f });
    if (r && r.r != null) rows.push({ where: `${where} 뒤`, raw: r.r });
  });
  push(car.psi, '공통');
  (car.trims || []).forEach(t => { if (t.psi) push(t.psi, `트림 ${t.name}`); });
  return rows.flatMap(r => {
    const nums = String(r.raw).match(/\d+(?:\.\d+)?/g);
    return nums ? nums.map(n => ({ ...r, num: Number(n) })) : [];
  });
}

/* ── 차량 1대 검사 ── */
function checkCar(c) {
  const checks = [];
  const add = (level, code, msg) => checks.push({ level, code, msg });

  // 구동
  const drive = judge(c.evidence && c.evidence.drive);
  // 구동 코드 화이트리스트 — 트림 전부 검사(모르는 코드는 화면 색·경고·도식이 다 틀어진다)
  (c.trims || []).forEach((t, i) => {
    const d = String((t && t.d) || '');
    if (!DRIVE_OK.includes(d)) add('FAIL', 'drive-code', `알 수 없는 구동 코드: ${d || '(없음)'} (트림 ${(t && t.name) || i + 1})`);
  });
  if (!(c.trims || []).length) add('FAIL', 'drive-code', '트림이 없습니다');
  if (drive.misusedField.length) add('FAIL', 'drive-field-evidence', `구동 근거에 현장 노하우(${drive.misusedField.map(e => e.type).join(',')}) 사용 — 공식 근거만 인정`);
  if (drive.broken.length) add('FAIL', 'drive-broken-evidence', `구동 근거 ${drive.broken.length}건이 형식 미비(type/url/loc/quote/value)`);
  const driveVals = new Set((c.trims || []).map(t => String(t.d)));
  // 트림별 구동이 다른 차종(예: 2WD FF + 4WD) — 근거값 집합이 트림 구동 집합과 정확히 같으면 '트림별 확정'으로 본다
  if (drive.state === 'conflict' && drive.values.length === driveVals.size && drive.values.every(v => driveVals.has(v))) {
    drive.state = 'confirmed';
    drive.multi = true;
  }
  if (drive.state === 'conflict') add('HOLD', 'drive-conflict', `구동 근거 값 충돌: ${drive.values.join(' vs ')}`);
  if (drive.state === 'unverified') add('HOLD', 'drive-no-evidence', '구동 공식 근거 없음 — 확인 필요');
  // drivetrains(차종 전체 구동 사양) 필드 — 화이트리스트 + 트림 구동을 모두 포함해야 한다
  if (c.drivetrains !== undefined) {
    const dt = Array.isArray(c.drivetrains) ? c.drivetrains.map(String) : [];
    if (!dt.length) add('FAIL', 'drivetrains-shape', 'drivetrains 는 구동 코드 배열이어야 합니다');
    dt.filter(d => !DRIVE_OK.includes(d)).forEach(d => add('FAIL', 'drivetrains-code', `drivetrains 에 알 수 없는 구동 코드: ${d}`));
    [...driveVals].filter(d => !dt.includes(d)).forEach(d => add('FAIL', 'drivetrains-missing', `트림 구동 ${d} 가 drivetrains 에 없음`));
  }
  if (drive.state === 'confirmed' && !drive.multi && [...driveVals].some(d => d !== drive.values[0])) {
    add('FAIL', 'drive-mismatch', `트림 구동 표기(${[...driveVals].join('/')})와 근거값(${drive.values[0]}) 불일치`);
  }

  // 견인 문구
  const towText = [
    ...(c.trims || []).map(t => t && t.tow).filter(Boolean),
    ...((c.tow || []).map(s => `${s.t || ''} ${s.d || ''}`))
  ].join(' ').replace(/\s+/g, ' ');
  const rearDrive = [...driveVals].some(d => d === 'FR' || d === 'RR');
  const frontDrive = [...driveVals].includes('FF');
  if (rearDrive && (/앞바퀴\(구동/.test(towText) || /전륜\s*구동/.test(towText))) {
    add('FAIL', 'tow-wrong-axle', '후륜(FR/RR)인데 견인 문구가 앞바퀴를 구동륜으로 안내');
  }
  if (frontDrive && /후륜\s*구동/.test(towText)) {
    add('FAIL', 'tow-wrong-axle', '전륜(FF)인데 견인 문구에 후륜 구동 언급');
  }

  // 공기압
  const psi = judge(c.evidence && c.evidence.psi);
  if (psi.misusedField.length) add('FAIL', 'psi-field-evidence', '공기압 근거에 현장 노하우 사용 — 공식 근거만 인정');
  const nums = psiNumbers(c);
  const out = nums.filter(n => n.num < 25 || n.num > 90);
  if (out.length) add('FAIL', 'psi-range', `공기압 범위(25~90) 밖: ${out.map(n => `${n.where} ${n.reset || n.raw}`).join(', ')}`);
  if (nums.length && psi.state === 'unverified') add('HOLD', 'psi-no-evidence', '공기압 값이 있는데 공식 근거 없음');

  // 점프 · 구난고리
  const jump = judge(c.evidence && c.evidence.jump);
  if (jump.misusedField.length) add('FAIL', 'jump-field-evidence', '점프 근거에 현장 노하우 사용 — 공식 근거만 인정');
  if (jump.state === 'unverified') add('HOLD', 'jump-no-evidence', '12V 점프 공식 근거 없음');
  if (jump.state === 'conflict') add('HOLD', 'jump-conflict', `점프 근거 값 충돌: ${jump.values.join(' vs ')}`);
  const hook = judge(c.evidence && c.evidence.hook);
  if (hook.misusedField.length) add('FAIL', 'hook-field-evidence', '구난고리 근거에 현장 노하우 사용 — 공식 근거만 인정');
  if (hook.state === 'unverified') add('HOLD', 'hook-no-evidence', '구난고리 공식 근거 없음');
  if (hook.state === 'conflict') add('HOLD', 'hook-conflict', `구난고리 근거 값 충돌: ${hook.values.join(' vs ')}`);

  // 12V 배터리 방전 대응(b12v) — trim 단위(없으면 차종 단위)
  const B12_KINDS = ['reset', 'jump_only', 'normal', 'unknown'];
  const b12list = [];
  (c.trims || []).forEach((t, i) => { if (t && t.b12v) b12list.push({ b: t.b12v, where: `트림 ${t.name || i + 1}` }); });
  if (c.b12v) b12list.push({ b: c.b12v, where: '차종' });
  let b12kind = b12list.length ? String(b12list[0].b.kind || '') : '', b12state = 'none';
  if (b12list.length) {
    const b12j = judge(c.evidence && c.evidence.b12v);
    b12state = b12j.state;
    if (b12j.misusedField.length) add('FAIL', 'b12v-field-evidence', '12V 방전 근거에 현장 노하우 사용 — 공식 근거만 인정');
    if (b12j.broken.length) add('FAIL', 'b12v-broken-evidence', `12V 방전 근거 ${b12j.broken.length}건이 형식 미비(type/url/loc/quote/value)`);
    for (const { b, where } of b12list) {
      const kind = String(b.kind || '');
      if (!B12_KINDS.includes(kind)) add('FAIL', 'b12v-kind', `${where} 12V 방전 종류 미정의: ${kind}`);
      const req = kind === 'reset' ? ['reset_loc', 'reset_how'] : kind === 'jump_only' ? ['jump_pos', 'jump_neg'] : [];
      req.forEach(k => { if (!String(b[k] || '').trim()) add('FAIL', 'b12v-req', `${where} ${kind} 인데 ${k} 없음`); });
      if (['하이브리드', '전기'].includes(String(c.type || '')) && kind === 'normal') add('FAIL', 'b12v-normal-on-hybrid', `${where} 전동화 차종인데 normal — 리셋 없음은 설명서로 증명되지 않음`);
      if (kind !== 'unknown' && b12j.state === 'unverified') add('HOLD', 'b12v-no-evidence', '12V 방전 항목 공식 근거 없음');
    }
    const kinds = [...new Set(b12list.map(x => String(x.b.kind || '')))];
    if (b12j.state === 'confirmed' && kinds.length === 1 && b12j.values[0] !== kinds[0]) {
      add('FAIL', 'b12v-mismatch', `12V 종류(${kinds[0]})와 근거값(${b12j.values[0]}) 불일치`);
    }
  }

  // 문 열기 — 공식(비상키·키홀) + 현장 노하우 분리
  const door = judge(c.evidence && c.evidence.door, { allowField: true });
  if (door.state === 'unverified') add('HOLD', 'door-no-evidence', '비상키/키홀 공식 근거 없음');
  if (door.state === 'conflict') add('HOLD', 'door-conflict', `문열기 근거 값 충돌: ${door.values.join(' vs ')}`);
  if (door.fieldCount && !door.officialCount) add('HOLD', 'door-field-only', '문열기 근거가 현장 노하우뿐 — 공식 근거 아님(화면에 현장 노하우로 표기)');

  // 상태값 · 공개 조건
  if (!['공식', '2차 확인', '확인 필요'].includes(c.status)) add('HOLD', 'status-unknown', `상태값 미정의: ${c.status}`);
  if (c.status === '공식' && drive.state !== 'confirmed') add('HOLD', 'status-claims-official', "'공식' 표기인데 구동 근거로 확인되지 않음");
  if (c.note && !String(c.note).trim()) add('HOLD', 'note-empty', 'note 필드가 비어 있음');

  const gateBasis = drive.official.filter(e => e.type === 'owner_manual' || e.type === 'catalog');
  const publishable = drive.state === 'confirmed' && gateBasis.length > 0;

  const level = checks.some(x => x.level === 'FAIL') ? 'FAIL'
    : checks.some(x => x.level === 'HOLD') ? 'HOLD' : 'PASS';

  return {
    id: c.id, name: `${c.brand} ${c.name}`, status: c.status,
    drive: (c.trims || []).map(t => t.d).join('/'),
    level, checks, publishable, legacy: LEGACY.has(c.id),
    sections: {
      drive: { state: drive.state, values: drive.values, official: drive.officialCount, field: drive.fieldCount },
      psi: { state: psi.state, values: psi.values, official: psi.officialCount },
      jump: { state: jump.state, official: jump.officialCount },
      b12v: { kind: b12kind, state: b12state },
      hook: { state: hook.state, official: hook.officialCount },
      door: { state: door.state, official: door.officialCount, field: door.fieldCount }
    }
  };
}

/* ── 실행 ── */
const cars = loadCars();
const results = cars.map(checkCar);

const count = (arr, code) => arr.reduce((n, r) => n + r.checks.filter(c => c.code === code).length, 0);
const tally = { PASS: 0, HOLD: 0, FAIL: 0 };
results.forEach(r => { tally[r.level]++; });

/* ── 차종 묶음(CAR_FAMILIES) · 연식 범위 — 목록 묶기와 '연식 선택'이 믿는 전제 ──
   · 묶음 id 는 실제 차종이어야 하고 한 묶음에만 들어간다(같은 브랜드끼리).
   · 모든 차종은 연도를 펼칠 수 있어야 한다(years 의 4자리 연도, 없으면 code 의 연도, 마지막으로 모델 최신 연식). */
function loadFamilies() {
  const src = readFileSync(DATA, 'utf8');
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'data.js' });
  return sandbox.window.CAR_FAMILIES;
}
function checkFamilies(carList, fams) {
  const issues = [];
  const byId = new Map(carList.map(c => [c.id, c]));
  if (fams === undefined) return issues;                       // 묶음 표가 없으면 차종마다 따로 보인다(허용)
  if (!Array.isArray(fams)) return [{ code: 'family-shape', msg: 'CAR_FAMILIES 는 배열이어야 합니다' }];
  const seen = new Map();
  const names = new Set();
  fams.forEach((f, i) => {
    const tag = `묶음 ${f && f.name ? f.name : i + 1}`;
    if (!f || !String(f.name || '').trim()) { issues.push({ code: 'family-name', msg: `${tag}: name 이 비었습니다` }); return; }
    if (!Array.isArray(f.ids) || !f.ids.length) { issues.push({ code: 'family-ids', msg: `${tag}: ids 가 비었습니다` }); return; }
    const brands = new Set();
    f.ids.forEach(id => {
      const c = byId.get(id);
      if (!c) { issues.push({ code: 'family-unknown-id', msg: `${tag}: 없는 차종 id ${id}` }); return; }
      if (seen.has(id)) issues.push({ code: 'family-dup-id', msg: `${tag}: ${id} 가 '${seen.get(id)}' 묶음에도 있습니다` });
      seen.set(id, f.name);
      brands.add(c.brand);
    });
    if (brands.size > 1) issues.push({ code: 'family-brand-mix', msg: `${tag}: 브랜드가 섞였습니다(${[...brands].join(', ')})` });
    const key = `${[...brands][0]}|${f.name}`;
    if (names.has(key)) issues.push({ code: 'family-dup-name', msg: `${tag}: 같은 브랜드에 같은 이름의 묶음이 있습니다` });
    names.add(key);
  });
  // 묶음 이름이 묶이지 않은 다른 차종 이름과 겹치면 목록에 같은 이름이 둘 보인다
  carList.forEach(c => {
    if (!seen.has(c.id) && names.has(`${c.brand}|${c.name}`)) issues.push({ code: 'family-name-clash', msg: `${c.brand} ${c.name}: 묶음 이름과 같은 단독 차종이 있습니다` });
  });
  return issues;
}
function checkYears(carList) {
  const issues = [];
  carList.forEach(c => {
    const ys = String(c.years || '');
    const nums = ys.match(/\d{4}/g) || String(c.code || '').match(/(?:19|20)\d{2}/g) || [];
    if (!nums.length && !(Number.isInteger(c.year) && c.year > 1990)) issues.push({ code: 'years-unparsable', msg: `${c.id}: 연도를 펼칠 수 없습니다(years='${ys}')` });
    if (nums.length >= 2 && Number(nums[0]) > Number(nums[1])) issues.push({ code: 'years-order', msg: `${c.id}: years 범위가 거꾸로입니다('${ys}')` });
  });
  return issues;
}
const famIssues = [...checkFamilies(cars, loadFamilies()), ...checkYears(cars)];
// app.js 의 APP_VERSION 과 sw.js 의 캐시 이름이 다르면 화면의 버전 표시가 거짓말이 된다
{
  const root = new URL('..', import.meta.url);
  const av = (readFileSync(new URL('app.js', root), 'utf8').match(/APP_VERSION\s*=\s*'([^']+)'/) || [])[1];
  const sv = (readFileSync(new URL('sw.js', root), 'utf8').match(/car-tow-guide-(v\d+)/) || [])[1];
  if (!av || !sv || av !== sv) famIssues.push({ msg: `버전 불일치: app.js APP_VERSION=${av} / sw.js 캐시=${sv}` });
}
{
  const root = new URL('..', import.meta.url);
  const av = (readFileSync(new URL('tow-calc/app.js', root), 'utf8').match(/APP_VERSION\s*=\s*'([^']+)'/) || [])[1];
  const sv = (readFileSync(new URL('tow-calc/sw.js', root), 'utf8').match(/tow-calc-(v\d+)/) || [])[1];
  if (!av || !sv || av !== sv) famIssues.push({ msg: `버전 불일치(견인비 계산기): tow-calc/app.js APP_VERSION=${av} / tow-calc/sw.js 캐시=${sv}` });
}
if (famIssues.length) tally.FAIL += famIssues.length;

const report = {
  generatedAt: new Date().toISOString(),
  source: 'data.js',
  rule: '공식 근거(취급설명서>ERG·정비지침서>공식 카탈로그)만 구동·공기압·점프·고리·비상키 확정. field/community는 문열기 노하우 전용.',
  totals: { cars: results.length, ...tally,
    b12v: results.reduce((o, r) => {
      const k = r.sections.b12v.kind || 'missing';
      o[k] = (o[k] || 0) + 1; return o;
    }, {}) },
  gate: {
    publishable: results.filter(r => r.publishable && !r.legacy).map(r => r.id),
    legacyWithoutEvidence: results.filter(r => r.legacy && !r.publishable).map(r => r.id),
    blockedNew: results.filter(r => !r.publishable && !r.legacy).map(r => r.id)
  },
  cars: results
};
writeFileSync(OUT, JSON.stringify(report, null, 2) + '\n');

/* 콘솔 표 */
const pad = (s, n) => {
  const w = [...String(s)].reduce((a, ch) => a + (/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(ch) ? 2 : 1), 0);
  return String(s) + ' '.repeat(Math.max(0, n - w));
};
const icon = { PASS: 'O', HOLD: '-', FAIL: 'X' };
console.log('');
console.log('카투가이드 데이터 검증 — 공식 근거 게이트');
console.log(`차종 ${results.length}종 · PASS ${tally.PASS} / HOLD ${tally.HOLD} / FAIL ${tally.FAIL}`);
console.log('');
console.log(pad('결과', 6) + pad('차종', 22) + pad('구동', 16) + pad('상태', 10) + '사유');
console.log('-'.repeat(96));
for (const r of results) {
  const reason = r.checks.filter(c => c.level === r.level || c.level === 'FAIL').map(c => c.code).join(',') || '정상';
  console.log(pad(icon[r.level], 6) + pad(r.name, 22) + pad(r.drive, 16) + pad(r.status, 10) + reason);
}
console.log('');
const failCodes = {};
const holdCodes = {};
results.forEach(r => r.checks.forEach(c => {
  if (c.level === 'FAIL') failCodes[c.code] = (failCodes[c.code] || 0) + 1;
  if (c.level === 'HOLD') holdCodes[c.code] = (holdCodes[c.code] || 0) + 1;
}));
const dump = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ') || '없음';
famIssues.forEach(i => { failCodes[i.code] = (failCodes[i.code] || 0) + 1; console.log(`X  ${i.msg}`); });
console.log(`FAIL 사유: ${dump(failCodes)}`);
console.log(`HOLD 사유: ${dump(holdCodes)}`);
console.log(`구동 확정(공개 가능): ${results.filter(r => r.publishable).map(r => r.id).join(', ') || '없음'}`);
console.log(`기존 31종 중 근거 미비: ${report.gate.legacyWithoutEvidence.length}종 (앱에는 그대로 두고 증거부터 보강)`);
console.log(`게이트 미통과 신규: ${report.gate.blockedNew.join(', ') || '없음'}`);
console.log(`리포트: ${OUT}`);
console.log('');
process.exit(tally.FAIL > 0 ? 1 : 0);
