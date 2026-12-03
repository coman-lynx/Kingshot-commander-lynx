type AuthMode = "signin" | "signup" | "forgot";
type AuthClient = {
  signInWithPassword: (input: { email: string; password: string }) => Promise<{ data: any; error: Error | null }>;
  signUp: (input: { email: string; password: string; options: { emailRedirectTo: string } }) => Promise<{ data: any; error: Error | null }>;
  resetPasswordForEmail: (email: string, options: { redirectTo: string }) => Promise<{ data: any; error: Error | null }>;
  getSession: () => Promise<{ data: { session: any }; error: Error | null }>;
  updateUser: (input: { password: string }) => Promise<{ error: Error | null }>;
};
export function buildAuthRedirectUrl(origin: string, baseUrl: string, route: string): string;
export function submitAuthRequest(input: { auth: AuthClient; mode: AuthMode; email: string; password?: string; redirectTo: string; assertPasswordSafe: (password: string) => Promise<unknown> }): Promise<{ mode: AuthMode; data: any }>;
export function completePasswordRecovery(input: { auth: AuthClient; password: string; confirmPassword: string; assertPasswordSafe: (password: string) => Promise<unknown> }): Promise<true>;

export function initializeAuthSession(auth: any, callbacks: { onSession: (session: any) => void; onReady: () => void }): () => void;
export function signOutUser(auth: any): Promise<true>;
