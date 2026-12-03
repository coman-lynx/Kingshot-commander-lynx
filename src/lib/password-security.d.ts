export function isStrongPassword(value: string): boolean;
export function getPwnedPasswordCount(password: string, fetcher?: typeof fetch): Promise<number>;
export function assertPasswordSafe(password: string, fetcher?: typeof fetch): Promise<true>;
export function passwordSafetyMessage(error: unknown, language?: "ar" | "en"): string;
