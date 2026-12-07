// 계기판 그림문자 — 경고등 32종의 픽토그램과 화면용 아이콘.
// 모두 선(stroke=currentColor)으로 그려 색 필터를 그대로 따라간다.

const P = {
  // ── 적색 계열 ─────────────────────────────────────────────
  oil: '<rect x="9" y="19" width="19" height="17" rx="2.5"/><path d="M28 24.5l8-4.5v12l-8-4.5"/><path d="M38.5 30c1.7 2.2 2.5 3.5 2.5 4.6a2.5 2.5 0 1 1-5 0c0-1.1.8-2.4 2.5-4.6z"/>',

  coolant:
    '<path d="M20 10a4 4 0 0 1 8 0v14.5a7 7 0 1 1-8 0z"/><path d="M24 16v13"/><circle cx="24" cy="32" r="2.2" fill="currentColor" stroke="none"/><path d="M8 41c2.2-2 4.4-2 6.6 0s4.4 2 6.6 0 4.4-2 6.6 0 4.4 2 6.6 0"/>',

  battery:
    '<rect x="6" y="16" width="31" height="18" rx="3"/><path d="M37 22h5v7h-5"/><path d="M25 20.5v7"/><circle cx="25" cy="31" r="1.7" fill="currentColor" stroke="none"/>',

  brake:
    '<path d="M12 14.5a17 17 0 0 0 0 19"/><path d="M36 14.5a17 17 0 0 1 0 19"/><circle cx="24" cy="24" r="10"/><path d="M24 18.5v6.5"/><circle cx="24" cy="29" r="1.7" fill="currentColor" stroke="none"/>',

  epb: '<path d="M12 14.5a17 17 0 0 0 0 19"/><path d="M36 14.5a17 17 0 0 1 0 19"/><text x="24" y="31" font-size="17" font-weight="800" text-anchor="middle" fill="currentColor" stroke="none">P</text><path d="M31 9v6"/><circle cx="31" cy="19" r="1.6" fill="currentColor" stroke="none"/>',

  parking:
    '<circle cx="24" cy="24" r="14.5"/><text x="24" y="30.5" font-size="16" font-weight="800" text-anchor="middle" fill="currentColor" stroke="none">P</text>',

  airbag:
    '<circle cx="17" cy="12" r="4.2"/><path d="M17 17v11l-5 12"/><path d="M17 21h6"/><circle cx="34" cy="24" r="8"/><path d="M30.5 21.5h7M34 21v6.5"/>',

  seatbelt:
    '<circle cx="19" cy="11" r="4"/><path d="M19 16v11l-6 13"/><path d="M12 21h13l6 10"/><rect x="29" y="31" width="7" height="6" rx="1.5"/>',

  door:
    '<path d="M13 9h13v30H13z"/><path d="M26 24h13"/><path d="M33 18l6 6-6 6"/><circle cx="21" cy="24" r="1.5" fill="currentColor" stroke="none"/>',

  eps: '<circle cx="24" cy="27" r="13"/><circle cx="24" cy="27" r="4.5"/><path d="M24 31.5V40"/><path d="M11.5 24h8"/><path d="M28.5 24h8"/><path d="M36.5 7v6"/><circle cx="36.5" cy="17" r="1.7" fill="currentColor" stroke="none"/>',

  // 하이브리드·EV 시스템 — 차체 위 느낌표
  hev: '<path d="M10 26l3.5-7h21l3.5 7v8H10z"/><circle cx="17" cy="35.5" r="3"/><circle cx="31" cy="35.5" r="3"/><path d="M24 21v5"/><circle cx="24" cy="29.5" r="1.6" fill="currentColor" stroke="none"/>',

  // ── 황색 계열 ─────────────────────────────────────────────
  engine:
    '<rect x="12" y="23" width="24" height="12" rx="2.5"/><path d="M18 23v-5h7v5"/><path d="M36 27h5v6h-5"/><path d="M12 30H7v5h5"/><path d="M20 29h8"/>',

  abs: '<circle cx="24" cy="24" r="15"/><text x="24" y="28.5" font-size="11.5" font-weight="800" text-anchor="middle" fill="currentColor" stroke="none">ABS</text>',

  esc: '<path d="M14 28l4-6h12l4 6"/><path d="M9 34h30"/><circle cx="16" cy="34.5" r="2.8"/><circle cx="32" cy="34.5" r="2.8"/><path d="M7 42c3-2 5-2 8 0M24 42c3-2 5-2 8 0"/>',

  esc_off:
    '<path d="M14 28l4-6h12l4 6"/><path d="M9 34h30"/><circle cx="16" cy="34.5" r="2.8"/><circle cx="32" cy="34.5" r="2.8"/><path d="M7 42c3-2 5-2 8 0M24 42c3-2 5-2 8 0"/><path d="M10 10l28 28"/>',

  tpms: '<rect x="10" y="12" width="28" height="25" rx="8"/><path d="M10 20h5M10 29h5M33 20h5M33 29h5"/><path d="M24 18v7"/><circle cx="24" cy="30" r="1.6" fill="currentColor" stroke="none"/>',

  brake_pad:
    '<circle cx="23" cy="24" r="13"/><circle cx="23" cy="24" r="5"/><path d="M31 12h7v12h-7"/><path d="M23 11v2M23 35v2M10 24h2M34 24h2"/>',

  fuel: '<rect x="11" y="12" width="17" height="27" rx="2.5"/><path d="M16 18h7v6h-7z"/><path d="M28 22h4v9a3.2 3.2 0 0 0 3.2 3.2H38"/><path d="M35 22v-5h-4"/>',

  scr: '<rect x="16" y="15" width="16" height="25" rx="2.5"/><path d="M20 15V9h8v6"/><path d="M24 21c2.5 3.2 3.7 5 3.7 6.5a3.7 3.7 0 1 1-7.4 0c0-1.5 1.2-3.3 3.7-6.5z"/>',

  dpf: '<rect x="7" y="17" width="26" height="15" rx="3"/><circle cx="14" cy="24.5" r="1.7" fill="currentColor" stroke="none"/><circle cx="20" cy="24.5" r="1.7" fill="currentColor" stroke="none"/><circle cx="26" cy="24.5" r="1.7" fill="currentColor" stroke="none"/><path d="M33 24.5h8"/>',

  glow: '<path d="M17 8h14v9H17z"/><path d="M21 17v7M27 17v7"/><path d="M16 36c0-4.4 3.6-8 8-8s8 3.6 8 8"/>',

  at: '<circle cx="21" cy="26" r="8"/><path d="M21 11.5v5M21 35.5v5M6.5 26h5M30.5 26h5M10.5 15.5l3.5 3.5M28 32l3.5 3.5M31.5 15.5L28 19M14 32l-3.5 3.5" stroke-width="3.6"/><circle cx="21" cy="26" r="3"/><path d="M38 8v7"/><circle cx="38" cy="19" r="1.8" fill="currentColor" stroke="none"/>',

  // 디젤 연료필터 수분 — 필터와 물방울
  water:
    '<path d="M10 12h16v17a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z"/><path d="M10 20h16"/><path d="M34 19c2 2.6 3 4 3 5.2a3 3 0 1 1-6 0c0-1.2 1-2.6 3-5.2z"/><path d="M34 32c2 2.6 3 4 3 5.2a3 3 0 1 1-6 0c0-1.2 1-2.6 3-5.2z"/>',

  washer:
    '<path d="M9 36a15 15 0 0 1 30 0"/><path d="M7 36h34"/><path d="M20 36l7-12"/><path d="M30 14v5M36 19v3M24 11v4"/>',

  bulb: '<path d="M24 8a11 11 0 0 1 7.2 19.3V32H16.8v-4.7A11 11 0 0 1 24 8z"/><path d="M19 36h10M20.5 40h7"/><path d="M24 13v6"/><circle cx="24" cy="23" r="1.5" fill="currentColor" stroke="none"/>',

  lane: '<path d="M16 41L21 11M32 41L27 11"/><path d="M24 35v4M24 27v4M24 19v4"/>',

  // ── 녹색·청색 계열 ────────────────────────────────────────
  turn: '<path d="M11 24h19"/><path d="M25 17l7 7-7 7"/><path d="M9 15v-5M9 33v5"/>',

  lowbeam:
    '<path d="M8 18h7a6.5 6.5 0 0 1 0 13H8z"/><path d="M23 18l12 9M23 25l12 9M23 32l12 9"/>',

  highbeam:
    '<path d="M8 18h7a6.5 6.5 0 0 1 0 13H8z"/><path d="M23 18h15M23 25h15M23 32h15"/>',

  fog: '<path d="M8 17h7a6 6 0 0 1 0 12H8z"/><path d="M23 15h14M23 22h14M23 29h14"/><path d="M9 37c3-2 5-2 8 0s5 2 8 0"/>',

  cruise:
    '<path d="M8 35a16 16 0 0 1 32 0"/><path d="M8 35h5M35 35h5"/><path d="M24 19v5"/><path d="M21 35l9-8"/><circle cx="21" cy="35" r="2.2"/>',

  eco: '<path d="M9 36C9 22 18 12 39 9c-1 17-11 27-30 27z"/><path d="M12 33c5-7 11-12 20-16"/>',

  // ── 화면용 ────────────────────────────────────────────────
  phone:
    '<path d="M15 11h5l2.6 7-3.2 2.4a20 20 0 0 0 8.2 8.2l2.4-3.2 7 2.6v5c0 2.2-1.8 4-4 4A25 25 0 0 1 11 15c0-2.2 1.8-4 4-4z"/>',
  search: '<circle cx="21" cy="21" r="11"/><path d="M29 29l8 8"/>',
  arrow: '<path d="M20 14l10 10-10 10"/>',
  download:
    '<path d="M24 9v21"/><path d="M16 22l8 8 8-8"/><path d="M11 35v4h26v-4"/>',
  shield: '<path d="M24 7l14 5v11c0 9-6 15-14 18-8-3-14-9-14-18V12z"/><path d="M17 24l5 5 9-9"/>',
  alert: '<path d="M24 8l17 31H7z"/><path d="M24 20v9"/><circle cx="24" cy="34" r="1.6" fill="currentColor" stroke="none"/>',
  gauge: '<path d="M9 34a15 15 0 1 1 30 0"/><path d="M24 34l8-9"/><circle cx="24" cy="34" r="2.4"/>',
  route: '<circle cx="14" cy="14" r="5"/><circle cx="34" cy="34" r="5"/><path d="M14 19v7a8 8 0 0 0 8 8h7"/>',
  home: '<path d="M9 23L24 10l15 13"/><path d="M13 21v17h22V21"/>',
  close: '<path d="M15 15l18 18M33 15L15 33"/>',
};

export function icon(name, extraClass = "") {
  const body = P[name] || P.alert;
  return `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"
    ${extraClass ? `class="${extraClass}"` : ""}>${body}</svg>`;
}

export const glyphNames = Object.keys(P);
