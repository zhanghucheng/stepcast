/**
 * StepCast In-Page Smart Recorder, PII Redaction Detector & Dev Bug-Repro Listener (v0.3.0)
 */
(() => {
  if (window.__STEPCAST_RECORDER_ACTIVE__) return;
  window.__STEPCAST_RECORDER_ACTIVE__ = true;

  const latestDiag = { consoleLogs: [], failedRequests: [] };
  window.addEventListener("message", (ev) => {
    if (ev.source !== window || !ev.data?.__stepcast_diag__) return;
    if (Array.isArray(ev.data.consoleLogs)) latestDiag.consoleLogs = ev.data.consoleLogs;
    if (Array.isArray(ev.data.failedRequests)) latestDiag.failedRequests = ev.data.failedRequests;
    updateHudLabel();
  });

  let capturedSteps = 0;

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
    "padding:9px 14px",
    "border-radius:4px",
    "background:#141413",
    "border:1.5px solid #DF4618",
    "color:#F7F6F2",
    "font:600 13px/1 -apple-system,BlinkMacSystemFont,sans-serif",
    "box-shadow:0 12px 30px rgba(0,0,0,0.4)",
    "user-select:none",
  ].join(";");

  hud.innerHTML = `
    <span style="width:9px;height:9px;border-radius:50%;background:#DF4618;display:inline-block;"></span>
    <span id="__sc_count__">StepCast · 0 steps</span>
    <button id="__sc_done__" style="background:#DF4618;color:#FFF;border:none;border-radius:3px;padding:6px 12px;font-weight:700;font-size:12px;cursor:pointer">Finish &amp; Edit →</button>
  `;
  document.documentElement.appendChild(hud);

  function updateHudLabel() {
    const cEl = document.getElementById("__sc_count__");
    if (!cEl) return;
    const errCount = latestDiag.consoleLogs.length + latestDiag.failedRequests.length;
    cEl.textContent =
      `StepCast · ${capturedSteps} step${capturedSteps === 1 ? "" : "s"}` +
      (errCount > 0 ? ` · ${errCount} dev event${errCount === 1 ? "" : "s"}` : "");
  }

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
    const diagnostics = {
      url: location.origin + location.pathname,
      viewport: `${vw}x${vh}`,
      consoleLogs: latestDiag.consoleLogs.slice(-6),
      failedRequests: latestDiag.failedRequests.slice(-6),
    };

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
        diagnostics,
      },
      (resp) => {
        hud.style.opacity = "1";
        if (resp?.ok) {
          capturedSteps = resp.count;
          updateHudLabel();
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
    chrome.runtime.sendMessage({
      type: "STEPCAST_FINISH",
      diagnosticsSummary: {
        consoleLogs: latestDiag.consoleLogs.slice(-10),
        failedRequests: latestDiag.failedRequests.slice(-10),
      },
    });
  });
})();
