/**
 * StepCast Zero-Cost License Verification & Checkout Signature Worker (Cloudflare Workers)
 * Keeps CREEM_API_KEY strictly server-side in encrypted Worker Secrets.
 *
 * Endpoints:
 *   GET  /health
 *   POST /api/v1/license/activate   { key, instanceName }
 *   POST /api/v1/license/validate   { key, instanceId }
 *   GET  /api/v1/checkout/verify    ?checkout_id=...&order_id=...&product_id=...&signature=...
 */

const STEPCAST_PRODUCTS = {
  prod_7aJxnSBIOpraZokmy5pLmj: "MONTHLY",
  prod_4Y7MW1neqOYemz5t0zA04G: "ANNUAL",
};

const CREEM_BASE = "https://api.creem.io/v1";

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function jsonResponse(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(request),
    },
  });
}

async function sha256Hex(input) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Verifies Creem redirect signature per docs.creem.io:
 *   key1=val1|key2=val2|...|salt={apiKey}  (preserving incoming order, excluding empty & signature)
 */
export async function verifyCreemRedirectSignature(searchParams, apiKey) {
  const incomingSig = (searchParams.get("signature") || "").trim().toLowerCase();
  if (!incomingSig) return false;
  const parts = [];
  for (const [k, v] of searchParams.entries()) {
    if (k === "signature" || v === "" || v === null || v === undefined) continue;
    parts.push(`${k}=${v}`);
  }
  if (parts.length === 0) return false;
  parts.push(`salt=${apiKey}`);
  const expected = await sha256Hex(parts.join("|"));
  return expected === incomingSig;
}

function resolvePlanFromLicense(data) {
  const pid = data?.product_id || data?.product?.id || "";
  if (pid && STEPCAST_PRODUCTS[pid]) return STEPCAST_PRODUCTS[pid];
  const name = String(data?.product?.name || "").toLowerCase();
  if (name.includes("annual") || name.includes("year")) return "ANNUAL";
  if (name.includes("monthly") || name.includes("month")) return "MONTHLY";
  return pid ? null : "PRO";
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
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.CREEM_API_KEY,
    },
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

  const active = String(data.status || "").toLowerCase() === "active";
  return jsonResponse(request, {
    valid: active,
    plan,
    status: data.status || "unknown",
    instanceId: data.instance?.id || "",
    expiresAt: data.expires_at || null,
    activationLimit: data.activation_limit ?? null,
    activationUsage: data.activation ?? null,
    error: active ? null : `License status is ${data.status || "inactive"}.`,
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
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.CREEM_API_KEY,
    },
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

  const plan = resolvePlanFromLicense(data) || "PRO";
  const status = String(data.status || "").toLowerCase();
  const active = status === "active";
  return jsonResponse(request, {
    valid: active,
    revoked: !active,
    plan,
    status: data.status || "unknown",
    expiresAt: data.expires_at || null,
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

  // Attempt to retrieve issued license key directly from Creem checkout details if available
  let licenseKey = null;
  if (checkoutId) {
    try {
      const cRes = await fetch(`${CREEM_BASE}/checkouts?checkout_id=${encodeURIComponent(checkoutId)}`, {
        headers: { "x-api-key": env.CREEM_API_KEY },
      });
      if (cRes.ok) {
        const cData = await cRes.json();
        licenseKey =
          cData?.license?.key ||
          cData?.order?.license?.key ||
          cData?.feature?.license?.key ||
          null;
      }
    } catch (_) {
      // Non-fatal: customer always receives the license key via Creem receipt email
    }
  }

  return jsonResponse(request, {
    valid: true,
    plan: plan === "ANNUAL" ? "ANNUAL" : "MONTHLY",
    checkoutId,
    licenseKey,
    emailDelivered: true,
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    if (!env?.CREEM_API_KEY) {
      return jsonResponse(request, { valid: false, error: "Server missing CREEM_API_KEY secret" }, 500);
    }
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return jsonResponse(request, { ok: true, service: "stepcast-license-api", version: "1.0.0" });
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
