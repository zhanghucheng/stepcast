/**
 * StepCast Dev Bug-Repro Main-World Probe (v0.3.0)
 * Passively captures recent console errors/warnings, uncaught exceptions,
 * and failed fetch/XHR network requests (>=400 or network failure) with automatic token redaction.
 */
(() => {
  if (window.__STEPCAST_DEV_PROBE__) return;
  window.__STEPCAST_DEV_PROBE__ = true;

  const MAX_ITEMS = 15;
  const state = { consoleLogs: [], failedRequests: [] };

  function redactUrl(raw) {
    try {
      const u = new URL(String(raw || ""), location.href);
      for (const k of [...u.searchParams.keys()]) {
        if (/token|key|secret|auth|pass|sig|jwt|cookie/i.test(k)) {
          u.searchParams.set(k, "[REDACTED]");
        }
      }
      return u.pathname + (u.search ? u.search : "");
    } catch (_) {
      return String(raw || "").slice(0, 120);
    }
  }

  function redactText(str) {
    return String(str || "")
      .replace(/\b(sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{12,}|Bearer\s+[A-Za-z0-9._-]{12,})\b/gi, "[REDACTED]")
      .slice(0, 260);
  }

  function pushConsole(level, args) {
    const msg = [...args]
      .map((a) => {
        if (a instanceof Error) return `${a.name}: ${a.message}`;
        if (typeof a === "object" && a !== null) {
          try {
            return JSON.stringify(a).slice(0, 180);
          } catch (_) {
            return String(a);
          }
        }
        return String(a);
      })
      .join(" ");
    state.consoleLogs.push({
      level,
      message: redactText(msg),
      at: new Date().toISOString().slice(11, 19),
    });
    if (state.consoleLogs.length > MAX_ITEMS) state.consoleLogs.shift();
    broadcast();
  }

  function pushNetwork(method, url, status, durationMs) {
    state.failedRequests.push({
      method: String(method || "GET").toUpperCase(),
      url: redactUrl(url),
      status: Number(status) || 0,
      durationMs: Math.round(durationMs || 0),
      at: new Date().toISOString().slice(11, 19),
    });
    if (state.failedRequests.length > MAX_ITEMS) state.failedRequests.shift();
    broadcast();
  }

  function broadcast() {
    window.postMessage(
      {
        __stepcast_diag__: true,
        consoleLogs: state.consoleLogs.slice(-10),
        failedRequests: state.failedRequests.slice(-10),
      },
      "*"
    );
  }

  const origErr = console.error;
  console.error = function (...args) {
    try {
      pushConsole("error", args);
    } catch (_) {}
    return origErr.apply(this, args);
  };

  const origWarn = console.warn;
  console.warn = function (...args) {
    try {
      pushConsole("warn", args);
    } catch (_) {}
    return origWarn.apply(this, args);
  };

  window.addEventListener("error", (ev) => {
    pushConsole("error", [ev.message || "Uncaught Error", ev.filename ? `@ ${redactUrl(ev.filename)}:${ev.lineno}` : ""]);
  });

  window.addEventListener("unhandledrejection", (ev) => {
    pushConsole("error", ["UnhandledRejection:", ev.reason?.message || String(ev.reason || "Promise rejected")]);
  });

  if (typeof window.fetch === "function") {
    const origFetch = window.fetch;
    window.fetch = async function (input, init) {
      const t0 = performance.now();
      const method = (init && init.method) || (typeof input === "object" && input?.method) || "GET";
      const url = typeof input === "string" ? input : input?.url || "";
      try {
        const res = await origFetch.apply(this, arguments);
        if (res.status >= 400) {
          pushNetwork(method, url, res.status, performance.now() - t0);
        }
        return res;
      } catch (err) {
        pushNetwork(method, url, 0, performance.now() - t0);
        throw err;
      }
    };
  }

  if (typeof XMLHttpRequest !== "undefined") {
    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url) {
      this.__scMethod = method;
      this.__scUrl = url;
      return origOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function () {
      const t0 = performance.now();
      this.addEventListener("loadend", () => {
        if (this.status === 0 || this.status >= 400) {
          pushNetwork(this.__scMethod || "XHR", this.__scUrl || "", this.status, performance.now() - t0);
        }
      });
      return origSend.apply(this, arguments);
    };
  }
})();
