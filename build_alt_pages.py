#!/usr/bin/env python3
"""
Idempotent generator for StepCast v0.9.0 Competitor Alternative Pages, llms.txt, robots.txt & sitemap.xml.
Preserves bespoke Dieter Rams docs/index.html, docs/web-studio.html, docs/view.html, docs/activate.html.
"""
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DOCS = ROOT / "docs"
SITE_URL = "https://stepcast.meloza.app"

MAC_DMG = "https://github.com/zhanghucheng/stepcast/releases/download/v0.9.0/StepCast-macOS-v0.9.0.dmg"
WIN_EXE = "https://github.com/zhanghucheng/stepcast/releases/download/v0.9.0/StepCast-Windows-Setup-v0.9.0.exe"
WIN_PORTABLE = "https://github.com/zhanghucheng/stepcast/releases/download/v0.9.0/StepCast-Windows-Portable-v0.9.0.zip"
CHROME_ZIP = "https://github.com/zhanghucheng/stepcast/releases/download/v0.9.0/StepCast-Browser-Extension-v0.9.0.zip"
FIREFOX_ZIP = "https://github.com/zhanghucheng/stepcast/releases/download/v0.9.0/StepCast-Firefox-Extension-v0.9.0.zip"
CREEM_LIFETIME = "https://www.creem.io/product/prod_4yBJP9nwticGY76AgEbrUd"
CREEM_MONTHLY = "https://www.creem.io/product/prod_7aJxnSBIOpraZokmy5pLmj"
CREEM_ANNUAL = "https://www.creem.io/product/prod_4Y7MW1neqOYemz5t0zA04G"

ANALYTICS = (
    '<script data-meloza-analytics="stepcast">(function(){try{if(location.protocol!==\'https:\'||'
    "navigator.webdriver||/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|curl|wget|python/i.test(navigator.userAgent||''))return;"
    "var s='stepcast',d=new Date(Date.now()+288e5).toISOString().slice(0,10).replace(/-/g,'_'),"
    "b='https://abacus.jasoncameron.dev/hit/meloza_analytics_9f4c2e8a/';"
    "fetch(b+'pv_'+s+'_'+d,{mode:'cors',keepalive:true}).catch(function(){});"
    "fetch(b+'tot_'+s,{mode:'cors',keepalive:true}).catch(function(){});"
    "var k='_mz_uv_'+s+'_'+d;if(!localStorage.getItem(k)){localStorage.setItem(k,'1');"
    "fetch(b+'uv_'+s+'_'+d,{mode:'cors',keepalive:true}).catch(function(){});}}catch(e){}})();</script>"
)

ALT_CSS = """
:root {
  --bg: #EAE9E3; --panel: #F7F6F2; --recess: #E1E0D8; --border: #BEBDB4;
  --ink: #141413; --muted: #4E4D48; --accent: #C9360C; --accent-h: #AE2D08; --ok: #1E7A45;
  --mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: var(--bg); color: var(--ink); line-height: 1.65; }
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
.wrap { max-width: 1080px; margin: 0 auto; padding: 24px 20px 72px; }
header { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; padding: 14px 18px; background: var(--panel); border: 1px solid var(--ink); margin-bottom: 28px; }
.logo { font-weight: 800; font-size: 1.22rem; color: var(--ink); letter-spacing: -0.02em; display: inline-flex; align-items: center; gap: 8px; }
.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--accent); display: inline-block; }
nav { display: flex; gap: 15px; flex-wrap: wrap; align-items: center; font-size: 0.9rem; font-weight: 600; }
nav a { color: var(--muted); }
nav a:hover { color: var(--ink); text-decoration: none; }
.pill { display: inline-block; font-family: var(--mono); font-size: 0.76rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; padding: 4px 10px; background: var(--panel); border: 1px solid var(--ink); margin-bottom: 12px; }
.hero { background: var(--panel); border: 1px solid var(--ink); padding: 32px 28px; margin-bottom: 24px; }
h1 { font-size: clamp(1.8rem, 3.6vw, 2.65rem); line-height: 1.14; letter-spacing: -0.025em; margin-bottom: 12px; }
.sub { color: var(--muted); font-size: 1.05rem; max-width: 820px; margin-bottom: 20px; }
.btn-row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.btn { display: inline-flex; align-items: center; gap: 7px; padding: 11px 18px; font-weight: 700; font-size: 0.92rem; border: 1px solid var(--ink); background: var(--panel); color: var(--ink); border-radius: 3px; cursor: pointer; }
.btn:hover { background: var(--recess); text-decoration: none; }
.btn.pri { background: var(--accent); color: #fff; border-color: var(--ink); }
.btn.pri:hover { background: var(--accent-h); }
.btn.dark { background: var(--ink); color: var(--panel); }
.section { background: var(--panel); border: 1px solid var(--border); padding: 26px; margin-bottom: 22px; }
.section h2 { font-size: 1.35rem; margin-bottom: 14px; letter-spacing: -0.015em; }
table { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
th, td { text-align: left; padding: 11px 12px; border-bottom: 1px solid var(--border); vertical-align: top; }
th { font-family: var(--mono); font-size: 0.8rem; text-transform: uppercase; background: var(--recess); }
.win { color: var(--ok); font-weight: 700; }
.grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 16px; margin-top: 14px; }
.tier { background: var(--bg); border: 1px solid var(--ink); padding: 20px; display: flex; flex-direction: column; justify-content: space-between; }
.tier.pro { background: #fff; border: 2px solid var(--accent); }
.price { font-size: 2rem; font-weight: 800; margin: 8px 0; }
.faq-item { border-top: 1px solid var(--border); padding: 14px 0; }
.faq-item h3 { font-size: 1rem; margin-bottom: 5px; }
.faq-item p { color: var(--muted); font-size: 0.93rem; }
.video-frame { width: 100%; border: 1px solid var(--ink); border-radius: 3px; background: #141413; display: block; margin-top: 12px; }
footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid var(--border); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; font-size: 0.85rem; color: var(--muted); }
"""

PAGES = [
    {
        "slug": "scribehow-alternative",
        "comp": "Scribe (Scribehow)",
        "comp_price": "$23–$29 / seat / month (5-seat Pro team minimum = $1,380+/yr)",
        "title": "Best Local-First Scribe (Scribehow) Alternative (2026) — StepCast v0.9.0",
        "h1": "Stop Paying $29/Seat/Month for Screenshot SOPs.",
        "desc": "Compare Scribe (Scribehow) vs StepCast v0.9.0: capture 15 seconds of clicks into 1.85x optical-zoomed interactive HTML, {{variable}} client templates, 1280px Poster PNGs, and native PDFs — local-first, $0 Free or $9/mo flat.",
        "pain": "Scribe locks desktop capture, custom branding, and screenshot redaction behind steep per-seat team plans while uploading raw unredacted screens to third-party servers. StepCast runs natively on macOS, Windows, Chrome, and Firefox with on-device PII masking.",
        "faqs": [
            ("Why switch from Scribehow to StepCast?", "Scribe Pro Team requires per-seat billing ($23–$29/seat/mo) and uploads raw screenshots before you redact them. StepCast masks sensitive fields on-device first, includes macOS + Windows desktop capture on the $0 Free tier, and costs $9/mo ($5.75/mo annual) flat for watermark-free exports."),
            ("Can recipients view StepCast guides without creating an account?", "Yes. StepCast exports standalone single-file interactive HTML players, 1280px Optical Loupe Poster PNGs, native vector PDFs, Markdown, and zero-login share links."),
        ],
    },
    {
        "slug": "jam-dev-alternative",
        "comp": "Jam.dev",
        "comp_price": "$14 / user / month cloud workspace lock-in",
        "title": "Best Local-First Jam.dev Alternative for Bug Repros & SOPs — StepCast",
        "h1": "Visual Click-by-Click Bug Repros Without Cloud Workspace Lock-In.",
        "desc": "Looking for a local-first Jam.dev alternative? StepCast captures exact click coordinates, 1.85x spotlight zoom, and redacted frames into standalone HTML, Poster PNG, or Markdown.",
        "pain": "Engineering and QA teams often cannot upload internal admin panels, staging tokens, or customer PII to external bug-reporting clouds. StepCast keeps your entire Playbook & Bug Vault on local disk (`vault.json`) and exports portable single-file repros.",
        "faqs": [
            ("How does StepCast compare to Jam.dev for bug reports?", "Instead of forcing developers to open an external cloud dashboard link, StepCast exports self-contained interactive zoom HTML files, 2.0x Loupe Poster PNGs you can paste directly into GitHub Issues/Linear/Slack, and Markdown steps."),
            ("Does StepCast work on Firefox as well as Chrome?", "Yes — StepCast v0.9.0 ships native installers for macOS (.dmg + Homebrew Cask), Windows (.exe / Portable .zip), Chromium (Chrome/Edge/Brave), and Firefox Gecko MV3."),
        ],
    },
    {
        "slug": "tango-alternative",
        "comp": "Tango.us",
        "comp_price": "$20 / Pro user / month (desktop capture paywalled)",
        "title": "Best Local-First Tango.us Alternative (macOS, Windows, Chrome, Firefox) — StepCast",
        "h1": "The Faster, Zero-Paywall Tango.us Alternative With Native Desktop Capture.",
        "desc": "Replace Tango.us's 15-workflow free cap and $20/seat paywalls with StepCast v0.9.0: unlimited local SOP Vault, {{variable}} client templates, native macOS & Windows desktop capture, and 1-click Poster PNG / PDF export.",
        "pain": "Tango caps free workspaces and paywalls desktop app capture behind $20+/user/month plans. StepCast gives you unlimited local Playbook Vault storage, tag filtering, and native desktop + browser capture starting at $0.",
        "faqs": [
            ("Is there a limit on how many SOPs I can store in StepCast Free?", "Zero limits. Your SOP Playbook Vault is stored locally on your machine with instant search, `#tag` filtering, and JSON backup/restore."),
            ("Can I export high-resolution step posters for Slack or docs?", "Yes — v0.2.0 includes 1-click 1280px Canvas Poster PNG export featuring numbered callouts and a 2.0x Optical Loupe inset on every click."),
        ],
    },
    {
        "slug": "screen-studio-alternative",
        "comp": "Screen Studio",
        "comp_price": "$229 one-time or $108/year (macOS video only, no Windows, no step-by-step SOPs)",
        "title": "Screen Studio Alternative for Interactive Auto-Zoom Guides (Mac + Windows) — StepCast",
        "h1": "Love Auto-Zoom Polish, Hate Editing MP4 Timelines? Meet StepCast.",
        "desc": "Looking for a cross-platform Screen Studio alternative for tutorials, docs, and onboarding? StepCast turns 15s of clicking into 1.85x auto-zoomed interactive guides, Poster PNGs & PDFs on Mac, Windows, Chrome & Firefox.",
        "pain": "Screen Studio makes gorgeous videos on macOS, but editing timelines, re-recording every UI change, and locking out Windows users slows product & support teams down. StepCast applies automatic 1.85x optical zoom to every click instantly — editable step-by-step in seconds.",
        "faqs": [
            ("How is StepCast different from Screen Studio?", "Screen Studio renders heavy MP4 video files on macOS only ($108–$229). StepCast runs on macOS, Windows, Chrome, and Firefox ($0 Free / $9/mo Pro), turning clicks into lightweight interactive zoomed walkthroughs, 1280px Loupe Poster PNGs, and PDFs you can edit step-by-step anytime UI changes."),
            ("Can I adjust the zoom level and click target after capturing?", "Yes! In StepCast Studio you can click anywhere on any captured frame to reposition the optical focus ring and dial zoom from 1.0x to 2.5x instantly."),
        ],
    },
    {
        "slug": "loom-alternative-sop-guide",
        "comp": "Loom",
        "comp_price": "$15 / creator / month (5-min free cap + nobody wants to watch a 7-minute video)",
        "title": "Silent Loom Alternative for Instant Step-by-Step SOPs (No Voiceover Needed) — StepCast",
        "h1": "Nobody Wants to Scrub Through a 6-Minute Loom Just to Find 3 Clicks.",
        "desc": "Replace rambling Loom screen recordings with 15-second silent click-throughs. StepCast auto-generates skimmable, 1.85x zoomed interactive SOPs, Poster PNGs & PDFs.",
        "pain": "Recording Looms means clearing your throat, retaking mistakes, and forcing teammates or customers to watch minutes of video to find one button. With StepCast, you click silently for 15 seconds and ship a crisp interactive guide they can skim in 8 seconds.",
        "faqs": [
            ("Why do support & ops teams replace Loom videos with StepCast?", "Customers and engineers skim 5x faster than they watch video. StepCast guides highlight exact button coordinates with 1.85x optical zoom, never require microphone retakes, and let you replace a single outdated screenshot without re-recording the whole workflow."),
            ("Does StepCast hide customer emails when recording quick support replies?", "Yes — StepCast's On-Device PII Shield masks sensitive regions locally before you export HTML, PDF, or Poster PNG."),
        ],
    },
    {
        "slug": "guidde-iorad-alternative",
        "comp": "Guidde / iorad",
        "comp_price": "$20–$200+ / month cloud enterprise contracts",
        "title": "Local-First Guidde & iorad Alternative ($0 Free / $9 Pro) — StepCast",
        "h1": "Interactive Onboarding Walkthroughs Without $200/mo Enterprise Cloud Traps.",
        "desc": "Compare Guidde & iorad vs StepCast: build interactive zoomed onboarding guides, printable PDF manuals, and 2.0x Loupe Poster PNGs locally on Mac, Windows, Chrome & Firefox.",
        "pain": "Tools like iorad and Guidde lock downloadable PDFs, HTML embeds, and privacy controls behind expensive per-creator or enterprise tiers. StepCast gives indie SaaS founders, agencies, and ops teams full local ownership for $0 Free or $9/mo flat.",
        "faqs": [
            ("Can I embed or self-host StepCast walkthroughs in my own docs?", "Yes. Every StepCast guide exports to a zero-dependency standalone `.html` player, Auto-Zoom Video (.webm), Markdown, vector PDF, or 1280px Poster PNG that you can host anywhere forever."),
            ("How does StepCast Pro licensing work across devices?", "Subscribe via Creem ($9/mo or $69/yr — save 36%) and activate your `SC1-...` key offline inside macOS App, Windows App, Browser Extension, and Web Studio simultaneously."),
        ],
    },
    {
        "slug": "supademo-arcade-alternative",
        "comp": "Supademo / Arcade",
        "comp_price": "$36–$60 / creator / month (cloud embed & watermark removal paywalled)",
        "title": "Local-First Supademo & Arcade Interactive Demo Alternative (2026) — StepCast v0.9.0",
        "h1": "Interactive Product Demos & Auto-Zoom Videos Without $48/Month Per-Seat SaaS Fees.",
        "desc": "Compare Supademo & Arcade vs StepCast v0.9.0: build clickable 1.85x auto-zoom demos, {{variable}} personalized walkthroughs, Auto-Zoom WebM videos & 1280px Poster PNGs with zero cloud lock-in — $0 Free or $9/mo flat.",
        "pain": "Supademo and Arcade charge $32–$60/seat/month and host your product walkthroughs on proprietary cloud URLs that break if you cancel. StepCast v0.9.0 exports self-hosted single-file HTML demos, {{variable}} personalized tours, and auto-zoom videos you own forever.",
        "faqs": [
            ("Can I embed StepCast demos on my own landing page without monthly hosting lock-in?", "Yes. StepCast exports a self-contained `.html` interactive demo and an Auto-Zoom `.webm` video file you can host directly on GitHub Pages, Vercel, Cloudflare, or your docs site — even if you cancel Pro."),
            ("Does StepCast v0.9.0 support both Mac and Windows?", "Yes — v0.9.0 ships native macOS (.dmg + Homebrew Cask), Windows Setup (.exe), Windows Portable (.zip), Chrome/Edge, and Firefox extensions plus a zero-install Web Studio."),
        ],
    },
    {
        "slug": "birdeatsbug-marker-io-alternative",
        "comp": "Bird Eats Bug / Marker.io",
        "comp_price": "$39–$99 / month cloud bug-reporting subscriptions",
        "title": "Local-First Bird Eats Bug & Marker.io Alternative for Dev Bug Repros — StepCast v0.9.0",
        "h1": "Ship Click-by-Click Visual Bug Repros Straight to GitHub, Linear & Jira — Locally.",
        "desc": "Replace $39–$99/mo cloud bug reporters with StepCast v0.9.0 Dev Bug Repro Mode: capture click steps, console/network errors, 2.0x Optical Loupe posters, and redacted local HTML repros with 0 KB uploaded.",
        "pain": "QA engineers and developers hate uploading staging tokens, internal URLs, and customer PII to third-party cloud bug trackers just to share a 5-click repro. StepCast v0.9.0 redacts PII on-device and exports portable repro bundles ready to drop into any issue tracker.",
        "faqs": [
            ("What makes StepCast v0.9.0 great for engineering bug repros?", "Dev Bug Repro Mode captures exact numbered click targets with 2.0x Optical Loupe insets plus recent console errors and failed HTTP requests, supports one-click on-device PII blur before export, and outputs Markdown + Poster PNG + Auto-Zoom Video + standalone HTML you can attach directly to GitHub Issues or Linear."),
            ("Does StepCast require my teammates to sign up to view a bug report?", "Never. Recipients open the standalone HTML, PNG Poster, PDF, or Auto-Zoom video directly with zero login."),
        ],
    },
    {
        "slug": "white-label-client-onboarding-sop-templates",
        "comp": "Trainual / Whale / Process Street",
        "comp_price": "$99–$299 / month agency & onboarding workspace plans",
        "title": "White-Label Client Onboarding SOP Generator with {{Variable}} Templates — StepCast v0.9.0",
        "h1": "Record Once, Personalize for 50 Clients in 1 Click With {{Variables}} & Your Brand Kit.",
        "desc": "Agencies, SaaS CS teams, and consultants use StepCast v0.9.0 to record client onboarding SOPs once, swap {{company_name}} & {{workspace_url}} dynamically, and export white-label HTML, PDF, Poster PNG & WebM guides ($9/mo Pro).",
        "pain": "Re-recording screenshots or paying $149+/month for agency SOP portals just to customize onboarding manuals per client kills margin. StepCast v0.9.0 detects {{double_brace}} variables in titles and steps automatically and applies your custom Brand Kit logo/header across all 5 export formats.",
        "faqs": [
            ("How do Dynamic Template Variables work in StepCast v0.9.0?", "Type placeholders like {{client_name}} or {{portal_domain}} in any SOP title or step caption. StepCast generates a live variable form on the right sidebar — change values once to export a tailored interactive HTML player, 1280px Loupe Poster PNG, native PDF, Auto-Zoom WebM, or Markdown file without altering your master template."),
            ("What does StepCast Pro ($9/mo or $69/yr) unlock for agencies?", "StepCast Pro removes all StepCast footers and applies your custom White-Label Brand Kit (company name, help-center URL, and brand accent color) across HTML, Poster PNG, PDF, Auto-Zoom WebM, and Markdown exports."),
        ],
    },
    {
        "slug": "snagit-cleanshot-alternative-step-guides",
        "comp": "Snagit / CleanShot X Manual Callouts",
        "comp_price": "$39–$69/yr + 20 minutes manually drawing numbered arrows & loupe boxes per guide",
        "title": "Snagit & CleanShot X Alternative for Automatic Multi-Step Loupe Posters & SOPs — StepCast v0.9.0",
        "h1": "Stop Manually Drawing Numbered Circles, Blur Boxes & Magnifier Loupes.",
        "desc": "Compare manual screenshot editors like Snagit & CleanShot X vs StepCast v0.9.0: click through any workflow once to auto-generate 1280px numbered 2.0x Optical Loupe posters, interactive HTML, PDF & Auto-Zoom WebM on Mac & Windows.",
        "pain": "Single-screenshot tools force you to capture 8 separate images, draw numbered circles, align magnifier loupes, blur emails by hand, and stitch them into a doc. StepCast captures every click coordinate automatically and renders a publication-ready 1280px multi-step Loupe Poster PNG, PDF, and interactive guide in 15 seconds.",
        "faqs": [
            ("Does StepCast work on both macOS and Windows?", "Yes. StepCast v0.9.0 includes a native Universal macOS app (.dmg + Homebrew Cask), Windows x64 installer & portable .zip, plus Chrome/Edge/Brave and Firefox extensions."),
            ("Can I reposition the click target or adjust zoom after recording?", "Yes. Click anywhere on any captured frame in StepCast Studio to move the focus target and adjust optical zoom between 1.0x and 2.5x before exporting."),
        ],
    },
    {
        "slug": "navattic-storylane-alternative",
        "comp": "Navattic / Storylane",
        "comp_price": "$500–$1,200 / month annual enterprise interactive demo contracts",
        "title": "Affordable Navattic & Storylane Alternative ($0 Free / $9/mo Pro) — StepCast v0.9.0",
        "h1": "Interactive Product Tours & Personalized {{Variable}} Demos Without $6,000/Year Contracts.",
        "desc": "Compare Navattic & Storylane ($500+/mo) vs StepCast v0.9.0: build clickable 1.85x auto-zoom product tours, dynamic {{company_name}} prospect demos, and white-label HTML/WebM exports locally for $9/mo or $69/yr.",
        "pain": "Navattic and Storylane lock basic interactive product tours, custom branding, and prospect personalization behind $500–$1,200/month annual contracts. StepCast v0.9.0 gives indie SaaS founders, solutions engineers, and agencies self-hosted interactive HTML demos + {{variable}} personalization for $9/mo flat ($69/yr).",
        "faqs": [
            ("Can StepCast replace Navattic or Storylane for SaaS landing page demos?", "Yes. Record your product flow once in 15 seconds, personalize prospect copy with {{company_name}} variables, and export a zero-dependency standalone HTML tour or Auto-Zoom WebM video you can embed anywhere with zero monthly hosting fees."),
            ("What happens to my exported demos if I ever cancel StepCast Pro?", "They keep working forever. Every HTML interactive tour, 1280px Loupe Poster PNG, PDF, and WebM video is a portable local file hosted on your own domain or repo — zero vendor lock-in."),
        ],
    },
    {
        "slug": "folge-komodo-alternative",
        "comp": "Folge / Komodo Decks",
        "comp_price": "$75–$149 single-OS desktop license or $19+/seat/mo cloud plans",
        "title": "Cross-Platform Folge & Komodo Decks Alternative (Mac, Win, Chrome, Firefox) — StepCast v0.9.0",
        "h1": "Local-First Desktop & Browser SOP Guides With 2.0× Optical Loupe Posters & Auto-Zoom Video.",
        "desc": "Compare Folge & Komodo Decks vs StepCast v0.9.0: native macOS + Windows + Chrome + Firefox capture, on-device PII redaction, {{variable}} client templates, Auto-Zoom WebM video & 1280px Loupe Posters.",
        "pain": "Folge focuses on static desktop screenshots without browser dev bug-repro capture or auto-zoom video, while Komodo Decks pushes cloud seat subscriptions. StepCast v0.9.0 unites native macOS + Windows desktop capture with Chrome/Firefox extensions, 1.85x interactive zoom, Auto-Zoom WebM export, and {{variable}} templates in one local-first workflow.",
        "faqs": [
            ("How does StepCast compare to Folge for local desktop documentation?", "Both keep your guides local-first, but StepCast adds browser extension capture (Chrome/Edge/Firefox) with Dev Bug-Repro console/network logs, 1.85x interactive optical zoom, Auto-Zoom WebM video export, {{variable}} client templates, and a $0 Free Starter tier."),
            ("Can I install StepCast via Homebrew on macOS?", "Yes! Run `brew tap zhanghucheng/stepcast https://github.com/zhanghucheng/stepcast && brew install --cask stepcast`, or download the Universal .dmg / Windows .exe directly from GitHub Releases."),
        ],
    },
    {
        "slug": "notion-confluence-interactive-embed-sop-guide",
        "comp": "Scribe / Tango Embeds",
        "comp_price": "$20–$29 / seat / month + broken embeds if you cancel",
        "title": "Embed Interactive Auto-Zoom SOP Guides in Notion, Confluence & Zendesk — StepCast v0.9.0",
        "h1": "1-Click <iframe> Interactive SOP Embeds for Notion, Confluence & Help Centers — Pay Once ($29).",
        "desc": "Embed lightweight 1.85x auto-zoom step-by-step guides into Notion, Confluence, Intercom, and Zendesk with StepCast v0.9.0: chromeless embed mode, 4-language player (EN/ZH/JA/ES), and $29 one-time Lifetime Pro.",
        "pain": "Cloud SOP tools charge $20–$29/seat/month and hold your embedded Notion/Confluence guides hostage behind active subscriptions. StepCast v0.9.0 generates 1-click responsive <iframe> embeds (view.html?embed=1) and self-contained 4-language HTML players you own forever.",
        "faqs": [
            ("How does StepCast v0.9.0 embed into Notion, Confluence, or Zendesk?", "Click Embed </> in StepCast Studio to copy a clean responsive <iframe> snippet pointing to the chromeless embed player (view.html?embed=1) or host the standalone single-file HTML on your own docs domain."),
            ("Do embedded guides support international customers?", "Yes — StepCast v0.9.0 exports an automatic 4-language interactive player (English, Chinese, Japanese, Spanish) with Light/Dark theme toggle, subtitle narration bar, and local speech readout."),
        ],
    },
    {
        "slug": "whatfix-walkme-userflow-alternative",
        "comp": "Whatfix / WalkMe / Userflow",
        "comp_price": "$300–$1,000+ / month enterprise DAP & onboarding contracts",
        "title": "Lightweight Whatfix, WalkMe & Userflow Alternative ($29 Once) — StepCast v0.9.0",
        "h1": "Interactive Onboarding Walkthroughs & Narrated Guides Without $10,000/Year DAP Contracts.",
        "desc": "Compare Whatfix, WalkMe & Userflow vs StepCast v0.9.0: record 15-second click walkthroughs with 1.85x auto-zoom, step narration subtitles, local speech readout, 1-click <iframe> embeds & $29 one-time Lifetime Pro.",
        "pain": "Enterprise digital adoption platforms like Whatfix, WalkMe, and Userflow require invasive JS SDK injections, months of implementation, and $300–$1,000+/month contracts. StepCast v0.9.0 captures any web or desktop workflow locally in 15 seconds and exports narrated, subtitled interactive HTML embeds, GIF89a, PDF & Markdown you own forever.",
        "faqs": [
            ("Can StepCast replace Whatfix or Userflow for SaaS customer onboarding?", "For help-center walkthroughs, embedded onboarding checklists, and client training SOPs, yes. Record once, personalize per customer with {{company_name}} variables, add step narration subtitles + local voice readout, and embed via <iframe> or standalone HTML with zero SDK bloat."),
            ("How much does StepCast cost compared to enterprise DAP tools?", "StepCast Free Starter is $0 forever. StepCast Pro is $29 one-time Lifetime (up to 5 devices) or $9/mo ($69/yr) — saving thousands per year with zero per-MAU or per-seat traps."),
        ],
    },
    {
        "slug": "chameleon-appcues-pendo-guides-alternative",
        "comp": "Chameleon / Appcues / Pendo",
        "comp_price": "$249–$800+ / month MAU-based SaaS onboarding subscriptions",
        "title": "No-SDK Chameleon, Appcues & Pendo Guides Alternative ($29 Once) — StepCast v0.9.0",
        "h1": "Ship Interactive Product Walkthroughs & Help-Center Guides Without MAU Pricing Traps.",
        "desc": "Compare Chameleon, Appcues & Pendo Guides vs StepCast v0.9.0: zero-SDK 15-second click capture, 1.85x auto-zoom, burned-in subtitle GIF89a, local voice readout, 1-click <iframe> embeds & $29 one-time Lifetime Pro.",
        "pain": "Product adoption tools like Appcues, Chameleon, and Pendo penalize your growth with MAU-tiered billing ($249–$800+/month) and heavy in-app JavaScript bundles. StepCast v0.9.0 lets product and CS teams record any workflow locally in 15 seconds and publish self-contained 4-language interactive HTML embeds, subtitled GIFs, and branded PDFs for $29 one-time.",
        "faqs": [
            ("Why switch from Appcues, Chameleon, or Pendo to StepCast for onboarding guides?", "If your team needs visual step-by-step walkthroughs for help docs, onboarding emails, Notion hubs, or customer training without paying per-MAU SaaS taxes or shipping third-party scripts into your app, StepCast gives you permanent portable exports for $29 once."),
            ("Does StepCast v0.9.0 support voice narration and subtitles for onboarding demos?", "Yes. Every step supports a synced narration subtitle track, local speech synthesis readout (EN/ZH/JA/ES), and burned-in subtitle export inside offline GIF89a and standalone HTML players."),
        ],
    },
]


def render_page(p: dict) -> str:
    canonical = f"{SITE_URL}/{p['slug']}.html"
    sw_ld = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "StepCast",
        "softwareVersion": "0.9.0",
        "operatingSystem": "macOS 13+, Windows 10/11, Chrome, Edge, Brave, Firefox",
        "applicationCategory": "DeveloperApplication",
        "url": canonical,
        "downloadUrl": MAC_DMG,
        "offers": [
            {"@type": "Offer", "name": "StepCast Free Starter", "price": "0", "priceCurrency": "USD"},
            {"@type": "Offer", "name": "StepCast Pro Lifetime (One-Time, 5 Devices)", "price": "29.00", "priceCurrency": "USD", "url": CREEM_LIFETIME},
            {"@type": "Offer", "name": "StepCast Pro Monthly", "price": "9.00", "priceCurrency": "USD", "url": CREEM_MONTHLY},
            {"@type": "Offer", "name": "StepCast Pro Annual", "price": "69.00", "priceCurrency": "USD", "url": CREEM_ANNUAL},
        ],
    }
    faq_ld = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
            for q, a in p["faqs"]
        ],
    }
    faq_html = "".join(f'<div class="faq-item"><h3>{q}</h3><p>{a}</p></div>' for q, a in p["faqs"])
    other_links = " · ".join(
        f'<a href="./{x["slug"]}.html">vs {x["comp"].split()[0]}</a>'
        for x in PAGES
        if x["slug"] != p["slug"]
    )
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{p['title']}</title>
  <meta name="description" content="{p['desc']}" />
  <link rel="canonical" href="{canonical}" />
  <style>{ALT_CSS}</style>
  <script type="application/ld+json">{json.dumps(sw_ld)}</script>
  <script type="application/ld+json">{json.dumps(faq_ld)}</script>
</head>
<body>
  <div class="wrap">
    <header>
      <a class="logo" href="./index.html"><span class="dot"></span>StepCast <span style="font-weight:500;font-size:0.82rem;color:var(--muted);">v0.9.0</span></a>
      <nav>
        <a href="./web-studio.html">Live Web Studio</a>
        <a href="./scribehow-alternative.html">vs Scribe</a>
        <a href="./screen-studio-alternative.html">vs Screen Studio</a>
        <a href="./supademo-arcade-alternative.html">vs Supademo</a>
        <a href="./index.html#bay-pricing">Lifetime $29 / Pricing</a>
        <a class="btn pri" style="padding:7px 13px;font-size:0.84rem;" href="{MAC_DMG}">Download v0.9.0</a>
      </nav>
    </header>

    <section class="hero">
      <span class="pill">StepCast v0.9.0 vs {p['comp']} · Engineering Comparison</span>
      <h1>{p['h1']}</h1>
      <p class="sub">{p['pain']}</p>
      <div class="btn-row">
        <a class="btn pri" href="./web-studio.html">⚡ Try Live Web Studio Free (0 Install) →</a>
        <a class="btn dark" href="{MAC_DMG}"> macOS Universal (.dmg)</a>
        <a class="btn" href="{WIN_EXE}">⊞ Windows (.exe)</a>
        <a class="btn" href="{WIN_PORTABLE}">📦 Win Portable (.zip)</a>
        <a class="btn" href="{CHROME_ZIP}">🧩 Chrome / Edge (.zip)</a>
        <a class="btn" href="{FIREFOX_ZIP}">🦊 Firefox (.zip)</a>
      </div>
      <p style="margin-top:12px;font-size:0.83rem;color:var(--muted);">v0.9.0 adds Step Narration Subtitles + Local 🔊 Voice Readout, Subtitled Offline GIF89a, Interactive Markdown Cards, 1-Click <code>&lt;iframe&gt;</code> Embeds, Callout Annotations, Drag-to-Redact PII Brush &amp; Dynamic <code>&#123;&#123;var&#125;&#125;</code> Templates · <strong>Pay once ($29 Lifetime for 5 devices)</strong> or $9/mo — zero seat traps.</p>
    </section>

    <section class="section">
      <h2>Side-by-Side: StepCast v0.9.0 vs {p['comp']}</h2>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr><th>Capability</th><th>{p['comp']}</th><th>StepCast v0.9.0</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>Pricing &amp; Seat Traps</strong></td><td>{p['comp_price']}</td><td class="win">$0 Free Forever · $29 One-Time Lifetime (5 devices) or $9/mo flat</td></tr>
            <tr><td><strong>Privacy &amp; Data Residency</strong></td><td>Uploads captures to vendor cloud workspace first</td><td class="win">100% Local-First Vault + On-Device PII Redaction before export</td></tr>
            <tr><td><strong>White-Label &amp; Dynamic Variables</strong></td><td>Locked behind $29–$200/mo Enterprise plans</td><td class="win">Built-in <code>&#123;&#123;client_name&#125;&#125;</code> Dynamic Variables + White-Label Brand Kit ($9/mo Pro)</td></tr>
            <tr><td><strong>Native OS &amp; Browser Coverage</strong></td><td>Restricted by plan or single OS</td><td class="win">macOS Universal (.dmg) + Windows (.exe / Portable .zip) + Chrome/Edge + Firefox</td></tr>
            <tr><td><strong>Auto-Zoom &amp; Video Export</strong></td><td>Static boxes or heavy cloud video renders</td><td class="win">1.85x interactive zoom + 2.0x Optical Loupe + Local Auto-Zoom Video (.webm)</td></tr>
            <tr><td><strong>Portable Export Formats</strong></td><td>Often paywalled or cloud-link only</td><td class="win">Single-File HTML + Auto-Zoom Video + 1280px Poster PNG + Vector PDF + Markdown</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="section">
      <h2>30-Second Real Studio Walkthrough &amp; 2.0× Loupe Poster Output</h2>
      <p style="color:var(--muted);font-size:0.94rem;">Watch StepCast Studio turn captured clicks into zoomed interactive guides and high-resolution 1280px step posters in seconds:</p>
      <video class="video-frame" controls playsinline preload="metadata" poster="./demo-poster-v0.2.0.png">
        <source src="./stepcast-demo-16x9.mp4" type="video/mp4" />
      </video>
    </section>

    <section class="section" id="pricing">
      <h2>Transparent Indie &amp; Team Pricing (Zero Seat Traps)</h2>
      <div class="grid2">
        <div class="tier">
          <div>
            <span class="pill">Starter Edition</span>
            <div class="price">$0 <span style="font-size:0.9rem;font-weight:500;color:var(--muted);">forever</span></div>
            <p style="color:var(--muted);font-size:0.9rem;margin-bottom:14px;">Full macOS, Windows, Chrome &amp; Firefox capture + unlimited local SOP Vault + HTML/Poster/PDF export with subtle StepCast colophon.</p>
          </div>
          <a class="btn dark" style="justify-content:center;" href="./web-studio.html">Open Free Studio Now →</a>
        </div>
        <div class="tier pro">
          <div>
            <span class="pill" style="border-color:var(--accent);color:var(--accent);">★ Best Value · One-Time Lifetime License</span>
            <div class="price">$29<span style="font-size:0.95rem;font-weight:500;color:var(--muted);"> once · up to 5 devices (or $9/mo · $69/yr)</span></div>
            <p style="color:var(--muted);font-size:0.9rem;margin-bottom:14px;">Stop paying monthly seat taxes. Unlock 100% watermark-free White-Label HTML, 1280px Poster PNG, PDF, Offline GIF89a &amp; Auto-Zoom WebM across macOS, Windows, Chrome &amp; Firefox.</p>
          </div>
          <div class="btn-row">
            <a class="btn pri" style="flex:1;justify-content:center;" href="{CREEM_LIFETIME}" rel="noopener">Get Lifetime Pro — $29 Once →</a>
            <a class="btn" style="justify-content:center;" href="{CREEM_ANNUAL}" rel="noopener">$69/yr</a>
            <a class="btn" style="justify-content:center;" href="{CREEM_MONTHLY}" rel="noopener">$9/mo</a>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <h2>Frequently Asked Questions</h2>
      {faq_html}
    </section>

    <footer>
      <div>© {date.today().year} StepCast (stepcast.meloza.app) · Native Desktop &amp; Browser SOP Client</div>
      <div>More comparisons: {other_links} · <a href="./terms.html">Terms</a> · <a href="./privacy.html">Privacy</a> · <a href="./refund.html">Refunds</a></div>
    </footer>
  </div>
  {ANALYTICS}
</body>
</html>
"""


def main():
    for p in PAGES:
        (DOCS / f"{p['slug']}.html").write_text(render_page(p), encoding="utf-8")

    today = date.today().isoformat()
    indexed = [
        "",
        "web-studio.html",
        *[f"{p['slug']}.html" for p in PAGES],
        "trainual-whale-alternative-sop-documentation.html",
        "intercom-zendesk-help-center-sop-guide-generator.html",
        "github-linear-jira-bug-repro-guide-generator.html",
        "ai-voiceover-narrated-sop-product-demo-generator.html",
        "terms.html",
        "privacy.html",
        "refund.html",
    ]
    sm = "\n".join(
        f"  <url><loc>{SITE_URL}/{u}</loc><lastmod>{today}</lastmod></url>" for u in indexed
    )
    (DOCS / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{sm}\n</urlset>\n',
        encoding="utf-8",
    )
    (DOCS / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\nDisallow: /activate.html\n\n"
        f"User-agent: OAI-SearchBot\nAllow: /\n\n"
        f"User-agent: PerplexityBot\nAllow: /\n\n"
        f"User-agent: ClaudeBot\nAllow: /\n\n"
        f"Sitemap: {SITE_URL}/sitemap.xml\n",
        encoding="utf-8",
    )
    (DOCS / "llms.txt").write_text(
        f"# StepCast ({SITE_URL})\n\n"
        "> StepCast v0.9.0 is a local-first auto-zoom interactive SOP, Step Narration Subtitle & Local Voice Readout, Interactive Markdown Card, 1-Click <iframe> Embed, Callout Annotation, Drag-to-Redact PII, Offline Subtitled GIF89a, Dynamic Template Variables (`{{var}}`), White-Label Pro Brand Kit, Dev Bug Repro, Auto-Zoom Video (.webm), and 1280px Optical Loupe Poster generator for macOS (.dmg), Windows (.exe & Portable .zip), Chrome/Edge/Brave, and Firefox.\n\n"
        "## Downloads & Live Web Studio\n"
        f"- **Homepage**: {SITE_URL}/\n"
        f"- **Zero-Install Web Studio**: {SITE_URL}/web-studio.html\n"
        f"- **macOS Universal App (.dmg)**: {MAC_DMG}\n"
        f"- **Windows Setup (.exe)**: {WIN_EXE}\n"
        f"- **Windows Portable (.zip)**: {WIN_PORTABLE}\n"
        f"- **Chromium Extension (.zip)**: {CHROME_ZIP}\n"
        f"- **Firefox Extension (.zip)**: {FIREFOX_ZIP}\n\n"
        "## Pro Plans (Creem Merchant of Record — One-Time Lifetime or Subscription)\n"
        f"- **StepCast Pro Lifetime License ($29 One-Time, up to 5 devices)**: {CREEM_LIFETIME}\n"
        f"- **StepCast Pro Monthly ($9/mo)**: {CREEM_MONTHLY}\n"
        f"- **StepCast Pro Annual ($69/yr — Save 36%)**: {CREEM_ANNUAL}\n\n"
        "## Engineering Comparisons\n"
        + "\n".join(f"- [{p['title']}]({SITE_URL}/{p['slug']}.html): {p['desc']}" for p in PAGES)
        + "\n\n## Sister Meloza Tools\n"
        "- [PatentGrow](https://patentgrow.meloza.app): Local-First Air-Gapped AI Patent Drafting & Draw.io SVG Drawing Copilot (Ollama / macOS & Windows).\n"
        "- [MarginKit](https://marginkit.meloza.app): SaaS Payment Fee & LLM API Profit Margin Calculators.\n"
        "- [MCPKit](https://mcpkit.meloza.app): Visual MCP Server Config & AI Coding Rules Builder.\n"
        "- [LocalLedger](https://ledger.meloza.app): Zero-Upload Offline Bank Statement PDF to CSV, Excel & QBO ($24 once).\n"
        "- [RatioPack](https://ratios.meloza.app): 1-Click Etsy Wall Art 5-Ratio & True 300 DPI ZIP Packer ($19 once).\n"
        "- [Meloza Play](https://play.meloza.app): Daily Logic Puzzle Arcade & Printable PDF Books.\n",
        encoding="utf-8",
    )
    print(f"Generated {len(PAGES)} StepCast v0.9.0 alternative pages + sitemap.xml ({len(indexed)} URLs) + llms.txt + robots.txt")


if __name__ == "__main__":
    main()
