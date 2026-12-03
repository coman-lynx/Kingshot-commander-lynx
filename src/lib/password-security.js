const SPECIAL_CHARACTERS = new Set("!@#$%^&*()_+-=[]{};':\"\\|<>?,./`~");

export function isStrongPassword(value) {
  return typeof value === "string"
    && value.length >= 12
    && /[a-z]/.test(value)
    && /[A-Z]/.test(value)
    && /[0-9]/.test(value)
    && [...value].some((character) => SPECIAL_CHARACTERS.has(character));
}

export async function getPwnedPasswordCount(password, fetcher = globalThis.fetch) {
  if (typeof password !== "string" || !password.length) {
    throw new Error("password_exposure_check_unavailable");
  }
  if (!globalThis.crypto?.subtle || typeof fetcher !== "function") {
    throw new Error("password_exposure_check_unavailable");
  }

  try {
    const digest = await globalThis.crypto.subtle.digest(
      "SHA-1",
      new TextEncoder().encode(password),
    );
    const hash = [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);

    // Only the first five SHA-1 characters leave the browser (k-anonymity).
    // The full password and full hash are compared locally and never transmitted.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      response = await fetcher(
        `https://api.pwnedpasswords.com/range/${prefix}`,
        {
          method: "GET",
          headers: { "Add-Padding": "true" },
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal: controller.signal,
        },
      );
    } finally {
      clearTimeout(timeoutId);
    }
    if (!response.ok) throw new Error("password_exposure_check_unavailable");

    const body = await response.text();
    for (const line of body.split(/\r?\n/)) {
      const separator = line.indexOf(":");
      if (separator < 0) continue;
      const candidateSuffix = line.slice(0, separator).trim().toUpperCase();
      if (candidateSuffix !== suffix) continue;
      const count = Number(line.slice(separator + 1).trim());
      return Number.isSafeInteger(count) && count > 0 ? count : 0;
    }
    return 0;
  } catch {
    throw new Error("password_exposure_check_unavailable");
  }
}

export async function assertPasswordSafe(password, fetcher = globalThis.fetch) {
  if (!isStrongPassword(password)) throw new Error("password_weak");
  const count = await getPwnedPasswordCount(password, fetcher);
  if (count > 0) throw new Error("password_compromised");
  return true;
}

export function passwordSafetyMessage(error, language = "en") {
  const code = error instanceof Error ? error.message : "";
  if (code === "password_weak") {
    return language === "ar"
      ? "كلمة المرور لازم تكون 12 حرفًا على الأقل، وبها حرف كبير وصغير ورقم ورمز خاص."
      : "Use at least 12 characters with uppercase, lowercase, a number and a symbol.";
  }
  if (code === "password_compromised") {
    return language === "ar"
      ? "كلمة المرور ظهرت في تسريبات معروفة. اختَر كلمة مرور مختلفة تمامًا."
      : "This password appears in known data breaches. Choose a different password.";
  }
  if (code === "password_exposure_check_unavailable") {
    return language === "ar"
      ? "تعذر التحقق من تسريبات كلمات المرور الآن. لم يتم تغيير كلمة المرور؛ حاول مرة أخرى."
      : "Password exposure checking is temporarily unavailable. Your password was not changed; try again.";
  }
  return error instanceof Error ? error.message : (language === "ar" ? "حدث خطأ غير متوقع." : "An unexpected error occurred.");
}
