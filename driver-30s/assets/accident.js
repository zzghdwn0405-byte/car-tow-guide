import { loadJSON, initCommon, escapeHtml, copyText, toast, $ } from "./app.js";

initCommon();

const form = $("#situation");
const result = $("#result");
const note = $("#form-note");

let data;
const state = { move: null, injury: null, places: new Set() };

const PLACE_LABEL = {
  highway: "고속도로",
  tunnel: "터널",
  bridge: "교량·지하차도",
  night: "야간·비·안개",
};

function readForm() {
  state.move = form.querySelector('input[name="move"]:checked')?.value || null;
  state.injury = form.querySelector('input[name="injury"]:checked')?.value || null;
  state.places = new Set(
    Array.from(form.querySelectorAll('input[name="place"]:checked')).map((i) => i.value)
  );
}

function step2Copy() {
  if (state.move === "no") return data.steps["2"].move_no;
  if (state.injury === "yes") return data.steps["2"].move_yes_injury_yes;
  return data.steps["2"].move_yes;
}

function step3Copy() {
  if (state.places.has("tunnel")) return data.steps["3"].tunnel;
  if (state.places.has("bridge")) return data.steps["3"].bridge;
  if (state.places.has("highway")) return data.steps["3"].highway;
  return data.steps["3"].general;
}

function step4Copy() {
  if (state.injury === "yes") return data.steps["4"].injury;
  if (state.places.has("highway")) return data.steps["4"].highway;
  return data.steps["4"].default;
}

function verdict() {
  if (state.injury === "yes")
    return {
      tone: "red",
      big: "사람이 먼저입니다",
      sub: "대피 → 119 → 112 순서. 부상자는 함부로 옮기지 않습니다.",
    };
  if (state.move === "no")
    return {
      tone: "red",
      big: "차를 살리려 하지 마세요",
      sub: "차는 그대로 두고 사람만 차 밖으로. 갓길에 서 있지 않습니다.",
    };
  if (state.places.has("tunnel"))
    return {
      tone: "amber",
      big: "터널은 비상주차대와 비상벨",
      sub: "차로를 걸어 나오지 말고 연락통로(비상문)로 나갑니다.",
    };
  return {
    tone: "green",
    big: "순서대로 하면 됩니다",
    sub: "비상등 → 가장자리 → 차 밖 → 표지 → 신고. 사람이 먼저입니다.",
  };
}

function stepHtml(no, copy, extraBullets = [], extraWhy = "") {
  const bullets = [...(copy.bullets || []), ...extraBullets];
  const why = extraWhy ? `${copy.why || ""} ${extraWhy}`.trim() : copy.why || "";
  return `<li id="step-${no}">
    <b>${escapeHtml(copy.title)}</b>
    <p>${escapeHtml(copy.body)}</p>
    ${bullets.length ? `<ul>${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>` : ""}
    ${why ? `<details class="why-toggle"><summary>왜 이렇게 하나요?</summary><p>${escapeHtml(why)}</p></details>` : ""}
  </li>`;
}

// 다섯 단계를 한 줄로 미리 보여 준다 — 지금 어느 단계를 보는지 잊지 않도록.
function flowLine() {
  const s2 = state.move === "no" ? "사람 먼저" : "갓길로";
  const s3 = state.places.has("tunnel")
    ? "비상벨"
    : state.places.has("bridge")
    ? "대피 먼저"
    : state.places.has("highway")
    ? "삼각대·표지"
    : "대피";
  const s4 = state.injury === "yes" ? "119 먼저" : "신고";
  return ["비상등", s2, s3, s4, "사진·보험"];
}

function render() {
  readForm();
  if (!state.move || !state.injury) {
    result.innerHTML = "";
    note.textContent = "1번과 2번을 고르면 아래에 순서가 나옵니다.";
    return;
  }
  note.textContent = "상황이 바뀌면 다시 골라 주세요. 순서가 바로 바뀝니다.";

  const v = verdict();
  const s1 = data.steps["1"];
  const s1Bullets = state.places.has("highway")
    ? ["고속도로라면 트렁크를 활짝 엽니다. 열린 트렁크는 뒤차의 시선을 끕니다."]
    : [];

  const s3 = step3Copy();
  const nightExtra = state.places.has("night") ? data.steps["3"].nightBullets : [];
  const nightWhy = state.places.has("night") ? data.steps["3"].nightWhy : "";
  const s4 = step4Copy();
  const s4Bullets =
    state.injury === "yes" && state.places.has("highway")
      ? ["위치는 고속도로 이름, 진행 방향, 기점표지판 숫자 순서로 말합니다."]
      : [];

  const placeChips = [...state.places].map((p) => PLACE_LABEL[p]).join(" · ");

  result.innerHTML = `
    <div class="verdict ${v.tone}">
      <span class="dot" aria-hidden="true"></span>
      <span><span class="big">${escapeHtml(v.big)}</span><span class="sub">${escapeHtml(v.sub)}</span></span>
    </div>
    ${placeChips ? `<p class="note">선택한 상황: ${escapeHtml(placeChips)}</p>` : ""}
    <p class="flowline">${flowLine().map((f, i) => `<span><b>${i + 1}</b>${escapeHtml(f)}</span>`).join("<i aria-hidden='true'>›</i>")}</p>
    <ol class="steps" style="margin-top:12px">
      ${stepHtml(1, s1, s1Bullets)}
      ${stepHtml(2, step2Copy())}
      ${stepHtml(3, s3, nightExtra, nightWhy)}
      ${stepHtml(4, s4, s4Bullets)}
      ${stepHtml(5, data.steps["5"])}
    </ol>

    <div class="callout danger">
      <b>지금 하지 말 것</b>
      <p>${data.donts.map((d) => escapeHtml(d)).join("<br>")}</p>
    </div>

    <h2 style="font-size:17px">신고할 때 이렇게 말하세요</h2>
    <div class="copy-box" id="report-text" data-copy-text>${escapeHtml(data.reportTemplate)}</div>
    <button class="btn copy-btn" type="button" data-copy="#report-text">복사</button>

    <div class="tel-row">
      ${data.phones
        .map(
          (p) => `<a class="tel${p.primary ? " primary" : ""}" href="tel:${p.tel}">
            <span><span class="who">${escapeHtml(p.who)}</span><span class="num">${escapeHtml(p.num)}</span></span>
            <span class="arrow" aria-hidden="true">↗</span></a>`
        )
        .join("")}
    </div>

    <p class="note">고속도로에서 차를 옮기지 못하면 <a href="../tow/">무료 견인 대상인지</a>도 확인하세요.</p>

    ${state.injury === "no" ? `<p class="record-tip" id="record"><b>대피가 끝난 뒤</b>사진 네 장(차 위치·파손 부위·상대 번호판·도로 표지판)과 신고한 내용을 한 장으로 정리해 두세요. 보험 접수와 견인비 다툼에서 가장 먼저 쓰는 자료입니다.</p>` : ""}
  `;
}

form.addEventListener("change", render);
$("#reset").addEventListener("click", () => {
  form.reset();
  render();
  form.querySelector('input[name="move"]')?.focus();
});

loadJSON("data/rules.json")
  .then((json) => {
    data = json;
    render();
  })
  .catch(() => {
    note.textContent = "자료를 불러오지 못했습니다. 새로 고쳐 주세요.";
    toast("자료를 불러오지 못했습니다");
  });
