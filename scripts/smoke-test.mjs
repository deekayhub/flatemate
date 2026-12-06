/**
 * Unauthenticated production smoke test.
 *
 * Usage:
 *   node scripts/smoke-test.mjs https://your-domain.example
 *   SMOKE_BASE_URL=https://your-domain.example npm run test:smoke
 *
 * If the deployment is protected by Vercel Authentication, pass an automation
 * bypass secret so the requests are let through:
 *   VERCEL_AUTOMATION_BYPASS_SECRET=... npm run test:smoke
 *
 * The script only touches public routes. Authenticated flows are covered by
 * the database suite and the manual QA checklist in docs/QA.md.
 */
const baseUrl =
  process.argv[2] ?? process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

const headers = bypassSecret
  ? { "x-vercel-protection-bypass": bypassSecret }
  : undefined;

let failures = 0;
let checks = 0;

function pass(message) {
  checks += 1;
  console.log(`PASS: ${message}`);
}

function fail(message, detail) {
  failures += 1;
  checks += 1;
  console.error(`FAIL: ${message}`);

  if (detail) console.error(`      ${detail}`);
}

function expect(condition, message, detail) {
  if (condition) pass(message);
  else fail(message, detail);
}

async function get(path) {
  const url = new URL(path, baseUrl);
  const response = await fetch(url, { redirect: "manual", headers });
  const location = response.headers.get("location");

  if (
    location &&
    (location.includes("vercel.com/sso-api") ||
      location.includes("vercel.com/login"))
  ) {
    throw new Error(
      "The deployment is protected by Vercel Authentication. Set VERCEL_AUTOMATION_BYPASS_SECRET or disable deployment protection for the smoke-tested environment.",
    );
  }

  return { response, location, url };
}

async function expectPage(path, markers) {
  const { response, url } = await get(path);
  const body = await response.text();

  expect(
    response.status === 200,
    `${url.pathname} returns 200`,
    `received ${response.status}`,
  );

  for (const marker of markers) {
    expect(
      body.toLowerCase().includes(marker.toLowerCase()),
      `${url.pathname} contains "${marker}"`,
    );
  }
}

async function expectRedirect(path, expectedPrefix) {
  const { response, location, url } = await get(path);
  const isRedirect = [301, 302, 303, 307, 308].includes(response.status);

  expect(
    isRedirect,
    `${url.pathname} redirects unauthenticated visitors`,
    `received ${response.status}`,
  );

  if (!location) {
    fail(`${url.pathname} returns a Location header`);
    return;
  }

  const resolved = new URL(location, url);
  expect(
    `${resolved.pathname}${resolved.search}`.startsWith(expectedPrefix),
    `${url.pathname} redirects to ${expectedPrefix}`,
    `received ${resolved.pathname}${resolved.search}`,
  );
}

console.log(`Smoke testing ${baseUrl}\n`);

try {
  await expectPage("/login", ["FlatMate", "Sign in"]);
  await expectPage("/register", ["FlatMate", "Create"]);
  await expectPage("/forgot-password", ["FlatMate", "password"]);

  await expectRedirect("/dashboard", "/login?next=%2Fdashboard");
  await expectRedirect(
    "/rooms/11111111-1111-4111-8111-111111111111",
    "/login?next=%2Frooms%2F11111111-1111-4111-8111-111111111111",
  );

  // A malformed invitation renders its own invalid state instead of throwing.
  await expectPage("/invite/this-token-is-not-valid-000000", [
    "invitation",
  ]);

  await expectRedirect("/auth/callback", "/login?error=link-invalid");
  await expectRedirect("/auth/confirm", "/login?error=link-invalid");
} catch (error) {
  fail("smoke test completed", error instanceof Error ? error.message : error);
}

console.log(`\n${checks - failures}/${checks} checks passed.`);

if (failures > 0) {
  process.exitCode = 1;
}
