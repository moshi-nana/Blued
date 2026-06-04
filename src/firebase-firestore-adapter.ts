import { supabase } from './supabase';
import { v4 as uuidv4 } from 'uuid';

export const collection = (db: any, path: string) => {
  return { path };
};

export const doc = (collectionOrDb: any, pathOrId?: string, id?: string) => {
  if (typeof collectionOrDb === 'object' && collectionOrDb.path) {
    // collection(db, 'users/uid/transactions') -> { path: 'users/uid/transactions' }
    return { path: collectionOrDb.path, id: pathOrId || uuidv4() };
  }
  // doc(db, 'users', uid)
  if (id) {
    return { path: pathOrId, id };
  }
  // doc(db, 'users/uid/transactions', 'id')
  const parts = pathOrId!.split('/');
  const docId = parts.pop();
  return { path: parts.join('/'), id: docId };
};

export const serverTimestamp = () => new Date().toISOString();

export const setDoc = async (ref: any, data: any, options?: { merge: boolean }) => {
  let table = getTableName(ref.path);
  if (!table) return;
  const payload = { ...data };
  
  if (table === 'transactions') {
     // Ensure specific structure
     payload.id = ref.id;
  } else if (table === 'users') {
     payload.id = ref.id;
  }

  // Convert createdAt and updatedAt to created_at and updated_at
  if ('createdAt' in payload) {
    payload.created_at = payload.createdAt;
    delete payload.createdAt;
  }
  if ('updatedAt' in payload) {
    payload.updated_at = payload.updatedAt;
    delete payload.updatedAt;
  }

  const { error } = await supabase.from(table).upsert(payload);
  if (error) {
    const errMsg = error.message || '';
    if (errMsg.includes('created_at') || errMsg.includes('updated_at') || errMsg.includes('createdAt') || errMsg.includes('updatedAt') || errMsg.toLowerCase().includes('column')) {
       console.warn("Retrying insert/upsert without created_at/updated_at fields:", error);
       const retryPayload = { ...payload };
       delete retryPayload.created_at;
       delete retryPayload.updated_at;
       delete retryPayload.createdAt;
       delete retryPayload.updatedAt;
       const { error: retryError } = await supabase.from(table).upsert(retryPayload);
       if (retryError) throw retryError;
    } else {
       throw error;
    }
  }
};

export const getDoc = async (ref: any) => {
  let table = getTableName(ref.path);
  if (!table) return { exists: () => false, data: () => null };

  const { data, error } = await supabase.from(table).select('*').eq('id', ref.id).single();
  if (error || !data) return { exists: () => false, data: () => null };

  // Map snake_case timestamps back to camelCase
  const mappedData = { ...data };
  if ('created_at' in mappedData && !('createdAt' in mappedData)) {
    mappedData.createdAt = mappedData.created_at;
  }
  if ('updated_at' in mappedData && !('updatedAt' in mappedData)) {
    mappedData.updatedAt = mappedData.updated_at;
  }

  return {
    exists: () => true,
    data: () => mappedData,
    id: mappedData.id
  };
};

export const getDocs = async (ref: any) => {
  let table = getTableName(ref.path);
  if (!table) throw new Error("Table not mapped");

  let authUserId = getUserIdFromPath(ref.path);
  
  let q = supabase.from(table).select('*');
  if (authUserId && table === 'transactions') {
    q = q.eq('ownerId', authUserId);
  }

  const { data, error } = await q;
  if (error) throw error;

  return {
    docs: (data || []).map(d => {
      const mappedData = { ...d };
      if ('created_at' in mappedData && !('createdAt' in mappedData)) {
        mappedData.createdAt = mappedData.created_at;
      }
      if ('updated_at' in mappedData && !('updatedAt' in mappedData)) {
        mappedData.updatedAt = mappedData.updated_at;
      }
      return {
        id: mappedData.id,
        data: () => mappedData
      };
    })
  };
};

export const deleteDoc = async (ref: any) => {
  let table = getTableName(ref.path);
  if (!table) return;

  const { error } = await supabase.from(table).delete().eq('id', ref.id);
  if (error) throw error;
};

export const onSnapshot = (ref: any, onNext: (snapshot: any) => void, onError?: (error: any) => void) => {
  // Supabase realtime is tricky without explicit table setup. We will do a one-time fetch and interval polling, 
  // or just depend on manual state updates. Since App.tsx sets snapshot up, let's poll slowly for simplicity
  // just so it works smoothly. Or use Supabase realtime channel. Let's do a fetch immediately!
  
  let isSubscribed = true;
  const fetchData = async () => {
    try {
      const snap = await getDocs(ref);
      if (isSubscribed) onNext(snap);
    } catch (e) {
      if (isSubscribed && onError) onError(e);
    }
  };
  
  fetchData();
  const interval = setInterval(fetchData, 10000); // 10 seconds polling to mock realtime
  
  return () => {
    isSubscribed = false;
    clearInterval(interval);
  };
};

export const writeBatch = (db: any) => {
  const operations: any[] = [];
  return {
    set: (ref: any, data: any) => {
      operations.push({ type: 'set', ref, data });
    },
    delete: (ref: any) => {
      operations.push({ type: 'delete', ref });
    },
    commit: async () => {
      for (const op of operations) {
         if (op.type === 'set') {
           await setDoc(op.ref, op.data);
         } else if (op.type === 'delete') {
           await deleteDoc(op.ref);
         }
      }
    }
  };
};

// Helper for 'users/123/transactions' -> 'transactions', 'users' -> 'users'
function getTableName(path: string) {
  if (path.includes('transactions')) return 'transactions';
  if (path.startsWith('users')) return 'users';
  return path.split('/')[0];
}

function getUserIdFromPath(path: string) {
  if (path.startsWith('users/')) {
    return path.split('/')[1];
  }
  return null;
}

export const query = (col: any, ...args: any[]) => col;
export const where = (field: string, op: string, val: any) => ({field, op, val});
export const updateDoc = async (ref: any, data: any) => setDoc(ref, data, { merge: true });
