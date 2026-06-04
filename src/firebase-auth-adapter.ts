import { supabase } from './supabase';

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
}

const mapUser = (suUser: any): User | null => {
  if (!suUser) return null;
  return {
    uid: suUser.id,
    email: suUser.email,
    displayName: suUser.user_metadata?.displayName || suUser.user_metadata?.full_name || null,
  };
};

export const onAuthStateChanged = (authObj: any, callback: (user: User | null) => void) => {
  supabase.auth.getSession().then(({ data }) => {
    callback(mapUser(data.session?.user));
  });

  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(mapUser(session?.user));
  });

  return () => {
    subscription.unsubscribe();
  };
};

export const signInWithEmailAndPassword = async (authObj: any, email: string, pass: string) => {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass });
  if (error) throw error;
  return { user: mapUser(data.user) };
};

export const createUserWithEmailAndPassword = async (authObj: any, email: string, pass: string) => {
  const { data, error } = await supabase.auth.signUp({ email, password: pass });
  if (error) throw error;
  return { user: mapUser(data.user), rawUser: data.user };
};

export const updateProfile = async (userObj: any, { displayName }: { displayName: string }) => {
  const { error } = await supabase.auth.updateUser({
    data: { displayName }
  });
  if (error) throw error;
};

export const getRedirectResult = async (authObj: any) => {
  // Supabase redirect result handled automatically by onAuthStateChange, but if there's error in fragment:
  if (typeof window !== 'undefined') {
    const hash = window.location.hash;
    if (hash && hash.includes('error_description=')) {
      const msg = decodeURIComponent(hash.split('error_description=')[1].split('&')[0]);
      throw new Error(msg.replace(/\+/g, ' '));
    }
  }
  return null;
};

export const signInWithRedirect = async (authObj: any, provider: any) => {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: provider.providerId,
    options: {
       redirectTo: window.location.origin,
    }
  });
  if (error) throw error;
};

export const signInWithPopup = async (authObj: any, provider: any) => {
  // Supabase OAuth defaults to redirect. We will just use signInWithOAuth (redirect).
  return signInWithRedirect(authObj, provider);
};

export const signInWithCredential = async (authObj: any, credential: any) => {
  // Native Google Auth token
  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: credential.token,
  });
  if (error) throw error;
};

export class GoogleAuthProvider {
  providerId = 'google';
  static credential(token: string) {
    return { token };
  }
}
