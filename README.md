# ⚡ StepCast v0.2.0 — 1-Click Auto-Zoom Interactive SOP & Bug Replay Client

Stop manually cropping screenshots, drawing red arrows, and blurring customer emails. Click through any workflow for 15 seconds — **StepCast** builds a spotlight-zoomed interactive guide, high-resolution step poster PNG, printable PDF, and searchable local SOP Vault automatically. Zero cloud upload.

- **Website & Live Interactive Demo**: [https://stepcast.meloza.app](https://stepcast.meloza.app)
- **Zero-Install Web Studio**: [https://stepcast.meloza.app/web-studio.html](https://stepcast.meloza.app/web-studio.html)

![StepCast v0.2.0 Live Walkthrough](docs/demo-v0.2.0.gif)

## Download v0.2.0 (All Platforms)
- **macOS Universal Desktop Studio (`.dmg`, Apple Silicon + Intel, macOS 13.0+)**: [StepCast-macOS-v0.2.0.dmg](https://github.com/zhanghucheng/stepcast/releases/download/v0.2.0/StepCast-macOS-v0.2.0.dmg)
- **Windows x64 Installer (`.exe`, Windows 10/11)**: [StepCast-Windows-Setup-v0.2.0.exe](https://github.com/zhanghucheng/stepcast/releases/download/v0.2.0/StepCast-Windows-Setup-v0.2.0.exe)
- **Windows Portable (`.zip`)**: [StepCast-Windows-Portable-v0.2.0.zip](https://github.com/zhanghucheng/stepcast/releases/download/v0.2.0/StepCast-Windows-Portable-v0.2.0.zip)
- **Chrome / Edge / Brave Extension (`.zip`)**: [StepCast-Browser-Extension-v0.2.0.zip](https://github.com/zhanghucheng/stepcast/releases/download/v0.2.0/StepCast-Browser-Extension-v0.2.0.zip)
- **Firefox AMO-Compatible Extension (`.zip`)**: [StepCast-Firefox-Extension-v0.2.0.zip](https://github.com/zhanghucheng/stepcast/releases/download/v0.2.0/StepCast-Firefox-Extension-v0.2.0.zip)

## What's New in v0.2.0
- **Canvas High-Res Poster PNG Exporter**: Export 1280px numbered step posters with automatic `2.0x` optical loupe insets and on-device privacy redaction — ready for X, Slack, Notion, or GitHub Issues.
- **Native PDF Export**: One-click vector PDF guide generation directly from macOS Desktop Studio (`WKWebView.createPDF`) or Web Studio.
- **Native macOS Capture Engine**: Global click auto-recording with floating HUD bar, `⇧⌘2` single-step screen capture, click-to-aim optical focus on canvas, unlimited local disk storage (`~/Library/Application Support/StepCast/vault.json`), and full Edit menu shortcuts.
- **Tagged SOP Playbook Vault + JSON Backup**: Tag guides (`#onboarding`, `#billing`, `#bug-repro`), filter instantaneously, and export/import full JSON backups.
- **Firefox WebExtension Package**: Dedicated Gecko MV3 manifest package ready for Firefox & AMO distribution.

## Real Studio & Exported Poster Preview
![StepCast Studio v0.2.0](docs/demo-studio-v0.2.0.png)

![StepCast Exported High-Res Poster PNG](docs/demo-poster-v0.2.0.png)

## Zero-Dependency Vault Audit CLI
Inspect any local `vault.json` backup (guide counts, `#tag` taxonomy, and on-device PII redaction coverage):
```bash
node examples/inspect_stepcast_vault.mjs --demo
```

## Engineering Comparisons
- [StepCast vs Scribe (Scribehow)](https://stepcast.meloza.app/scribehow-alternative.html)
- [StepCast vs Screen Studio](https://stepcast.meloza.app/screen-studio-alternative.html)
- [StepCast vs Jam.dev](https://stepcast.meloza.app/jam-dev-alternative.html)
- [StepCast vs Tango.us](https://stepcast.meloza.app/tango-alternative.html)
- [StepCast vs Loom](https://stepcast.meloza.app/loom-alternative-sop-guide.html)
- [StepCast vs Guidde / iorad](https://stepcast.meloza.app/guidde-iorad-alternative.html)
