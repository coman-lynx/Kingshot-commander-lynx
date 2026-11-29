import { createClient } from "@supabase/supabase-js";

// This is the project's public publishable key, not a secret.
// Environment values may override it for local or preview builds.
const url = import.meta.env.VITE_SUPABASE_URL || "https://eqsfjshkljvmlcvnwgco.supabase.co";
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_uJZqX6h9O5V-dWfvwWIftA_JMOtjX9l";

export const supabase = createClient(url, publishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});