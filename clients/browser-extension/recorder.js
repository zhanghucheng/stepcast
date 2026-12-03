/**
 * StepCast In-Page Smart Recorder & Automatic PII Redaction Detector
 */
(() => {
  if (window.__STEPCAST_RECORDER_ACTIVE__) return;
  window.__STEPCAST_RECORDER_ACTIVE__ = true;

  const hud = document.createElement("div");
  hud.id = "__stepcast_hud__";
  hud.style.cssText = [
    "position:fixed",
    "bottom:20px",
    "right:20px",
    "z-index:2147483647",
    "display:flex",
    "align-items:center",
    "gap:10px",
    "padding:10px 14px",
    "border-radius:999px",
    "background:rgba(13,18,28,0.92)",
    "backdrop-filter:blur(10px)",
    "border:1px solid rgba(56,189,248,0.45)",
    "color:#f1f5f9",
    "font:600 13px/1 -apple-system,BlinkMacSystemFont,sans-serif",
    "box-shadow:0 12px 30px rgba(0,0,0,0.45)",
    "user-select:none",
  ].join(";");

  hud.innerHTML = `
    <span style="width:9px;height:9px;border-radius:50%;background:#ef4444;display:inline-block;box-shadow:0 0 8px #ef4444"></span>
    <span id="__sc_count__">StepCast · 0 steps</span>
    <button id="__sc_done__" style="background:#34d399;color:#042419;border:none;border-radius:999px;padding:6px 12px;font-weight:700;font-size:12px;cursor:pointer">Finish & Edit →</button>
  `;
  document.documentElement.appendChild(hud);

  const SENSITIVE_RX = /\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|sk-[A-Za-z0-9_-]{14,}|ghp_[A-Za-z0-9]{16,}|creem_[A-Za-z0-9_]{10,}|\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4})\b/;

  function collectSensitiveBlurRects() {
    const rects = [];
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const inputs = document.querySelectorAll(
      'input[type="password"], input[type="email"], input[autocomplete*="cc-"], [data-sensitive]'
    );
    inputs.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < vh) {
        rects.push({
          x: Math.max(0, r.left / vw),
          y: Math.max(0, r.top / vh),
          w: Math.min(1, r.width / vw),
          h: Math.min(1, r.height / vh),
        });
      }
    });
    return rects.slice(0, 12);
  }

  function describeTarget(el) {
    if (!el) return "Click on page";
    const interactive = el.closest("button, a, input, select, textarea, [role='button'], label") || el;
    const tag = interactive.tagName.toLowerCase();
    if (tag === "input") {
      const type = (interactive.getAttribute("type") || "text").toLowerCase();
      if (type === "password") return "Enter password (auto-redacted)";
      const ph = interactive.getAttribute("placeholder") || interactive.getAttribute("aria-label") || interactive.name || "input field";
      return `Click "${ph.slice(0, 38)}" field`;
    }
    const rawLabel = (
      interactive.getAttribute("aria-label") ||
      interactive.innerText ||
      interactive.getAttribute("title") ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim();
    const safeLabel = SENSITIVE_RX.test(rawLabel) ? "[Redacted Text]" : rawLabel.slice(0, 44);
    if (safeLabel) return `Click "${safeLabel}"`;
    return `Click ${tag} element`;
  }

  async function onDocClick(ev) {
    if (hud.contains(ev.target)) return;
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const clickXRatio = Math.min(0.98, Math.max(0.02, ev.clientX / vw));
    const clickYRatio = Math.min(0.98, Math.max(0.02, ev.clientY / vh));
    const actionTitle = describeTarget(ev.target);
    const blurRects = collectSensitiveBlurRects();

    // Hide HUD briefly so screenshot stays 100% clean
    hud.style.opacity = "0";
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 25)));

    chrome.runtime.sendMessage(
      {
        type: "STEPCAST_CAPTURE_STEP",
        actionTitle,
        pageUrl: location.href,
        clickXRatio,
        clickYRatio,
        blurRects,
      },
      (resp) => {
        hud.style.opacity = "1";
        if (resp?.ok) {
          const cEl = document.getElementById("__sc_count__");
          if (cEl) cEl.textContent = `StepCast · ${resp.count} step${resp.count === 1 ? "" : "s"}`;
        }
      }
    );
  }

  document.addEventListener("click", onDocClick, true);

  document.getElementById("__sc_done__").addEventListener("click", (ev) => {
    ev.stopPropagation();
    ev.preventDefault();
    document.removeEventListener("click", onDocClick, true);
    hud.remove();
    window.__STEPCAST_RECORDER_ACTIVE__ = false;
    chrome.runtime.sendMessage({ type: "STEPCAST_FINISH" });
  });
})();
