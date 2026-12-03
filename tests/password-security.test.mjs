import test from "node:test";
import assert from "node:assert/strict";
import { isStrongPassword, getPwnedPasswordCount, assertPasswordSafe } from "../src/lib/password-security.js";

test("password strength requires length, upper/lowercase, digit and allowed symbol", () => {
  assert.equal(isStrongPassword("SafePassword9!"), true);
  assert.equal(isStrongPassword("shortA1!"), false);
  assert.equal(isStrongPassword("alllowercase123!"), false);
  assert.equal(isStrongPassword("NoDigitsHere!!"), false);
  assert.equal(isStrongPassword("NoSymbol12345"), false);
  assert.equal(isStrongPassword("Has Space 123A!"), true);
});

test("Pwned Passwords query sends only a five-character SHA-1 prefix", async () => {
  let requestedUrl = "";
  let requestOptions;
  const count = await getPwnedPasswordCount("password", async (url, options) => {
    requestedUrl = String(url);
    requestOptions = options;
    return { ok: true, text: async () => "1E4C9B93F3F0682250B6CF8331B7EE68FD8:1\r\n" };
  });
  assert.equal(count, 1);
  assert.match(requestedUrl, /range\/5BAA6$/);
  assert.equal(requestedUrl, "https://api.pwnedpasswords.com/range/5BAA6");
  assert.equal(requestedUrl.endsWith("5BAA6"), true);
  assert.equal(requestOptions.headers["Add-Padding"], "true");
  assert.equal(requestOptions.cache, "no-store");
});

test("Pwned Passwords returns zero when the full hash suffix is absent", async () => {
  const count = await getPwnedPasswordCount("password", async () => ({
    ok: true,
    text: async () => "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF:2\r\n",
  }));
  assert.equal(count, 0);
});

test("compromised passwords are rejected and safe passwords pass", async () => {
  const password = "SafePassword9!";
  const digest = await globalThis.crypto.subtle.digest("SHA-1", new TextEncoder().encode(password));
  const suffix = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("").slice(5).toUpperCase();
  await assert.rejects(
    assertPasswordSafe(password, async () => ({
      ok: true,
      text: async () => `${suffix}:42\r\n`,
    })),
    /password_compromised/,
  );
  const safe = await assertPasswordSafe(password, async () => ({
    ok: true,
    text: async () => "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF:0\r\n",
  }));
  assert.equal(safe, true);
  await assert.rejects(assertPasswordSafe("weak"), /password_weak/);
});

test("exposure check fails closed when the service is unavailable", async () => {
  await assert.rejects(
    getPwnedPasswordCount("password", async () => ({ ok: false, text: async () => "" })),
    /password_exposure_check_unavailable/,
  );
});
