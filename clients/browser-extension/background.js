/**
 * StepCast MV3 Background Service Worker (v0.3.0)
 * Coordinates tab recording, Dev Bug-Repro main-world diagnostics probe,
 * clean HUD-free viewport screenshot capture, and compounding SOP Vault persistence.
 */

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === "STEPCAST_START") {
    const devMode = msg.devMode !== false;
    const guideId = "sc_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
    const activeSession = {
      id: guideId,
      title: msg.tabTitle
        ? `${devMode ? "Bug Repro: " : "How to: "}${msg.tabTitle.slice(0, 56)}`
        : "Untitled Workflow Guide",
      tags: devMode ? ["bug-repro", "dev"] : ["sop"],
      originUrl: msg.tabUrl || "",
      tabId: msg.tabId,
      devMode,
      startedAt: new Date().toISOString(),
      diagnostics: { consoleLogs: [], failedRequests: [] },
      steps: [],
    };
    chrome.storage.local.set({ stepcast_session: activeSession }, async () => {
      try {
        if (devMode) {
          try {
            await chrome.scripting.executeScript({
              target: { tabId: msg.tabId },
              world: "MAIN",
              files: ["dev-probe.js"],
            });
          } catch (_) {
            // Gracefully skip MAIN-world probe if restricted on this browser/page
          }
        }
        await chrome.scripting.executeScript({
          target: { tabId: msg.tabId },
          files: ["recorder.js"],
        });
        sendResponse({ ok: true, guideId });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) });
      }
    });
    return true;
  }

  if (msg?.type === "STEPCAST_CAPTURE_STEP") {
    const winId = sender.tab ? sender.tab.windowId : null;
    chrome.tabs.captureVisibleTab(winId, { format: "jpeg", quality: 82 }, (dataUrl) => {
      chrome.storage.local.get(["stepcast_session"], (res) => {
        const session = res.stepcast_session;
        if (!session) {
          sendResponse({ ok: false });
          return;
        }
        const step = {
          index: session.steps.length + 1,
          actionTitle: msg.actionTitle || "Click element",
          pageUrl: msg.pageUrl || "",
          clickXRatio: msg.clickXRatio ?? 0.5,
          clickYRatio: msg.clickYRatio ?? 0.5,
          zoom: 1.8,
          blurRects: msg.blurRects || [],
          diagnostics: msg.diagnostics || null,
          screenshot: chrome.runtime.lastError ? null : dataUrl,
          capturedAt: new Date().toISOString(),
        };
        session.steps.push(step);
        if (msg.diagnostics) {
          session.diagnostics = {
            consoleLogs: msg.diagnostics.consoleLogs || [],
            failedRequests: msg.diagnostics.failedRequests || [],
          };
        }
        chrome.storage.local.set({ stepcast_session: session }, () => {
          sendResponse({ ok: true, count: session.steps.length });
        });
      });
    });
    return true;
  }

  if (msg?.type === "STEPCAST_FINISH") {
    chrome.storage.local.get(["stepcast_session", "stepcast_vault"], (res) => {
      const session = res.stepcast_session;
      const vault = Array.isArray(res.stepcast_vault) ? res.stepcast_vault : [];
      if (session && session.steps.length > 0) {
        if (msg.diagnosticsSummary) {
          session.diagnostics = msg.diagnosticsSummary;
        }
        vault.unshift(session);
        chrome.storage.local.set(
          { stepcast_vault: vault, stepcast_session: null },
          () => {
            chrome.tabs.create({
              url: chrome.runtime.getURL(`studio.html?id=${encodeURIComponent(session.id)}`),
            });
            sendResponse({ ok: true, id: session.id });
          }
        );
      } else {
        chrome.storage.local.set({ stepcast_session: null }, () => {
          sendResponse({ ok: false, empty: true });
        });
      }
    });
    return true;
  }
});
