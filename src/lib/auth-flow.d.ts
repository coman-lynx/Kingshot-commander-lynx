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

type SessionLike = { user?: { id?: string } } | null;
type AuthSubscription = { unsubscribe: () => void };
export function initializeAuthSession(auth: {
  onAuthStateChange: (callback: (event: string, session: SessionLike) => void) => { data: { subscription: AuthSubscription } };
  getSession: () => Promise<{ data: { session: SessionLike }; error: Error | null }>;
}, callbacks: { onSession: (session: SessionLike) => void; onReady: () => void }): () => void;
export function signOutUser(auth: { signOut: () => Promise<{ error: Error | null }> }): Promise<true>;
