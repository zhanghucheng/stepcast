# ⚡ StepCast v0.5.0 — 1-Click Auto-Zoom Interactive SOP, Drag-to-Redact & Offline GIF/WebM Client

Stop manually cropping screenshots, rewriting client onboarding docs, pasting console logs, and blurring customer emails. Click through any workflow for 15 seconds — **StepCast** builds a spotlight-zoomed interactive guide with **drag-to-redact privacy masks**, **on-device Auto-Zoom GIF & WebM exports**, **reusable `{{variable}}` templates**, **Pro white-label branding**, 1280px step poster PNGs, native PDFs, and GitHub-Issue-ready **Dev Bug Repros**. Zero cloud upload.

- **Website & Live Interactive Demo**: [https://stepcast.meloza.app](https://stepcast.meloza.app)
- **Zero-Install Web Studio**: [https://stepcast.meloza.app/web-studio.html](https://stepcast.meloza.app/web-studio.html)

## Install v0.5.0 (All Platforms)
- **Homebrew Cask (macOS 13.0+, Universal)**:
  ```bash
  brew tap zhanghucheng/stepcast https://github.com/zhanghucheng/stepcast
  brew install --cask stepcast
  ```
- **macOS Universal Desktop Studio (`.dmg`, Apple Silicon + Intel)**: [StepCast-macOS-v0.5.0.dmg](https://github.com/zhanghucheng/stepcast/releases/download/v0.5.0/StepCast-macOS-v0.5.0.dmg)
- **Windows x64 Installer (`.exe`, Windows 10/11)**: [StepCast-Windows-Setup-v0.5.0.exe](https://github.com/zhanghucheng/stepcast/releases/download/v0.5.0/StepCast-Windows-Setup-v0.5.0.exe)
- **Windows Portable (`.zip`)**: [StepCast-Windows-Portable-v0.5.0.zip](https://github.com/zhanghucheng/stepcast/releases/download/v0.5.0/StepCast-Windows-Portable-v0.5.0.zip)
- **Chrome / Edge / Brave Extension (`.zip`)**: [StepCast-Browser-Extension-v0.5.0.zip](https://github.com/zhanghucheng/stepcast/releases/download/v0.5.0/StepCast-Browser-Extension-v0.5.0.zip)
- **Firefox AMO-Compatible Extension (`.zip`)**: [StepCast-Firefox-Extension-v0.5.0.zip](https://github.com/zhanghucheng/stepcast/releases/download/v0.5.0/StepCast-Firefox-Extension-v0.5.0.zip)

## What's New in v0.5.0
- **Pure On-Device Auto-Zoom GIF Exporter (`GIF89a`)**: Zero-dependency client-side LZW encoder renders looping `720×450` smooth zoom animations (`1.0x -> 1.85x`) with redaction masks and custom Pro branding — drop straight into GitHub PRs, READMEs, Linear, Slack, or X.
- **Drag-to-Redact Custom Privacy Masks**: Toggle `Draw Redact` mode to drag-draw unlimited custom blur/redaction rectangles anywhere on any screenshot, remove individual masks in 1 click, and carry them seamlessly into HTML, Poster PNG, GIF, WebM, and PDF exports.
- **Dynamic `{{Variable}}` SOP Templates + White-Label Pro Brand Kit + Dev Bug-Repro Mode**: Full local SOP & bug-repro stack verified via `https://license.meloza.app`.

## Real Client-Exported Auto-Zoom GIF Preview (v0.5.0)
![StepCast v0.5.0 Client-Exported Auto-Zoom GIF](docs/demo-autozoom-v0.5.0.gif)
