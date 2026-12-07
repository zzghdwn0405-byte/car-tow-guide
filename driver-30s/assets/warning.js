import { loadJSON, initCommon, escapeHtml, $, $$ } from "./app.js";
import { icon } from "./icons.js";

initCommon();

const tiles = $("#tiles");
const empty = $("#empty");
const count = $("#count");
const search = $("#search");
const sheet = $("#sheet");
const sheetBack = $("#sheet-back");
const sheetGlyph = $("#sheet-glyph");
const sheetTitle = $("#sheet-title");
const sheetBadge = $("#sheet-badge");
const sheetBody = $("#sheet-body");
const closeBtn = $("#sheet-close");

let items = [];
let labels = {};
let filter = "all";
let query = "";
let lastFocus = null;
let openId = null;

const COLOR_LABEL = { red: "빨강", amber: "노랑", green: "초록", blue: "파랑" };

function matches(item) {
  if (filter === "red" && item.color !== "red") return false;
  if (filter === "amber" && item.color !== "amber") return false;
  if (filter === "green" && item.color !== "green" && item.color !== "blue") return false;
  if (!query) return true;
  const hay = `${item.name} ${item.short} ${item.meaning} ${item.keywords} ${item.actions.join(" ")}`
    .toLowerCase()
    .replace(/\s+/g, "");
  return hay.includes(query.replace(/\s+/g, ""));
}

function renderTiles() {
  const shown = items.filter(matches);
  tiles.innerHTML = shown
    .map(
      (it) => `<li>
        <button type="button" class="tile ${it.color}" data-id="${it.id}"
          aria-label="${escapeHtml(it.name)} — ${escapeHtml(labels[it.verdict] || "")}">
          <span class="glyph">${icon(it.glyph)}</span>
          <span class="name">${escapeHtml(it.name)}</span>
        </button>
      </li>`
    )
    .join("");
  empty.hidden = shown.length > 0;
  count.textContent = `${items.length}개 중 ${shown.length}개`;
}

function verdictClass(v) {
  return v === "stop" || v === "limited" ? "red" : v === "check" ? "amber" : "green";
}

function openSheet(id) {
  const it = items.find((x) => x.id === id);
  if (!it) return;
  openId = id;
  lastFocus = document.activeElement;
  lastFocus?.setAttribute("data-return", "1");

  sheetGlyph.innerHTML = icon(it.glyph);
  sheetGlyph.className = `glyph ${it.color}`;
  sheetGlyph.style.color = `var(--${it.color === "blue" ? "blue" : it.color})`;
  sheetTitle.textContent = it.name;
  sheetBadge.textContent = labels[it.verdict] || it.verdict;
  sheetBadge.className = `badge ${verdictClass(it.verdict)}`;

  sheetBody.innerHTML = `
    <p><strong>${escapeHtml(it.short)}</strong></p>
    <p>${escapeHtml(it.meaning)}</p>
    <h3>지금 할 일</h3>
    <ul>${it.actions.map((a) => `<li>${escapeHtml(a)}</li>`).join("")}</ul>
    ${it.highway ? `<div class="callout danger"><p>${escapeHtml(it.highway)}</p></div>` : ""}
    ${it.note ? `<div class="callout"><b>알아 둘 것</b><p>${escapeHtml(it.note)}</p></div>` : ""}
    <div class="kv">
      <div class="row"><span>색 구분</span><span>${COLOR_LABEL[it.color] || it.color} · ${escapeHtml(it.basis || "제작사 표시")}</span></div>
      <div class="row"><span>판단</span><span>${escapeHtml(labels[it.verdict] || "")}</span></div>
    </div>
    <div class="btn-row">
      <a class="btn" href="../accident/">사고·고장 5단계</a>
      <a class="btn" href="../tow/">견인비 무료 판정</a>
    </div>
    <p class="tiny">차종과 연식에 따라 표시와 조치가 다를 수 있습니다. 내 차 사용설명서의 경고등 항목을 함께 보세요.</p>
  `;

  sheetBack.classList.add("open");
  sheet.classList.add("open");
  document.body.style.overflow = "hidden";
  closeBtn.focus({ preventScroll: true });
}

function closeSheet() {
  sheetBack.classList.remove("open");
  sheet.classList.remove("open");
  document.body.style.overflow = "";
  const back = document.querySelector(`.tile[data-id="${openId}"]`);
  openId = null;
  (back || lastFocus)?.focus({ preventScroll: true });
}

tiles.addEventListener("click", (e) => {
  const btn = e.target.closest(".tile");
  if (btn) openSheet(btn.dataset.id);
});
sheetBack.addEventListener("click", closeSheet);
closeBtn.addEventListener("click", closeSheet);

document.addEventListener("keydown", (e) => {
  if (!sheet.classList.contains("open")) return;
  if (e.key === "Escape") {
    e.preventDefault();
    closeSheet();
    return;
  }
  if (e.key === "Tab") {
    const focusables = $$("a[href], button:not([disabled])", sheet);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});

let t;
search.addEventListener("input", () => {
  clearTimeout(t);
  t = setTimeout(() => {
    query = search.value.trim();
    renderTiles();
  }, 90);
});

$$(".chip").forEach((chip) =>
  chip.addEventListener("click", () => {
    filter = chip.dataset.filter;
    $$(".chip").forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
    renderTiles();
  })
);

loadJSON("data/warnings.json")
  .then((json) => {
    items = json.items;
    labels = json.verdictLabels;
    renderTiles();
  })
  .catch(() => {
    count.textContent = "자료를 불러오지 못했습니다. 새로 고쳐 주세요.";
  });
