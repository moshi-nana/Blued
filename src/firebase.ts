import { supabase } from './supabase';

export const db = {}; // dummy object for signatures
export const auth = {
  signOut: () => supabase.auth.signOut()
};
export const googleProvider = { providerId: 'google' };

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  console.error("Database Error:", error, operationType, path);
  throw error;
}
