/**
 * StepCast Studio Core (Shared across Browser Extension & Native macOS Desktop Client)
 * Handles interactive spotlight zoom, compounding SOP vault search, cryptographic Pro license verification,
 * and viral interactive HTML / Share-Link / Markdown exports.
 */

const PRO_COMMITMENT_SHA256 = "c91a885d39aee5d3a16a055cf792c47639141b0ae328f0a5bec628142d23f0b0";

const StorageAdapter = {
  async load() {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      return new Promise((resolve) =>
        chrome.storage.local.get(["stepcast_vault", "stepcast_pro_license"], resolve)
      );
    }
    return {
      stepcast_vault: JSON.parse(localStorage.getItem("stepcast_vault") || "[]"),
      stepcast_pro_license: JSON.parse(localStorage.getItem("stepcast_pro_license") || "null"),
    };
  },
  async save(patch) {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      return new Promise((resolve) => chrome.storage.local.set(patch, resolve));
    }
    for (const [k, v] of Object.entries(patch)) {
      localStorage.setItem(k, JSON.stringify(v));
    }
  },
};

function makeSampleSvgDataUrl(stepNum, label, cx, cy) {
  const safeLabel = String(label).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600">
    <rect width="960" height="600" fill="#EAE9E3"/>
    <rect x="40" y="36" width="880" height="528" rx="6" fill="#F7F6F2" stroke="#141413" stroke-width="2"/>
    <rect x="40" y="36" width="210" height="528" rx="6" fill="#E1E0D8" stroke="#141413" stroke-width="2"/>
    <text x="68" y="84" fill="#141413" font-family="sans-serif" font-weight="bold" font-size="20">Meloza Console</text>
    <rect x="64" y="120" width="160" height="36" rx="4" fill="${stepNum === 1 ? '#141413' : '#EAE9E3'}"/>
    <text x="80" y="143" fill="${stepNum === 1 ? '#F7F6F2' : '#141413'}" font-family="sans-serif" font-weight="bold" font-size="14">Balance &amp; Payouts</text>
    <rect x="290" y="90" width="580" height="148" rx="4" fill="#EAE9E3" stroke="#BEBDB4" stroke-width="1.5"/>
    <text x="320" y="135" fill="#4E4D48" font-family="sans-serif" font-weight="bold" font-size="15">Step ${stepNum} Optical Capture Surface</text>
    <text x="320" y="178" fill="#141413" font-family="sans-serif" font-weight="bold" font-size="24">${safeLabel}</text>
    <rect x="${Math.round(cx * 960) - 94}" y="${Math.round(cy * 600) - 24}" width="188" height="48" rx="4" fill="#DF4618" stroke="#141413" stroke-width="2"/>
    <text x="${Math.round(cx * 960)}" y="${Math.round(cy * 600) + 6}" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-weight="bold" font-size="16">Action Target</text>
  </svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

function createSampleGuide() {
  return {
    id: "sc_sample_" + Date.now().toString(36),
    title: "How to Connect Payout Account & Export API Keys",
    startedAt: new Date().toISOString(),
    steps: [
      {
        index: 1,
        actionTitle: 'Click "Balance & Payouts" in left navigation',
        clickXRatio: 0.15,
        clickYRatio: 0.23,
        zoom: 1.75,
        blurRects: [],
        screenshot: makeSampleSvgDataUrl(1, "Open Balance & Payouts", 0.15, 0.23),
      },
      {
        index: 2,
        actionTitle: 'Select "Alipay (Individual)" & verify real-name profile',
        clickXRatio: 0.58,
        clickYRatio: 0.52,
        zoom: 1.9,
        blurRects: [{ x: 0.34, y: 0.26, w: 0.32, h: 0.08 }],
        screenshot: makeSampleSvgDataUrl(2, "Configure Verified Payout", 0.58, 0.52),
      },
      {
        index: 3,
        actionTitle: 'Click "Save Default Payout" to activate auto-settlement',
        clickXRatio: 0.72,
        clickYRatio: 0.68,
        zoom: 1.8,
        blurRects: [],
        screenshot: makeSampleSvgDataUrl(3, "Save Default Payout", 0.72, 0.68),
      },
    ],
  };
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * License format: SC1-<PLAN>-<SECRET_TOKEN>
 */
async function verifyProLicenseKey(rawKey) {
  const trimmed = (rawKey || "").trim();
  const m = /^SC1-(MONTHLY|ANNUAL)-([A-Za-z0-9_-]{16,})$/.exec(trimmed);
  if (!m) return { valid: false };
  const digest = await sha256Hex("stepcast-v1:" + m[2]);
  if (digest !== PRO_COMMITMENT_SHA256) return { valid: false };
  return { valid: true, plan: m[1], activatedAt: new Date().toISOString() };
}

let vault = [];
let proLicense = null;
let currentGuide = null;
let activeStepIdx = 0;

async function init() {
  const data = await StorageAdapter.load();
  vault = Array.isArray(data.stepcast_vault) ? data.stepcast_vault : [];
  proLicense = data.stepcast_pro_license || null;

  if (vault.length === 0) {
    vault.push(createSampleGuide());
    await StorageAdapter.save({ stepcast_vault: vault });
  }

  const reqId = new URLSearchParams(location.search).get("id");
  currentGuide = vault.find((g) => g.id === reqId) || vault[0];
  updateLicenseUi();
  renderSidebar();
  renderStage();
}

function updateLicenseUi() {
  const el = document.getElementById("lic-status");
  if (proLicense?.active) {
    el.textContent = `⚡ PRO (${proLicense.plan})`;
    el.style.background = "rgba(52,211,153,0.18)";
    el.style.color = "#34d399";
  }
}

function renderSidebar(filter = "") {
  const q = filter.toLowerCase().trim();
  const items = vault.filter(
    (g) =>
      !q ||
      g.title.toLowerCase().includes(q) ||
      g.steps.some((s) => s.actionTitle.toLowerCase().includes(q))
  );
  const container = document.getElementById("vault-items");
  container.innerHTML = items
    .map(
      (g) => `
    <div class="g-card ${currentGuide?.id === g.id ? "active" : ""}" data-id="${g.id}">
      <div style="font-weight:700;margin-bottom:3px;">${g.title}</div>
      <div style="font-size:11px;color:var(--muted);">${g.steps.length} steps</div>
    </div>`
    )
    .join("");

  container.querySelectorAll(".g-card").forEach((card) => {
    card.addEventListener("click", () => {
      currentGuide = vault.find((x) => x.id === card.dataset.id);
      activeStepIdx = 0;
      renderSidebar(document.getElementById("inp-search").value);
      renderStage();
    });
  });
}

function renderStage() {
  if (!currentGuide || !currentGuide.steps.length) return;
  const step = currentGuide.steps[activeStepIdx] || currentGuide.steps[0];
  document.getElementById("guide-title").value = currentGuide.title;
  document.getElementById("step-img").src = step.screenshot || "";
  document.getElementById("step-caption").textContent = `Step ${activeStepIdx + 1} of ${currentGuide.steps.length}: ${step.actionTitle}`;
  document.getElementById("inp-step-title").value = step.actionTitle;
  document.getElementById("inp-zoom").value = step.zoom || 1.75;
  document.getElementById("lbl-zoom").textContent = (step.zoom || 1.75).toFixed(2) + "x";
  document.getElementById("chk-blur").checked = (step.blurRects || []).length > 0;

  const dot = document.getElementById("pulse-dot");
  dot.style.left = `${(step.clickXRatio || 0.5) * 100}%`;
  dot.style.top = `${(step.clickYRatio || 0.5) * 100}%`;

  const layer = document.getElementById("zoom-layer");
  const z = step.zoom || 1.75;
  layer.style.transformOrigin = `${(step.clickXRatio || 0.5) * 100}% ${(step.clickYRatio || 0.5) * 100}%`;
  layer.style.transform = `scale(${z})`;

  const blurBox = document.getElementById("blur-container");
  blurBox.innerHTML = (step.blurRects || [])
    .map(
      (r) =>
        `<div class="blur-mask" style="left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%"></div>`
    )
    .join("");

  const chips = document.getElementById("step-chips");
  chips.innerHTML = currentGuide.steps
    .map(
      (s, idx) =>
        `<span class="step-chip ${idx === activeStepIdx ? "active" : ""}" data-idx="${idx}">${idx + 1}. ${s.actionTitle.slice(0, 26)}</span>`
    )
    .join("");
  chips.querySelectorAll(".step-chip").forEach((ch) => {
    ch.addEventListener("click", () => {
      activeStepIdx = Number(ch.dataset.idx);
      renderStage();
    });
  });
}

function buildStandaloneViralHtml(guide, isPro) {
  const payload = JSON.stringify(guide).replace(/</g, "\\u003c");
  const viralFooter = isPro
    ? ""
    : `<div style="margin-top:22px;padding:14px 18px;border-radius:12px;background:rgba(56,189,248,0.1);border:1px solid rgba(56,189,248,0.35);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <span style="font-size:13px;color:#e2e8f0;">⚡ <strong>Auto-captured in seconds with StepCast</strong> — Stop screenshotting &amp; drawing arrows manually.</span>
        <a href="https://stepcast.meloza.app/?utm_source=viral_guide" target="_blank" style="background:#34d399;color:#042419;padding:8px 14px;border-radius:8px;font-weight:700;font-size:12.5px;text-decoration:none;">Get StepCast Free →</a>
      </div>`;

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${guide.title} — Interactive Guide</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:#090d16;color:#f1f5f9;margin:0;padding:32px 18px}
  .wrap{max-width:820px;margin:0 auto}
  .card{background:#111827;border:1px solid #263552;border-radius:16px;padding:24px}
  .vp{width:100%;aspect-ratio:16/10;overflow:hidden;border-radius:12px;border:1px solid #263552;position:relative;background:#050811;margin:16px 0}
  .zl{width:100%;height:100%;position:relative;transition:transform .55s cubic-bezier(.22,1,.36,1)}
  .zl img{width:100%;height:100%;object-fit:cover}
  .dot{position:absolute;width:32px;height:32px;border-radius:50%;border:3px solid #38bdf8;background:rgba(56,189,248,.28);transform:translate(-50%,-50%)}
  .btn{background:#1e293b;color:#f1f5f9;border:1px solid #334155;padding:8px 14px;border-radius:8px;cursor:pointer;font-weight:600}
</style></head><body><div class="wrap"><div class="card">
  <h1 style="margin:0 0 6px;font-size:22px">${guide.title}</h1>
  <div id="cap" style="color:#38bdf8;font-weight:600;font-size:15px"></div>
  <div class="vp"><div class="zl" id="zl"><img id="im"/><div class="dot" id="dt"></div></div></div>
  <div style="display:flex;justify-content:space-between;align-items:center">
    <button class="btn" onclick="go(-1)">← Previous Step</button>
    <span id="pg" style="font-size:13px;color:#94a3b8"></span>
    <button class="btn" onclick="go(1)">Next Step →</button>
  </div>
  ${viralFooter}
</div></div>
<script>
const G=${payload};let i=0;
function show(){const s=G.steps[i];document.getElementById('cap').textContent='Step '+(i+1)+': '+s.actionTitle;
document.getElementById('im').src=s.screenshot||'';const dt=document.getElementById('dt');
dt.style.left=(s.clickXRatio*100)+'%';dt.style.top=(s.clickYRatio*100)+'%';
const zl=document.getElementById('zl');zl.style.transformOrigin=(s.clickXRatio*100)+'% '+(s.clickYRatio*100)+'%';
zl.style.transform='scale('+(s.zoom||1.75)+')';document.getElementById('pg').textContent=(i+1)+' / '+G.steps.length;}
function go(d){i=(i+d+G.steps.length)%G.steps.length;show();}show();
</script></body></html>`;
}

document.getElementById("inp-search").addEventListener("input", (e) => renderSidebar(e.target.value));
document.getElementById("guide-title").addEventListener("input", async (e) => {
  if (!currentGuide) return;
  currentGuide.title = e.target.value;
  await StorageAdapter.save({ stepcast_vault: vault });
  renderSidebar(document.getElementById("inp-search").value);
});
document.getElementById("inp-step-title").addEventListener("input", async (e) => {
  if (!currentGuide) return;
  currentGuide.steps[activeStepIdx].actionTitle = e.target.value;
  await StorageAdapter.save({ stepcast_vault: vault });
  renderStage();
});
document.getElementById("inp-zoom").addEventListener("input", async (e) => {
  if (!currentGuide) return;
  currentGuide.steps[activeStepIdx].zoom = parseFloat(e.target.value);
  await StorageAdapter.save({ stepcast_vault: vault });
  renderStage();
});
document.getElementById("chk-blur").addEventListener("change", async (e) => {
  if (!currentGuide) return;
  currentGuide.steps[activeStepIdx].blurRects = e.target.checked
    ? [{ x: 0.32, y: 0.28, w: 0.36, h: 0.1 }]
    : [];
  await StorageAdapter.save({ stepcast_vault: vault });
  renderStage();
});
document.getElementById("btn-prev").addEventListener("click", () => {
  if (!currentGuide) return;
  activeStepIdx = (activeStepIdx - 1 + currentGuide.steps.length) % currentGuide.steps.length;
  renderStage();
});
document.getElementById("btn-next").addEventListener("click", () => {
  if (!currentGuide) return;
  activeStepIdx = (activeStepIdx + 1) % currentGuide.steps.length;
  renderStage();
});
document.getElementById("btn-demo").addEventListener("click", async () => {
  const g = createSampleGuide();
  vault.unshift(g);
  currentGuide = g;
  activeStepIdx = 0;
  await StorageAdapter.save({ stepcast_vault: vault });
  renderSidebar();
  renderStage();
});

document.getElementById("btn-export-html").addEventListener("click", () => {
  if (!currentGuide) return;
  const html = buildStandaloneViralHtml(currentGuide, Boolean(proLicense?.active));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = `${currentGuide.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`;
  a.click();
});

document.getElementById("btn-export-md").addEventListener("click", async (e) => {
  if (!currentGuide) return;
  const lines = [`# ${currentGuide.title}`, ""];
  currentGuide.steps.forEach((s, idx) => {
    lines.push(`### Step ${idx + 1}: ${s.actionTitle}`);
    lines.push(`- Focus Coordinates: \`(${Math.round(s.clickXRatio * 100)}%, ${Math.round(s.clickYRatio * 100)}%)\` at \`${s.zoom}x\` zoom`, "");
  });
  if (!proLicense?.active) {
    lines.push("---", "*⚡ Auto-captured in seconds with [StepCast](https://stepcast.meloza.app) — 1-Click Interactive SOP & Bug-Repro Recorder.*");
  }
  await navigator.clipboard.writeText(lines.join("\n"));
  e.target.textContent = "✓ Markdown Copied!";
  setTimeout(() => (e.target.textContent = "Copy Markdown"), 1500);
});

document.getElementById("btn-share-link").addEventListener("click", async (e) => {
  if (!currentGuide) return;
  const slim = {
    t: currentGuide.title,
    p: Boolean(proLicense?.active),
    s: currentGuide.steps.map((x) => ({
      a: x.actionTitle,
      x: Number(x.clickXRatio.toFixed(2)),
      y: Number(x.clickYRatio.toFixed(2)),
      z: x.zoom || 1.75,
    })),
  };
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(slim))));
  const shareUrl = `https://stepcast.meloza.app/view.html#g=${encoded}`;
  await navigator.clipboard.writeText(shareUrl);
  e.target.textContent = "✓ Share URL Copied!";
  setTimeout(() => (e.target.textContent = "Copy Viral Share Link"), 1600);
});

document.getElementById("btn-activate").addEventListener("click", async () => {
  const val = document.getElementById("inp-lic").value;
  const msg = document.getElementById("lic-msg");
  const check = await verifyProLicenseKey(val);
  if (!check.valid) {
    msg.style.color = "#f87171";
    msg.textContent = "Invalid activation key. Subscribe on Creem to receive your SC1-... key.";
    return;
  }
  proLicense = { active: true, plan: check.plan, activatedAt: check.activatedAt };
  await StorageAdapter.save({ stepcast_pro_license: proLicense });
  updateLicenseUi();
  msg.style.color = "#141413";
  msg.textContent = `StepCast Pro (${check.plan}) unlocked. Watermarks removed.`;
});

window.stepcastCreateNewGuide = async function (title) {
  const g = {
    id: "sc_win_" + Date.now().toString(36),
    title: title || "Captured Desktop Workflow (" + new Date().toLocaleTimeString() + ")",
    startedAt: new Date().toISOString(),
    steps: [],
  };
  vault.unshift(g);
  currentGuide = g;
  activeStepIdx = 0;
  await StorageAdapter.save({ stepcast_vault: vault });
  renderSidebar(document.getElementById("inp-search").value);
};

window.stepcastAddCapturedStep = async function (dataUrl, cx, cy, label) {
  if (!currentGuide || currentGuide.id.startsWith("sc_sample_")) {
    await window.stepcastCreateNewGuide("Desktop SOP Guide (" + new Date().toLocaleDateString() + ")");
  }
  const idx = currentGuide.steps.length + 1;
  currentGuide.steps.push({
    index: idx,
    actionTitle: label || `Step ${idx}: Click at (${Math.round(cx * 100)}%, ${Math.round(cy * 100)}%)`,
    clickXRatio: Math.max(0.05, Math.min(0.95, Number(cx) || 0.5)),
    clickYRatio: Math.max(0.05, Math.min(0.95, Number(cy) || 0.5)),
    zoom: 1.85,
    blurRects: [],
    screenshot: dataUrl,
  });
  activeStepIdx = currentGuide.steps.length - 1;
  await StorageAdapter.save({ stepcast_vault: vault });
  renderSidebar(document.getElementById("inp-search").value);
  renderStage();
};

init();
