import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { clearAuthToken, getAuthToken, setOnUnauthorized } from './lib/http';
import { fetchMe, logoutApi } from './store';
import { User, Role, Mod } from './types';

interface S {
  user: User | null;
  mod: Mod | null;
  role: Role | null;
}

interface C extends S {
  checking: boolean;
  signIn: (u: User) => void;
  updateUser: (u: User) => void;
  setMod: (m: Mod) => void;
  setRole: (r: Role) => void;
  signOut: () => void;
}

export const ROLE_LABEL: Record<Role, string> = {
  mahasiswa: 'Mahasiswa',
  dosen_pembimbing: 'Dosen Pembimbing',
  dosen_penguji: 'Dosen Penguji',
  kaprodi: 'Ketua Program Studi',
  sekprodi: 'Sekretaris Program Studi',
  staff: 'Staff',
  super_admin: 'Super Admin',
};

const empty: S = { user: null, mod: null, role: null };
const Ctx = createContext<C>(null as unknown as C);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [s, set] = useState<S>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('session') || '');
      return parsed && typeof parsed === 'object' ? parsed : empty;
    } catch {
      return empty;
    }
  });
  const [checking, setChecking] = useState<boolean>(() => Boolean(getAuthToken()));

  const up = (p: Partial<S>) =>
    set((o) => {
      const n = { ...o, ...p };
      localStorage.setItem('session', JSON.stringify(n));
      return n;
    });

  const clearLocalSession = () => {
    localStorage.removeItem('session');
    clearAuthToken();
    set(empty);
  };

  useEffect(() => {
    setOnUnauthorized(() => {
      localStorage.removeItem('session');
      set(empty);
    });
    return () => setOnUnauthorized(null);
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      if (s.user) clearLocalSession();
      setChecking(false);
      return;
    }

    let cancelled = false;
    fetchMe()
      .then((user) => {
        if (!cancelled) up({ user });
      })
      .catch(() => {
        if (!cancelled) clearLocalSession();
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const v: C = {
    ...s,
    checking,
    signIn: (u) => {
      setChecking(false);
      up({ user: u, mod: null, role: null });
    },
    updateUser: (u) => up({ user: u }),
    setMod: (m) => up({ mod: m, role: null }),
    setRole: (r) => up({ role: r }),
    signOut: () => {
      void logoutApi();
      clearLocalSession();
    },
  };

  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
