import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../Auth';
import { clearAuthToken, setAuthToken } from '../lib/http';
import { fetchMe } from '../store';

export default function AuthCallback() {
  const [searchParams] = useSearchParams();
  const nav = useNavigate();
  const { signIn, setMod, setRole } = useAuth();
  const [statusText, setStatusText] = useState('Memproses autentikasi Google...');

  useEffect(() => {
    let active = true;
    const errorMsg = searchParams.get('error');
    const token = searchParams.get('token');

    if (errorMsg) {
      nav('/login', { replace: true, state: { error: errorMsg } });
      return;
    }

    if (!token) {
      nav('/login', {
        replace: true,
        state: { error: 'Token autentikasi Google tidak ditemukan.' },
      });
      return;
    }

    // Hapus token dari URL browser secepat mungkin
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/auth/callback');
    }

    setAuthToken(token);
    setStatusText('Memuat profil pengguna...');

    fetchMe()
      .then((user) => {
        if (!active) return;
        signIn(user);
        if (user.roles.length === 1) {
          const singleRole = user.roles[0];
          setMod('kp');
          setRole(singleRole);
          nav(
            singleRole === 'kaprodi' || singleRole === 'sekprodi' ? '/app/prodi' : '/app',
            { replace: true },
          );
          return;
        }
        nav('/modules', { replace: true });
      })
      .catch((err) => {
        clearAuthToken();
        if (!active) return;
        nav('/login', {
          replace: true,
          state: {
            error:
              err instanceof Error
                ? err.message
                : 'Gagal memuat profil akun setelah login Google.',
          },
        });
      });

    return () => {
      active = false;
    };
  }, [searchParams, nav, signIn, setMod, setRole]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm text-center space-y-2 max-w-sm w-full">
        <div className="mx-auto h-7 w-7 rounded-full border-2 border-[#0038BC] border-t-transparent animate-spin" />
        <p className="text-sm font-semibold text-slate-800">{statusText}</p>
        <p className="text-xs text-slate-500">Mohon tunggu sebentar...</p>
      </div>
    </div>
  );
}
