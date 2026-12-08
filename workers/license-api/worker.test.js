import { describe, expect, test } from "bun:test";
import worker, {
  resolveAllowedOrigin,
  resolvePlanFromLicense,
  verifyCreemRedirectSignature,
} from "./worker.js";

async function sha256(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

describe("StepCast License Worker v1.1.0", () => {
  test("verifies Creem redirect signature even when custom success_url params (plan, t) are present", async () => {
    const apiKey = "creem_test_secret_123";
    // Creem signs ONLY its official params, ignoring custom `plan` and `t` on default_success_url
    const canonical =
      "checkout_id=ch_123|order_id=ord_456|customer_id=cust_1|subscription_id=sub_1|product_id=prod_7aJxnSBIOpraZokmy5pLmj|salt=" +
      apiKey;
    const sig = await sha256(canonical);

    const paramsWithCustomPrefix = new URLSearchParams(
      `plan=monthly&t=legacy_tok&checkout_id=ch_123&order_id=ord_456&customer_id=cust_1&subscription_id=sub_1&product_id=prod_7aJxnSBIOpraZokmy5pLmj&signature=${sig}`
    );
    expect(await verifyCreemRedirectSignature(paramsWithCustomPrefix, apiKey)).toBe(true);

    const tampered = new URLSearchParams(
      `plan=monthly&checkout_id=ch_999&order_id=ord_456&customer_id=cust_1&subscription_id=sub_1&product_id=prod_7aJxnSBIOpraZokmy5pLmj&signature=${sig}`
    );
    expect(await verifyCreemRedirectSignature(tampered, apiKey)).toBe(false);
  });

  test("enforces strict CORS origin allowlist", () => {
    expect(resolveAllowedOrigin("https://stepcast.meloza.app")).toBe("https://stepcast.meloza.app");
    expect(resolveAllowedOrigin("http://127.0.0.1:54321")).toBe("http://127.0.0.1:54321");
    expect(resolveAllowedOrigin("https://stepcast.local")).toBe("https://stepcast.local");
    expect(resolveAllowedOrigin("chrome-extension://abcdefghijklmnop")).toBe("chrome-extension://abcdefghijklmnop");
    expect(resolveAllowedOrigin("https://evil-attacker.example")).toBeNull();
  });

  test("silently drops vulnerability scanner paths with 404 and robots.txt disallow", async () => {
    const envProbe = await worker.fetch(new Request("https://license.meloza.app/.env"), { CREEM_API_KEY: "dummy" });
    expect(envProbe.status).toBe(404);
    expect(envProbe.headers.get("X-Robots-Tag")).toContain("noindex");

    const wpProbe = await worker.fetch(new Request("https://license.meloza.app/wp-login.php"), { CREEM_API_KEY: "dummy" });
    expect(wpProbe.status).toBe(404);

    const robots = await worker.fetch(new Request("https://license.meloza.app/robots.txt"), { CREEM_API_KEY: "dummy" });
    expect(robots.status).toBe(200);
    expect(await robots.text()).toContain("Disallow: /");
  });

  test("resolves plan from flat and nested Creem license payloads including $29 Lifetime", () => {
    expect(resolvePlanFromLicense({ product_id: "prod_7aJxnSBIOpraZokmy5pLmj" })).toBe("MONTHLY");
    expect(resolvePlanFromLicense({ license: { product_id: "prod_4Y7MW1neqOYemz5t0zA04G" } })).toBe("ANNUAL");
    expect(resolvePlanFromLicense({ product_id: "prod_4yBJP9nwticGY76AgEbrUd" })).toBe("LIFETIME");
    expect(resolvePlanFromLicense({ status: "active" })).toBe("PRO");
    expect(resolvePlanFromLicense({ product_id: "prod_unrelated_other_app" })).toBeNull();
  });

  test("health endpoint returns 200 v1.1.0 with CORS for stepcast.meloza.app and rejects foreign preflight", async () => {
    const req = new Request("https://license.meloza.app/health", {
      headers: { Origin: "https://stepcast.meloza.app" },
    });
    const res = await worker.fetch(req, { CREEM_API_KEY: "dummy" });
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://stepcast.meloza.app");
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.version).toBe("1.2.0");

    const badPreflight = await worker.fetch(
      new Request("https://license.meloza.app/api/v1/license/activate", {
        method: "OPTIONS",
        headers: { Origin: "https://evil.example" },
      }),
      { CREEM_API_KEY: "dummy" }
    );
    expect(badPreflight.status).toBe(403);
  });
});
