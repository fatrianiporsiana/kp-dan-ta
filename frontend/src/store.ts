import { useState } from 'react';
import { clearAuthToken, http, setAuthToken } from './lib/http';
import { Db, Role, User } from './types';

export { API } from './lib/http';

interface BackendUser {
  id: number;
  name: string;
  email: string;
  nim?: string;
  nomor_induk?: string;
  roles?: Array<string | { name?: string }>;
}

interface AuthPayload {
  user?: BackendUser;
  token?: string;
  access_token?: string;
}

function extractAuthPayload(res: unknown): { user: BackendUser; token: string } {
  const root = (res && typeof res === 'object' ? res : {}) as { data?: AuthPayload } & AuthPayload;
  const payload = root.data && typeof root.data === 'object' ? root.data : root;
  const token = payload.token ?? payload.access_token;
  if (!payload.user || !token) {
    throw new Error('Format respons autentikasi dari server tidak valid.');
  }
  return { user: payload.user, token };
}

function extractUserPayload(res: unknown): BackendUser {
  const root = (res && typeof res === 'object' ? res : {}) as {
    data?: { user?: BackendUser } & BackendUser;
    user?: BackendUser;
  };
  const user =
    root.data?.user ??
    root.user ??
    (root.data && 'id' in root.data ? (root.data as BackendUser) : undefined);
  if (!user || typeof user.id === 'undefined') {
    throw new Error('Format data pengguna dari server tidak valid.');
  }
  return user;
}

function normalizeRoles(rawRoles: Array<string | { name?: string }> = []): Role[] {
  const out = new Set<Role>();
  for (const raw of rawRoles) {
    const r = typeof raw === 'string' ? raw : raw?.name;
    if (r === 'dosen') {
      out.add('dosen_pembimbing');
      out.add('dosen_penguji');
    } else if (
      r === 'mahasiswa' ||
      r === 'dosen_pembimbing' ||
      r === 'dosen_penguji' ||
      r === 'kaprodi' ||
      r === 'sekprodi' ||
      r === 'staff' ||
      r === 'super_admin'
    ) {
      out.add(r);
    }
  }
  return Array.from(out);
}

export function mapBackendUser(raw: BackendUser): User {
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    nim: raw.nim ?? raw.nomor_induk,
    roles: normalizeRoles(raw.roles),
  };
}

export async function login(loginInput: string, pw: string): Promise<User> {
  const res = await http<unknown>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ login: loginInput.trim(), password: pw }),
  });
  const { user, token } = extractAuthPayload(res);
  setAuthToken(token);
  return mapBackendUser(user);
}

export async function loginGoogle(credential: string): Promise<User> {
  const res = await http<unknown>('/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });
  const { user, token } = extractAuthPayload(res);
  setAuthToken(token);
  return mapBackendUser(user);
}

export async function fetchMe(): Promise<User> {
  const res = await http<unknown>('/auth/me');
  return mapBackendUser(extractUserPayload(res));
}

export async function updateProfile(payload: { name?: string; email?: string }): Promise<User> {
  const res = await http<unknown>('/auth/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return mapBackendUser(extractUserPayload(res));
}

export async function changePassword(payload: {
  current_password: string;
  password: string;
  password_confirmation: string;
}): Promise<string> {
  const res = await http<{ message?: string }>('/auth/password', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.message || 'Password berhasil diganti.';
}

export async function logoutApi(): Promise<void> {
  try {
    await http('/auth/logout', { method: 'POST' });
  } catch {
    // Best-effort logout
  } finally {
    clearAuthToken();
  }
}

const K='kp_db';const I={status:'NONE'} as const;
const init=():Db=>({reg:{...I},c1:{...I},c2:{...I},ext:{...I},notifs:[]});
export const loadDb=():Db=>{try{return JSON.parse(localStorage.getItem(K)||'')}catch{return init()}};
export const saveDb=(d:Db)=>localStorage.setItem(K,JSON.stringify(d));
export const notify=(d:Db,text:string):Db=>({...d,notifs:[{id:Date.now(),text,read:false},...d.notifs]});
export function useDb():[Db,(f:(d:Db)=>Db)=>void]{
  const [db,set]=useState<Db>(loadDb);
  return [db,f=>{const n=f(loadDb());saveDb(n);set(n)}]}
