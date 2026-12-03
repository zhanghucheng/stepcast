#!/usr/bin/env python3
"""
Builds https://stepcast.meloza.app Flagship Client Hub, Viral Share Viewer (view.html),
Subscription Key Activation Portal (activate.html), Web Studio, and High-Intent Alternative Pages.
"""

import json
import shutil
from pathlib import Path
from datetime import date

ROOT = Path(__file__).parent
DOCS = ROOT / "docs"
SITE_URL = "https://stepcast.meloza.app"
INDEXNOW_KEY = "5b8d2e9a4c1f7e3b6d0a8c2e5f9b1d4a"
PRO_MONTHLY_URL = "https://www.creem.io/product/prod_7aJxnSBIOpraZokmy5pLmj"
PRO_ANNUAL_URL = "https://www.creem.io/product/prod_4Y7MW1neqOYemz5t0zA04G"
DMG_URL = "https://github.com/zhanghucheng/stepcast/releases/download/v0.1.0/StepCast-macOS-v0.1.0.dmg"
EXT_URL = "https://github.com/zhanghucheng/stepcast/releases/download/v0.1.0/StepCast-Browser-Extension-v0.1.0.zip"
COMMITMENT_HASH = "c91a885d39aee5d3a16a055cf792c47639141b0ae328f0a5bec628142d23f0b0"

CSS = """
:root {
  --bg: #070b14; --card: #101726; --card2: #162033; --border: #243451;
  --text: #f1f5f9; --muted: #94a3b8; --brand: #38bdf8; --accent: #34d399;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif; background: var(--bg); color: var(--text); line-height: 1.6; }
a { color: var(--brand); text-decoration: none; }
.wrap { max-width: 1100px; margin: 0 auto; padding: 24px 20px 72px; }
header { display: flex; justify-content: space-between; align-items: center; padding-bottom: 18px; margin-bottom: 34px; border-bottom: 1px solid var(--border); flex-wrap: wrap; gap: 14px; }
.logo { font-weight: 800; font-size: 1.3rem; color: var(--text); letter-spacing: -0.02em; }
.logo span { color: var(--brand); }
nav { display: flex; gap: 18px; font-size: 0.92rem; align-items: center; flex-wrap: wrap; }
nav a { color: var(--muted); }
nav a:hover { color: var(--text); }
.pill { display: inline-block; font-size: 0.78rem; font-weight: 700; padding: 4px 12px; border-radius: 999px; background: rgba(56,189,248,0.13); color: var(--brand); border: 1px solid rgba(56,189,248,0.35); margin-bottom: 14px; }
.hero { text-align: center; max-width: 840px; margin: 0 auto 32px; }
h1 { font-size: clamp(2rem, 4.2vw, 3.1rem); line-height: 1.15; letter-spacing: -0.03em; margin-bottom: 14px; }
.sub { color: var(--muted); font-size: 1.08rem; max-width: 700px; margin: 0 auto 24px; }
.dl-row { display: flex; justify-content: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
.btn { display: inline-flex; align-items: center; gap: 8px; padding: 13px 22px; border-radius: 11px; font-weight: 700; font-size: 0.96rem; border: 1px solid var(--border); background: var(--card2); color: var(--text); cursor: pointer; }
.btn.pri { background: var(--accent); color: #042419; border: none; }
.btn.sec { border-color: rgba(56,189,248,0.45); color: var(--brand); }
.demo-shell {
  background: linear-gradient(155deg, #121d33, #0c1322); border: 1px solid var(--border);
  border-radius: 18px; padding: 22px; max-width: 900px; margin: 0 auto 56px;
  box-shadow: 0 28px 70px rgba(0,0,0,0.55);
}
.demo-vp { width: 100%; aspect-ratio: 16/9.5; background: #060912; border-radius: 12px; border: 1px solid var(--border); overflow: hidden; position: relative; margin: 14px 0; }
.demo-zl { width: 100%; height: 100%; position: relative; transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1); }
.pulse { position: absolute; width: 38px; height: 38px; border-radius: 50%; border: 3px solid var(--brand); background: rgba(56,189,248,0.25); transform: translate(-50%, -50%); box-shadow: 0 0 0 10px rgba(56,189,248,0.14); }
.grid3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 18px; margin: 28px 0 52px; }
.card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 22px; }
.card.featured { border: 2px solid var(--accent); background: linear-gradient(160deg, #11243b, #0e2424); }
.card h3 { font-size: 1.15rem; margin-bottom: 8px; }
.card p, .card li { color: var(--muted); font-size: 0.93rem; }
.card ul { padding-left: 18px; margin: 12px 0 18px; display: flex; flex-direction: column; gap: 6px; }
.price-big { font-size: 2.1rem; font-weight: 800; margin: 8px 0; }
footer { margin-top: 64px; padding-top: 24px; border-top: 1px solid var(--border); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 14px; color: var(--muted); font-size: 0.85rem; }
"""


def nav() -> str:
    return f"""
    <header>
      <a class="logo" href="./index.html">⚡ Step<span>Cast</span></a>
      <nav>
        <a href="./index.html#demo">Live Interactive Demo</a>
        <a href="./web-studio.html">Web Studio</a>
        <a href="./scribehow-alternative.html">vs Scribe</a>
        <a href="./jam-dev-alternative.html">vs Jam.dev</a>
        <a href="./index.html#pricing">Pricing ($9/mo)</a>
        <a class="btn pri" style="padding:8px 14px;font-size:0.85rem;" href="{DMG_URL}">Download App</a>
      </nav>
    </header>
    """


def foot() -> str:
    return f"""
    <footer>
      <div>© {date.today().year} StepCast (stepcast.meloza.app) · Native Desktop &amp; Browser SOP Client</div>
      <div style="display:flex;gap:16px;flex-wrap:wrap;">
        <a href="./scribehow-alternative.html">Scribe Alternative</a>
        <a href="./jam-dev-alternative.html">Jam.dev Alternative</a>
        <a href="./terms.html">Terms</a>
        <a href="./privacy.html">Privacy</a>
        <a href="./refund.html">Refund Policy</a>
      </div>
    </footer>
    """


def build_index() -> str:
    ld = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "StepCast",
        "operatingSystem": "macOS, Chrome, Edge, Brave",
        "applicationCategory": "ProductivityApplication",
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
        "description": "Click through any workflow once to auto-generate interactive spotlight-zoomed SOP guides, bug repros, and privacy-redacted playbooks.",
    }
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>StepCast — 1-Click Auto-Zoom Interactive SOP &amp; Bug Replay Client</title>
  <meta name="description" content="Stop taking screenshots and drawing red arrows manually. Click through any workflow for 15 seconds — StepCast Desktop &amp; Browser Extension builds an interactive zoomed guide automatically." />
  <link rel="canonical" href="{SITE_URL}/" />
  <style>{CSS}</style>
  <script type="application/ld+json">{json.dumps(ld)}</script>
</head>
<body>
  <div class="wrap">
    {nav()}
    <section class="hero">
      <span class="pill">Native macOS Desktop App (.dmg) + Chrome / Edge Extension</span>
      <h1>Turn 15 Seconds of Clicking Into an Interactive Zoomed Guide.</h1>
      <p class="sub">Never manually crop screenshots, draw red arrows, or blur customer emails again. Record once — StepCast builds a searchable local SOP vault &amp; shareable interactive walkthrough automatically.</p>
      <div class="dl-row">
        <a class="btn pri" href="{DMG_URL}">⬇ Download for macOS (.dmg)</a>
        <a class="btn sec" href="{EXT_URL}">🧩 Get Browser Extension (.zip)</a>
        <a class="btn" href="./web-studio.html">Open Web Studio →</a>
      </div>
      <div style="font-size:0.82rem;color:var(--muted);">Free forever local SOP Vault · Local-first privacy redaction · Pro unlocks watermark-free unlimited shares</div>
    </section>

    <section class="demo-shell" id="demo">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div>
          <div style="font-size:0.76rem;color:var(--accent);font-weight:700;text-transform:uppercase;">Interactive Live Output Preview (Click Next Step)</div>
          <div id="d-title" style="font-weight:700;font-size:1.05rem;margin-top:2px;">Step 1 of 3: Click "Create API Token" in Security Settings</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn" style="padding:7px 13px;font-size:0.84rem;" onclick="stepDemo(-1)">← Prev</button>
          <button class="btn pri" style="padding:7px 14px;font-size:0.84rem;" onclick="stepDemo(1)">Next Step →</button>
        </div>
      </div>
      <div class="demo-vp">
        <div class="demo-zl" id="d-zl">
          <svg viewBox="0 0 960 570" style="width:100%;height:100%;display:block;">
            <rect width="960" height="570" fill="#0b1220"/>
            <rect x="34" y="28" width="892" height="514" rx="14" fill="#131d31" stroke="#283a5a"/>
            <rect x="34" y="28" width="210" height="514" rx="14" fill="#0f172a"/>
            <text x="60" y="72" fill="#38bdf8" font-family="sans-serif" font-weight="bold" font-size="18">Acme Cloud</text>
            <rect x="54" y="110" width="170" height="36" rx="8" fill="#1e293b"/>
            <text x="70" y="133" fill="#cbd5e1" font-family="sans-serif" font-size="13">Security &amp; Tokens</text>
            <rect x="280" y="74" width="600" height="130" rx="12" fill="#0b1220" stroke="#263552"/>
            <text x="308" y="112" fill="#94a3b8" font-family="sans-serif" font-size="13">Customer Account Email (Auto-Redacted Locally)</text>
            <rect x="308" y="126" width="260" height="28" rx="6" fill="#1e293b"/>
            <text x="320" y="145" fill="#64748b" font-family="monospace" font-size="13">██████████@company.com</text>
            <rect x="680" y="118" width="172" height="44" rx="10" fill="#10b981"/>
            <text x="766" y="145" text-anchor="middle" fill="#042419" font-family="sans-serif" font-weight="bold" font-size="14">Create API Token</text>
            <rect x="280" y="236" width="600" height="260" rx="12" fill="#0b1220" stroke="#263552"/>
            <text x="308" y="278" fill="#f1f5f9" font-family="sans-serif" font-weight="bold" font-size="16">Scoped Permissions</text>
            <rect x="308" y="305" width="240" height="42" rx="8" fill="#1d4ed8"/>
            <text x="428" y="331" text-anchor="middle" fill="#fff" font-family="sans-serif" font-weight="bold" font-size="13">Zone : DNS : Edit</text>
            <rect x="680" y="424" width="172" height="46" rx="10" fill="#38bdf8"/>
            <text x="766" y="452" text-anchor="middle" fill="#041e2e" font-family="sans-serif" font-weight="bold" font-size="14">Save &amp; Copy Key</text>
          </svg>
          <div class="pulse" id="d-pulse" style="left:79%;top:24%;"></div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.84rem;color:var(--muted);flex-wrap:wrap;gap:8px;">
        <span>Every guide you send carries interactive zoom + optional brand badge that brings referrals back automatically.</span>
        <span id="d-zoom-tag" style="color:var(--brand);font-weight:700;">Auto-Spotlight: 1.80x</span>
      </div>
    </section>

    <h2 style="text-align:center;font-size:1.85rem;margin-bottom:8px;">Built to Compound Your Team's Knowledge</h2>
    <p style="text-align:center;color:var(--muted);max-width:660px;margin:0 auto 24px;">Unlike disposable screenshot tools, every capture builds a searchable SOP vault on your machine.</p>
    <div class="grid3">
      <div class="card">
        <h3>1. 15-Second Capture</h3>
        <p>Click through any workflow once in Chrome, Edge, or Desktop Studio. StepCast detects target labels, coordinates, and viewport frames automatically.</p>
      </div>
      <div class="card">
        <h3>2. On-Device PII Shield</h3>
        <p>Password fields, API secrets, and customer emails are masked locally on your device before you export or share a link — zero cloud privacy leaks.</p>
      </div>
      <div class="card">
        <h3>3. Compounding SOP Vault</h3>
        <p>Search 100+ past onboarding guides, customer support replies, and bug reproductions in milliseconds. Export interactive HTML, Share URLs, or Markdown.</p>
      </div>
    </div>

    <h2 id="pricing" style="text-align:center;font-size:1.85rem;margin-bottom:8px;">Simple Client Subscription Pricing</h2>
    <p style="text-align:center;color:var(--muted);margin-bottom:26px;">Start free forever. Upgrade to Pro when you want clean custom branding and unlimited client shares.</p>
    <div class="grid3">
      <div class="card">
        <div style="font-size:0.78rem;color:var(--muted);font-weight:700;text-transform:uppercase;">Starter</div>
        <div class="price-big">$0 <span style="font-size:0.9rem;color:var(--muted);font-weight:400;">forever</span></div>
        <ul>
          <li>macOS Desktop App &amp; Browser Extension</li>
          <li>Local searchable SOP Vault</li>
          <li>Interactive HTML &amp; Share Link export (with <em>Made with StepCast</em> badge)</li>
        </ul>
        <a class="btn" style="width:100%;justify-content:center;" href="{DMG_URL}">Download Free</a>
      </div>

      <div class="card featured">
        <span class="pill" style="margin-bottom:6px;">★ BEST VALUE — SAVE 36%</span>
        <div style="font-size:0.78rem;color:var(--accent);font-weight:700;text-transform:uppercase;">StepCast Pro Annual</div>
        <div class="price-big">$5.75<span style="font-size:0.95rem;color:var(--muted);font-weight:400;"> / mo</span></div>
        <div style="font-size:0.82rem;color:var(--muted);margin-bottom:6px;">Billed $69 USD yearly · Cancel anytime</div>
        <ul>
          <li><strong>Remove all StepCast watermarks</strong></li>
          <li>Unlimited SOP Playbook Vault &amp; exports</li>
          <li>Automatic PII / API token blur masks</li>
          <li>Instant Pro Key for Desktop + Extension</li>
        </ul>
        <a class="btn pri" style="width:100%;justify-content:center;" href="{PRO_ANNUAL_URL}" rel="noopener">Subscribe Annual — $69/yr →</a>
      </div>

      <div class="card">
        <div style="font-size:0.78rem;color:var(--brand);font-weight:700;text-transform:uppercase;">StepCast Pro Monthly</div>
        <div class="price-big">$9 <span style="font-size:0.9rem;color:var(--muted);font-weight:400;">/ month</span></div>
        <div style="font-size:0.82rem;color:var(--muted);margin-bottom:6px;">Flexible monthly plan · Cancel anytime</div>
        <ul>
          <li>Remove all StepCast watermarks</li>
          <li>Unlimited SOP Vault &amp; Markdown/HTML exports</li>
          <li>Works across macOS App &amp; Browser Extension</li>
        </ul>
        <a class="btn sec" style="width:100%;justify-content:center;" href="{PRO_MONTHLY_URL}" rel="noopener">Subscribe Monthly — $9/mo →</a>
      </div>
    </div>

    {foot()}
  </div>

  <script>
    const STEPS = [
      {{ t: 'Step 1 of 3: Click "Create API Token" in Security Settings', x: 79.8, y: 24.5, z: 1.8 }},
      {{ t: 'Step 2 of 3: Select "Zone : DNS : Edit" least-privilege scope', x: 44.5, y: 57.2, z: 1.9 }},
      {{ t: 'Step 3 of 3: Click "Save & Copy Key" to finish setup', x: 79.8, y: 78.4, z: 1.85 }}
    ];
    let di = 0;
    function renderDemo() {{
      const s = STEPS[di];
      document.getElementById('d-title').textContent = s.t;
      const p = document.getElementById('d-pulse');
      p.style.left = s.x + '%'; p.style.top = s.y + '%';
      const zl = document.getElementById('d-zl');
      zl.style.transformOrigin = s.x + '% ' + s.y + '%';
      zl.style.transform = 'scale(' + s.z + ')';
      document.getElementById('d-zoom-tag').textContent = 'Auto-Spotlight: ' + s.z.toFixed(2) + 'x';
    }}
    function stepDemo(delta) {{ di = (di + delta + STEPS.length) % STEPS.length; renderDemo(); }}
    renderDemo();
    setInterval(() => stepDemo(1), 3600);
  </script>
</body>
</html>"""


def build_viral_viewer() -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Shared Interactive Walkthrough — StepCast</title>
  <style>{CSS}</style>
</head>
<body>
  <div class="wrap">
    {nav()}
    <div class="demo-shell" style="margin-bottom:28px;">
      <h1 id="v-title" style="font-size:1.55rem;margin-bottom:6px;">Interactive Step-by-Step Guide</h1>
      <div id="v-step" style="color:var(--brand);font-weight:700;margin-bottom:10px;"></div>
      <div class="demo-vp" style="display:flex;align-items:center;justify-content:center;">
        <div class="demo-zl" id="v-zl" style="background:radial-gradient(circle at center,#16243d,#090e1a);display:flex;align-items:center;justify-content:center;">
          <div id="v-card-label" style="padding:18px 26px;border-radius:12px;background:#111c30;border:1px solid #2b3f63;font-weight:700;font-size:1.1rem;"></div>
          <div class="pulse" id="v-pulse"></div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;">
        <button class="btn" onclick="mv(-1)">← Previous</button>
        <span id="v-idx" style="color:var(--muted);font-size:0.9rem;"></span>
        <button class="btn pri" onclick="mv(1)">Next Step →</button>
      </div>
      <div id="viral-cta" style="margin-top:20px;padding:14px 18px;border-radius:12px;background:rgba(52,211,153,0.1);border:1px solid rgba(52,211,153,0.35);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <span style="font-size:0.92rem;">⚡ <strong>Auto-captured in 12 seconds with StepCast</strong> — Create interactive SOPs without manual screenshots.</span>
        <a class="btn pri" style="padding:8px 15px;font-size:0.85rem;" href="./index.html?utm_source=share_viewer">Download StepCast Free →</a>
      </div>
    </div>
    {foot()}
  </div>
  <script>
    let data = {{ t: "Sample Interactive Guide", p: false, s: [{{ a: "Click Start Recording", x: 0.5, y: 0.5, z: 1.75 }}] }};
    try {{
      const h = new URLSearchParams(location.hash.slice(1)).get('g');
      if (h) data = JSON.parse(decodeURIComponent(escape(atob(h))));
    }} catch (e) {{}}
    if (data.p) document.getElementById('viral-cta').style.display = 'none';
    document.getElementById('v-title').textContent = data.t || 'Interactive Guide';
    let idx = 0;
    function draw() {{
      const st = data.s[idx] || data.s[0];
      document.getElementById('v-step').textContent = 'Step ' + (idx + 1) + ': ' + st.a;
      document.getElementById('v-card-label').textContent = st.a;
      document.getElementById('v-idx').textContent = (idx + 1) + ' of ' + data.s.length;
      const p = document.getElementById('v-pulse');
      p.style.left = ((st.x || 0.5) * 100) + '%';
      p.style.top = ((st.y || 0.5) * 100) + '%';
      const zl = document.getElementById('v-zl');
      zl.style.transformOrigin = ((st.x || 0.5) * 100) + '% ' + ((st.y || 0.5) * 100) + '%';
      zl.style.transform = 'scale(' + (st.z || 1.6) + ')';
    }}
    function mv(d) {{ idx = (idx + d + data.s.length) % data.s.length; draw(); }}
    draw();
  </script>
</body>
</html>"""


def build_activate() -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="referrer" content="no-referrer" />
  <title>Activate StepCast Pro Subscription</title>
  <style>{CSS}</style>
</head>
<body>
  <div class="wrap">
    {nav()}
    <div class="card featured" style="max-width:680px;margin:0 auto;">
      <span class="pill">StepCast Pro License Activation</span>
      <h1 style="font-size:1.75rem;margin-bottom:10px;">Your StepCast Pro Key</h1>
      <p id="act-desc">Verifying your subscription redirect...</p>
      <div id="key-box" style="display:none;margin:18px 0;padding:16px;border-radius:10px;background:#070b14;border:1px solid var(--accent);font-family:monospace;font-size:1.05rem;word-break:break-all;color:var(--accent);"></div>
      <button id="btn-copy-key" class="btn pri" style="display:none;">Copy Activation Key</button>
      <p style="margin-top:16px;font-size:0.86rem;">Paste this key into <strong>StepCast Desktop Studio</strong> or the <strong>StepCast Browser Extension</strong> (right panel → <em>Activate Key</em>) to unlock watermark-free exports across all your devices.</p>
    </div>
    {foot()}
  </div>
  <script>
    (async () => {{
      const EXPECTED = "{COMMITMENT_HASH}";
      const params = new URLSearchParams(location.search);
      const t = params.get('t') || '';
      const plan = (params.get('plan') || 'monthly').toUpperCase() === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY';
      window.history.replaceState(null, '', window.location.pathname);

      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('stepcast-v1:' + t));
      const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
      const desc = document.getElementById('act-desc');
      if (hex !== EXPECTED) {{
        desc.textContent = 'To receive an activation key, complete your subscription checkout on our Pricing section first.';
        return;
      }}
      const fullKey = `SC1-${{plan}}-${{t}}`;
      localStorage.setItem('stepcast_pro_license', JSON.stringify({{ active: true, plan, activatedAt: new Date().toISOString() }}));
      desc.textContent = `Subscription verified (${{plan}}). Copy your multi-device activation key below:`;
      const kb = document.getElementById('key-box');
      const btn = document.getElementById('btn-copy-key');
      kb.style.display = 'block';
      kb.textContent = fullKey;
      btn.style.display = 'inline-flex';
      btn.onclick = async () => {{
        await navigator.clipboard.writeText(fullKey);
        btn.textContent = '✓ Copied to Clipboard!';
      }};
    }})();
  </script>
</body>
</html>"""


def build_comp_page(slug: str, rival: str, rival_price: str, angle: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Best Local-First {rival} Alternative (2026) — StepCast</title>
  <meta name="description" content="Looking for a faster, privacy-first {rival} alternative without {rival_price} per-seat pricing? Compare {rival} vs StepCast Desktop &amp; Browser Extension." />
  <link rel="canonical" href="{SITE_URL}/{slug}.html" />
  <style>{CSS}</style>
</head>
<body>
  <div class="wrap">
    {nav()}
    <div class="card" style="max-width:860px;margin:0 auto;">
      <span class="pill">{rival} vs StepCast Comparison</span>
      <h1 style="font-size:2rem;margin-bottom:12px;">The Faster, Local-First {rival} Alternative</h1>
      <p style="margin-bottom:18px;">{angle}</p>
      <ul>
        <li><strong>Pricing</strong>: {rival} charges {rival_price} — StepCast starts at <strong>$0 Free</strong> and <strong>$9/mo ($5.75/mo annual)</strong> flat with no 5-seat minimum traps.</li>
        <li><strong>On-Device Privacy</strong>: StepCast masks sensitive inputs and stores your SOP Vault locally first, instead of uploading raw unredacted screens to third-party servers.</li>
        <li><strong>Native Desktop + Browser Extension</strong>: Includes both a native macOS `.dmg` Studio app and Chromium extension.</li>
      </ul>
      <div class="dl-row" style="justify-content:flex-start;margin-top:22px;">
        <a class="btn pri" href="{DMG_URL}">⬇ Download StepCast for macOS</a>
        <a class="btn sec" href="{EXT_URL}">🧩 Install Browser Extension</a>
      </div>
    </div>
    {foot()}
  </div>
</body>
</html>"""


def build_legal(title: str, body: str) -> str:
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>{title} — StepCast</title><style>{CSS}</style></head><body><div class="wrap">{nav()}<div class="card" style="max-width:820px;margin:0 auto;"><h1 style="font-size:1.8rem;margin-bottom:12px;">{title}</h1>{body}</div>{foot()}</div></body></html>"""


def main() -> None:
    DOCS.mkdir(parents=True, exist_ok=True)
    (DOCS / "index.html").write_text(build_index(), encoding="utf-8")
    (DOCS / "view.html").write_text(build_viral_viewer(), encoding="utf-8")
    (DOCS / "activate.html").write_text(build_activate(), encoding="utf-8")

    # Copy Web Studio directly so users can also run Studio online
    shutil.copy2(ROOT / "clients/browser-extension/studio.html", DOCS / "web-studio.html")
    shutil.copy2(ROOT / "clients/browser-extension/studio.js", DOCS / "studio.js")

    comps = [
        ("scribehow-alternative", "Scribe (Scribehow)", "$23–$29/seat/month", "Scribe locks basic screenshot redaction and desktop capture behind steep per-seat team plans. StepCast gives solo founders, ops leads, and support teams instant zoomed guides with local-first privacy."),
        ("jam-dev-alternative", "Jam.dev", "$14/seat/month", "Need visual click-by-click reproduction guides you can export as standalone interactive HTML files or Markdown without forcing recipients to create an account? StepCast works anywhere."),
        ("tango-alternative", "Tango.us", "$20/seat/month", "Replace rigid cloud-only walkthrough extensions with StepCast's fast local Playbook Vault and smooth spotlight zoom player."),
    ]
    for slug, rival, price, angle in comps:
        (DOCS / f"{slug}.html").write_text(build_comp_page(slug, rival, price, angle), encoding="utf-8")

    (DOCS / "terms.html").write_text(build_legal("Terms of Service", "<p>StepCast grants free and Pro subscribers a license to capture, store, and share interactive guides. Pro subscriptions renew monthly or annually via Creem and may be canceled anytime.</p>"), encoding="utf-8")
    (DOCS / "privacy.html").write_text(build_legal("Privacy Policy", "<p>StepCast is local-first: captured workflows live in your local browser/desktop vault until you explicitly export or share them. Subscription billing is handled by Creem as Merchant of Record.</p>"), encoding="utf-8")
    (DOCS / "refund.html").write_text(build_legal("Refund Policy", "<p>Not happy with StepCast Pro? Request a full refund within 14 days of your initial subscription charge by emailing support@meloza.app with your Creem order ID.</p>"), encoding="utf-8")

    (DOCS / "CNAME").write_text("stepcast.meloza.app\n", encoding="utf-8")
    (DOCS / ".nojekyll").write_text("", encoding="utf-8")
    (DOCS / f"{INDEXNOW_KEY}.txt").write_text(INDEXNOW_KEY, encoding="utf-8")
    (DOCS / "llms.txt").write_text(
        f"# StepCast\n> 1-Click Auto-Zoom Interactive SOP & Bug Replay Client (macOS App + Browser Extension)\n- Website: {SITE_URL}/\n- Web Studio: {SITE_URL}/web-studio.html\n- Scribe Alternative: {SITE_URL}/scribehow-alternative.html\n- Jam.dev Alternative: {SITE_URL}/jam-dev-alternative.html\n",
        encoding="utf-8",
    )

    indexed = [
        "index.html",
        "web-studio.html",
        "scribehow-alternative.html",
        "jam-dev-alternative.html",
        "tango-alternative.html",
        "terms.html",
        "privacy.html",
        "refund.html",
    ]
    urls = "\n".join(
        f"  <url><loc>{SITE_URL}/{'' if f == 'index.html' else f}</loc><lastmod>{date.today().isoformat()}</lastmod></url>"
        for f in indexed
    )
    (DOCS / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}\n</urlset>\n',
        encoding="utf-8",
    )
    (DOCS / "robots.txt").write_text(
        f"User-agent: *\nDisallow: /activate.html\nAllow: /\nSitemap: {SITE_URL}/sitemap.xml\n",
        encoding="utf-8",
    )
    print(f"Built {len(indexed)} indexed pages + view.html + activate.html into {DOCS}")


if __name__ == "__main__":
    main()
