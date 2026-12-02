import { isSupabaseConfigured, supabase } from './supabaseClient';

/**
 * Retrieves the current Supabase auth session, or null when unauthenticated/unconfigured.
 */
export async function getCurrentSession() {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw new Error(error.message || 'Unable to verify session.');
  }
  return data?.session ?? null;
}

/**
 * Subscribes to Supabase auth state changes.
 * Returns an unsubscribe function.
 */
export function subscribeToAuthChanges(callback) {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }

  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session ?? null);
  });

  return () => {
    data?.subscription?.unsubscribe();
  };
}

/**
 * Signs in an existing registered user with email and password.
 * @param {string} email
 * @param {string} password
 */
export async function signInWithCredentials(email, password) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw new Error(error.message || 'Invalid login credentials.');
  }

  return data.session;
}

/**
 * Signs out the currently authenticated user.
 */
export async function signOutUser() {
  if (!isSupabaseConfigured || !supabase) return;

  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message || 'Failed to sign out.');
  }
}
