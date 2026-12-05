# ⚡ StepCast v0.3.0 — 1-Click Auto-Zoom Interactive SOP & Dev Bug-Repro Client

Stop manually cropping screenshots, drawing red arrows, pasting console logs, and blurring customer emails. Click through any workflow for 15 seconds — **StepCast** builds a spotlight-zoomed interactive guide, 1280px step poster PNG, native PDF, **smooth auto-zoom WebM video**, and **GitHub-Issue-ready Dev Bug Repro** automatically. Zero cloud upload.

- **Website & Live Interactive Demo**: [https://stepcast.meloza.app](https://stepcast.meloza.app)
- **Zero-Install Web Studio**: [https://stepcast.meloza.app/web-studio.html](https://stepcast.meloza.app/web-studio.html)

## Install v0.3.0 (All Platforms)
- **Homebrew Cask (macOS 13.0+, Universal)**:
  ```bash
  brew tap zhanghucheng/stepcast https://github.com/zhanghucheng/stepcast
  brew install --cask stepcast
  ```
- **macOS Universal Desktop Studio (`.dmg`, Apple Silicon + Intel)**: [StepCast-macOS-v0.3.0.dmg](https://github.com/zhanghucheng/stepcast/releases/download/v0.3.0/StepCast-macOS-v0.3.0.dmg)
- **Windows x64 Installer (`.exe`, Windows 10/11)**: [StepCast-Windows-Setup-v0.3.0.exe](https://github.com/zhanghucheng/stepcast/releases/download/v0.3.0/StepCast-Windows-Setup-v0.3.0.exe)
- **Windows Portable (`.zip`)**: [StepCast-Windows-Portable-v0.3.0.zip](https://github.com/zhanghucheng/stepcast/releases/download/v0.3.0/StepCast-Windows-Portable-v0.3.0.zip)
- **Chrome / Edge / Brave Extension (`.zip`)**: [StepCast-Browser-Extension-v0.3.0.zip](https://github.com/zhanghucheng/stepcast/releases/download/v0.3.0/StepCast-Browser-Extension-v0.3.0.zip)
- **Firefox AMO-Compatible Extension (`.zip`)**: [StepCast-Firefox-Extension-v0.3.0.zip](https://github.com/zhanghucheng/stepcast/releases/download/v0.3.0/StepCast-Firefox-Extension-v0.3.0.zip)

## What's New in v0.3.0
- **Dev Bug-Repro Mode (Console + Failed APIs)**: Browser extension passively captures recent `console.error` / `console.warn`, uncaught exceptions, and failed `fetch`/`XHR` (`>=400`) requests with automatic token redaction — bundled directly into Studio, standalone HTML, and GitHub Issue Markdown reports.
- **Smooth Auto-Zoom WebM Video Exporter**: Pure client-side Canvas + MediaRecorder engine exports `1280×800` eased Ken-Burns zoom videos (`1.0x -> 1.85x`) ready for GitHub PRs, X, Slack, and Linear.
- **Homebrew Cask Formula**: Official `Casks/stepcast.rb` with verified SHA-256 for zero-friction Mac developer installation.
- **Canvas High-Res Poster PNG + Native PDF + Tagged Vault**: 1280px numbered posters with `2.0x` optical loupe insets, macOS `WKWebView.createPDF` vector export, tag filters, and JSON vault backup/import.

## Real Studio & Exported Assets Preview
![StepCast Dev Bug-Repro Studio v0.3.0](docs/demo-dev-bugrepro-v0.3.0.png)

![StepCast Exported High-Res Poster PNG](docs/demo-poster-v0.2.0.png)
