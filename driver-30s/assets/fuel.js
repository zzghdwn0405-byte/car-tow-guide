import { loadJSON, initCommon, escapeHtml, won, $, $$ } from "./app.js";

initCommon();

const form = $("#fuel-form");
const distance = $("#distance");
const economy = $("#economy");
const price = $("#price");
const priceNote = $("#price-note");
const roundtrip = $("#roundtrip");
const people = $("#people");
const grades = $("#grades");
const result = $("#result");
const tipsList = $("#tips-list");

let data;
let regions = null; // 홈에서 고른 지역의 평균가(없으면 전국 평균)
let region = null;
let gradeId = "gasoline";

function savedRegionId() {
  try {
    return localStorage.getItem("fuel.region");
  } catch {
    return null;
  }
}

function currentGrade() {
  return data.grades.find((g) => g.id === gradeId);
}

function renderGrades() {
  grades.innerHTML = data.grades
    .map(
      (g) =>
        `<button type="button" class="chip" data-grade="${g.id}" aria-pressed="${g.id === gradeId}">${escapeHtml(
          g.name
        )}</button>`
    )
    .join("");
}

function setPriceFromGrade() {
  const g = currentGrade();
  const local = region && Number.isFinite(region[g.id]) ? region[g.id] : null;
  if (local !== null) {
    price.value = Math.round(local);
    priceNote.textContent = `${region.name} 평균 · ${g.name} ${local.toFixed(2)}원/L (${regions.source})`;
    return;
  }
  price.value = Math.round(g.price);
  priceNote.textContent = `${data.source} · ${g.name} ${g.price.toFixed(2)}원/L`;
}

function clampInt(input, min, max) {
  const v = parseInt(input.value, 10);
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function compute() {
  const km = parseFloat(distance.value);
  const eff = parseFloat(economy.value);
  const pp = parseFloat(price.value);
  const who = clampInt(people, 1, 99);
  const trip = roundtrip.checked ? 2 : 1;

  if (!Number.isFinite(km) || km < 0 || !Number.isFinite(eff) || eff <= 0 || !Number.isFinite(pp) || pp <= 0) {
    result.innerHTML = `<div class="callout warn"><b>값을 확인해 주세요</b><p>거리는 0 이상, 연비와 유가는 0보다 커야 합니다.</p></div>`;
    return;
  }

  const liters = (km * trip) / eff;
  const total = liters * pp;
  const perPerson = total / who;
  const perKm = km > 0 ? total / (km * trip) : 0;

  result.innerHTML = `
    <div class="money-grid">
      <div class="money wide">
        <div class="k">${trip === 2 ? "왕복" : "편도"} 유류비</div>
        <div class="v">${won(total)}<small>원</small></div>
      </div>
      <div class="money">
        <div class="k">필요한 연료</div>
        <div class="v">${liters.toFixed(2)}<small>L</small></div>
      </div>
      <div class="money">
        <div class="k">1인당 (${who}명)</div>
        <div class="v">${won(perPerson)}<small>원</small></div>
      </div>
      <div class="money">
        <div class="k">1km당</div>
        <div class="v">${won(perKm)}<small>원</small></div>
      </div>
      <div class="money">
        <div class="k">100km당</div>
        <div class="v">${won(perKm * 100)}<small>원</small></div>
      </div>
    </div>
    <p class="note">${escapeHtml(currentGrade().name)} ${won(pp)}원/L · ${km}km ${trip === 2 ? "× 2" : ""} ÷ ${eff}km/L 기준. 통행료와 주차비는 포함되지 않습니다.</p>
    <p class="tiny">※ 1원 단위 반올림(Math.round) 기준이며, 주유소별 실시간 유가에 따라 차이가 있을 수 있습니다.</p>
  `;
}

grades.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-grade]");
  if (!chip) return;
  gradeId = chip.dataset.grade;
  $$("[data-grade]").forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
  setPriceFromGrade();
  compute();
});

$$("[data-step]").forEach((btn) =>
  btn.addEventListener("click", () => {
    people.value = String(clampInt(people, 1, 99) + Number(btn.dataset.step));
    compute();
  })
);

[price, distance, economy].forEach((el) => el.addEventListener("input", compute));
people.addEventListener("change", compute);
roundtrip.addEventListener("change", compute);
form.addEventListener("submit", (e) => e.preventDefault());

loadJSON("data/fuel-regions.json")
  .then((json) => {
    const id = savedRegionId();
    regions = json;
    region = (json.regions || []).find((r) => r.id === id) || null;
  })
  .catch(() => {
    /* 지역 자료가 없으면 전국 평균을 쓴다 */
  })
  .then(() => loadJSON("data/fuel.json"))
  .then((json) => {
    data = json;
    distance.value = String(json.defaults.distance);
    economy.value = String(json.defaults.economy);
    people.value = String(json.defaults.people);
    renderGrades();
    setPriceFromGrade();
    tipsList.innerHTML = json.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join("");
    compute();
  })
  .catch(() => {
    result.innerHTML = `<div class="callout warn"><b>자료를 불러오지 못했습니다</b><p>값을 직접 넣어 계산할 수 있습니다.</p></div>`;
    compute();
  });
