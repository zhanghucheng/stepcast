/**
 * StepCast Studio Core (Shared across macOS Native App, Windows Native App, Browser Extension & Web Studio)
 */

const PRO_COMMITMENT_SHA256 = "c91a885d39aee5d3a16a055cf792c47639141b0ae328f0a5bec628142d23f0b0";
const LICENSE_API_BASE = "https://license.meloza.app";
const REVALIDATE_INTERVAL_MS = 24 * 60 * 60 * 1000;
const OFFLINE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;
const FREE_MAX_GUIDES = 3;
const FREE_MAX_STEPS = 5;

/* ---------- Native Bridge Detection ---------- */
const NativeBridge = (() => {
  const hasMacBridge = () => Boolean(window.STEPCAST_NATIVE && typeof window.STEPCAST_NATIVE.invoke === "function");
  return {
    isNative() {
      return hasMacBridge();
    },
    platform() {
      return hasMacBridge() ? window.STEPCAST_NATIVE.platform || "macos" : "web";
    },
    async invoke(action, payload = {}) {
      if (!hasMacBridge()) return null;
      return window.STEPCAST_NATIVE.invoke(action, payload);
    },
  };
})();

/* ---------- Pure JS SHA-256 Fallback (works even outside HTTPS / crypto.subtle) ---------- */
function sha256Fallback(ascii) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  const maxWord = Math.pow(2, 32);
  let result = "";
  const words = [];
  const utf8 = unescape(encodeURIComponent(ascii));
  const bitLength = utf8.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  let padded = utf8 + "\x80";
  while ((padded.length % 64) - 56) padded += "\x00";
  for (let i = 0; i < padded.length; i++) {
    const j = padded.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (bitLength / maxWord) | 0;
  words[words.length] = bitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2];
      const a = hash[0], e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

async function sha256Hex(str) {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle && typeof crypto.subtle.digest === "function") {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch (_) {
    // Fall back to pure JS SHA-256
  }
  return sha256Fallback(str);
}

/* ---------- Storage Adapter (Native Disk -> Extension -> LocalStorage) ---------- */
const StorageAdapter = {
  async load() {
    if (NativeBridge.isNative()) {
      try {
        const res = await NativeBridge.invoke("storage.load");
        if (res && typeof res === "object") {
          return {
            stepcast_vault: Array.isArray(res.stepcast_vault) ? res.stepcast_vault : [],
            stepcast_pro_license: res.stepcast_pro_license || null,
            stepcast_brand_kit: res.stepcast_brand_kit || null,
          };
        }
      } catch (e) {
        console.warn("Native storage.load failed:", e);
      }
    }
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      return new Promise((resolve) =>
        chrome.storage.local.get(["stepcast_vault", "stepcast_pro_license", "stepcast_brand_kit"], resolve)
      );
    }
    try {
      return {
        stepcast_vault: JSON.parse(localStorage.getItem("stepcast_vault") || "[]"),
        stepcast_pro_license: JSON.parse(localStorage.getItem("stepcast_pro_license") || "null"),
        stepcast_brand_kit: JSON.parse(localStorage.getItem("stepcast_brand_kit") || "null"),
      };
    } catch (_) {
      return { stepcast_vault: [], stepcast_pro_license: null, stepcast_brand_kit: null };
    }
  },
  async save(patch) {
    if (NativeBridge.isNative()) {
      try {
        await NativeBridge.invoke("storage.save", patch);
        return;
      } catch (e) {
        console.warn("Native storage.save failed:", e);
      }
    }
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      return new Promise((resolve) => chrome.storage.local.set(patch, resolve));
    }
    try {
      for (const [k, v] of Object.entries(patch)) {
        localStorage.setItem(k, JSON.stringify(v));
      }
    } catch (e) {
      showToast("Storage full in browser cache. Export HTML to back up your guide.");
    }
  },
};

/* ---------- Clipboard & External Link Helpers ---------- */
async function copyTextReliable(text) {
  if (NativeBridge.isNative()) {
    const res = await NativeBridge.invoke("clipboard.write", { text });
    if (res?.ok) return true;
  }
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {}
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (_) {}
  document.body.removeChild(ta);
  return ok;
}

function openExternalUrl(url) {
  if (NativeBridge.isNative()) {
    NativeBridge.invoke("openExternal", { url });
  } else {
    window.open(url, "_blank", "noopener");
  }
}

/* ---------- Toast & Status UI ---------- */
let toastTimer = null;
function showToast(msg, actionLabel = "", onAction = null) {
  const el = document.getElementById("toast");
  const msgEl = document.getElementById("toast-msg");
  if (!el || !msgEl) return;
  msgEl.textContent = msg;
  const oldBtn = el.querySelector("button");
  if (oldBtn) oldBtn.remove();
  if (actionLabel && typeof onAction === "function") {
    const btn = document.createElement("button");
    btn.textContent = actionLabel;
    btn.addEventListener("click", () => {
      onAction();
      el.classList.remove("show");
    });
    el.appendChild(btn);
  }
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), actionLabel ? 6500 : 3200);
}

function setStatus(text) {
  const el = document.getElementById("status-text");
  if (el) el.textContent = text;
}

/* ---------- Sample Guide ---------- */
function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function makeSampleSvgDataUrl(stepNum, label, cx, cy) {
  const safeLabel = escapeHtml(label);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600">
    <rect width="960" height="600" fill="#EAE9E3"/>
    <rect x="40" y="36" width="880" height="528" rx="6" fill="#F7F6F2" stroke="#141413" stroke-width="2"/>
    <rect x="40" y="36" width="210" height="528" rx="6" fill="#E1E0D8" stroke="#141413" stroke-width="2"/>
    <text x="68" y="84" fill="#141413" font-family="sans-serif" font-weight="bold" font-size="20">Meloza Console</text>
    <rect x="64" y="120" width="160" height="36" rx="4" fill="${stepNum === 1 ? "#141413" : "#EAE9E3"}"/>
    <text x="80" y="143" fill="${stepNum === 1 ? "#F7F6F2" : "#141413"}" font-family="sans-serif" font-weight="bold" font-size="14">Balance &amp; Payouts</text>
    <rect x="290" y="90" width="580" height="148" rx="4" fill="#EAE9E3" stroke="#BEBDB4" stroke-width="1.5"/>
    <text x="320" y="135" fill="#4E4D48" font-family="sans-serif" font-weight="bold" font-size="15">Step ${stepNum} Optical Capture Surface</text>
    <text x="320" y="178" fill="#141413" font-family="sans-serif" font-weight="bold" font-size="24">${safeLabel}</text>
    <rect x="${Math.round(cx * 960) - 94}" y="${Math.round(cy * 600) - 24}" width="188" height="48" rx="4" fill="#DF4618" stroke="#141413" stroke-width="2"/>
    <text x="${Math.round(cx * 960)}" y="${Math.round(cy * 600) + 6}" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-weight="bold" font-size="16">Action Target</text>
  </svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

function createDevBugReproSample() {
  return {
    id: "sc_sample_bug_" + Date.now().toString(36),
    title: "Bug Repro: 500 Checkout Webhook Timeout",
    tags: ["bug-repro", "dev", "checkout"],
    startedAt: new Date().toISOString(),
    diagnostics: {
      consoleLogs: [
        { level: "error", message: "TypeError: Cannot read properties of undefined (reading 'checkout_url') @ /assets/checkout.js:142", at: "09:14:21" },
        { level: "warn", message: "Retry budget exhausted for /api/v1/checkout/confirm (3/3)", at: "09:14:23" },
      ],
      failedRequests: [
        { method: "POST", url: "/api/v1/checkout/confirm?session=[REDACTED]", status: 500, durationMs: 4120, at: "09:14:21" },
        { method: "GET", url: "/api/v1/billing/status", status: 503, durationMs: 912, at: "09:14:23" },
      ],
    },
    steps: [
      {
        index: 1,
        actionTitle: 'Click "Upgrade to Pro ($9/mo)" on billing card',
        clickXRatio: 0.64,
        clickYRatio: 0.56,
        zoom: 1.85,
        blurRects: [],
        screenshot: makeSampleSvgDataUrl(1, "Trigger Pro Checkout", 0.64, 0.56),
      },
      {
        index: 2,
        actionTitle: 'Submit checkout form -> observe HTTP 500 & console stack',
        clickXRatio: 0.72,
        clickYRatio: 0.68,
        zoom: 1.95,
        blurRects: [{ x: 0.30, y: 0.28, w: 0.36, h: 0.08 }],
        screenshot: makeSampleSvgDataUrl(2, "POST /api/v1/checkout/confirm -> 500", 0.72, 0.68),
      },
    ],
  };
}

function createSampleGuide() {
  return buildTemplateGuide("saas-onboarding");
}

const SOP_TEMPLATE_PRESETS = [
  {
    key: "saas-onboarding",
    category: "Onboarding",
    name: "SaaS Client Onboarding & Payout Setup",
    desc: "Guide new clients through connecting payouts and API keys with live {{company_name}} & {{workspace_url}} variables.",
    tags: ["onboarding", "billing", "template"],
    variables: { company_name: "Acme Corp", workspace_url: "app.acme.io" },
    buildTitle: () => "Client Onboarding: Connect {{company_name}} Payout & API Keys",
    steps: [
      {
        actionTitle: 'Open {{workspace_url}} and click "Balance & Payouts"',
        subtitleText: "Start in {{workspace_url}} and open Balance & Payouts from the left navigation.",
        clickXRatio: 0.15,
        clickYRatio: 0.23,
        zoom: 1.75,
        blurRects: [],
        surfaceLabel: "Open Balance & Payouts",
      },
      {
        actionTitle: "Select payout account for {{company_name}} & mask PII",
        calloutText: "Verify live bank routing before saving {{company_name}}",
        calloutTone: "warn",
        subtitleText: "Confirm the bank account for {{company_name}} while sensitive digits stay masked on-device.",
        clickXRatio: 0.58,
        clickYRatio: 0.52,
        zoom: 1.9,
        blurRects: [{ x: 0.34, y: 0.26, w: 0.32, h: 0.09 }],
        surfaceLabel: "Configure Verified Payout",
      },
      {
        actionTitle: 'Click "Save Default Payout" to activate {{company_name}} settlement',
        subtitleText: "Click Save Default Payout to complete {{company_name}} onboarding in under 15 seconds.",
        clickXRatio: 0.72,
        clickYRatio: 0.68,
        zoom: 1.8,
        blurRects: [],
        surfaceLabel: "Save Default Payout",
      },
    ],
  },
  {
    key: "dev-bug-repro",
    category: "Dev Bug Repro",
    name: "GitHub / Linear API 500 Bug Repro",
    desc: "Attach redacted click steps with Console errors & failed HTTP 500/503 diagnostics for instant engineering triage.",
    tags: ["bug-repro", "dev", "checkout"],
    variables: { release_sha: "v1.0.0-rc2", env_url: "staging.acme.io" },
    buildTitle: () => "Bug Repro ({{release_sha}}): 500 Checkout Webhook Timeout",
    diagnostics: {
      consoleLogs: [
        { level: "error", message: "TypeError: Cannot read properties of undefined (reading 'checkout_url') @ /assets/checkout.js:142", at: "09:14:21" },
        { level: "warn", message: "Retry budget exhausted for /api/v1/checkout/confirm (3/3)", at: "09:14:23" },
      ],
      failedRequests: [
        { method: "POST", url: "/api/v1/checkout/confirm?session=[REDACTED]", status: 500, durationMs: 4120, at: "09:14:21" },
        { method: "GET", url: "/api/v1/billing/status", status: 503, durationMs: 912, at: "09:14:23" },
      ],
    },
    steps: [
      {
        actionTitle: 'Open {{env_url}} billing panel and click "Upgrade to Pro"',
        subtitleText: "Reproduce on {{env_url}} build {{release_sha}} by opening the billing checkout card.",
        clickXRatio: 0.64,
        clickYRatio: 0.56,
        zoom: 1.85,
        blurRects: [],
        surfaceLabel: "Trigger Pro Checkout",
      },
      {
        actionTitle: "Submit checkout form -> observe HTTP 500 & console stack",
        calloutText: "Session token auto-redacted before export",
        calloutTone: "warn",
        subtitleText: "Submitting triggers a 500 timeout after 4.1 seconds while keeping auth tokens blurred.",
        clickXRatio: 0.72,
        clickYRatio: 0.68,
        zoom: 1.95,
        blurRects: [{ x: 0.30, y: 0.28, w: 0.36, h: 0.08 }],
        surfaceLabel: "POST /api/v1/checkout/confirm -> 500",
      },
      {
        actionTitle: 'Click "Issue MD" to paste repro + console logs into GitHub/Linear',
        subtitleText: "Export directly as Issue Markdown with full Console and Network failure tables attached.",
        clickXRatio: 0.78,
        clickYRatio: 0.22,
        zoom: 1.75,
        blurRects: [],
        surfaceLabel: "Copy Issue Markdown Repro",
      },
    ],
  },
  {
    key: "billing-webhook",
    category: "Billing & Payments",
    name: "Stripe / Creem Webhook & Payout Verification",
    desc: "Step-by-step SOP for configuring production webhooks, masking signing secrets, and verifying live events.",
    tags: ["billing", "webhook", "ops"],
    variables: { client_name: "Northstar Labs", webhook_url: "https://api.northstar.dev/webhooks" },
    buildTitle: () => "Billing SOP: Configure {{client_name}} Production Webhook",
    steps: [
      {
        actionTitle: 'Navigate to Developers -> Webhooks for {{client_name}}',
        subtitleText: "Open the Developers sidebar and select Webhooks inside the {{client_name}} dashboard.",
        clickXRatio: 0.16,
        clickYRatio: 0.42,
        zoom: 1.75,
        blurRects: [],
        surfaceLabel: "Developers -> Webhooks",
      },
      {
        actionTitle: 'Paste endpoint "{{webhook_url}}" & mask signing secret',
        calloutText: "Never share whsec_ keys in plain screenshots",
        calloutTone: "warn",
        subtitleText: "Enter {{webhook_url}} and keep the signing secret blurred before sharing with ops.",
        clickXRatio: 0.56,
        clickYRatio: 0.48,
        zoom: 1.9,
        blurRects: [{ x: 0.32, y: 0.30, w: 0.38, h: 0.08 }],
        surfaceLabel: "Add Webhook Endpoint",
      },
      {
        actionTitle: 'Click "Send Test Event" and confirm HTTP 200 OK',
        subtitleText: "Send a test checkout.completed event and verify a green 200 OK response.",
        clickXRatio: 0.74,
        clickYRatio: 0.66,
        zoom: 1.8,
        blurRects: [],
        surfaceLabel: "Verify HTTP 200 Delivery",
      },
    ],
  },
  {
    key: "support-macro",
    category: "Customer Support",
    name: "Zendesk / Intercom SSO & 2FA Reset Macro",
    desc: "Turn repetitive customer support replies into clickable 3-step visual guides with customer variables.",
    tags: ["support", "sso", "macro"],
    variables: { user_email: "alex@client.io", org_name: "Client Workspace" },
    buildTitle: () => "Support Guide: Reset 2FA for {{user_email}} in {{org_name}}",
    steps: [
      {
        actionTitle: 'Search "{{user_email}}" under {{org_name}} -> Security',
        subtitleText: "Locate {{user_email}} in the {{org_name}} admin directory under Security.",
        clickXRatio: 0.48,
        clickYRatio: 0.28,
        zoom: 1.8,
        blurRects: [{ x: 0.30, y: 0.22, w: 0.26, h: 0.07 }],
        surfaceLabel: "Locate Member Security Profile",
      },
      {
        actionTitle: 'Click "Revoke & Reset 2FA" after verifying identity',
        calloutText: "Confirm ticket owner email before resetting MFA",
        calloutTone: "info",
        subtitleText: "Click Revoke & Reset 2FA to issue a fresh 15-minute enrollment link.",
        clickXRatio: 0.68,
        clickYRatio: 0.54,
        zoom: 1.9,
        blurRects: [],
        surfaceLabel: "Revoke & Reset 2FA",
      },
      {
        actionTitle: 'Copy recovery link & embed guide in ticket reply',
        subtitleText: "Paste the interactive StepCast link directly into your Intercom or Zendesk reply.",
        clickXRatio: 0.72,
        clickYRatio: 0.70,
        zoom: 1.8,
        blurRects: [],
        surfaceLabel: "Send Interactive Ticket Reply",
      },
    ],
  },
  {
    key: "security-2fa",
    category: "IT & Security",
    name: "Employee Hardware Passkey & Key Rotation",
    desc: "Onboard new engineers to hardware passkeys and quarterly API key rotation without leaking secrets.",
    tags: ["security", "it", "onboarding"],
    variables: { env_name: "Production", team_name: "Platform Eng" },
    buildTitle: () => "Security SOP: Rotate {{env_name}} Keys for {{team_name}}",
    steps: [
      {
        actionTitle: 'Open Vault Settings -> "{{env_name}} Access Tokens"',
        subtitleText: "Open the team vault and filter for {{env_name}} credentials owned by {{team_name}}.",
        clickXRatio: 0.20,
        clickYRatio: 0.36,
        zoom: 1.75,
        blurRects: [],
        surfaceLabel: "Open Production Access Tokens",
      },
      {
        actionTitle: 'Click "Generate Replacement Key" & blur token value',
        calloutText: "Keep old key active for 10 min during zero-downtime deploy",
        calloutTone: "warn",
        subtitleText: "Generate a replacement key while StepCast automatically keeps the raw secret blurred.",
        clickXRatio: 0.62,
        clickYRatio: 0.50,
        zoom: 1.9,
        blurRects: [{ x: 0.31, y: 0.27, w: 0.40, h: 0.08 }],
        surfaceLabel: "Rotate Secret Safely",
      },
      {
        actionTitle: 'Revoke legacy token & export audit PDF for {{team_name}}',
        subtitleText: "Revoke the retired token and archive a timestamped local PDF for compliance.",
        clickXRatio: 0.74,
        clickYRatio: 0.68,
        zoom: 1.8,
        blurRects: [],
        surfaceLabel: "Revoke Legacy Key & Archive",
      },
    ],
  },
  {
    key: "release-changelog",
    category: "Product Marketing",
    name: "Interactive Release Changelog & Feature Demo",
    desc: "Ship clickable feature launch demos with optical zoom & voiceover subtitles for Notion, Docs, or X.",
    tags: ["changelog", "demo", "marketing"],
    variables: { release_ver: "v1.0.0", feature_name: "SOP Template Library" },
    buildTitle: () => "What's New in {{release_ver}}: {{feature_name}} Walkthrough",
    steps: [
      {
        actionTitle: 'Click "{{feature_name}}" in the top Studio toolbar',
        subtitleText: "In {{release_ver}}, open {{feature_name}} directly from the Studio header.",
        clickXRatio: 0.52,
        clickYRatio: 0.24,
        zoom: 1.85,
        blurRects: [],
        surfaceLabel: "Open Template Library",
      },
      {
        actionTitle: 'Pick a preset & customize {{variables}} in real time',
        calloutText: "Zero cloud upload — 100% local rendering",
        calloutTone: "info",
        subtitleText: "Swap template variables live and preview optical zoom focus on every step.",
        clickXRatio: 0.58,
        clickYRatio: 0.54,
        zoom: 1.9,
        blurRects: [],
        surfaceLabel: "Customize Live Variables",
      },
      {
        actionTitle: 'Export as Auto-Zoom GIF or Embed </> iframe for {{release_ver}} notes',
        subtitleText: "Export a subtitled Auto-Zoom GIF or copy a clean iframe embed for your changelog.",
        clickXRatio: 0.76,
        clickYRatio: 0.66,
        zoom: 1.85,
        blurRects: [],
        surfaceLabel: "Export GIF or Embed Snippet",
      },
    ],
  },
];

function buildTemplateGuide(templateKey) {
  const tpl = SOP_TEMPLATE_PRESETS.find((t) => t.key === templateKey) || SOP_TEMPLATE_PRESETS[0];
  const guide = {
    id: `sc_sample_${tpl.key}_${Date.now().toString(36)}`,
    title: tpl.buildTitle(),
    tags: [...tpl.tags],
    variables: { ...(tpl.variables || {}) },
    startedAt: new Date().toISOString(),
    steps: tpl.steps.map((s, idx) => ({
      index: idx + 1,
      actionTitle: s.actionTitle,
      calloutText: s.calloutText || "",
      calloutTone: s.calloutTone || "info",
      subtitleText: s.subtitleText || "",
      clickXRatio: s.clickXRatio,
      clickYRatio: s.clickYRatio,
      zoom: s.zoom || 1.8,
      blurRects: (s.blurRects || []).map((r) => ({ ...r })),
      screenshot: makeSampleSvgDataUrl(idx + 1, s.surfaceLabel || s.actionTitle, s.clickXRatio, s.clickYRatio),
    })),
  };
  if (tpl.diagnostics) {
    guide.diagnostics = {
      consoleLogs: tpl.diagnostics.consoleLogs.map((l) => ({ ...l })),
      failedRequests: tpl.diagnostics.failedRequests.map((r) => ({ ...r })),
    };
  }
  return guide;
}

function openTemplatesModal() {
  const backdrop = document.getElementById("tpl-modal-backdrop");
  const grid = document.getElementById("tpl-grid");
  if (!backdrop || !grid) return;
  grid.innerHTML = "";
  SOP_TEMPLATE_PRESETS.forEach((tpl) => {
    const card = document.createElement("div");
    card.className = "tpl-card";
    const varKeys = Object.keys(tpl.variables || {});
    card.innerHTML = `
      <div>
        <div class="tpl-cat">${escapeHtml(tpl.category)} · ${tpl.steps.length} Steps</div>
        <div class="tpl-title">${escapeHtml(tpl.name)}</div>
        <div class="tpl-desc" style="margin-top:4px;">${escapeHtml(tpl.desc)}</div>
      </div>
      <div class="tpl-meta">
        <div class="tpl-vars">${varKeys.map((k) => `<span class="tpl-var-chip">{{${escapeHtml(k)}}}</span>`).join("")}</div>
        <button class="primary sm" data-tpl-key="${escapeHtml(tpl.key)}">Use Template →</button>
      </div>
    `;
    card.querySelector("button")?.addEventListener("click", async () => {
      const g = buildTemplateGuide(tpl.key);
      vault.unshift(g);
      currentGuide = g;
      activeStepIdx = 0;
      await persistVault();
      renderSidebar(document.getElementById("inp-search")?.value || "");
      renderStage();
      closeTemplatesModal();
      showToast(`Loaded template: ${tpl.name}`);
    });
    grid.appendChild(card);
  });
  backdrop.classList.remove("hidden");
}

function closeTemplatesModal() {
  document.getElementById("tpl-modal-backdrop")?.classList.add("hidden");
}

/* Legacy placeholder removed — superseded by buildTemplateGuide("saas-onboarding") */
function _legacySampleUnused() {
  return {
    id: "sc_sample_" + Date.now().toString(36),
    title: "Client Onboarding: Connect {{company_name}} Payout & API Keys",
    tags: ["onboarding", "billing", "template"],
    variables: {
      company_name: "Acme Corp",
      workspace_url: "app.acme.io",
    },
    startedAt: new Date().toISOString(),
    steps: [
      {
        index: 1,
        actionTitle: 'Open {{workspace_url}} and click "Balance & Payouts"',
        subtitleText: 'Start in {{workspace_url}} and open Balance & Payouts from the left navigation.',
        clickXRatio: 0.15,
        clickYRatio: 0.23,
        zoom: 1.75,
        blurRects: [],
        screenshot: makeSampleSvgDataUrl(1, "Open Balance & Payouts", 0.15, 0.23),
      },
      {
        index: 2,
        actionTitle: 'Select payout account for {{company_name}} & mask PII',
        calloutText: 'Verify live bank routing before saving {{company_name}}',
        calloutTone: 'warn',
        subtitleText: 'Confirm the bank account for {{company_name}} while sensitive digits stay masked on-device.',
        clickXRatio: 0.58,
        clickYRatio: 0.52,
        zoom: 1.9,
        blurRects: [{ x: 0.34, y: 0.26, w: 0.32, h: 0.09 }],
        screenshot: makeSampleSvgDataUrl(2, "Configure Verified Payout", 0.58, 0.52),
      },
      {
        index: 3,
        actionTitle: 'Click "Save Default Payout" to activate {{company_name}} settlement',
        subtitleText: 'Click Save Default Payout to complete {{company_name}} onboarding in under 15 seconds.',
        clickXRatio: 0.72,
        clickYRatio: 0.68,
        zoom: 1.8,
        blurRects: [],
        screenshot: makeSampleSvgDataUrl(3, "Save Default Payout", 0.72, 0.68),
      },
    ],
  };
}

async function verifyProLicenseKey(rawKey) {
  const trimmed = (rawKey || "").trim();
  if (!trimmed || trimmed.length < 8) {
    return { valid: false, error: "Please enter a valid license key from your Creem receipt email." };
  }

  // Track B: Legacy offline SC1 key compatibility
  const m = /^SC1-(MONTHLY|ANNUAL)-([A-Za-z0-9_-]{16,})$/.exec(trimmed);
  if (m) {
    const digest = await sha256Hex("stepcast-v1:" + m[2]);
    if (digest !== PRO_COMMITMENT_SHA256) {
      return { valid: false, error: "Invalid SC1 activation key." };
    }
    return { valid: true, mode: "offline", plan: m[1], activatedAt: new Date().toISOString() };
  }

  // Track A: Creem native per-customer license key via zero-cost Cloudflare Worker
  const instanceName = NativeBridge.isNative()
    ? `StepCast ${NativeBridge.platform()}`
    : typeof chrome !== "undefined" && chrome.storage?.local
      ? "StepCast Browser Extension"
      : "StepCast Web Studio";

  try {
    const res = await fetch(`${LICENSE_API_BASE}/api/v1/license/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: trimmed, instanceName }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.valid) {
      const now = new Date().toISOString();
      return {
        valid: true,
        mode: "creem",
        key: trimmed,
        instanceId: data.instanceId || "",
        plan: data.plan || "PRO",
        expiresAt: data.expiresAt || null,
        activatedAt: now,
        lastValidatedAt: now,
      };
    }
    return { valid: false, error: data.error || "Invalid or inactive Creem license key." };
  } catch (_) {
    return {
      valid: false,
      error: "Unable to reach license server. Check your internet connection and retry.",
    };
  }
}

async function revalidateCreemLicenseIfDue() {
  if (!proLicense?.active || proLicense.mode !== "creem" || !proLicense.key || !proLicense.instanceId) {
    return;
  }
  const lastCheck = Date.parse(proLicense.lastValidatedAt || proLicense.activatedAt || 0) || 0;
  const elapsed = Date.now() - lastCheck;
  if (elapsed < REVALIDATE_INTERVAL_MS) return;

  try {
    const res = await fetch(`${LICENSE_API_BASE}/api/v1/license/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: proLicense.key, instanceId: proLicense.instanceId }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.valid) {
      proLicense.lastValidatedAt = new Date().toISOString();
      proLicense.plan = data.plan || proLicense.plan;
      proLicense.expiresAt = data.expiresAt || proLicense.expiresAt;
      await StorageAdapter.save({ stepcast_pro_license: proLicense });
      updateLicenseUi();
    } else if (data.revoked) {
      proLicense.active = false;
      await StorageAdapter.save({ stepcast_pro_license: proLicense });
      updateLicenseUi();
      showToast("Your StepCast Pro subscription is no longer active. Renew to restore watermark-free exports.");
    }
  } catch (_) {
    // Offline grace window: keep Pro active up to 7 days when user is offline
    if (elapsed > OFFLINE_GRACE_MS) {
      showToast("Reconnect to the internet to refresh your StepCast Pro license.");
    }
  }
}

/* ---------- State ---------- */
let vault = [];
let proLicense = null;
let brandKit = { name: "", url: "", accent: "#DF4618" };
let currentGuide = null;
let activeStepIdx = 0;
let activeTag = "";
let zoomPreviewEnabled = true;
let redactDrawMode = false;
let isRecording = false;
let playTimer = null;

/* ---------- Template Variable Engine (v0.4.0) ---------- */
function extractTemplateVars(guide) {
  const found = new Set(Object.keys(guide?.variables || {}));
  const rx = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
  const scan = (txt) => {
    let m;
    while ((m = rx.exec(String(txt || ""))) !== null) {
      found.add(m[1]);
    }
  };
  scan(guide?.title);
  (guide?.steps || []).forEach((s) => scan(s.actionTitle));
  return [...found];
}

function resolveTemplateText(text, varsMap) {
  return String(text || "").replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (full, key) => {
    const val = varsMap && varsMap[key];
    return val !== undefined && String(val).trim() !== "" ? String(val) : full;
  });
}

function materializeGuideForExport(guide) {
  if (!guide) return guide;
  const vars = guide.variables || {};
  return {
    ...guide,
    title: resolveTemplateText(guide.title, vars),
    steps: (guide.steps || []).map((s) => ({
      ...s,
      actionTitle: resolveTemplateText(s.actionTitle, vars),
      calloutText: s.calloutText ? resolveTemplateText(s.calloutText, vars) : "",
      subtitleText: s.subtitleText ? resolveTemplateText(s.subtitleText, vars) : "",
    })),
  };
}

function getEffectiveExportBrand(isPro) {
  const accent = /^#[0-9a-fA-F]{6}$/.test(brandKit?.accent || "") ? brandKit.accent : "#DF4618";
  if (isPro && brandKit?.name?.trim()) {
    return {
      custom: true,
      name: brandKit.name.trim(),
      url: (brandKit.url || "").trim(),
      accent,
    };
  }
  return { custom: false, name: "StepCast", url: "stepcast.meloza.app", accent: "#DF4618" };
}

function renderBrandKitUi() {
  const nameInp = document.getElementById("inp-brand-name");
  const urlInp = document.getElementById("inp-brand-url");
  const banner = document.getElementById("brand-banner-preview");
  const bannerName = document.getElementById("brand-banner-name");
  const bannerMeta = document.getElementById("brand-banner-meta");
  const hint = document.getElementById("brand-hint");
  const proTag = document.getElementById("brand-pro-tag");

  if (nameInp && document.activeElement !== nameInp) nameInp.value = brandKit.name || "";
  if (urlInp && document.activeElement !== urlInp) urlInp.value = brandKit.url || "";
  document.querySelectorAll(".swatch").forEach((sw) => {
    sw.classList.toggle("active", sw.dataset.color === (brandKit.accent || "#DF4618"));
  });

  const isPro = Boolean(proLicense?.active);
  if (proTag) {
    proTag.textContent = isPro ? "PRO UNLOCKED" : "PRO";
    proTag.classList.toggle("pro", isPro);
  }
  if (hint) {
    hint.textContent = isPro
      ? "Pro active — all HTML, PNG, PDF & WebM exports use your custom brand with zero StepCast watermark."
      : "Live preview unlocked. Activate Pro ($9/mo) to export with your custom brand & zero StepCast watermark.";
  }
  if (banner && bannerName && bannerMeta) {
    if ((brandKit.name || "").trim()) {
      banner.classList.remove("hidden");
      banner.style.borderLeftColor = brandKit.accent || "#DF4618";
      bannerName.textContent = brandKit.name.trim();
      bannerMeta.textContent = (brandKit.url || "").trim()
        ? `${brandKit.url.trim()}${isPro ? " · White-Label Active" : " · Pro Export Preview"}`
        : isPro
          ? "White-Label Active"
          : "Pro White-Label Preview";
    } else {
      banner.classList.add("hidden");
    }
  }
}

function renderTemplateVarsPanel() {
  const container = document.getElementById("vars-list");
  if (!container || !currentGuide) return;
  const keys = extractTemplateVars(currentGuide);
  if (keys.length === 0) {
    container.innerHTML = `<div style="color:var(--muted);font-size:12px;">Use <code>{{company_name}}</code> in titles or steps to personalize guides in 1 click.</div>`;
    return;
  }
  if (!currentGuide.variables) currentGuide.variables = {};
  container.innerHTML = keys
    .map(
      (k) => `
    <div class="var-row">
      <span class="var-key">{{${escapeHtml(k)}}}</span>
      <input type="text" data-var-key="${escapeHtml(k)}" value="${escapeHtml(currentGuide.variables[k] || "")}" placeholder="Value for ${escapeHtml(k)}" />
    </div>`
    )
    .join("");
  container.querySelectorAll("input[data-var-key]").forEach((inp) => {
    inp.addEventListener("input", async (e) => {
      const k = e.target.dataset.varKey;
      if (!currentGuide.variables) currentGuide.variables = {};
      currentGuide.variables[k] = e.target.value;
      await persistVault();
      // Update caption live without rebuilding the focused input
      if (currentGuide.steps && currentGuide.steps[activeStepIdx]) {
        const resolvedStep = resolveTemplateText(currentGuide.steps[activeStepIdx].actionTitle, currentGuide.variables);
        document.getElementById("step-caption").textContent = `Step ${activeStepIdx + 1} of ${currentGuide.steps.length}: ${resolvedStep}`;
      }
      renderSidebar(document.getElementById("inp-search").value);
    });
  });
}

async function persistVault() {
  await StorageAdapter.save({ stepcast_vault: vault });
}

async function init() {
  const data = await StorageAdapter.load();
  vault = Array.isArray(data.stepcast_vault) ? data.stepcast_vault : [];
  proLicense = data.stepcast_pro_license || null;
  if (data.stepcast_brand_kit && typeof data.stepcast_brand_kit === "object") {
    brandKit = { name: "", url: "", accent: "#DF4618", ...data.stepcast_brand_kit };
  }

  if (vault.length === 0) {
    vault.push(createSampleGuide(), createDevBugReproSample());
    await persistVault();
  }

  const reqId = new URLSearchParams(location.search).get("id");
  currentGuide = vault.find((g) => g.id === reqId) || vault[0];

  if (NativeBridge.isNative()) {
    const envBadge = document.getElementById("env-badge");
    if (envBadge) {
      envBadge.textContent = "macOS Native";
      envBadge.classList.remove("hidden");
    }
    refreshPermissions();
  } else {
    // Web / Extension: show screen capture via browser getDisplayMedia fallback
    setStatus("Web Studio — capture screen via browser or drop screenshots");
  }

  updateLicenseUi();
  renderBrandKitUi();
  revalidateCreemLicenseIfDue();
  renderSidebar();
  renderStage();
}

async function refreshPermissions() {
  if (!NativeBridge.isNative()) return;
  try {
    const p = await NativeBridge.invoke("permissions.status");
    const scPill = document.getElementById("perm-screen");
    const axPill = document.getElementById("perm-ax");
    if (scPill) {
      scPill.classList.remove("hidden");
      scPill.classList.toggle("ok", Boolean(p?.screen));
      document.getElementById("perm-screen-lbl").textContent = p?.screen ? "Screen Ready" : "Grant Screen Access";
    }
    if (axPill) {
      axPill.classList.remove("hidden");
      axPill.classList.toggle("ok", Boolean(p?.accessibility));
      document.getElementById("perm-ax-lbl").textContent = p?.accessibility ? "Auto-Click Ready" : "Enable Auto-Click";
    }
  } catch (_) {}
}

function isProActive() {
  return Boolean(proLicense?.active);
}

function countUserGuides() {
  return vault.filter((g) => !String(g?.id || "").startsWith("sc_sample_")).length;
}

function openProModal(featureTitle, reasonDesc) {
  const backdrop = document.getElementById("pro-modal-backdrop");
  const titleEl = document.getElementById("pro-modal-title");
  const descEl = document.getElementById("pro-modal-desc");
  if (!backdrop) {
    showToast(`${featureTitle} — Upgrade to StepCast Pro ($29 Lifetime or $9/mo).`);
    return;
  }
  if (titleEl) titleEl.textContent = featureTitle || "Unlock StepCast Pro";
  if (descEl && reasonDesc) descEl.textContent = reasonDesc;
  backdrop.classList.remove("hidden");
}

function closeProModal() {
  document.getElementById("pro-modal-backdrop")?.classList.add("hidden");
}

function updateLicenseUi() {
  const el = document.getElementById("lic-status");
  const quotaEl = document.getElementById("quota-pill");
  const active = isProActive();
  document.body.classList.toggle("is-pro", active);
  if (el) {
    if (active) {
      el.textContent = `PRO (${proLicense.plan || "PRO"})`;
      el.classList.add("pro");
    } else {
      el.textContent = "Free Edition";
      el.classList.remove("pro");
    }
  }
  if (quotaEl) {
    if (active) {
      quotaEl.textContent = "PRO · Unlimited SOPs & All Export Formats";
      quotaEl.style.color = "#1E7A45";
      quotaEl.style.borderColor = "#A7D7BA";
    } else {
      const used = countUserGuides();
      const curSteps = currentGuide?.steps?.length || 0;
      quotaEl.textContent = `Free: ${used}/${FREE_MAX_GUIDES} SOPs · ${curSteps}/${FREE_MAX_STEPS} steps`;
      quotaEl.style.color = "";
      quotaEl.style.borderColor = "";
    }
  }
  renderBrandKitUi();
}

function renderTagFilterBar() {
  const bar = document.getElementById("tag-filter-bar");
  if (!bar) return;
  const tagSet = new Set();
  vault.forEach((g) => (g.tags || []).forEach((t) => t && tagSet.add(t)));
  const tags = [...tagSet].sort();
  if (tags.length === 0) {
    bar.innerHTML = "";
    activeTag = "";
    return;
  }
  const pills = [`<span class="tag-pill ${activeTag === "" ? "active" : ""}" data-tag="">All</span>`].concat(
    tags.map(
      (t) =>
        `<span class="tag-pill ${activeTag === t ? "active" : ""}" data-tag="${escapeHtml(t)}">#${escapeHtml(t)}</span>`
    )
  );
  bar.innerHTML = pills.join("");
  bar.querySelectorAll(".tag-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      activeTag = pill.dataset.tag || "";
      renderSidebar(document.getElementById("inp-search").value);
    });
  });
}

function renderSidebar(filter = "") {
  renderTagFilterBar();
  const q = (filter || "").toLowerCase().trim();
  const items = vault.filter((g) => {
    const matchesTag = !activeTag || (g.tags || []).includes(activeTag);
    const matchesQuery =
      !q ||
      (g.title || "").toLowerCase().includes(q) ||
      (g.tags || []).some((t) => t.toLowerCase().includes(q)) ||
      (g.steps || []).some((s) => (s.actionTitle || "").toLowerCase().includes(q));
    return matchesTag && matchesQuery;
  });
  const container = document.getElementById("vault-items");
  container.innerHTML = items
    .map(
      (g) => `
    <div class="g-card ${currentGuide?.id === g.id ? "active" : ""}" data-id="${escapeHtml(g.id)}">
      <div class="g-card-row">
        <div style="font-weight:700;margin-bottom:2px;word-break:break-word;">${escapeHtml(g.title || "Untitled SOP")}</div>
        <button class="g-del" data-del="${escapeHtml(g.id)}" title="Delete guide">×</button>
      </div>
      <div style="font-size:11.5px;color:var(--muted);">${(g.steps || []).length} steps${
        (g.tags || []).length ? " · " + g.tags.map((t) => "#" + escapeHtml(t)).join(" ") : ""
      }</div>
    </div>`
    )
    .join("");

  container.querySelectorAll(".g-card").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest(".g-del")) return;
      stopPlayback();
      currentGuide = vault.find((x) => x.id === card.dataset.id);
      activeStepIdx = 0;
      renderSidebar(document.getElementById("inp-search").value);
      renderStage();
    });
  });

  container.querySelectorAll(".g-del").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = btn.dataset.del;
      vault = vault.filter((x) => x.id !== id);
      if (vault.length === 0) {
        vault.push(createSampleGuide());
      }
      if (currentGuide?.id === id) {
        currentGuide = vault[0];
        activeStepIdx = 0;
      }
      await persistVault();
      renderSidebar(document.getElementById("inp-search").value);
      renderStage();
      showToast("Guide removed");
    });
  });
}

function renderStage() {
  const emptyEl = document.getElementById("empty-stage");
  const imgEl = document.getElementById("step-img");
  const dotEl = document.getElementById("pulse-dot");
  const blurBox = document.getElementById("blur-container");
  const chips = document.getElementById("step-chips");

  if (!currentGuide) return;
  updateLicenseUi();
  document.getElementById("guide-title").value = currentGuide.title || "";
  const tagsInput = document.getElementById("guide-tags");
  if (tagsInput && document.activeElement !== tagsInput) {
    tagsInput.value = (currentGuide.tags || []).join(", ");
  }

  if (!currentGuide.steps || currentGuide.steps.length === 0) {
    emptyEl.classList.remove("hidden");
    imgEl.removeAttribute("src");
    dotEl.classList.add("hidden");
    blurBox.innerHTML = "";
    chips.innerHTML = "";
    document.getElementById("step-caption").textContent = "0 steps — Capture a screen or import an image to begin";
    document.getElementById("inp-step-title").value = "";
    document.getElementById("lbl-coords").textContent = "X: — · Y: —";
    return;
  }

  emptyEl.classList.add("hidden");
  dotEl.classList.remove("hidden");
  if (activeStepIdx >= currentGuide.steps.length) activeStepIdx = currentGuide.steps.length - 1;
  if (activeStepIdx < 0) activeStepIdx = 0;

  const step = currentGuide.steps[activeStepIdx];
  const cx = Math.max(0.02, Math.min(0.98, Number(step.clickXRatio) || 0.5));
  const cy = Math.max(0.02, Math.min(0.98, Number(step.clickYRatio) || 0.5));
  const z = Number(step.zoom) || 1.85;

  imgEl.src = step.screenshot || "";
  const resolvedCaption = resolveTemplateText(step.actionTitle, currentGuide.variables || {});
  document.getElementById("step-caption").textContent = `Step ${activeStepIdx + 1} of ${currentGuide.steps.length}: ${resolvedCaption}`;
  document.getElementById("inp-step-title").value = step.actionTitle || "";
  const calloutInp = document.getElementById("inp-callout");
  if (calloutInp && document.activeElement !== calloutInp) {
    calloutInp.value = step.calloutText || "";
  }
  const calloutToneSel = document.getElementById("sel-callout-tone");
  if (calloutToneSel) calloutToneSel.value = step.calloutTone || "tip";
  const subInp = document.getElementById("inp-subtitle");
  if (subInp && document.activeElement !== subInp) {
    subInp.value = step.subtitleText || "";
  }
  const subBarEl = document.getElementById("subtitle-bar");
  if (subBarEl) {
    const resolvedSub = resolveTemplateText(step.subtitleText || "", currentGuide.variables || {}).trim();
    if (resolvedSub) {
      subBarEl.textContent = resolvedSub;
      subBarEl.classList.remove("hidden");
    } else {
      subBarEl.classList.add("hidden");
    }
  }
  const themeSel = document.getElementById("sel-player-theme");
  if (themeSel) themeSel.value = currentGuide.playerTheme || "light";

  const bubbleEl = document.getElementById("callout-bubble");
  if (bubbleEl) {
    const resolvedCallout = resolveTemplateText(step.calloutText || "", currentGuide.variables || "").trim();
    if (resolvedCallout) {
      bubbleEl.classList.remove("hidden", "warn", "ok");
      if (step.calloutTone === "warn") bubbleEl.classList.add("warn");
      else if (step.calloutTone === "ok") bubbleEl.classList.add("ok");
      bubbleEl.textContent = resolvedCallout;
      // Place bubble cleanly next to focus reticle while avoiding viewport edges
      const bx = cx > 0.62 ? Math.max(0.06, cx - 0.30) : Math.min(0.68, cx + 0.05);
      const by = cy > 0.72 ? Math.max(0.08, cy - 0.16) : Math.min(0.78, cy + 0.06);
      bubbleEl.style.left = `${bx * 100}%`;
      bubbleEl.style.top = `${by * 100}%`;
    } else {
      bubbleEl.classList.add("hidden");
    }
  }
  document.getElementById("inp-zoom").value = z;
  document.getElementById("lbl-zoom").textContent = z.toFixed(2) + "x";
  document.getElementById("lbl-coords").textContent = `X: ${Math.round(cx * 100)}% · Y: ${Math.round(cy * 100)}%`;
  const masks = step.blurRects || [];
  document.getElementById("chk-blur").checked = masks.length > 0;
  const maskCntEl = document.getElementById("lbl-mask-count");
  if (maskCntEl) maskCntEl.textContent = String(masks.length);

  dotEl.style.left = `${cx * 100}%`;
  dotEl.style.top = `${cy * 100}%`;

  const layer = document.getElementById("zoom-layer");
  layer.classList.toggle("no-zoom", !zoomPreviewEnabled);
  layer.style.transformOrigin = `${cx * 100}% ${cy * 100}%`;
  layer.style.transform = zoomPreviewEnabled ? `scale(${z})` : "scale(1)";

  blurBox.innerHTML = (step.blurRects || [])
    .map(
      (r, mIdx) =>
        `<div class="blur-mask" style="left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%"><button type="button" class="mask-del" data-mask-idx="${mIdx}" title="Remove mask">×</button></div>`
    )
    .join("");
  blurBox.querySelectorAll(".mask-del").forEach((btn) => {
    btn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const mIdx = Number(btn.dataset.maskIdx);
      if (!Number.isNaN(mIdx) && step.blurRects) {
        step.blurRects.splice(mIdx, 1);
        await persistVault();
        renderStage();
      }
    });
  });

  chips.innerHTML = currentGuide.steps
    .map(
      (s, idx) =>
        `<span class="step-chip ${idx === activeStepIdx ? "active" : ""}" data-idx="${idx}">${idx + 1}. ${escapeHtml((s.actionTitle || "Step").slice(0, 26))}</span>`
    )
    .join("");
  chips.querySelectorAll(".step-chip").forEach((ch) => {
    ch.addEventListener("click", () => {
      stopPlayback();
      activeStepIdx = Number(ch.dataset.idx);
      renderStage();
    });
  });
  renderTemplateVarsPanel();
  renderBrandKitUi();
  renderDiagnosticsPanel();
  updateLicenseUi();
}

function getGuideDiagnostics(guide) {
  const logs = [...(guide?.diagnostics?.consoleLogs || [])];
  const reqs = [...(guide?.diagnostics?.failedRequests || [])];
  (guide?.steps || []).forEach((s) => {
    (s.diagnostics?.consoleLogs || []).forEach((l) => {
      if (!logs.some((x) => x.message === l.message && x.at === l.at)) logs.push(l);
    });
    (s.diagnostics?.failedRequests || []).forEach((r) => {
      if (!reqs.some((x) => x.url === r.url && x.status === r.status && x.at === r.at)) reqs.push(r);
    });
  });
  return { consoleLogs: logs.slice(-12), failedRequests: reqs.slice(-12) };
}

function renderDiagnosticsPanel() {
  const list = document.getElementById("diag-list");
  const badge = document.getElementById("diag-badge");
  if (!list || !badge || !currentGuide) return;
  const { consoleLogs, failedRequests } = getGuideDiagnostics(currentGuide);
  const total = consoleLogs.length + failedRequests.length;
  badge.textContent = `${total} event${total === 1 ? "" : "s"}`;
  if (total === 0) {
    list.innerHTML = `<div style="color:#9E9D95;">No console errors or failed API requests attached yet.</div>`;
    return;
  }
  const rows = [];
  failedRequests.forEach((r) => {
    rows.push(
      `<div class="diag-item net"><strong>HTTP ${escapeHtml(r.status || "ERR")}</strong> ${escapeHtml(r.method)} ${escapeHtml(r.url)} (${escapeHtml(r.durationMs || 0)}ms)</div>`
    );
  });
  consoleLogs.forEach((l) => {
    rows.push(
      `<div class="diag-item"><strong>${escapeHtml((l.level || "error").toUpperCase())}</strong> ${escapeHtml(l.message)}</div>`
    );
  });
  list.innerHTML = rows.join("");
}

function stopPlayback() {
  if (playTimer) {
    clearInterval(playTimer);
    playTimer = null;
    const btn = document.getElementById("btn-play");
    if (btn) btn.textContent = "▶ Play";
  }
}

/* ---------- Canvas High-Res Poster PNG Export Engine (v0.2.0) ---------- */
function loadImageEl(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    const next = current ? current + " " + word : word;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

async function renderPosterPngDataUrl(rawGuide, isPro) {
  const guide = materializeGuideForExport(rawGuide);
  const brand = getEffectiveExportBrand(isPro);
  const W = 1280;
  const PAD = 48;
  const CARD_W = W - PAD * 2;
  const IMG_W = CARD_W - 44;
  const IMG_H = Math.round((IMG_W * 10) / 16);
  const HEADER_H = 152;
  const STEP_CARD_H = IMG_H + 124;
  const STEP_GAP = 28;
  const FOOTER_H = isPro ? 44 : 96;
  const steps = guide.steps || [];
  const totalH = PAD + HEADER_H + steps.length * (STEP_CARD_H + STEP_GAP) + FOOTER_H + PAD;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = totalH;
  const ctx = canvas.getContext("2d");

  // Warm Braun paper background
  ctx.fillStyle = "#EAE9E3";
  ctx.fillRect(0, 0, W, totalH);

  // Header panel
  ctx.fillStyle = "#F7F6F2";
  ctx.strokeStyle = "#141413";
  ctx.lineWidth = 2;
  ctx.fillRect(PAD, PAD, CARD_W, HEADER_H - 16);
  ctx.strokeRect(PAD, PAD, CARD_W, HEADER_H - 16);
  ctx.fillStyle = brand.accent;
  ctx.fillRect(PAD, PAD, 8, HEADER_H - 16);

  ctx.fillStyle = brand.accent;
  ctx.font = "700 16px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(brand.custom ? `${brand.name.toUpperCase()} · INTERACTIVE SOP` : "STEPCAST OPTICAL SOP POSTER", PAD + 30, PAD + 36);

  ctx.fillStyle = "#141413";
  ctx.font = "800 32px -apple-system, BlinkMacSystemFont, sans-serif";
  const titleLines = wrapCanvasText(ctx, guide.title || "Interactive Workflow Guide", CARD_W - 60);
  ctx.fillText(titleLines[0].slice(0, 62), PAD + 30, PAD + 80);

  ctx.fillStyle = "#52514B";
  ctx.font = "600 17px -apple-system, BlinkMacSystemFont, sans-serif";
  const tagText = (guide.tags || []).length ? "  ·  " + guide.tags.map((t) => "#" + t).join(" ") : "";
  ctx.fillText(
    `${steps.length} Steps  ·  Generated ${new Date().toISOString().slice(0, 10)}${tagText}`,
    PAD + 30,
    PAD + 114
  );

  // Render each step card
  let y = PAD + HEADER_H + 10;
  for (let idx = 0; idx < steps.length; idx++) {
    const s = steps[idx];
    const cx = Math.max(0.04, Math.min(0.96, Number(s.clickXRatio) || 0.5));
    const cy = Math.max(0.04, Math.min(0.96, Number(s.clickYRatio) || 0.5));
    const zoom = Number(s.zoom) || 1.85;

    ctx.fillStyle = "#F7F6F2";
    ctx.strokeStyle = "#141413";
    ctx.lineWidth = 2;
    ctx.fillRect(PAD, y, CARD_W, STEP_CARD_H);
    ctx.strokeRect(PAD, y, CARD_W, STEP_CARD_H);

    // Step number badge
    ctx.fillStyle = "#DF4618";
    ctx.beginPath();
    ctx.arc(PAD + 44, y + 44, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 20px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(idx + 1).padStart(2, "0"), PAD + 44, y + 51);
    ctx.textAlign = "left";

    // Step instruction title
    ctx.fillStyle = "#141413";
    ctx.font = "700 22px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText((s.actionTitle || `Step ${idx + 1}`).slice(0, 74), PAD + 80, y + 46);

    ctx.fillStyle = "#52514B";
    ctx.font = "600 14px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`FOCUS (${Math.round(cx * 100)}%, ${Math.round(cy * 100)}%)  ·  ZOOM ${zoom.toFixed(2)}x`, PAD + 80, y + 70);

    // Screenshot viewport
    const imgX = PAD + 22;
    const imgY = y + 92;
    ctx.fillStyle = "#1C1C1A";
    ctx.fillRect(imgX, imgY, IMG_W, IMG_H);

    const img = await loadImageEl(s.screenshot);
    if (img && img.width && img.height) {
      const scale = Math.min(IMG_W / img.width, IMG_H / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const drawX = imgX + (IMG_W - drawW) / 2;
      const drawY = imgY + (IMG_H - drawH) / 2;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      // Privacy blur masks
      for (const r of s.blurRects || []) {
        const bx = imgX + r.x * IMG_W;
        const by = imgY + r.y * IMG_H;
        const bw = r.w * IMG_W;
        const bh = r.h * IMG_H;
        ctx.fillStyle = "rgba(20,20,19,0.88)";
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = "#DF4618";
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.setLineDash([]);
        ctx.fillStyle = "#F7F6F2";
        ctx.font = "700 13px ui-monospace, monospace";
        ctx.fillText("REDACTED ON-DEVICE", bx + 10, by + bh / 2 + 5);
      }

      // Focus target reticle
      const dotX = imgX + cx * IMG_W;
      const dotY = imgY + cy * IMG_H;
      ctx.beginPath();
      ctx.arc(dotX, dotY, 22, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(223,70,24,0.24)";
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#DF4618";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(dotX, dotY, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#DF4618";
      ctx.fill();

      // Callout Annotation Bubble on Poster PNG
      if (s.calloutText && s.calloutText.trim()) {
        const note = s.calloutText.trim().slice(0, 68);
        const bw = Math.min(420, Math.max(180, note.length * 9 + 34));
        const bh = 40;
        const bx = cx > 0.6 ? Math.max(imgX + 14, dotX - bw - 26) : Math.min(imgX + IMG_W - bw - 14, dotX + 28);
        const by = cy > 0.72 ? Math.max(imgY + 14, dotY - bh - 18) : Math.min(imgY + IMG_H - bh - 14, dotY + 20);
        ctx.fillStyle = s.calloutTone === "warn" ? "#991B1B" : s.calloutTone === "ok" ? "#14532D" : "#141413";
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = s.calloutTone === "ok" ? "#34D399" : brand.accent;
        ctx.fillRect(bx, by, 6, bh);
        ctx.fillStyle = "#F7F6F2";
        ctx.font = "700 15px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.fillText(note, bx + 16, by + 25);
      }

      // 2.0x Optical Loupe Inset (Bottom-Right corner of screenshot)
      const loupeW = 280;
      const loupeH = 175;
      const loupeX = imgX + IMG_W - loupeW - 18;
      const loupeY = imgY + IMG_H - loupeH - 18;
      const cropW = img.width / Math.max(1.8, zoom);
      const cropH = (cropW * loupeH) / loupeW;
      const srcX = Math.max(0, Math.min(img.width - cropW, cx * img.width - cropW / 2));
      const srcY = Math.max(0, Math.min(img.height - cropH, cy * img.height - cropH / 2));

      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#141413";
      ctx.fillRect(loupeX - 4, loupeY - 26, loupeW + 8, loupeH + 30);
      ctx.restore();

      ctx.fillStyle = "#141413";
      ctx.fillRect(loupeX - 4, loupeY - 26, loupeW + 8, 24);
      ctx.fillStyle = "#F7F6F2";
      ctx.font = "700 12px ui-monospace, monospace";
      ctx.fillText(`OPTICAL LOUPE ${zoom.toFixed(1)}x`, loupeX + 6, loupeY - 9);

      ctx.drawImage(img, srcX, srcY, cropW, cropH, loupeX, loupeY, loupeW, loupeH);
      ctx.strokeStyle = "#DF4618";
      ctx.lineWidth = 3;
      ctx.strokeRect(loupeX, loupeY, loupeW, loupeH);

      // Center crosshair inside loupe
      ctx.beginPath();
      ctx.arc(loupeX + loupeW / 2, loupeY + loupeH / 2, 16, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#DF4618";
      ctx.stroke();
    }

    ctx.strokeStyle = "#141413";
    ctx.lineWidth = 2;
    ctx.strokeRect(imgX, imgY, IMG_W, IMG_H);

    y += STEP_CARD_H + STEP_GAP;
  }

  // Viral colophon footer (Free Edition) or Custom Brand Footer (Pro)
  if (!isPro) {
    ctx.fillStyle = "#141413";
    ctx.fillRect(PAD, y, CARD_W, 74);
    ctx.fillStyle = "#DF4618";
    ctx.fillRect(PAD, y, 8, 74);
    ctx.fillStyle = "#F7F6F2";
    ctx.font = "700 20px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("Captured locally in seconds with StepCast", PAD + 28, y + 34);
    ctx.fillStyle = "#BEBDB4";
    ctx.font = "600 15px ui-monospace, monospace";
    ctx.fillText("stepcast.meloza.app  ·  1-Click Auto-Zoom SOP & Bug Repro Recorder", PAD + 28, y + 58);
  } else if (brand.custom) {
    ctx.fillStyle = "#141413";
    ctx.fillRect(PAD, y, CARD_W, 56);
    ctx.fillStyle = brand.accent;
    ctx.fillRect(PAD, y, 8, 56);
    ctx.fillStyle = "#F7F6F2";
    ctx.font = "700 18px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(brand.url ? `${brand.name}  ·  ${brand.url}` : brand.name, PAD + 28, y + 35);
  }

  return canvas.toDataURL("image/png");
}

function buildPrintablePdfHtml(rawGuide, isPro) {
  const guide = materializeGuideForExport(rawGuide);
  const brand = getEffectiveExportBrand(isPro);
  const safeTitle = escapeHtml(guide.title || "StepCast SOP Guide");
  const stepsHtml = (guide.steps || [])
    .map((s, idx) => {
      const cx = (Number(s.clickXRatio) || 0.5) * 100;
      const cy = (Number(s.clickYRatio) || 0.5) * 100;
      const blurs = (s.blurRects || [])
        .map(
          (r) =>
            `<div style="position:absolute;left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%;background:rgba(20,20,19,0.85);border:1px dashed #DF4618;"></div>`
        )
        .join("");
      return `<div class="ps-step" style="page-break-inside:avoid;border:1px solid #141413;border-radius:4px;padding:16px;margin-bottom:16px;background:#F7F6F2;">
        <div style="font-weight:800;font-size:15px;margin-bottom:8px;"><span style="background:#DF4618;color:#fff;padding:2px 8px;border-radius:2px;margin-right:8px;">${String(idx + 1).padStart(2, "0")}</span>${escapeHtml(s.actionTitle)}</div>
        <div class="ps-img-wrap" style="position:relative;border:1px solid #141413;overflow:hidden;">
          <img src="${s.screenshot || ""}" style="width:100%;display:block;" />
          ${blurs}
          <div class="ps-dot" style="position:absolute;left:${cx}%;top:${cy}%;width:30px;height:30px;border-radius:50%;border:3px solid #DF4618;background:rgba(223,70,24,0.22);transform:translate(-50%,-50%);"></div>
        </div>
      </div>`;
    })
    .join("");
  const footer = isPro
    ? ""
    : `<div style="margin-top:16px;padding:10px 14px;background:#141413;color:#F7F6F2;font-size:12px;">Captured locally with <strong>StepCast</strong> — https://stepcast.meloza.app</div>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><title>${safeTitle}</title></head><body style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#141413;padding:24px;max-width:860px;margin:0 auto;">
    <h1 style="font-size:24px;margin:0 0 6px;">${safeTitle}</h1>
    <div style="font-size:12.5px;color:#52514B;margin-bottom:18px;">${(guide.steps || []).length} Steps · Exported ${new Date().toISOString().slice(0, 10)}</div>
    ${stepsHtml}${footer}
  </body></html>`;
}

/* ---------- Pure On-Device GIF89a Auto-Zoom Animated Exporter (v0.5.0) ---------- */
function buildStepCastGifPalette() {
  // 216 web-safe 6x6x6 cube + 40 Braun/neutral ramp colors = 256 colors
  const pal = new Uint8Array(256 * 3);
  let p = 0;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        pal[p++] = r * 51;
        pal[p++] = g * 51;
        pal[p++] = b * 51;
      }
    }
  }
  const extras = [
    [234, 233, 227], [247, 246, 242], [225, 224, 216], [190, 189, 180],
    [20, 20, 19], [28, 28, 26], [38, 38, 35], [82, 81, 75],
    [223, 70, 24], [200, 60, 18], [240, 110, 65], [30, 122, 69],
    [29, 78, 216], [245, 158, 11], [185, 28, 28], [255, 255, 255],
  ];
  for (let i = 0; i < 40; i++) {
    const c = extras[i] || [Math.round((i / 39) * 255), Math.round((i / 39) * 255), Math.round((i / 39) * 255)];
    pal[p++] = c[0];
    pal[p++] = c[1];
    pal[p++] = c[2];
  }
  return pal;
}

function quantizeFrameToPalette(rgba, pal) {
  const n = rgba.length >> 2;
  const out = new Uint8Array(n);
  // Fast 6x6x6 cube index with exact check for key Braun/brand accents
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const r = rgba[j], g = rgba[j + 1], b = rgba[j + 2];
    let bestIdx = Math.round(r / 51) * 36 + Math.round(g / 51) * 6 + Math.round(b / 51);
    let dr = r - pal[bestIdx * 3];
    let dg = g - pal[bestIdx * 3 + 1];
    let db = b - pal[bestIdx * 3 + 2];
    let bestDist = dr * dr + dg * dg + db * db;
    if (bestDist > 260) {
      for (let k = 216; k < 232; k++) {
        const er = r - pal[k * 3];
        const eg = g - pal[k * 3 + 1];
        const eb = b - pal[k * 3 + 2];
        const d = er * er + eg * eg + eb * eb;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = k;
        }
      }
    }
    out[i] = bestIdx;
  }
  return out;
}

function encodeLzwGif(indices, minCodeSize) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map();

  const outBytes = [];
  let bitBuf = 0;
  let bitCount = 0;
  const emit = (code, size) => {
    bitBuf |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      outBytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  emit(clearCode, codeSize);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const found = dict.get(key);
    if (found !== undefined) {
      prefix = found;
    } else {
      emit(prefix, codeSize);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) {
          codeSize++;
        }
      } else {
        emit(clearCode, codeSize);
        dict.clear();
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
      }
      prefix = k;
    }
  }
  emit(prefix, codeSize);
  emit(eoiCode, codeSize);
  if (bitCount > 0) outBytes.push(bitBuf & 0xff);

  // Split into GIF sub-blocks (max 255 bytes each)
  const blocks = [minCodeSize];
  for (let i = 0; i < outBytes.length; i += 255) {
    const chunk = outBytes.slice(i, i + 255);
    blocks.push(chunk.length, ...chunk);
  }
  blocks.push(0x00);
  return blocks;
}

async function renderAutoZoomGifBlob(rawGuide, isPro) {
  const guide = materializeGuideForExport(rawGuide);
  const brand = getEffectiveExportBrand(isPro);
  const W = 720;
  const H = 450;
  const HEADER_H = 44;
  const VIEW_H = H - HEADER_H;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  const steps = guide.steps || [];
  const loaded = [];
  for (const s of steps) {
    loaded.push({ step: s, img: await loadImageEl(s.screenshot) });
  }

  const pal = buildStepCastGifPalette();
  const bytes = [];
  const pushStr = (s) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const pushU16 = (v) => bytes.push(v & 0xff, (v >> 8) & 0xff);

  // GIF89a Header + Logical Screen Descriptor
  pushStr("GIF89a");
  pushU16(W);
  pushU16(H);
  bytes.push(0xf7, 0x00, 0x00); // Global color table (256 colors)
  for (let i = 0; i < pal.length; i++) bytes.push(pal[i]);

  // NETSCAPE2.0 Infinite Loop Application Extension
  bytes.push(0x21, 0xff, 0x0b);
  pushStr("NETSCAPE2.0");
  bytes.push(0x03, 0x01, 0x00, 0x00, 0x00);

  const FRAMES_PER_STEP = 12;
  for (let idx = 0; idx < loaded.length; idx++) {
    const { step, img } = loaded[idx];
    const cx = Math.max(0.05, Math.min(0.95, Number(step.clickXRatio) || 0.5));
    const cy = Math.max(0.05, Math.min(0.95, Number(step.clickYRatio) || 0.5));
    const targetZoom = Math.max(1.15, Math.min(2.2, Number(step.zoom) || 1.85));

    for (let f = 0; f < FRAMES_PER_STEP; f++) {
      const p = f / (FRAMES_PER_STEP - 1);
      let z = 1;
      if (p > 0.15 && p < 0.6) z = 1 + (targetZoom - 1) * easeInOutCubic((p - 0.15) / 0.45);
      else if (p >= 0.6) z = targetZoom;

      ctx.fillStyle = "#1C1C1A";
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, HEADER_H, W, VIEW_H);
      ctx.clip();

      const fx = cx * W;
      const fy = HEADER_H + cy * VIEW_H;
      ctx.translate(fx, fy);
      ctx.scale(z, z);
      ctx.translate(-fx, -fy);

      if (img && img.width && img.height) {
        const sc = Math.min(W / img.width, VIEW_H / img.height);
        const dw = img.width * sc;
        const dh = img.height * sc;
        ctx.drawImage(img, (W - dw) / 2, HEADER_H + (VIEW_H - dh) / 2, dw, dh);
      }

      for (const r of step.blurRects || []) {
        ctx.fillStyle = "#141413";
        ctx.fillRect(r.x * W, HEADER_H + r.y * VIEW_H, r.w * W, r.h * VIEW_H);
        ctx.strokeStyle = brand.accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(r.x * W, HEADER_H + r.y * VIEW_H, r.w * W, r.h * VIEW_H);
      }

      const pulse = 14 + Math.sin(p * Math.PI * 3) * 3;
      ctx.beginPath();
      ctx.arc(fx, fy, pulse, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = brand.accent;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx, fy, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = brand.accent;
      ctx.fill();
      ctx.restore();

      // Callout Annotation Pill inside GIF
      if (step.calloutText && step.calloutText.trim()) {
        const note = step.calloutText.trim().slice(0, 52);
        const bw = Math.min(W - 28, Math.max(160, note.length * 7.2 + 26));
        const calloutY = step.subtitleText && step.subtitleText.trim() ? H - 64 : H - 34;
        ctx.fillStyle = step.calloutTone === "warn" ? "#991B1B" : step.calloutTone === "ok" ? "#14532D" : "#141413";
        ctx.fillRect(14, calloutY, bw, 24);
        ctx.fillStyle = step.calloutTone === "ok" ? "#34D399" : brand.accent;
        ctx.fillRect(14, calloutY, 4, 24);
        ctx.fillStyle = "#F7F6F2";
        ctx.font = "700 11.5px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.fillText(note, 24, calloutY + 16);
      }

      // Cinema Narration Subtitle Bar inside GIF (v0.9.0)
      if (step.subtitleText && step.subtitleText.trim()) {
        const sub = step.subtitleText.trim().slice(0, 72);
        ctx.fillStyle = "#141413";
        ctx.fillRect(0, H - 34, W, 34);
        ctx.fillStyle = brand.accent;
        ctx.fillRect(0, H - 34, W, 2);
        ctx.fillStyle = "#F7F6F2";
        ctx.font = "600 12px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.fillText(sub, 16, H - 13);
      }

      // Header bar
      ctx.fillStyle = "#141413";
      ctx.fillRect(0, 0, W, HEADER_H);
      ctx.fillStyle = brand.accent;
      ctx.fillRect(0, 0, 6, HEADER_H);
      ctx.fillStyle = "#F7F6F2";
      ctx.font = "700 14px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(`STEP ${idx + 1}/${loaded.length}: ${(step.actionTitle || "").slice(0, 56)}`, 16, 27);

      if (!isPro || brand.custom) {
        ctx.fillStyle = "#141413";
        ctx.fillRect(W - 216, H - 24, 208, 18);
        ctx.fillStyle = "#EAE9E3";
        ctx.font = "700 10.5px ui-monospace, monospace";
        const tag = !isPro ? "StepCast · stepcast.meloza.app" : (brand.url ? `${brand.name} · ${brand.url}` : brand.name).slice(0, 28);
        ctx.fillText(tag, W - 208, H - 11);
      }

      const rgba = ctx.getImageData(0, 0, W, H).data;
      const indexed = quantizeFrameToPalette(rgba, pal);
      const delayCs = f === FRAMES_PER_STEP - 1 ? 65 : 10; // Hold final zoomed frame 650ms

      // Graphic Control Extension
      bytes.push(0x21, 0xf9, 0x04, 0x04);
      pushU16(delayCs);
      bytes.push(0x00, 0x00);

      // Image Descriptor
      bytes.push(0x2c);
      pushU16(0);
      pushU16(0);
      pushU16(W);
      pushU16(H);
      bytes.push(0x00);

      const lzw = encodeLzwGif(indexed, 8);
      for (let bIdx = 0; bIdx < lzw.length; bIdx++) bytes.push(lzw[bIdx]);
    }
  }

  bytes.push(0x3b); // GIF Trailer
  return new Blob([new Uint8Array(bytes)], { type: "image/gif" });
}

/* ---------- Smooth Auto-Zoom WebM Video Exporter (v0.3.0) ---------- */
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

async function renderAutoZoomWebMBlob(rawGuide, isPro) {
  const guide = materializeGuideForExport(rawGuide);
  const brand = getEffectiveExportBrand(isPro);
  if (typeof MediaRecorder === "undefined") {
    throw new Error("MediaRecorder is not supported in this browser.");
  }
  const W = 1280;
  const H = 800;
  const HEADER_H = 68;
  const VIEW_H = H - HEADER_H;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const steps = guide.steps || [];
  const loaded = [];
  for (const s of steps) {
    loaded.push({ step: s, img: await loadImageEl(s.screenshot) });
  }

  const mimeCandidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
  const stream = canvas.captureStream(30);
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3200000 }) : new MediaRecorder(stream);
  const chunks = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };
  const stopped = new Promise((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
  });

  recorder.start(120);

  const FPS = 30;
  const STEP_FRAMES = 54; // ~1.8s per step
  const waitFrame = () => new Promise((r) => setTimeout(r, Math.round(1000 / FPS)));

  for (let idx = 0; idx < loaded.length; idx++) {
    const { step, img } = loaded[idx];
    const cx = Math.max(0.05, Math.min(0.95, Number(step.clickXRatio) || 0.5));
    const cy = Math.max(0.05, Math.min(0.95, Number(step.clickYRatio) || 0.5));
    const targetZoom = Math.max(1.15, Math.min(2.3, Number(step.zoom) || 1.85));

    for (let f = 0; f < STEP_FRAMES; f++) {
      const p = f / (STEP_FRAMES - 1);
      // 0..0.18 full view -> 0.18..0.55 smooth zoom-in -> 0.55..1.0 hold focus
      let z = 1;
      if (p > 0.18 && p < 0.55) {
        z = 1 + (targetZoom - 1) * easeInOutCubic((p - 0.18) / 0.37);
      } else if (p >= 0.55) {
        z = targetZoom;
      }

      ctx.fillStyle = "#1C1C1A";
      ctx.fillRect(0, 0, W, H);

      // Draw zoomed viewport
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, HEADER_H, W, VIEW_H);
      ctx.clip();

      const focusPxX = cx * W;
      const focusPxY = HEADER_H + cy * VIEW_H;
      ctx.translate(focusPxX, focusPxY);
      ctx.scale(z, z);
      ctx.translate(-focusPxX, -focusPxY);

      if (img && img.width && img.height) {
        const scale = Math.min(W / img.width, VIEW_H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (W - dw) / 2, HEADER_H + (VIEW_H - dh) / 2, dw, dh);
      }

      // Redaction masks
      for (const r of step.blurRects || []) {
        ctx.fillStyle = "rgba(20,20,19,0.9)";
        ctx.fillRect(r.x * W, HEADER_H + r.y * VIEW_H, r.w * W, r.h * VIEW_H);
        ctx.strokeStyle = "#DF4618";
        ctx.lineWidth = 2;
        ctx.strokeRect(r.x * W, HEADER_H + r.y * VIEW_H, r.w * W, r.h * VIEW_H);
      }

      // Animated pulse reticle at click coordinate
      const pulse = 20 + Math.sin(p * Math.PI * 4) * 5;
      ctx.beginPath();
      ctx.arc(focusPxX, focusPxY, pulse, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(223,70,24,0.24)";
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#DF4618";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(focusPxX, focusPxY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#DF4618";
      ctx.fill();
      ctx.restore();

      // Top Braun caption bar
      ctx.fillStyle = "#141413";
      ctx.fillRect(0, 0, W, HEADER_H);
      ctx.fillStyle = "#DF4618";
      ctx.fillRect(0, 0, 8, HEADER_H);

      ctx.fillStyle = "#DF4618";
      ctx.font = "800 15px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(`STEP ${String(idx + 1).padStart(2, "0")}/${String(loaded.length).padStart(2, "0")}  ·  ZOOM ${z.toFixed(2)}x`, 26, 26);

      ctx.fillStyle = "#F7F6F2";
      ctx.font = "700 21px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText((step.actionTitle || `Step ${idx + 1}`).slice(0, 74), 26, 54);

      if (!isPro) {
        ctx.fillStyle = "rgba(20,20,19,0.82)";
        ctx.fillRect(W - 310, H - 36, 294, 26);
        ctx.fillStyle = "#EAE9E3";
        ctx.font = "700 12.5px ui-monospace, monospace";
        ctx.fillText("StepCast · stepcast.meloza.app", W - 298, H - 19);
      } else if (brand.custom) {
        ctx.fillStyle = "rgba(20,20,19,0.82)";
        ctx.fillRect(W - 310, H - 36, 294, 26);
        ctx.fillStyle = "#EAE9E3";
        ctx.font = "700 12.5px ui-monospace, monospace";
        ctx.fillText((brand.url ? `${brand.name} · ${brand.url}` : brand.name).slice(0, 34), W - 298, H - 19);
      }

      await waitFrame();
    }
  }

  recorder.stop();
  stream.getTracks().forEach((t) => t.stop());
  return stopped;
}

/* ---------- Standalone Interactive HTML Export ---------- */
function buildStandaloneViralHtml(rawGuide, isPro) {
  const guide = materializeGuideForExport(rawGuide);
  const brand = getEffectiveExportBrand(isPro);
  const payload = JSON.stringify(guide).replace(/</g, "\\u003c");
  const safeTitle = escapeHtml(guide.title || "Interactive Workflow Guide");
  const customHeader = brand.custom
    ? `<div style="margin-bottom:12px;padding:8px 12px;background:#141413;color:#F7F6F2;border-left:4px solid ${brand.accent};border-radius:2px;font-size:12.5px;font-weight:700;display:flex;justify-content:space-between;"><span>${escapeHtml(brand.name)}</span><span style="opacity:0.8">${escapeHtml(brand.url)}</span></div>`
    : "";
  const diag = getGuideDiagnostics(guide);
  const diagTotal = diag.consoleLogs.length + diag.failedRequests.length;
  const diagHtml = diagTotal === 0
    ? ""
    : isPro
      ? `<details style="margin-top:14px;background:#1C1C1A;color:#EAE9E3;border:1px solid #141413;border-radius:3px;padding:10px 14px;font-family:ui-monospace,Menlo,monospace;font-size:12px;">
          <summary style="cursor:pointer;font-weight:700;color:#DF4618;">Dev Bug-Repro Diagnostics (${diag.failedRequests.length} failed APIs · ${diag.consoleLogs.length} console events)</summary>
          <div style="margin-top:8px;display:flex;flex-direction:column;gap:5px;">
            ${diag.failedRequests.map((r) => `<div><strong>HTTP ${escapeHtml(r.status)}</strong> ${escapeHtml(r.method)} ${escapeHtml(r.url)} (${escapeHtml(r.durationMs || 0)}ms)</div>`).join("")}
            ${diag.consoleLogs.map((l) => `<div><strong>${escapeHtml((l.level || "ERROR").toUpperCase())}</strong> ${escapeHtml(l.message)}</div>`).join("")}
          </div>
        </details>`
      : `<div style="margin-top:14px;background:#1C1C1A;color:#EAE9E3;border:1px solid #141413;border-radius:3px;padding:10px 14px;font-size:12.5px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <span><strong>Dev Diagnostics Captured (${diagTotal} events)</strong> — Upgrade to StepCast Pro ($29 Lifetime) to include full Console &amp; API traces in exports.</span>
          <a href="https://www.creem.io/product/prod_4yBJP9nwticGY76AgEbrUd" target="_blank" rel="noopener" style="color:#DF4618;font-weight:800;text-decoration:none;">Unlock Pro →</a>
        </div>`;
  const viralFooter = isPro
    ? ""
    : `<div id="vfoot" style="margin-top:18px;padding:12px 16px;border-radius:3px;background:#E1E0D8;border:1px solid #141413;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <span id="vfootTxt" style="font-size:13px;color:#141413;"><strong>Captured locally with StepCast</strong> — Auto-zoom interactive SOP &amp; bug-repro recorder.</span>
        <a id="vfootCta" href="https://stepcast.meloza.app/web-studio.html?utm_source=viral_guide" target="_blank" rel="noopener" style="background:#141413;color:#F7F6F2;padding:7px 13px;border-radius:3px;font-weight:700;font-size:12.5px;text-decoration:none;box-shadow:inset 3px 0 0 #DF4618;">Get StepCast Free →</a>
      </div>`;

  const isDarkInit = (guide.playerTheme || "light") === "dark";
  return `<!DOCTYPE html>
<html lang="en" data-theme="${isDarkInit ? "dark" : "light"}"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${safeTitle} — Interactive StepCast Guide</title>
<style>
  :root{--bg:#EAE9E3;--card:#F7F6F2;--ink:#141413;--muted:#52514B;--btn-bg:#F7F6F2;--btn-hov:#E1E0D8;--accent:${brand.accent}}
  html[data-theme="dark"]{--bg:#111110;--card:#1A1A18;--ink:#F7F6F2;--muted:#A8A69E;--btn-bg:#242421;--btn-hov:#30302C}
  body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:var(--bg);color:var(--ink);margin:0;padding:28px 16px;transition:background .2s,color .2s}
  .wrap{max-width:880px;margin:0 auto}
  .card{background:var(--card);border:1px solid var(--ink);border-radius:4px;padding:22px}
  .top-row{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:8px}
  .prog{width:100%;height:4px;background:rgba(128,128,120,.25);border-radius:2px;overflow:hidden;margin:10px 0 12px}
  .prog-fill{height:100%;background:var(--accent);transition:width .35s ease}
  .vp{width:100%;aspect-ratio:16/10;overflow:hidden;border-radius:3px;border:1px solid var(--ink);position:relative;background:#1C1C1A;margin:12px 0}
  .zl{width:100%;height:100%;position:relative;transition:transform .5s cubic-bezier(.22,1,.36,1)}
  .zl img{width:100%;height:100%;object-fit:contain;display:block}
  .dot{position:absolute;width:34px;height:34px;border-radius:50%;border:2.5px solid var(--accent);background:rgba(223,70,24,.24);transform:translate(-50%,-50%);cursor:pointer;box-shadow:0 0 0 2px rgba(255,255,255,.75)}
  .cb{position:absolute;max-width:250px;padding:6px 10px;border-radius:3px;background:rgba(20,20,19,.95);color:#F7F6F2;border-left:4px solid var(--accent);font-size:12px;font-weight:700;box-shadow:0 8px 20px rgba(0,0,0,.35);display:none}
  .cb.warn{background:rgba(153,27,27,.95)}
  .cb.ok{background:rgba(20,83,45,.95);border-left-color:#34D399}
  .sub-bar{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);max-width:88%;padding:6px 14px;border-radius:3px;background:rgba(20,20,19,.92);color:#F7F6F2;border-left:3px solid var(--accent);font-size:12.5px;font-weight:600;text-align:center;display:none;box-shadow:0 6px 18px rgba(0,0,0,.35)}
  .blur{position:absolute;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);background:rgba(20,20,19,.62);border:1px dashed var(--accent);border-radius:2px}
  .btn,.lang-sel{background:var(--btn-bg);color:var(--ink);border:1px solid var(--ink);padding:7px 11px;border-radius:3px;cursor:pointer;font-weight:700;font-size:12.5px}
  .btn:hover,.lang-sel:hover{background:var(--btn-hov)}
  .btn.pri{background:#141413;color:#F7F6F2;box-shadow:inset 3px 0 0 var(--accent)}
</style></head><body><div class="wrap"><div class="card">
  ${customHeader}
  <div class="top-row">
    <div>
      <h1 style="margin:0 0 4px;font-size:21px;letter-spacing:-0.02em">${safeTitle}</h1>
      <div id="cap" style="color:var(--accent);font-weight:700;font-size:14.5px"></div>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
      <select class="lang-sel" id="langSel" aria-label="Player language" onchange="setLang(this.value)">
        <option value="en">EN</option>
        <option value="zh">中文</option>
        <option value="ja">日本語</option>
        <option value="es">ES</option>
      </select>
      <button class="btn" id="btnVoice" onclick="toggleVoice()">🔊 Voice: OFF</button>
      <button class="btn" id="btnAuto" onclick="togglePlay()">▶ Auto-Play</button>
      <button class="btn" id="btnTheme" onclick="toggleTheme()">Theme: ${isDarkInit ? "Dark" : "Light"}</button>
    </div>
  </div>
  <div class="prog"><div class="prog-fill" id="pf"></div></div>
  <div class="vp"><div class="zl" id="zl"><img id="im"/><div id="bl"></div><div class="dot" id="dt" title="Click for next step" onclick="go(1)"></div><div class="cb" id="cb"></div></div><div class="sub-bar" id="sb"></div></div>
  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
    <button class="btn" id="btnPrev" onclick="go(-1)">← Previous</button>
    <span id="pg" style="font-size:13px;color:var(--muted);font-weight:700"></span>
    <button class="btn pri" id="btnNext" onclick="go(1)">Next Step →</button>
  </div>
  ${diagHtml}
  ${viralFooter}
</div></div>
<script>
const G=${payload};
const L={
  en:{step:'Step',of:'of',prev:'← Previous',next:'Next Step →',play:'▶ Auto-Play',stop:'■ Stop',voice:'🔊 Voice',on:'ON',off:'OFF',bcp:'en-US',theme:'Theme',light:'Light',dark:'Dark',foot:'Captured locally with StepCast — Auto-zoom interactive SOP & bug-repro recorder.',cta:'Get StepCast Free →'},
  zh:{step:'步骤',of:'/',prev:'← 上一步',next:'下一步 →',play:'▶ 自动播放',stop:'■ 停止',voice:'🔊 朗读',on:'开',off:'关',bcp:'zh-CN',theme:'主题',light:'浅色',dark:'深色',foot:'由 StepCast 本地自动录制 — 15秒生成推镜交互 SOP 与 Bug 复现指南。',cta:'免费体验 StepCast →'},
  ja:{step:'手順',of:'/',prev:'← 前へ',next:'次へ →',play:'▶ 自動再生',stop:'■ 停止',voice:'🔊 音声',on:'ON',off:'OFF',bcp:'ja-JP',theme:'テーマ',light:'ライト',dark:'ダーク',foot:'StepCastでローカル自動記録 — 15秒でズーム付き対話型手順書を作成。',cta:'StepCastを無料で使う →'},
  es:{step:'Paso',of:'de',prev:'← Anterior',next:'Siguiente →',play:'▶ Reproducir',stop:'■ Detener',voice:'🔊 Voz',on:'ON',off:'OFF',bcp:'es-ES',theme:'Tema',light:'Claro',dark:'Oscuro',foot:'Capturado localmente con StepCast — Guías interactivas con zoom en 15s.',cta:'Probar StepCast Gratis →'}
};
let i=0,tm=null,lang='en',voiceOn=false;
try{const bl=(navigator.language||'en').slice(0,2).toLowerCase();if(L[bl])lang=bl;}catch(_){}
function tr(){return L[lang]||L.en;}
function speakStep(s){
  if(!voiceOn||!('speechSynthesis' in window)||!s)return;
  try{
    window.speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance((s.subtitleText&&s.subtitleText.trim())||s.actionTitle||'');
    u.lang=tr().bcp;u.rate=1.02;
    window.speechSynthesis.speak(u);
  }catch(_){}
}
function syncChrome(){
  const t=tr(),isD=document.documentElement.getAttribute('data-theme')==='dark';
  document.getElementById('btnPrev').textContent=t.prev;
  document.getElementById('btnNext').textContent=t.next;
  document.getElementById('btnAuto').textContent=tm?t.stop:t.play;
  const bv=document.getElementById('btnVoice');if(bv)bv.textContent=t.voice+': '+(voiceOn?t.on:t.off);
  document.getElementById('btnTheme').textContent=t.theme+': '+(isD?t.dark:t.light);
  const sel=document.getElementById('langSel');if(sel)sel.value=lang;
  const ft=document.getElementById('vfootTxt');if(ft)ft.textContent=t.foot;
  const fc=document.getElementById('vfootCta');if(fc)fc.textContent=t.cta;
}
function toggleVoice(){
  voiceOn=!voiceOn;
  if(!voiceOn&&('speechSynthesis' in window)){try{window.speechSynthesis.cancel();}catch(_){}}
  syncChrome();
  if(voiceOn&&G.steps&&G.steps[i])speakStep(G.steps[i]);
}
function setLang(v){lang=L[v]?v:'en';syncChrome();show();}
function show(){
  if(!G.steps||!G.steps.length)return;
  const s=G.steps[i],t=tr();
  document.getElementById('cap').textContent=t.step+' '+(i+1)+' '+t.of+' '+G.steps.length+': '+s.actionTitle;
  document.getElementById('im').src=s.screenshot||'';
  const cx=(s.clickXRatio||0.5)*100,cy=(s.clickYRatio||0.5)*100;
  const dt=document.getElementById('dt');dt.style.left=cx+'%';dt.style.top=cy+'%';
  const cb=document.getElementById('cb');
  if(s.calloutText&&s.calloutText.trim()){
    cb.style.display='block';cb.textContent=s.calloutText;
    cb.className='cb'+(s.calloutTone==='warn'?' warn':s.calloutTone==='ok'?' ok':'');
    cb.style.left=(cx>62?Math.max(6,cx-30):Math.min(68,cx+5))+'%';
    cb.style.top=(cy>72?Math.max(8,cy-16):Math.min(78,cy+6))+'%';
  }else{cb.style.display='none';}
  const sb=document.getElementById('sb');
  if(sb){if(s.subtitleText&&s.subtitleText.trim()){sb.style.display='block';sb.textContent=s.subtitleText;}else{sb.style.display='none';}}
  const zl=document.getElementById('zl');zl.style.transformOrigin=cx+'% '+cy+'%';zl.style.transform='scale('+(s.zoom||1.75)+')';
  document.getElementById('bl').innerHTML=(s.blurRects||[]).map(function(r){return '<div class="blur" style="left:'+(r.x*100)+'%;top:'+(r.y*100)+'%;width:'+(r.w*100)+'%;height:'+(r.h*100)+'%"></div>';}).join('');
  document.getElementById('pg').textContent=(i+1)+' / '+G.steps.length;
  document.getElementById('pf').style.width=(((i+1)/G.steps.length)*100)+'%';
  speakStep(s);
}
function go(d){if(!G.steps||!G.steps.length)return;i=(i+d+G.steps.length)%G.steps.length;show();}
function toggleTheme(){const h=document.documentElement;const n=h.getAttribute('data-theme')==='dark'?'light':'dark';h.setAttribute('data-theme',n);syncChrome();}
function togglePlay(){if(tm){clearInterval(tm);tm=null;syncChrome();return;}tm=setInterval(function(){go(1);},1800);syncChrome();}
window.addEventListener('keydown',function(e){if(e.key==='ArrowRight'||e.key===' ')go(1);if(e.key==='ArrowLeft')go(-1);});
syncChrome();show();
</script></body></html>`;
}

/* ---------- Browser Fallback Screen Capture (Web Studio) ---------- */
async function captureViaBrowserDisplayMedia() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    showToast("Use the macOS/Windows desktop app or click '+ Import Image' to add screenshots.");
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    const video = document.createElement("video");
    video.srcObject = stream;
    await video.play();
    await new Promise((r) => setTimeout(r, 150));
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1600 / (video.videoWidth || 1600));
    canvas.width = Math.round((video.videoWidth || 1280) * scale);
    canvas.height = Math.round((video.videoHeight || 800) * scale);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    stream.getTracks().forEach((t) => t.stop());
    const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
    await window.stepcastAddCapturedStep(dataUrl, 0.5, 0.5, "Captured screen frame — click image to aim focus");
    showToast("Screen captured! Click on the image to place the red focus ring.");
  } catch (e) {
    if (e?.name !== "AbortError" && e?.name !== "NotAllowedError") {
      showToast("Screen capture canceled or unavailable.");
    }
  }
}

/* ---------- Image Import & Drag-Drop ---------- */
async function importImageFiles(fileList) {
  const files = [...(fileList || [])].filter((f) => f.type.startsWith("image/"));
  if (!files.length) return;
  for (const file of files) {
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 1920;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL("image/jpeg", 0.86));
        };
        img.onerror = () => resolve(reader.result);
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
    const cleanName = file.name.replace(/\.[^.]+$/, "");
    await window.stepcastAddCapturedStep(dataUrl, 0.5, 0.5, `Step: ${cleanName}`);
  }
  showToast(`Imported ${files.length} screenshot${files.length > 1 ? "s" : ""}`);
}

/* ---------- Click-to-Target & Drag-to-Redact on Viewport (v0.5.0) ---------- */
let redactStart = null;
let redactDraftEl = null;

document.getElementById("btn-mode-redact")?.addEventListener("click", (e) => {
  redactDrawMode = !redactDrawMode;
  e.currentTarget.classList.toggle("mode-active", redactDrawMode);
  e.currentTarget.textContent = redactDrawMode ? "✓ Drawing Redact" : "Draw Redact";
  const hint = document.getElementById("stage-hint");
  if (redactDrawMode) {
    zoomPreviewEnabled = false;
    document.getElementById("btn-toggle-zoom").textContent = "Preview: 1.0× Full";
    if (hint) hint.textContent = "Drag anywhere on screenshot to draw a custom privacy redaction box";
  } else {
    if (hint) hint.textContent = "Click anywhere on frame to move focus target";
  }
  renderStage();
});

document.getElementById("btn-clear-masks")?.addEventListener("click", async () => {
  if (!currentGuide || !currentGuide.steps.length) return;
  currentGuide.steps[activeStepIdx].blurRects = [];
  await persistVault();
  renderStage();
  showToast("Cleared privacy masks on this step");
});

const stageVp = document.getElementById("viewport");
stageVp.addEventListener("mousedown", (e) => {
  if (!redactDrawMode || !currentGuide || !currentGuide.steps.length) return;
  if (e.target.closest(".mask-del")) return;
  const rect = stageVp.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  redactStart = {
    x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
  };
  redactDraftEl = document.createElement("div");
  redactDraftEl.className = "redact-draft";
  stageVp.appendChild(redactDraftEl);
});

window.addEventListener("mousemove", (e) => {
  if (!redactStart || !redactDraftEl) return;
  const rect = stageVp.getBoundingClientRect();
  const curX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const curY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  const x = Math.min(redactStart.x, curX);
  const y = Math.min(redactStart.y, curY);
  const w = Math.abs(curX - redactStart.x);
  const h = Math.abs(curY - redactStart.y);
  redactDraftEl.style.left = `${x * 100}%`;
  redactDraftEl.style.top = `${y * 100}%`;
  redactDraftEl.style.width = `${w * 100}%`;
  redactDraftEl.style.height = `${h * 100}%`;
});

window.addEventListener("mouseup", async (e) => {
  if (!redactStart) return;
  const rect = stageVp.getBoundingClientRect();
  const curX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const curY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  const x = Math.min(redactStart.x, curX);
  const y = Math.min(redactStart.y, curY);
  const w = Math.abs(curX - redactStart.x);
  const h = Math.abs(curY - redactStart.y);
  redactStart = null;
  if (redactDraftEl) {
    redactDraftEl.remove();
    redactDraftEl = null;
  }
  if (w >= 0.02 && h >= 0.02 && currentGuide?.steps?.[activeStepIdx]) {
    const step = currentGuide.steps[activeStepIdx];
    if (!Array.isArray(step.blurRects)) step.blurRects = [];
    step.blurRects.push({
      x: Number(x.toFixed(4)),
      y: Number(y.toFixed(4)),
      w: Number(w.toFixed(4)),
      h: Number(h.toFixed(4)),
    });
    await persistVault();
    renderStage();
    setStatus(`Added custom privacy mask (${step.blurRects.length} total on this step)`);
  }
});

stageVp.addEventListener("click", async (e) => {
  if (redactDrawMode) return;
  if (e.target.closest(".mask-del")) return;
  if (!currentGuide || !currentGuide.steps.length) return;
  const vp = document.getElementById("viewport");
  const rect = vp.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const clickNormX = (e.clientX - rect.left) / rect.width;
  const clickNormY = (e.clientY - rect.top) / rect.height;

  const step = currentGuide.steps[activeStepIdx];
  const oldX = Number(step.clickXRatio) || 0.5;
  const oldY = Number(step.clickYRatio) || 0.5;
  const z = zoomPreviewEnabled ? Number(step.zoom) || 1.85 : 1;

  // Invert CSS scale around transform-origin (oldX, oldY)
  const newX = Math.max(0.03, Math.min(0.97, oldX + (clickNormX - oldX) / z));
  const newY = Math.max(0.03, Math.min(0.97, oldY + (clickNormY - oldY) / z));

  step.clickXRatio = Number(newX.toFixed(4));
  step.clickYRatio = Number(newY.toFixed(4));
  await persistVault();
  renderStage();
  setStatus(`Focus target moved to (${Math.round(newX * 100)}%, ${Math.round(newY * 100)}%)`);
});

/* Drag & Drop onto Viewport */
const vpEl = document.getElementById("viewport");
vpEl.addEventListener("dragover", (e) => {
  e.preventDefault();
  vpEl.classList.add("drag-over");
});
vpEl.addEventListener("dragleave", () => vpEl.classList.remove("drag-over"));
vpEl.addEventListener("drop", async (e) => {
  e.preventDefault();
  vpEl.classList.remove("drag-over");
  await importImageFiles(e.dataTransfer?.files);
});

/* ---------- UI Event Bindings ---------- */
document.getElementById("inp-search").addEventListener("input", (e) => renderSidebar(e.target.value));

document.getElementById("guide-title").addEventListener("input", async (e) => {
  if (!currentGuide) return;
  currentGuide.title = e.target.value;
  await persistVault();
  renderSidebar(document.getElementById("inp-search").value);
});

document.getElementById("guide-tags")?.addEventListener("input", async (e) => {
  if (!currentGuide) return;
  currentGuide.tags = e.target.value
    .split(",")
    .map((s) => s.trim().toLowerCase().replace(/^#/, ""))
    .filter(Boolean);
  await persistVault();
  renderSidebar(document.getElementById("inp-search").value);
});

/* Vault JSON Backup & Import */
document.getElementById("btn-backup-vault")?.addEventListener("click", async () => {
  const jsonText = JSON.stringify({ exportedAt: new Date().toISOString(), version: "0.2.0", vault }, null, 2);
  const filename = `stepcast-vault-${new Date().toISOString().slice(0, 10)}.json`;
  if (NativeBridge.isNative()) {
    const b64 = btoa(unescape(encodeURIComponent(jsonText)));
    const res = await NativeBridge.invoke("export.saveBinary", { filename, base64: b64, title: "Backup SOP Vault (JSON)" });
    if (res?.ok) showToast(`Vault backed up (${vault.length} guides)`);
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([jsonText], { type: "application/json" }));
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast(`Backed up ${vault.length} SOP guides`);
});

document.getElementById("btn-import-vault")?.addEventListener("click", () => {
  document.getElementById("inp-vault-file")?.click();
});

document.getElementById("inp-vault-file")?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const incoming = Array.isArray(parsed) ? parsed : Array.isArray(parsed.vault) ? parsed.vault : [];
    const existingIds = new Set(vault.map((g) => g.id));
    let added = 0;
    for (const g of incoming) {
      if (g && g.id && !existingIds.has(g.id)) {
        vault.unshift(g);
        existingIds.add(g.id);
        added++;
      }
    }
    if (added > 0) {
      currentGuide = vault[0];
      activeStepIdx = 0;
      await persistVault();
      renderSidebar(document.getElementById("inp-search").value);
      renderStage();
      showToast(`Imported ${added} SOP guide${added > 1 ? "s" : ""}`);
    } else {
      showToast("No new guides found in backup file.");
    }
  } catch (_) {
    showToast("Invalid StepCast JSON backup file.");
  }
});

document.getElementById("inp-step-title").addEventListener("input", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) return;
  currentGuide.steps[activeStepIdx].actionTitle = e.target.value;
  await persistVault();
  renderStage();
});

document.getElementById("inp-callout")?.addEventListener("input", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) return;
  currentGuide.steps[activeStepIdx].calloutText = e.target.value;
  await persistVault();
  renderStage();
});

document.getElementById("inp-subtitle")?.addEventListener("input", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) return;
  currentGuide.steps[activeStepIdx].subtitleText = e.target.value;
  await persistVault();
  renderStage();
});

document.getElementById("sel-callout-tone")?.addEventListener("change", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) return;
  currentGuide.steps[activeStepIdx].calloutTone = e.target.value;
  await persistVault();
  renderStage();
});

document.getElementById("sel-player-theme")?.addEventListener("change", async (e) => {
  if (!currentGuide) return;
  currentGuide.playerTheme = e.target.value;
  await persistVault();
  showToast(`Export player theme set to ${e.target.value === "dark" ? "Studio Optical Dark" : "Braun Warm Light"}`);
});

document.getElementById("inp-zoom").addEventListener("input", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) return;
  currentGuide.steps[activeStepIdx].zoom = parseFloat(e.target.value);
  await persistVault();
  renderStage();
});

document.getElementById("btn-center-focus").addEventListener("click", async () => {
  if (!currentGuide || !currentGuide.steps.length) return;
  currentGuide.steps[activeStepIdx].clickXRatio = 0.5;
  currentGuide.steps[activeStepIdx].clickYRatio = 0.5;
  await persistVault();
  renderStage();
});

document.getElementById("chk-blur").addEventListener("change", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) return;
  currentGuide.steps[activeStepIdx].blurRects = e.target.checked
    ? [{ x: 0.30, y: 0.25, w: 0.38, h: 0.11 }]
    : [];
  await persistVault();
  renderStage();
});

document.getElementById("btn-toggle-zoom").addEventListener("click", (e) => {
  zoomPreviewEnabled = !zoomPreviewEnabled;
  e.target.textContent = zoomPreviewEnabled ? "Preview: Zoomed" : "Preview: 1.0× Full";
  renderStage();
});

document.getElementById("btn-play").addEventListener("click", (e) => {
  if (!currentGuide || currentGuide.steps.length < 2) return;
  if (playTimer) {
    stopPlayback();
    return;
  }
  zoomPreviewEnabled = true;
  document.getElementById("btn-toggle-zoom").textContent = "Preview: Zoomed";
  e.target.textContent = "■ Stop";
  playTimer = setInterval(() => {
    if (!currentGuide || !currentGuide.steps.length) {
      stopPlayback();
      return;
    }
    activeStepIdx = (activeStepIdx + 1) % currentGuide.steps.length;
    renderStage();
  }, 1800);
});

document.getElementById("btn-prev").addEventListener("click", () => {
  if (!currentGuide || !currentGuide.steps.length) return;
  stopPlayback();
  activeStepIdx = (activeStepIdx - 1 + currentGuide.steps.length) % currentGuide.steps.length;
  renderStage();
});

document.getElementById("btn-next").addEventListener("click", () => {
  if (!currentGuide || !currentGuide.steps.length) return;
  stopPlayback();
  activeStepIdx = (activeStepIdx + 1) % currentGuide.steps.length;
  renderStage();
});

document.getElementById("btn-move-left").addEventListener("click", async () => {
  if (!currentGuide || activeStepIdx <= 0) return;
  const arr = currentGuide.steps;
  [arr[activeStepIdx - 1], arr[activeStepIdx]] = [arr[activeStepIdx], arr[activeStepIdx - 1]];
  activeStepIdx -= 1;
  await persistVault();
  renderStage();
});

document.getElementById("btn-move-right").addEventListener("click", async () => {
  if (!currentGuide || activeStepIdx >= currentGuide.steps.length - 1) return;
  const arr = currentGuide.steps;
  [arr[activeStepIdx + 1], arr[activeStepIdx]] = [arr[activeStepIdx], arr[activeStepIdx + 1]];
  activeStepIdx += 1;
  await persistVault();
  renderStage();
});

document.getElementById("btn-del-step").addEventListener("click", async () => {
  if (!currentGuide || !currentGuide.steps.length) return;
  currentGuide.steps.splice(activeStepIdx, 1);
  if (activeStepIdx >= currentGuide.steps.length) activeStepIdx = Math.max(0, currentGuide.steps.length - 1);
  await persistVault();
  renderSidebar(document.getElementById("inp-search").value);
  renderStage();
  showToast("Step deleted");
});

document.getElementById("btn-new-guide").addEventListener("click", async () => {
  const newId = await window.stepcastCreateNewGuide("New SOP Guide (" + new Date().toLocaleTimeString() + ")");
  if (!newId) return;
  renderStage();
  showToast("Created new empty SOP guide");
});

document.getElementById("btn-templates")?.addEventListener("click", openTemplatesModal);
document.getElementById("btn-close-tpl-modal")?.addEventListener("click", closeTemplatesModal);
document.getElementById("tpl-modal-backdrop")?.addEventListener("click", (e) => {
  if (e.target.id === "tpl-modal-backdrop") closeTemplatesModal();
});

document.getElementById("btn-demo").addEventListener("click", async () => {
  const g = createSampleGuide();
  vault.unshift(g);
  currentGuide = g;
  activeStepIdx = 0;
  await persistVault();
  renderSidebar();
  renderStage();
});

document.getElementById("btn-import-img").addEventListener("click", () => {
  document.getElementById("inp-file").click();
});
document.getElementById("inp-file").addEventListener("change", async (e) => {
  await importImageFiles(e.target.files);
  e.target.value = "";
});

/* Native Capture & Auto-Recording Buttons */
document.getElementById("btn-capture-step").addEventListener("click", async () => {
  if (NativeBridge.isNative()) {
    setStatus("Capturing screen in 0.3s...");
    const res = await NativeBridge.invoke("capture.singleStep");
    if (res && !res.ok) {
      setStatus(res.error || "Capture failed");
      if (res.needsScreenPermission) {
        showToast("macOS Screen Recording permission required.", "Open Settings", () => {
          NativeBridge.invoke("permissions.openSettings", { pane: "screen" });
        });
      } else {
        showToast(res.error || "Screen capture failed");
      }
      refreshPermissions();
    }
  } else {
    await captureViaBrowserDisplayMedia();
  }
});

document.getElementById("btn-record").addEventListener("click", async () => {
  if (NativeBridge.isNative()) {
    if (!isRecording) {
      const res = await NativeBridge.invoke("capture.startRecording");
      if (res && !res.ok) {
        if (res.needsScreenPermission) {
          showToast("Grant Screen Recording permission first, then reopen StepCast.", "Open Settings", () => {
            NativeBridge.invoke("permissions.openSettings", { pane: "screen" });
          });
        } else {
          showToast(res.error || "Unable to start recording");
        }
        refreshPermissions();
      }
    } else {
      await NativeBridge.invoke("capture.stopRecording");
    }
  } else {
    await captureViaBrowserDisplayMedia();
  }
});

document.getElementById("perm-screen")?.addEventListener("click", async () => {
  await NativeBridge.invoke("permissions.requestScreen");
  refreshPermissions();
});
document.getElementById("perm-ax")?.addEventListener("click", async () => {
  await NativeBridge.invoke("permissions.openSettings", { pane: "accessibility" });
  refreshPermissions();
});

/* Export Poster PNG (High-Res Steps + Optical Zoom Loupe — Pro) */
document.getElementById("btn-export-png")?.addEventListener("click", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) {
    showToast("Add at least 1 step before exporting a poster.");
    return;
  }
  if (!isProActive()) {
    openProModal(
      "Unlock 1280px High-Res Poster PNG Export",
      "Export numbered multi-step SOP posters with automatic 2.0× optical zoom loupes and zero StepCast watermark — pay once ($29 Lifetime) or $9/mo."
    );
    return;
  }
  const btn = e.currentTarget;
  const oldLabel = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Rendering PNG...";
  try {
    const dataUrl = await renderPosterPngDataUrl(currentGuide, Boolean(proLicense?.active));
    const slug =
      (currentGuide.title || "stepcast-poster")
        .toLowerCase()
        .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
        .replace(/^-|-$/g, "") || "stepcast-poster";
    const filename = `${slug}-poster.png`;

    if (NativeBridge.isNative()) {
      const b64 = dataUrl.split(",")[1] || "";
      const res = await NativeBridge.invoke("export.saveBinary", {
        filename,
        base64: b64,
        title: "Export High-Res StepCast Poster PNG",
      });
      if (res?.ok && res.path) {
        setStatus(`Exported Poster PNG → ${res.path}`);
        showToast("High-res poster PNG exported!", "Open Image", () => {
          NativeBridge.invoke("openFile", { path: res.path });
        });
      }
    } else {
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(`Downloaded ${filename}`);
    }
  } finally {
    btn.disabled = false;
    btn.textContent = oldLabel;
  }
});

/* Export Printable PDF (Pro) */
document.getElementById("btn-export-pdf")?.addEventListener("click", async () => {
  if (!currentGuide || !currentGuide.steps.length) {
    showToast("Add at least 1 step before exporting PDF.");
    return;
  }
  if (!isProActive()) {
    openProModal(
      "Unlock Vector PDF Guide Export",
      "Generate clean print-ready and client-deliverable PDF playbooks with your own brand header — pay once ($29 Lifetime) or $9/mo."
    );
    return;
  }
  const slug =
    (currentGuide.title || "stepcast-guide")
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
      .replace(/^-|-$/g, "") || "stepcast-guide";
  const pdfHtml = buildPrintablePdfHtml(currentGuide, Boolean(proLicense?.active));

  if (NativeBridge.isNative()) {
    setStatus("Generating native PDF...");
    const res = await NativeBridge.invoke("export.savePdf", {
      filename: `${slug}.pdf`,
      html: pdfHtml,
    });
    if (res?.ok && res.path) {
      setStatus(`Exported PDF → ${res.path}`);
      showToast("PDF guide exported!", "Open PDF", () => {
        NativeBridge.invoke("openFile", { path: res.path });
      });
    } else if (res?.cancelled) {
      setStatus("PDF export canceled");
    } else {
      showToast(res?.error || "PDF export failed");
    }
    return;
  }

  const sheet = document.getElementById("print-sheet");
  if (sheet) {
    sheet.innerHTML = pdfHtml.replace(/^[\s\S]*<body[^>]*>/i, "").replace(/<\/body>[\s\S]*$/i, "");
    window.print();
  }
});

/* Export HTML */
document.getElementById("btn-export-html").addEventListener("click", async () => {
  if (!currentGuide || !currentGuide.steps.length) {
    showToast("Add at least 1 step before exporting.");
    return;
  }
  const html = buildStandaloneViralHtml(currentGuide, Boolean(proLicense?.active));
  const slug = (currentGuide.title || "stepcast-guide")
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-|-$/g, "") || "stepcast-guide";
  const filename = `${slug}.html`;

  if (NativeBridge.isNative()) {
    const res = await NativeBridge.invoke("export.saveHtml", { filename, html });
    if (res?.ok && res.path) {
      setStatus(`Exported HTML → ${res.path}`);
      showToast("Interactive HTML exported!", "Open in Browser", () => {
        NativeBridge.invoke("openFile", { path: res.path });
      });
    } else if (res?.cancelled) {
      setStatus("Export canceled");
    } else {
      showToast(res?.error || "Export failed");
    }
    return;
  }

  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast(`Downloaded ${filename}`);
});

/* Export Auto-Zoom Animated GIF (v0.5.0 — Pro) */
document.getElementById("btn-export-gif")?.addEventListener("click", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) {
    showToast("Add at least 1 step before exporting GIF.");
    return;
  }
  if (!isProActive()) {
    openProModal(
      "Unlock Auto-Zoom GIF89a Export",
      "Encode looping smooth-zoom GIF demos locally for GitHub PRs, Linear, Slack, and X — pay once ($29 Lifetime) or $9/mo."
    );
    return;
  }
  const btn = e.currentTarget;
  const oldLabel = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Encoding GIF...";
  setStatus("Encoding looping Auto-Zoom GIF locally (0 KB uploaded)...");
  try {
    const blob = await renderAutoZoomGifBlob(currentGuide, Boolean(proLicense?.active));
    const slug =
      (materializeGuideForExport(currentGuide).title || "stepcast-demo")
        .toLowerCase()
        .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
        .replace(/^-|-$/g, "") || "stepcast-demo";
    const filename = `${slug}.gif`;

    if (NativeBridge.isNative()) {
      const b64 = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || "").split(",")[1] || "");
        reader.readAsDataURL(blob);
      });
      const res = await NativeBridge.invoke("export.saveBinary", {
        filename,
        base64: b64,
        title: "Export Auto-Zoom StepCast GIF",
      });
      if (res?.ok && res.path) {
        setStatus(`Exported Auto-Zoom GIF → ${res.path}`);
        showToast("Auto-zoom GIF saved!", "Open GIF", () => {
          NativeBridge.invoke("openFile", { path: res.path });
        });
      }
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(`Downloaded ${filename} (${Math.round(blob.size / 1024)} KB)`);
    }
  } catch (err) {
    showToast("GIF export failed: " + (err?.message || String(err)));
  } finally {
    btn.disabled = false;
    btn.textContent = oldLabel;
  }
});

/* Export Auto-Zoom WebM Video (v0.3.0 — Pro) */
document.getElementById("btn-export-webm")?.addEventListener("click", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) {
    showToast("Add at least 1 step before exporting WebM video.");
    return;
  }
  if (!isProActive()) {
    openProModal(
      "Unlock 1280×800 Auto-Zoom WebM Video Export",
      "Render silky 30fps Ken-Burns auto-zoom walkthrough videos locally on your machine — pay once ($29 Lifetime) or $9/mo."
    );
    return;
  }
  const btn = e.currentTarget;
  const oldLabel = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Rendering WebM...";
  setStatus("Rendering smooth auto-zoom WebM video locally...");
  try {
    const blob = await renderAutoZoomWebMBlob(currentGuide, Boolean(proLicense?.active));
    const slug =
      (currentGuide.title || "stepcast-demo")
        .toLowerCase()
        .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
        .replace(/^-|-$/g, "") || "stepcast-demo";
    const filename = `${slug}.webm`;

    if (NativeBridge.isNative()) {
      const b64 = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || "").split(",")[1] || "");
        reader.readAsDataURL(blob);
      });
      const res = await NativeBridge.invoke("export.saveBinary", {
        filename,
        base64: b64,
        title: "Export Auto-Zoom StepCast WebM Video",
      });
      if (res?.ok && res.path) {
        setStatus(`Exported Auto-Zoom WebM → ${res.path}`);
        showToast("Auto-zoom WebM video saved!", "Open File", () => {
          NativeBridge.invoke("openFile", { path: res.path });
        });
      }
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(`Downloaded ${filename} (${Math.round(blob.size / 1024)} KB)`);
    }
  } catch (err) {
    showToast("WebM export failed: " + (err?.message || String(err)));
  } finally {
    btn.disabled = false;
    btn.textContent = oldLabel;
  }
});

/* Dev Diagnostics Quick Add / Clear */
document.getElementById("btn-add-diag")?.addEventListener("click", async () => {
  if (!currentGuide) return;
  const note = prompt("Enter console error or failed API note (e.g. POST /api/pay -> 500):", "POST /api/v1/checkout -> 500 Internal Server Error");
  if (!note || !note.trim()) return;
  if (!currentGuide.diagnostics) currentGuide.diagnostics = { consoleLogs: [], failedRequests: [] };
  currentGuide.diagnostics.consoleLogs.push({
    level: "error",
    message: note.trim(),
    at: new Date().toISOString().slice(11, 19),
  });
  await persistVault();
  renderDiagnosticsPanel();
  showToast("Added diagnostic note to bug repro");
});

document.getElementById("btn-clear-diag")?.addEventListener("click", async () => {
  if (!currentGuide) return;
  currentGuide.diagnostics = { consoleLogs: [], failedRequests: [] };
  (currentGuide.steps || []).forEach((s) => {
    if (s.diagnostics) {
      s.diagnostics.consoleLogs = [];
      s.diagnostics.failedRequests = [];
    }
  });
  await persistVault();
  renderDiagnosticsPanel();
  showToast("Cleared diagnostics");
});

/* Template Variable Quick Insert & White-Label Brand Kit Bindings (v0.4.0) */
document.getElementById("btn-insert-var")?.addEventListener("click", async () => {
  if (!currentGuide) return;
  if (currentGuide.steps && currentGuide.steps[activeStepIdx]) {
    const s = currentGuide.steps[activeStepIdx];
    if (!s.actionTitle.includes("{{company_name}}")) {
      s.actionTitle = `${s.actionTitle} for {{company_name}}`;
    }
  } else if (!currentGuide.title.includes("{{company_name}}")) {
    currentGuide.title = `${currentGuide.title} — {{company_name}}`;
  }
  if (!currentGuide.variables) currentGuide.variables = {};
  if (!currentGuide.variables.company_name) currentGuide.variables.company_name = "Acme Corp";
  await persistVault();
  renderStage();
  showToast("Inserted {{company_name}} variable — edit value on right to personalize!");
});

document.getElementById("inp-brand-name")?.addEventListener("input", async (e) => {
  brandKit.name = e.target.value;
  await StorageAdapter.save({ stepcast_brand_kit: brandKit });
  renderBrandKitUi();
});

document.getElementById("inp-brand-url")?.addEventListener("input", async (e) => {
  brandKit.url = e.target.value;
  await StorageAdapter.save({ stepcast_brand_kit: brandKit });
  renderBrandKitUi();
});

document.querySelectorAll(".swatch").forEach((sw) => {
  sw.addEventListener("click", async () => {
    brandKit.accent = sw.dataset.color || "#DF4618";
    await StorageAdapter.save({ stepcast_brand_kit: brandKit });
    renderBrandKitUi();
  });
});

function buildInteractiveMarkdownCard(rawGuide, isPro) {
  const resolvedGuide = materializeGuideForExport(rawGuide);
  const shareUrl = buildShareEmbedUrl(rawGuide, isPro, false);
  const lines = [
    `# ${resolvedGuide.title}`,
    "",
    `> **[▶ Open Interactive Auto-Zoom Walkthrough](${shareUrl})** (${resolvedGuide.steps.length} steps)`,
    "",
  ];
  if ((resolvedGuide.tags || []).length) {
    lines.push(`**Tags**: ${resolvedGuide.tags.map((t) => "`#" + t + "`").join(" ")}`, "");
  }
  lines.push("## Step-by-Step Guide", "");
  resolvedGuide.steps.forEach((s, idx) => {
    lines.push(`### Step ${idx + 1}: ${s.actionTitle}`);
    if (s.subtitleText && s.subtitleText.trim()) {
      lines.push(`> ${s.subtitleText.trim()}`);
    }
    if (s.calloutText && s.calloutText.trim()) {
      lines.push(`- **Note (${(s.calloutTone || "tip").toUpperCase()})**: ${s.calloutText.trim()}`);
    }
    lines.push(
      `- Focus Coordinates: \`(${Math.round((s.clickXRatio || 0.5) * 100)}%, ${Math.round((s.clickYRatio || 0.5) * 100)}%)\` at \`${(s.zoom || 1.75).toFixed(2)}x\` zoom`,
      ""
    );
  });
  const diag = getGuideDiagnostics(rawGuide);
  if (diag.failedRequests.length || diag.consoleLogs.length) {
    if (isPro) {
      lines.push("## Dev Diagnostics (Auto-Captured)", "");
      if (diag.failedRequests.length) {
        lines.push("| Status | Method | Endpoint | Duration |", "| :---: | :---: | :--- | :---: |");
        diag.failedRequests.forEach((r) => {
          lines.push(`| **${r.status || "ERR"}** | \`${r.method}\` | \`${r.url}\` | ${r.durationMs || 0}ms |`);
        });
        lines.push("");
      }
      if (diag.consoleLogs.length) {
        lines.push("```text");
        diag.consoleLogs.forEach((l) => lines.push(`[${l.at || "--:--:--"}] ${(l.level || "ERROR").toUpperCase()}: ${l.message}`));
        lines.push("```", "");
      }
    } else {
      lines.push(
        `> *${diag.failedRequests.length} failed API requests & ${diag.consoleLogs.length} console errors captured — upgrade to [StepCast Pro ($29 Lifetime)](https://www.creem.io/product/prod_4yBJP9nwticGY76AgEbrUd) to export full Dev Bug-Repro diagnostics.*`,
        ""
      );
    }
  }
  if (!isPro) {
    lines.push(
      "---",
      "*Captured locally with [StepCast](https://stepcast.meloza.app) — 1-Click Auto-Zoom SOP & Bug-Repro Recorder.*"
    );
  }
  return lines.join("\n");
}

window.__stepcastBuildMarkdown = () =>
  currentGuide && currentGuide.steps.length ? buildInteractiveMarkdownCard(currentGuide, isProActive()) : "";

/* Copy Markdown (GitHub Issue / README / Notion Interactive Card with Dev Diagnostics) */
document.getElementById("btn-export-md").addEventListener("click", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) {
    showToast("No steps to export yet.");
    return;
  }
  const ok = await copyTextReliable(buildInteractiveMarkdownCard(currentGuide, isProActive()));
  if (ok) {
    e.target.textContent = "✓ Issue MD Copied";
    setTimeout(() => (e.target.textContent = "Issue MD"), 1500);
    showToast("Interactive Markdown card copied to clipboard");
  } else {
    showToast("Clipboard write failed");
  }
});

/* Build Share / Embed URL (v0.8.0: materialized variables, callouts, theme & white-label brand) */
function buildShareEmbedUrl(rawGuide, isPro, embedMode) {
  const guide = materializeGuideForExport(rawGuide);
  const brand = getEffectiveExportBrand(isPro);
  const slim = {
    t: guide.title,
    p: Boolean(isPro),
    th: guide.playerTheme || "light",
    b: brand.custom ? brand.name : "",
    a: brand.accent || "#DF4618",
    s: guide.steps.map((x) => ({
      a: x.actionTitle,
      x: Number((x.clickXRatio || 0.5).toFixed(2)),
      y: Number((x.clickYRatio || 0.5).toFixed(2)),
      z: x.zoom || 1.75,
      c: x.calloutText || "",
      ct: x.calloutTone || "tip",
      sub: x.subtitleText || "",
    })),
  };
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(slim))));
  return `https://stepcast.meloza.app/view.html${embedMode ? "?embed=1" : ""}#g=${encoded}`;
}

function buildEmbedIframeSnippet(rawGuide, isPro) {
  const embedUrl = buildShareEmbedUrl(rawGuide, isPro, true);
  const safeTitle = escapeHtml(rawGuide?.title || "StepCast Interactive Guide");
  return `<iframe src="${embedUrl}" title="${safeTitle}" width="100%" height="580" style="border:1px solid #141413;border-radius:4px;background:#F7F6F2;" loading="lazy" allowfullscreen></iframe>`;
}

window.__stepcastBuildEmbedCode = () =>
  currentGuide && currentGuide.steps.length ? buildEmbedIframeSnippet(currentGuide, isProActive()) : "";

/* Copy Share Link */
document.getElementById("btn-share-link").addEventListener("click", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) {
    showToast("No steps to share yet.");
    return;
  }
  const shareUrl = buildShareEmbedUrl(currentGuide, isProActive(), false);
  const ok = await copyTextReliable(shareUrl);
  if (ok) {
    e.target.textContent = "✓ Share URL Copied";
    setTimeout(() => (e.target.textContent = "Share Link"), 1600);
    showToast("Share link copied to clipboard");
  } else {
    showToast("Clipboard write failed");
  }
});

/* Copy Embed <iframe> Snippet (v0.8.0) */
document.getElementById("btn-embed-code")?.addEventListener("click", async (e) => {
  if (!currentGuide || !currentGuide.steps.length) {
    showToast("No steps to embed yet.");
    return;
  }
  const snippet = buildEmbedIframeSnippet(currentGuide, isProActive());
  const ok = await copyTextReliable(snippet);
  if (ok) {
    e.target.textContent = "✓ Embed Copied";
    setTimeout(() => (e.target.textContent = "Embed </>"), 1600);
    showToast("Embed <iframe> code copied — paste into Notion, Docs, or Help Center");
  } else {
    showToast("Clipboard write failed");
  }
});

/* Pro License Activation (Creem Per-Customer License + Legacy SC1 Compatibility) */
document.getElementById("btn-activate").addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  const val = document.getElementById("inp-lic").value;
  const msg = document.getElementById("lic-msg");
  const oldTxt = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Verifying...";
  msg.style.color = "var(--muted)";
  msg.textContent = "Checking license key...";
  try {
    const check = await verifyProLicenseKey(val);
    if (!check.valid) {
      msg.style.color = "#B91C1C";
      msg.textContent = check.error || "Invalid activation key. Subscribe on Creem to receive your license key.";
      return;
    }
    proLicense = {
      active: true,
      mode: check.mode || "offline",
      key: check.key || undefined,
      instanceId: check.instanceId || undefined,
      plan: check.plan,
      expiresAt: check.expiresAt || null,
      activatedAt: check.activatedAt,
      lastValidatedAt: check.lastValidatedAt || check.activatedAt,
    };
    await StorageAdapter.save({ stepcast_pro_license: proLicense });
    updateLicenseUi();
    msg.style.color = "#1E7A45";
    msg.textContent = `StepCast Pro (${check.plan}) unlocked. Watermarks removed.`;
    showToast(`StepCast Pro (${check.plan}) activated!`);
  } finally {
    btn.disabled = false;
    btn.textContent = oldTxt;
  }
});

document.getElementById("lnk-subscribe")?.addEventListener("click", (e) => {
  if (NativeBridge.isNative()) {
    e.preventDefault();
    openExternalUrl(e.currentTarget.href);
  }
});

document.getElementById("lnk-lifetime")?.addEventListener("click", (e) => {
  if (NativeBridge.isNative()) {
    e.preventDefault();
    openExternalUrl(e.currentTarget.href);
  }
});

["modal-lnk-lifetime", "modal-lnk-monthly", "modal-lnk-annual"].forEach((id) => {
  document.getElementById(id)?.addEventListener("click", (e) => {
    if (NativeBridge.isNative()) {
      e.preventDefault();
      openExternalUrl(e.currentTarget.href);
    }
  });
});

document.getElementById("btn-close-pro-modal")?.addEventListener("click", closeProModal);
document.getElementById("pro-modal-backdrop")?.addEventListener("click", (e) => {
  if (e.target.id === "pro-modal-backdrop") closeProModal();
});

document.getElementById("modal-btn-activate")?.addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  const val = document.getElementById("modal-inp-lic")?.value || "";
  const msg = document.getElementById("modal-lic-msg");
  const oldTxt = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Checking...";
  try {
    const check = await verifyProLicenseKey(val);
    if (!check.valid) {
      if (msg) {
        msg.style.color = "#B91C1C";
        msg.textContent = check.error || "Invalid license key.";
      }
      return;
    }
    proLicense = {
      active: true,
      mode: check.mode || "offline",
      key: check.key || undefined,
      instanceId: check.instanceId || undefined,
      plan: check.plan,
      expiresAt: check.expiresAt || null,
      activatedAt: check.activatedAt,
      lastValidatedAt: check.lastValidatedAt || check.activatedAt,
    };
    await StorageAdapter.save({ stepcast_pro_license: proLicense });
    updateLicenseUi();
    closeProModal();
    showToast(`StepCast Pro (${check.plan}) unlocked! All exports & unlimited SOPs active.`);
  } finally {
    btn.disabled = false;
    btn.textContent = oldTxt;
  }
});

/* ---------- Native Hooks Called by macOS / Windows Host ---------- */
window.stepcastSetRecordingState = function (active, stepCount) {
  isRecording = Boolean(active);
  const btn = document.getElementById("btn-record");
  if (btn) {
    btn.classList.toggle("recording", isRecording);
    btn.textContent = isRecording ? `■ Stop Recording (${stepCount || 0})` : "● Start Click Recording";
  }
  setStatus(
    isRecording
      ? `Recording clicks live (${stepCount || 0} captured) — click anywhere outside StepCast`
      : "Recording stopped — review & export your SOP below"
  );
};

window.stepcastCreateNewGuide = async function (title) {
  if (!isProActive() && countUserGuides() >= FREE_MAX_GUIDES) {
    openProModal(
      `Free Limit Reached (${FREE_MAX_GUIDES} SOP Playbooks)`,
      `Starter Free includes up to ${FREE_MAX_GUIDES} saved SOP playbooks. Upgrade once ($29 Lifetime) or $9/mo for unlimited playbooks, unlimited steps, and all Pro exports.`
    );
    return null;
  }
  const g = {
    id: "sc_desk_" + Date.now().toString(36),
    title: title || "Desktop SOP (" + new Date().toLocaleTimeString() + ")",
    startedAt: new Date().toISOString(),
    steps: [],
  };
  vault.unshift(g);
  currentGuide = g;
  activeStepIdx = 0;
  await persistVault();
  renderSidebar(document.getElementById("inp-search").value);
  renderStage();
  return g.id;
};

window.stepcastAddCapturedStep = async function (dataUrl, cx, cy, label) {
  if (!currentGuide || currentGuide.id.startsWith("sc_sample_")) {
    const newId = await window.stepcastCreateNewGuide("Desktop SOP (" + new Date().toLocaleDateString() + ")");
    if (!newId) return 0;
  }
  if (!isProActive() && currentGuide.steps.length >= FREE_MAX_STEPS) {
    openProModal(
      `Free Limit Reached (${FREE_MAX_STEPS} Steps per SOP)`,
      `Starter Free supports up to ${FREE_MAX_STEPS} steps per guide. Upgrade once ($29 Lifetime) or $9/mo for unlimited steps and GIF/WebM/PNG/PDF exports.`
    );
    return currentGuide.steps.length;
  }
  const idx = currentGuide.steps.length + 1;
  currentGuide.steps.push({
    index: idx,
    actionTitle: label || `Step ${idx}: Click at (${Math.round(cx * 100)}%, ${Math.round(cy * 100)}%)`,
    clickXRatio: Math.max(0.03, Math.min(0.97, Number(cx) || 0.5)),
    clickYRatio: Math.max(0.03, Math.min(0.97, Number(cy) || 0.5)),
    zoom: 1.85,
    blurRects: [],
    screenshot: dataUrl,
  });
  activeStepIdx = currentGuide.steps.length - 1;
  await persistVault();
  renderSidebar(document.getElementById("inp-search").value);
  renderStage();
  setStatus(`Captured Step ${idx} (${Math.round(cx * 100)}%, ${Math.round(cy * 100)}%) — saved locally`);
  return currentGuide.steps.length;
};

window.stepcastTriggerExportHtml = function () {
  document.getElementById("btn-export-html")?.click();
};

window.stepcastTriggerExportPng = function () {
  document.getElementById("btn-export-png")?.click();
};

init();
