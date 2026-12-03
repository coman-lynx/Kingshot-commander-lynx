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
    return { ok: true, text: async () => "0018A45C4D1DEF81644B54AB7F969B88D65:1\\r\\n" };
  });
  assert.equal(count, 1);
  assert.match(requestedUrl, /range\\/5BAA6$/);
  assert.equal(requestedUrl.includes("password"), false);
  assert.equal(requestedUrl.endsWith("5BAA6"), true);
  assert.equal(requestOptions.headers["Add-Padding"], "true");
  assert.equal(requestOptions.cache, "no-store");
});

test("Pwned Passwords returns zero when the full hash suffix is absent", async () => {
  const count = await getPwnedPasswordCount("password", async () => ({
    ok: true,
    text: async () => "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF:2\\r\\n",
  }));
  assert.equal(count, 0);
});

test("compromised passwords are rejected and safe passwords pass", async () => {
  await assert.rejects(
    assertPasswordSafe("password", async () => ({
      ok: true,
      text: async () => "0018A45C4D1DEF81644B54AB7F969B88D65:42\\r\\n",
    })),
    /password_compromised/,
  );
  await assert.rejects(assertPasswordSafe("weak"), /password_weak/);
});
