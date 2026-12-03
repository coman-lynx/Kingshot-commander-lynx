import test from "node:test";
import assert from "node:assert/strict";
import { buildAuthRedirectUrl, submitAuthRequest, completePasswordRecovery, initializeAuthSession, signOutUser } from "../src/lib/auth-flow.js";

const safePassword = async (password) => {
  assert.equal(password, "SafePassword9!");
  return true;
};

test("auth redirect preserves the configured app base path", () => {
  assert.equal(
    buildAuthRedirectUrl("https://example.github.io", "/Kingshot-commander-lynx/", "reset-password"),
    "https://example.github.io/Kingshot-commander-lynx/reset-password",
  );
});

test("sign in trims email and sends credentials to Supabase", async () => {
  let received;
  const result = await submitAuthRequest({
    auth: { signInWithPassword: async (input) => { received = input; return { data: { session: { user: { id: "user-a" } } }, error: null }; } },
    mode: "signin", email: "  test@example.com ", password: "Secret123!",
  });
  assert.deepEqual(received, { email: "test@example.com", password: "Secret123!" });
  assert.equal(result.data.session.user.id, "user-a");
});

test("signup checks password safety before calling Supabase and uses confirmation redirect", async () => {
  let received;
  const result = await submitAuthRequest({
    auth: { signUp: async (input) => { received = input; return { data: { session: null, user: { id: "new-user" } }, error: null }; } },
    mode: "signup", email: " new@example.com ", password: "SafePassword9!",
    redirectTo: "https://example.com/confirm", assertPasswordSafe: safePassword,
  });
  assert.deepEqual(received, {
    email: "new@example.com", password: "SafePassword9!",
    options: { emailRedirectTo: "https://example.com/confirm" },
  });
  assert.equal(result.data.session, null);
});

test("weak signup password prevents any auth request", async () => {
  let called = false;
  await assert.rejects(submitAuthRequest({
    auth: { signUp: async () => { called = true; return { data: {}, error: null }; } },
    mode: "signup", email: "new@example.com", password: "weak",
    assertPasswordSafe: async () => { throw new Error("password_weak"); },
  }), /password_weak/);
  assert.equal(called, false);
});

test("password recovery email is trimmed and uses the reset redirect", async () => {
  let received;
  await submitAuthRequest({
    auth: { resetPasswordForEmail: async (...args) => { received = args; return { data: {}, error: null }; } },
    mode: "forgot", email: " user@example.com ", redirectTo: "https://example.com/reset-password",
  });
  assert.deepEqual(received, ["user@example.com", { redirectTo: "https://example.com/reset-password" }]);
});

test("Supabase auth errors are propagated", async () => {
  await assert.rejects(submitAuthRequest({
    auth: { signInWithPassword: async () => ({ data: null, error: new Error("Invalid login credentials") }) },
    mode: "signin", email: "user@example.com", password: "wrong",
  }), /Invalid login credentials/);
});

test("password recovery rejects mismatched confirmation before session lookup", async () => {
  let called = false;
  await assert.rejects(completePasswordRecovery({
    auth: { getSession: async () => { called = true; return { data: { session: {} }, error: null }; } },
    password: "SafePassword9!", confirmPassword: "DifferentPassword9!", assertPasswordSafe: safePassword,
  }), /password_mismatch/);
  assert.equal(called, false);
});

test("password recovery rejects missing or expired recovery session", async () => {
  await assert.rejects(completePasswordRecovery({
    auth: { getSession: async () => ({ data: { session: null }, error: null }) },
    password: "SafePassword9!", confirmPassword: "SafePassword9!", assertPasswordSafe: safePassword,
  }), /recovery_session_missing/);
});

test("password recovery validates password and updates only after a valid session", async () => {
  const calls = [];
  const result = await completePasswordRecovery({
    auth: {
      getSession: async () => { calls.push("session"); return { data: { session: { user: { id: "user-a" } } }, error: null }; },
      updateUser: async (input) => { calls.push(input); return { error: null }; },
    },
    password: "SafePassword9!", confirmPassword: "SafePassword9!", assertPasswordSafe: safePassword,
  });
  assert.equal(result, true);
  assert.deepEqual(calls, ["session", { password: "SafePassword9!" }]);
});

test("password recovery propagates session and update errors", async () => {
  await assert.rejects(completePasswordRecovery({
    auth: { getSession: async () => ({ data: { session: null }, error: new Error("session lookup failed") }) },
    password: "SafePassword9!", confirmPassword: "SafePassword9!", assertPasswordSafe: safePassword,
  }), /session lookup failed/);

  await assert.rejects(completePasswordRecovery({
    auth: {
      getSession: async () => ({ data: { session: {} }, error: null }),
      updateUser: async () => ({ error: new Error("update failed") }),
    },
    password: "SafePassword9!", confirmPassword: "SafePassword9!", assertPasswordSafe: safePassword,
  }), /update failed/);
});

test("session bootstrap subscribes before reading the stored session", async () => {
  const order = [];
  let callback;
  let resolveSession;
  const cleanup = initializeAuthSession({
    onAuthStateChange: (listener) => {
      order.push("subscribe");
      callback = listener;
      return { data: { subscription: { unsubscribe: () => order.push("unsubscribe") } } };
    },
    getSession: () => {
      order.push("getSession");
      return new Promise((resolve) => { resolveSession = resolve; });
    },
  }, { onSession: (session) => order.push(session?.user?.id ?? "signed-out"), onReady: () => order.push("ready") });

  assert.deepEqual(order, ["subscribe", "getSession"]);
  callback("SIGNED_IN", { user: { id: "event-user" } });
  resolveSession({ data: { session: { user: { id: "stale-user" } } }, error: null });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(order, ["subscribe", "getSession", "event-user", "ready"]);
  cleanup();
  assert.equal(order.at(-1), "unsubscribe");
});

test("session bootstrap restores persisted session when no auth event races", async () => {
  const order = [];
  initializeAuthSession({
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    getSession: async () => ({ data: { session: { user: { id: "persisted-user" } } }, error: null }),
  }, { onSession: (session) => order.push(session.user.id), onReady: () => order.push("ready") });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(order, ["persisted-user", "ready"]);
});

test("session bootstrap ignores late getSession results after an auth event", async () => {
  let callback;
  const order = [];
  initializeAuthSession({
    onAuthStateChange: (listener) => { callback = listener; return { data: { subscription: { unsubscribe() {} } } }; },
    getSession: async () => ({ data: { session: null }, error: null }),
  }, { onSession: (session) => order.push(session?.user?.id ?? "signed-out"), onReady: () => order.push("ready") });
  callback("SIGNED_IN", { user: { id: "fresh-user" } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(order, ["fresh-user", "ready"]);
});

test("session cleanup ignores auth events after unmount", () => {
  let callback;
  const order = [];
  const cleanup = initializeAuthSession({
    onAuthStateChange: (listener) => { callback = listener; return { data: { subscription: { unsubscribe() {} } } }; },
    getSession: () => new Promise(() => {}),
  }, { onSession: (session) => order.push(session), onReady: () => order.push("ready") });
  cleanup();
  callback("SIGNED_OUT", null);
  assert.deepEqual(order, []);
});

test("logout calls Supabase signOut and propagates failures", async () => {
  let called = false;
  assert.equal(await signOutUser({ signOut: async () => { called = true; return { error: null }; } }), true);
  assert.equal(called, true);
  await assert.rejects(signOutUser({ signOut: async () => ({ error: new Error("sign out failed") }) }), /sign out failed/);
});
