// 홈 화면의 '오늘 전국 평균 기름값' 배너.
// data/fuel.json(오피넷 전국 주유소 평균 판매가)을 읽어 휘발유·경유·LPG를 채운다.
// 값을 넣기 전에도 자리(—)가 그려져 있어 불러오는 동안 화면이 밀리지 않는다.

import { loadJSON, won } from "./app.js";

const banner = document.querySelector("[data-fuel-banner]");

if (banner) {
  const dateEl = banner.querySelector("[data-fuel-date]");
  const noteEl = banner.querySelector("[data-fuel-note]");
  const gradeIds = ["gasoline", "diesel", "lpg"];

  loadJSON("data/fuel.json")
    .then((json) => {
      const byId = new Map((json.grades || []).map((g) => [g.id, g]));
      let filled = 0;

      gradeIds.forEach((id) => {
        const cell = banner.querySelector(`[data-fuel-price="${id}"]`);
        const grade = byId.get(id);
        if (!cell || !grade || !Number.isFinite(Number(grade.price))) return;
        cell.textContent = won(grade.price);
        filled += 1;
      });

      if (!filled) throw new Error("no prices");

      if (json.updated) {
        dateEl.textContent = `${json.updated} 오피넷 기준`;
      }
      banner.dataset.state = "ready";
      banner.setAttribute(
        "aria-label",
        `오늘의 전국 평균 기름값, ${json.updated || ""} 오피넷 기준 — 유류비 계산기 열기`
      );
    })
    .catch(() => {
      // 오프라인이거나 자료가 없을 때도 배너 높이와 문구 자리는 그대로 둔다.
      banner.dataset.state = "error";
      dateEl.textContent = "지금은 불러오지 못함";
      noteEl.textContent = "계산기에서 유가를 직접 넣을 수 있습니다";
    });
}
