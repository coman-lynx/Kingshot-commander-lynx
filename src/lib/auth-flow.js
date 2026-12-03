export function buildAuthRedirectUrl(origin, baseUrl, route) {
  return `${origin}${baseUrl}${route}`;
}

export async function submitAuthRequest({ auth, mode, email, password, redirectTo, assertPasswordSafe }) {
  const normalizedEmail = email.trim();
  let result;

  if (mode === "forgot") {
    result = await auth.resetPasswordForEmail(normalizedEmail, { redirectTo });
  } else if (mode === "signup") {
    await assertPasswordSafe(password);
    result = await auth.signUp({
      email: normalizedEmail,
      password,
      options: { emailRedirectTo: redirectTo },
    });
  } else if (mode === "signin") {
    result = await auth.signInWithPassword({ email: normalizedEmail, password });
  } else {
    throw new Error("unsupported_auth_mode");
  }

  if (result.error) throw result.error;
  return { mode, data: result.data };
}

export async function completePasswordRecovery({ auth, password, confirmPassword, assertPasswordSafe }) {
  if (password !== confirmPassword) throw new Error("password_mismatch");

  const { data, error } = await auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error("recovery_session_missing");

  await assertPasswordSafe(password);
  const { error: updateError } = await auth.updateUser({ password });
  if (updateError) throw updateError;
  return true;
}

export function initializeAuthSession(auth, { onSession, onReady }) {
  let active = true;
  let authEventReceived = false;
  const { data: { subscription } } = auth.onAuthStateChange((_event, nextSession) => {
    authEventReceived = true;
    if (active) {
      onSession(nextSession);
      onReady();
    }
  });

  auth.getSession().then(({ data, error }) => {
    if (active && !authEventReceived) {
      onSession(error ? null : data.session);
      onReady();
    }
  }).catch(() => {
    if (active && !authEventReceived) {
      onSession(null);
      onReady();
    }
  });

  return () => {
    active = false;
    subscription.unsubscribe();
  };
}

export async function signOutUser(auth) {
  const { error } = await auth.signOut();
  if (error) throw error;
  return true;
}
