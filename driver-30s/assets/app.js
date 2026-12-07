// 공통 동작 — 데이터 불러오기, 숫자 표기, 복사, 오프라인 설치, 서비스워커.

export const root = document.documentElement.dataset.root || "./";

export const $ = (sel, base = document) => base.querySelector(sel);
export const $$ = (sel, base = document) => Array.from(base.querySelectorAll(sel));

export async function loadJSON(path) {
  const res = await fetch(root + path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
}

export const won = (n) => Math.round(n).toLocaleString("ko-KR");
export const num = (n, digits = 0) =>
  n.toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

let toastTimer;
export function toast(message) {
  let box = $("#toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "toast";
    box.className = "toast";
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");
    document.body.appendChild(box);
  }
  box.textContent = message;
  box.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove("show"), 1900);
}

export async function copyText(text, okMessage = "복사했습니다") {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMessage);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      toast(okMessage);
    } catch {
      toast("복사가 안 됩니다. 길게 눌러 선택하세요");
    }
    ta.remove();
  }
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol === "file:") return;
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(root + "sw.js")
      .then((reg) => {
        // 상위 사이트 서비스워커가 캐시를 비웠을 수 있으니 다시 채우라고 알린다.
        const ping = () => reg.active && reg.active.postMessage({ type: "prime" });
        ping();
        reg.addEventListener("updatefound", () => reg.installing?.addEventListener("statechange", ping));
      })
      .catch(() => {
        /* 오프라인 캐시는 없어도 화면은 그대로 동작한다 */
      });
  });
}

function wireInstall() {
  let deferred = null;
  const buttons = $$("[data-install]");
  if (!buttons.length) return;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    buttons.forEach((b) => b.removeAttribute("hidden"));
  });

  buttons.forEach((b) =>
    b.addEventListener("click", async () => {
      if (!deferred) {
        toast("브라우저 메뉴에서 '홈 화면에 추가'를 누르세요");
        return;
      }
      deferred.prompt();
      await deferred.userChoice;
      deferred = null;
    })
  );

  if (window.matchMedia("(display-mode: standalone)").matches) {
    buttons.forEach((b) => b.setAttribute("hidden", ""));
  }
}

function wireCopy() {
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-copy]");
    if (!btn) return;
    const sel = btn.getAttribute("data-copy");
    const src = sel ? $(sel) : btn.closest("[data-copy-root]")?.querySelector("[data-copy-text]");
    const text = src?.innerText ?? "";
    if (text.trim()) copyText(text, btn.getAttribute("data-copy-ok") || "복사했습니다");
  });
}

function markOffline() {
  const flag = () => {
    document.documentElement.dataset.offline = navigator.onLine ? "no" : "yes";
  };
  flag();
  window.addEventListener("online", flag);
  window.addEventListener("offline", flag);
}

export function initCommon() {
  registerServiceWorker();
  wireInstall();
  wireCopy();
  markOffline();
  const y = $("#year");
  if (y) y.textContent = String(new Date().getFullYear());
}

// 결과 영역을 갱신할 때 화면 읽기 프로그램에 알린다.
export function announce(node, html) {
  node.innerHTML = html;
  node.setAttribute("aria-live", "polite");
}
