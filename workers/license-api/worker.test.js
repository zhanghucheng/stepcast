import { describe, expect, test } from "bun:test";
import worker, { verifyCreemRedirectSignature } from "./worker.js";

async function sha256(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

describe("StepCast License Worker", () => {
  test("verifies valid Creem redirect signature and rejects tampered query", async () => {
    const apiKey = "creem_test_secret_123";
    const canonical = "checkout_id=ch_123|order_id=ord_456|product_id=prod_7aJxnSBIOpraZokmy5pLmj|salt=" + apiKey;
    const sig = await sha256(canonical);

    const validParams = new URLSearchParams(
      `checkout_id=ch_123&order_id=ord_456&product_id=prod_7aJxnSBIOpraZokmy5pLmj&signature=${sig}`
    );
    expect(await verifyCreemRedirectSignature(validParams, apiKey)).toBe(true);

    const tampered = new URLSearchParams(
      `checkout_id=ch_999&order_id=ord_456&product_id=prod_7aJxnSBIOpraZokmy5pLmj&signature=${sig}`
    );
    expect(await verifyCreemRedirectSignature(tampered, apiKey)).toBe(false);
  });

  test("health endpoint returns 200 with CORS headers", async () => {
    const req = new Request("https://license.stepcast.meloza.app/health", {
      headers: { Origin: "https://stepcast.meloza.app" },
    });
    const res = await worker.fetch(req, { CREEM_API_KEY: "dummy" });
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://stepcast.meloza.app");
    const json = await res.json();
    expect(json.ok).toBe(true);
  });

  test("rejects short invalid keys before hitting Creem upstream", async () => {
    const req = new Request("https://license.stepcast.meloza.app/api/v1/license/activate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: "bad", instanceName: "MacBook" }),
    });
    const res = await worker.fetch(req, { CREEM_API_KEY: "dummy" });
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.valid).toBe(false);
  });
});
