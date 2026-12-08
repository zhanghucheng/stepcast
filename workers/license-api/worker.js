/**
 * StepCast Zero-Cost License Verification & Checkout Signature Worker (Cloudflare Workers v1.1.0)
 * Keeps CREEM_API_KEY strictly server-side in encrypted Worker Secrets.
 *
 * Security & Reliability Hardening (v1.1.0):
 * - Strict CORS origin allowlist (stepcast.meloza.app, local native bridge, extensions)
 * - Fast scanner drop with X-Robots-Tag: noindex & /robots.txt Disallow: /
 * - Exact Creem redirect signature verification using ONLY official Creem parameters
 *   (ignores custom success_url params like `plan` or `t` that Creem never signs)
 * - Standard User-Agent + Accept headers on Creem upstream requests to prevent WAF 403s
 * - Flexible Creem payload parsing (handles both flat and nested `license` / `product` objects)
 */

const STEPCAST_PRODUCTS = {
  prod_7aJxnSBIOpraZokmy5pLmj: "MONTHLY",
  prod_4Y7MW1neqOYemz5t0zA04G: "ANNUAL",
  prod_4yBJP9nwticGY76AgEbrUd: "LIFETIME",
};

const CREEM_BASE = "https://api.creem.io/v1";

// Official parameters included by Creem in redirect HMAC/SHA-256 signature calculation
const CREEM_SIGNED_PARAMS = new Set([
  "checkout_id",
  "order_id",
  "customer_id",
  "subscription_id",
  "product_id",
  "request_id",
]);

const ALLOWED_EXACT_ORIGINS = new Set([
  "https://stepcast.meloza.app",
  "https://stepcast.local",
]);

const SCANNER_PATH_RX = /(\.env|\.git|\.php|\.asp|\.jsp|\.sql|\.bak|\.DS_Store|wp-admin|wp-login|wp-content|xmlrpc|phpmyadmin|actuator|cgi-bin|config\.json|server-status)/i;

export function resolveAllowedOrigin(origin) {
  if (!origin) return null;
  if (ALLOWED_EXACT_ORIGINS.has(origin)) return origin;
  if (/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin)) return origin;
  if (/^(chrome|moz|safari-web)-extension:\/\/[a-z0-9_-]+$/i.test(origin)) return origin;
  return null;
}

function securityHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowedOrigin = resolveAllowedOrigin(origin);
  const headers = {
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  if (allowedOrigin) {
    headers["Access-Control-Allow-Origin"] = allowedOrigin;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return headers;
}

function jsonResponse(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...securityHeaders(request),
    },
  });
}

function creemHeaders(apiKey) {
  return {
    "x-api-key": apiKey,
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent": "StepCast-License-Worker/1.1 (+https://stepcast.meloza.app)",
  };
}

async function sha256Hex(input) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Verifies Creem redirect signature per docs.creem.io:
 * Joins ONLY official Creem redirect parameters (non-empty) in arrival order + `salt={apiKey}`.
 * Custom query parameters appended to default_success_url (such as `plan` or `t`) are excluded.
 */
export async function verifyCreemRedirectSignature(searchParams, apiKey) {
  const incomingSig = (searchParams.get("signature") || "").trim().toLowerCase();
  if (!incomingSig || !/^[0-9a-f]{64}$/.test(incomingSig)) return false;

  const signedParts = [];
  const allParts = [];
  for (const [k, v] of searchParams.entries()) {
    if (k === "signature" || v === "" || v === null || v === undefined) continue;
    allParts.push(`${k}=${v}`);
    if (CREEM_SIGNED_PARAMS.has(k)) {
      signedParts.push(`${k}=${v}`);
    }
  }
  if (signedParts.length === 0) return false;

  // Primary check: official Creem signed params only
  const primaryDigest = await sha256Hex([...signedParts, `salt=${apiKey}`].join("|"));
  if (primaryDigest === incomingSig) return true;

  // Fallback check: in case Creem signed all params on a custom checkout
  if (allParts.length !== signedParts.length) {
    const fallbackDigest = await sha256Hex([...allParts, `salt=${apiKey}`].join("|"));
    if (fallbackDigest === incomingSig) return true;
  }
  return false;
}

export function resolvePlanFromLicense(data) {
  const lic = data?.license && typeof data.license === "object" ? data.license : data;
  const pid = lic?.product_id || lic?.product?.id || data?.product_id || data?.product?.id || "";
  if (pid && STEPCAST_PRODUCTS[pid]) return STEPCAST_PRODUCTS[pid];
  const name = String(lic?.product?.name || data?.product?.name || "").toLowerCase();
  if (name.includes("stepcast")) {
    if (name.includes("lifetime") || name.includes("one-time")) return "LIFETIME";
    return name.includes("annual") || name.includes("year") ? "ANNUAL" : "MONTHLY";
  }
  // If Creem response omits product metadata on validate/activate, do not falsely reject active StepCast keys
  if (!pid && !name) return "PRO";
  return null;
}

async function handleActivate(request, env) {
  let payload;
  try {
    payload = await request.json();
  } catch (_) {
    return jsonResponse(request, { valid: false, error: "Invalid JSON body" }, 400);
  }
  const key = String(payload?.key || "").trim();
  const instanceName = String(payload?.instanceName || "StepCast Device").trim().slice(0, 80);
  if (!key || key.length < 8) {
    return jsonResponse(request, { valid: false, error: "Please enter a valid Creem license key." }, 400);
  }

  const res = await fetch(`${CREEM_BASE}/licenses/activate`, {
    method: "POST",
    headers: creemHeaders(env.CREEM_API_KEY),
    body: JSON.stringify({ key, instance_name: instanceName }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    let msg = "Invalid or inactive license key.";
    if (res.status === 403) msg = "Activation device limit reached for this license key.";
    else if (res.status === 404) msg = "License key not found. Check your Creem receipt email.";
    else if (res.status === 410) msg = "This subscription license has expired or been canceled.";
    return jsonResponse(request, { valid: false, status: res.status, error: msg }, res.status);
  }

  const plan = resolvePlanFromLicense(data);
  if (!plan) {
    return jsonResponse(request, { valid: false, error: "This license key does not belong to StepCast Pro." }, 403);
  }

  const lic = data?.license && typeof data.license === "object" ? data.license : data;
  const status = String(lic?.status || data?.status || "").toLowerCase();
  const active = status === "active";
  return jsonResponse(request, {
    valid: active,
    plan,
    status: lic?.status || data?.status || "unknown",
    instanceId: data?.instance?.id || lic?.instance?.id || "",
    expiresAt: lic?.expires_at || data?.expires_at || null,
    activationLimit: lic?.activation_limit ?? data?.activation_limit ?? null,
    activationUsage: lic?.activation ?? data?.activation ?? null,
    error: active ? null : `License status is ${lic?.status || data?.status || "inactive"}.`,
  });
}

async function handleValidate(request, env) {
  let payload;
  try {
    payload = await request.json();
  } catch (_) {
    return jsonResponse(request, { valid: false, error: "Invalid JSON body" }, 400);
  }
  const key = String(payload?.key || "").trim();
  const instanceId = String(payload?.instanceId || "").trim();
  if (!key || !instanceId) {
    return jsonResponse(request, { valid: false, error: "Missing key or instanceId" }, 400);
  }

  const res = await fetch(`${CREEM_BASE}/licenses/validate`, {
    method: "POST",
    headers: creemHeaders(env.CREEM_API_KEY),
    body: JSON.stringify({ key, instance_id: instanceId }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const revoked = res.status === 404 || res.status === 410 || res.status === 403;
    return jsonResponse(
      request,
      { valid: false, revoked, status: res.status, error: "License is no longer active." },
      res.status
    );
  }

  const lic = data?.license && typeof data.license === "object" ? data.license : data;
  const plan = resolvePlanFromLicense(data) || "PRO";
  const status = String(lic?.status || data?.status || "").toLowerCase();
  const active = status === "active";
  return jsonResponse(request, {
    valid: active,
    revoked: !active,
    plan,
    status: lic?.status || data?.status || "unknown",
    expiresAt: lic?.expires_at || data?.expires_at || null,
  });
}

async function handleCheckoutVerify(request, env) {
  const url = new URL(request.url);
  const okSig = await verifyCreemRedirectSignature(url.searchParams, env.CREEM_API_KEY);
  if (!okSig) {
    return jsonResponse(request, { valid: false, error: "Invalid checkout redirect signature." }, 403);
  }

  const productId = url.searchParams.get("product_id") || "";
  const checkoutId = url.searchParams.get("checkout_id") || "";
  const plan = STEPCAST_PRODUCTS[productId] || (url.searchParams.get("plan") || "MONTHLY").toUpperCase();

  let licenseKey = null;
  if (checkoutId) {
    try {
      const cRes = await fetch(`${CREEM_BASE}/checkouts?checkout_id=${encodeURIComponent(checkoutId)}`, {
        headers: creemHeaders(env.CREEM_API_KEY),
      });
      if (cRes.ok) {
        const cData = await cRes.json();
        licenseKey =
          cData?.license?.key ||
          cData?.order?.license?.key ||
          cData?.feature?.license?.key ||
          cData?.product?.features?.find?.((f) => f?.license?.key)?.license?.key ||
          null;
      }
    } catch (_) {
      // Non-fatal: Creem also delivers the license key via receipt email
    }
  }

  return jsonResponse(request, {
    valid: true,
    plan: plan === "LIFETIME" ? "LIFETIME" : plan === "ANNUAL" ? "ANNUAL" : "MONTHLY",
    checkoutId,
    licenseKey,
    emailDelivered: true,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Block common vulnerability scanners immediately with zero upstream calls
    if (SCANNER_PATH_RX.test(url.pathname)) {
      return new Response(null, {
        status: 404,
        headers: {
          "X-Robots-Tag": "noindex, nofollow",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    if (url.pathname === "/robots.txt") {
      return new Response("User-agent: *\nDisallow: /\n", {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    if (request.method === "OPTIONS") {
      const origin = request.headers.get("Origin") || "";
      if (origin && !resolveAllowedOrigin(origin)) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: securityHeaders(request) });
    }

    if (!env?.CREEM_API_KEY) {
      return jsonResponse(request, { valid: false, error: "Server missing CREEM_API_KEY secret" }, 500);
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return jsonResponse(request, { ok: true, service: "stepcast-license-api", version: "1.2.0" });
    }
    if (url.pathname === "/api/v1/license/activate" && request.method === "POST") {
      return handleActivate(request, env);
    }
    if (url.pathname === "/api/v1/license/validate" && request.method === "POST") {
      return handleValidate(request, env);
    }
    if (url.pathname === "/api/v1/checkout/verify" && request.method === "GET") {
      return handleCheckoutVerify(request, env);
    }

    return jsonResponse(request, { error: "Not found" }, 404);
  },
};
