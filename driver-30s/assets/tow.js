import { loadJSON, initCommon, escapeHtml, $ } from "./app.js";

initCommon();

const form = $("#tow-form");
const vehicle = $("#vehicle");
const result = $("#result");
const questions = $("#questions");
const cautions = $("#cautions-list");

let data;
const state = { road: "ex", vehicle: "sedan", ins: "unknown" };

function readForm() {
  state.road = form.querySelector('input[name="road"]:checked')?.value || "ex";
  state.ins = form.querySelector('input[name="ins"]:checked')?.value || "unknown";
  state.vehicle = vehicle.value;
}

function vehicleInfo() {
  return data.freeTow.vehicles.find((v) => v.id === state.vehicle) || data.freeTow.vehicles[0];
}

function verdict() {
  const v = vehicleInfo();
  if (state.road === "private") {
    return {
      tone: "amber",
      big: "민자고속도로는 운영사에 확인하세요",
      sub: "노선마다 콜센터가 다릅니다. 무료 견인 여부와 범위를 먼저 물어보세요.",
    };
  }
  if (state.road === "general") {
    return {
      tone: "amber",
      big: "도로공사 무료 견인 대상이 아닙니다",
      sub: "일반도로·자동차전용도로는 보험사 긴급출동이나 사설 견인으로 처리합니다.",
    };
  }
  if (v.ok === null) {
    return {
      tone: "amber",
      big: "차종을 먼저 확인해야 합니다",
      sub: "등록증의 차종·승차정원·최대적재량을 보고 다시 골라 주세요.",
    };
  }
  if (v.ok) {
    return {
      tone: "green",
      big: "무료 견인 대상입니다",
      sub: "멈춘 자리에서 가장 가까운 안전지대까지는 도로공사가 부담합니다. 1588-2504.",
    };
  }
  return {
    tone: "amber",
    big: "도로공사 무료 대상이 아닙니다",
    sub: "보험사 긴급출동이나 사설 견인을 불러야 합니다. 출발 전에 총액을 확정하세요.",
  };
}

function secondLegText() {
  if (state.ins === "yes")
    return "가입한 보험사 긴급출동으로 처리하세요. 거리와 횟수 한도, 자기부담금을 먼저 확인하고 접수 번호를 받아 두면 됩니다.";
  if (state.ins === "no")
    return "사설 견인을 부르게 됩니다. 출발 전에 총액을 확정하고 카드 결제와 현금영수증 발급이 되는지 확인하세요.";
  return "보험사 앱이나 콜센터에서 긴급출동 특약 가입 여부부터 확인하세요. 있으면 목적지까지 보험으로 처리할 수 있습니다.";
}

function render() {
  readForm();
  const v = vehicleInfo();
  const ver = verdict();
  const free = state.road === "ex" && v.ok === true;

  result.innerHTML = `
    <div class="verdict ${ver.tone}">
      <span class="dot" aria-hidden="true"></span>
      <span><span class="big">${escapeHtml(ver.big)}</span><span class="sub">${escapeHtml(ver.sub)}</span></span>
    </div>

    <div class="kv" style="margin-top:14px">
      <div class="row"><span>1단계 · 멈춘 자리 → 가장 가까운 안전지대</span><span>${free ? "무료 (도로공사)" : state.road === "private" ? "운영사 확인" : "무료 아님"}</span></div>
      <div class="row"><span>2단계 · 안전지대 → 정비소·집</span><span>${state.ins === "yes" ? "보험 긴급출동" : state.ins === "no" ? "본인 부담" : "보험 확인 필요"}</span></div>
      <div class="row"><span>내 차 조건</span><span>${escapeHtml(v.label)} · ${escapeHtml(v.detail)}</span></div>
    </div>

    <div class="callout ${free ? "safe" : "warn"}">
      <b>${free ? "지금 할 일" : "다음에 할 일"}</b>
      <p>${free
        ? "안전한 곳으로 나온 뒤 1588-2504에 전화하세요. 고속도로 이름, 진행 방향, 기점표지판 숫자를 말하면 됩니다."
        : escapeHtml(secondLegText())}</p>
    </div>

    ${state.vehicle === "truck14" && free ? `<p class="note">짐을 적정중량 이상 실었다면 무료 대상이 아닙니다.</p>` : ""}
    <p class="note">${escapeHtml(data.freeTow.repeatNote)}</p>
    <p class="note">${escapeHtml(data.fareNote)}</p>
  `;
}

function renderStatic() {
  questions.innerHTML = data.questions
    .map(
      (q, i) => `<details ${i === 0 ? "open" : ""}>
        <summary>${escapeHtml(q.q)}</summary>
        <p>${escapeHtml(q.why)}</p>
      </details>`
    )
    .join("");

  const info = `<div class="callout"><b>전화할 때 준비할 것</b><p>${data.callInfo.map((c) => `· ${escapeHtml(c)}`).join("<br>")}</p></div>`;
  questions.insertAdjacentHTML("beforeend", info);

  cautions.innerHTML = data.caution.map((c) => `<li>${escapeHtml(c)}</li>`).join("");
}

loadJSON("data/tow.json")
  .then((json) => {
    data = json;
    vehicle.innerHTML = data.freeTow.vehicles
      .map((v) => `<option value="${v.id}"${v.id === "sedan" ? " selected" : ""}>${escapeHtml(v.label)}</option>`)
      .join("");
    renderStatic();
    render();
  })
  .catch(() => {
    result.innerHTML = `<div class="callout warn"><b>자료를 불러오지 못했습니다</b><p>새로 고쳐 주세요.</p></div>`;
  });

form.addEventListener("change", render);
vehicle.addEventListener("change", render);
