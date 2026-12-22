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
  roles?: string[];
}

function normalizeRoles(rawRoles: string[] = []): Role[] {
  const out = new Set<Role>();
  for (const r of rawRoles) {
    if (r === 'dosen') {
      out.add('dosen_pembimbing');
      out.add('dosen_penguji');
    } else if (
      r === 'mahasiswa' ||
      r === 'dosen_pembimbing' ||
      r === 'dosen_penguji' ||
      r === 'kaprodi' ||
      r === 'sekprodi' ||
      r === 'staff'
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
  const res = await http<{ data: { user: BackendUser; token: string } }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ login: loginInput.trim(), password: pw }),
  });
  setAuthToken(res.data.token);
  return mapBackendUser(res.data.user);
}

export async function loginGoogle(credential: string): Promise<User> {
  const res = await http<{ data: { user: BackendUser; token: string } }>('/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });
  setAuthToken(res.data.token);
  return mapBackendUser(res.data.user);
}

export async function fetchMe(): Promise<User> {
  const res = await http<{ data: { user: BackendUser } }>('/auth/me');
  return mapBackendUser(res.data.user);
}

export async function updateProfile(payload: { name?: string; email?: string }): Promise<User> {
  const res = await http<{ data: { user: BackendUser } }>('/auth/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return mapBackendUser(res.data.user);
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
