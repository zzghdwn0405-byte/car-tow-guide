// 홈 화면 '내 주변 기름값' 카드.
// - 처음엔 전국 평균(data/fuel.json)을 보여 준다.
// - '내 위치로 보기'를 누르면 가장 가까운 시·도를 찾아 그 지역 평균(data/fuel-regions.json)으로 바꾼다.
// - 위치는 지역을 고르는 데만 쓰고 저장하거나 보내지 않는다. 고른 지역과 유종만 이 폰에 기억한다.
// - 개별 주유소 가격이 아니라 시·도 평균이다. 주유소별 가격은 지도·오피넷에서 보도록 연결한다.

import { loadJSON, won, escapeHtml } from "./app.js";
import { ANCHORS } from "./region-geo.js";

const card = document.querySelector("[data-fuel-card]");

const KEY_REGION = "fuel.region";
const KEY_GRADE = "fuel.grade";
const MAX_KM = 70; // 이보다 멀면 국내 위치로 보지 않는다
const GRADES = { gasoline: "휘발유", diesel: "경유", lpg: "LPG" };

const recall = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const remember = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* 저장이 막혀 있어도 화면은 그대로 동작한다 */
  }
};

function km(aLat, aLng, bLat, bLng) {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLng = (bLng - aLng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

function nearestRegion(lat, lng) {
  let best = { id: null, d: Infinity };
  for (const [id, points] of Object.entries(ANCHORS)) {
    for (const [pLat, pLng] of points) {
      const d = km(lat, lng, pLat, pLng);
      if (d < best.d) best = { id, d };
    }
  }
  return best;
}

if (card) {
  const $ = (sel) => card.querySelector(sel);
  const el = {
    date: $("[data-fuel-date]"),
    tabs: card.querySelectorAll("[data-grade]"),
    area: $("[data-fuel-area]"),
    price: $("[data-fuel-price]"),
    rank: $("[data-fuel-rank]"),
    range: $("[data-fuel-range]"),
    pin: $("[data-fuel-pin]"),
    lo: $("[data-fuel-lo]"),
    hi: $("[data-fuel-hi]"),
    locate: $("[data-fuel-locate]"),
    locateText: $("[data-fuel-locate-text]"),
    select: $("[data-fuel-region]"),
    map: $("[data-fuel-map]"),
    status: $("[data-fuel-status]"),
    note: $("[data-fuel-note]")
  };

  const state = {
    national: null,
    regions: null,
    grade: GRADES[recall(KEY_GRADE)] ? recall(KEY_GRADE) : "gasoline",
    regionId: recall(KEY_REGION),
    coords: null
  };

  const regionList = () => (state.regions ? state.regions.regions : []);
  const regionById = (id) => regionList().find((r) => r.id === id) || null;

  function setStatus(text, tone) {
    el.status.textContent = text || "";
    el.status.dataset.tone = tone || "";
  }

  function mapUrl(region) {
    const q = encodeURIComponent("주유소");
    if (state.coords) {
      return `https://www.google.com/maps/search/${q}/@${state.coords.lat},${state.coords.lng},14z`;
    }
    const where = region ? `${region.name} ` : "";
    return `https://www.google.com/maps/search/${encodeURIComponent(where + "주유소")}`;
  }

  function render() {
    const nat = state.national;
    const region = regionById(state.regionId);
    const natPrice = nat ? (nat.grades || []).find((g) => g.id === state.grade) : null;
    const regionalValue = region && Number.isFinite(region[state.grade]) ? region[state.grade] : null;

    el.tabs.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.grade === state.grade)));
    card.dataset.hasRegion = region ? "yes" : "no";
    el.map.href = mapUrl(region);

    // 값과 이름표
    let value = null;
    let areaLabel = "전국 평균";
    let dateText = nat && nat.updated ? `${nat.updated} 오피넷 기준` : "오피넷 기준";

    if (regionalValue !== null) {
      value = regionalValue;
      areaLabel = `${region.name} 평균`;
      dateText = `${state.regions.updated} 오피넷 기준`;
    } else if (natPrice && Number.isFinite(Number(natPrice.price))) {
      value = Number(natPrice.price);
      if (region && state.grade === "lpg") areaLabel = "전국 평균 (LPG는 지역별 공시 없음)";
    }

    el.area.textContent = areaLabel;
    el.price.textContent = value === null ? "—" : won(value);
    el.date.textContent = dateText;

    // 순위·위치 막대는 지역 값이 있을 때만
    if (regionalValue !== null) {
      const values = regionList()
        .filter((r) => Number.isFinite(r[state.grade]))
        .map((r) => ({ r, v: r[state.grade] }))
        .sort((a, b) => a.v - b.v);
      const n = values.length;
      const rank = 1 + values.filter((x) => Math.round(x.v) < Math.round(regionalValue)).length;
      const third = Math.ceil(n / 3);
      let tone = "mid";
      let word = "중간";
      if (rank <= third) {
        tone = "cheap";
        word = "싼 편";
      } else if (rank > n - third) {
        tone = "high";
        word = "비싼 편";
      }
      el.rank.innerHTML = `<span class="fc-badge" data-tone="${tone}">${word}</span><span>${n}개 시·도 중 싼 순서 ${rank}번째</span>`;

      const lo = values[0];
      const hi = values[n - 1];
      const span = hi.v - lo.v || 1;
      el.pin.style.left = `${Math.min(100, Math.max(0, ((regionalValue - lo.v) / span) * 100))}%`;
      el.lo.textContent = `가장 쌈 ${lo.r.name} ${won(lo.v)}`;
      el.hi.textContent = `가장 비쌈 ${hi.r.name} ${won(hi.v)}`;
      el.range.hidden = false;
    } else {
      el.range.hidden = true;
      el.rank.textContent = regionList().length && !region
        ? "내 지역 가격이 더 정확해요. 아래 버튼을 눌러 보세요."
        : "";
    }

    // 버튼·선택 상자
    el.locateText.textContent = region ? "내 위치로 다시 확인" : "내 위치로 보기";
    if (region) el.select.value = region.id;

    // 기준일 안내
    if (nat && state.regions) {
      el.note.textContent = `전국 평균은 ${nat.updated}, 지역 평균은 ${state.regions.updated} 기준(한국석유공사 오피넷)입니다. 주유소마다 다르니 실제 가격은 지도나 오피넷에서 확인하세요.`;
    } else if (nat) {
      el.note.textContent = `전국 평균 ${nat.updated} 기준(한국석유공사 오피넷). 주유소마다 다릅니다.`;
    }
  }

  function chooseRegion(id, coords) {
    state.regionId = id;
    state.coords = coords || null;
    if (id) remember(KEY_REGION, id);
    render();
  }

  function setBusy(busy) {
    el.locate.disabled = busy;
    if (busy) el.locateText.textContent = "위치 확인 중…";
  }

  function locate() {
    if (!("geolocation" in navigator)) {
      setStatus("이 브라우저는 위치 확인을 지원하지 않아요. 아래에서 지역을 직접 골라 주세요.", "warn");
      return;
    }
    setStatus("");
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        const { latitude: lat, longitude: lng } = pos.coords;
        const hit = nearestRegion(lat, lng);
        if (!hit.id || hit.d > MAX_KM) {
          render();
          setStatus("국내에서 가까운 지역을 찾지 못했어요. 아래에서 지역을 직접 골라 주세요.", "warn");
          return;
        }
        chooseRegion(hit.id, { lat: lat.toFixed(4), lng: lng.toFixed(4) });
        const r = regionById(hit.id);
        setStatus(`${r ? r.name : "내 지역"}으로 보여 드려요. 경계 근처라면 아래에서 바꿀 수 있어요.`, "ok");
      },
      (err) => {
        setBusy(false);
        render();
        if (err && err.code === 1) {
          setStatus("위치 권한이 꺼져 있어요. 브라우저 주소창 왼쪽 설정에서 위치를 허용하거나, 아래에서 지역을 직접 골라 주세요.", "warn");
        } else {
          setStatus("위치를 잡지 못했어요. 전파가 약한 곳일 수 있어요. 아래에서 지역을 직접 골라 주세요.", "warn");
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
    );
  }

  el.tabs.forEach((b) =>
    b.addEventListener("click", () => {
      state.grade = b.dataset.grade;
      remember(KEY_GRADE, state.grade);
      render();
    })
  );
  el.locate.addEventListener("click", locate);
  el.select.addEventListener("change", () => {
    if (!el.select.value) return;
    setStatus("");
    chooseRegion(el.select.value, null);
  });

  Promise.allSettled([loadJSON("data/fuel.json"), loadJSON("data/fuel-regions.json")]).then(([nat, reg]) => {
    state.national = nat.status === "fulfilled" ? nat.value : null;
    state.regions = reg.status === "fulfilled" && Array.isArray(reg.value.regions) ? reg.value : null;

    if (!state.national && !state.regions) {
      card.dataset.state = "error";
      el.date.textContent = "지금은 불러오지 못함";
      setStatus("전파가 잡히면 다시 열어 주세요. 유류비 계산기에서는 유가를 직접 넣을 수 있어요.", "warn");
      return;
    }

    if (state.regions) {
      el.select.insertAdjacentHTML(
        "beforeend",
        state.regions.regions.map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)}</option>`).join("")
      );
      if (!regionById(state.regionId)) state.regionId = null;
    } else {
      // 지역 자료가 없으면 위치 기능은 숨기고 전국 평균만 보여 준다.
      state.regionId = null;
      card.querySelector("[data-fuel-actions]").hidden = true;
    }

    card.dataset.state = "ready";
    render();
  });
}
