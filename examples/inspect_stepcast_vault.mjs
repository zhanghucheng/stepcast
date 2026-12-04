#!/usr/bin/env node
/**
 * Zero-dependency CLI inspector & PII-redaction auditor for StepCast SOP Vault JSON backups.
 * Usage:
 *   node examples/inspect_stepcast_vault.mjs [path/to/vault.json]
 *   node examples/inspect_stepcast_vault.mjs --demo
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const arg = process.argv[2];
let guides = [];

if (arg === "--demo" || !arg) {
  const defaultMacVault = path.join(
    os.homedir(),
    "Library",
    "Application Support",
    "StepCast",
    "vault.json"
  );
  if (arg !== "--demo" && fs.existsSync(defaultMacVault)) {
    const raw = JSON.parse(fs.readFileSync(defaultMacVault, "utf8"));
    guides = Array.isArray(raw) ? raw : raw.stepcast_vault || [];
  } else {
    guides = [
      {
        id: "sc_demo_01",
        title: "Rotate Production Stripe Webhook Secret",
        tags: ["billing", "security", "onboarding"],
        steps: [
          { index: 1, actionTitle: "Open Developers -> Webhooks", zoom: 1.85, blurRects: [{ x: 0.2, y: 0.3, w: 0.3, h: 0.08 }] },
          { index: 2, actionTitle: "Click Roll Signing Secret", zoom: 2.0, blurRects: [{ x: 0.4, y: 0.5, w: 0.35, h: 0.08 }] },
        ],
      },
    ];
  }
} else {
  const raw = JSON.parse(fs.readFileSync(path.resolve(arg), "utf8"));
  guides = Array.isArray(raw) ? raw : raw.stepcast_vault || [];
}

let totalSteps = 0;
let redactedSteps = 0;
const tags = new Set();

for (const g of guides) {
  for (const t of g.tags || []) tags.add(t);
  for (const s of g.steps || []) {
    totalSteps++;
    if (Array.isArray(s.blurRects) && s.blurRects.length > 0) redactedSteps++;
  }
}

console.log(
  JSON.stringify(
    {
      ok: true,
      guideCount: guides.length,
      totalSteps,
      redactedSteps,
      uniqueTags: [...tags],
      liveStudio: "https://stepcast.meloza.app/web-studio.html",
    },
    null,
    2
  )
);
