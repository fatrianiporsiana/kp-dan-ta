import React, { useState, useEffect, useRef, useCallback, FormEvent } from 'react';
import { Navigate, Link, useLocation } from 'react-router-dom';
import { FiUser, FiLock, FiEye, FiEyeOff, FiAlertCircle, FiCheckCircle } from 'react-icons/fi';
import { FcGoogle } from 'react-icons/fc';
import { useAuth } from '../Auth';
import { login, loginGoogle } from '../store';
import { User } from '../types';
import { Btn } from '../components/ui';
import { Footer } from '../components/ui';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              width?: number;
              locale?: string;
            },
          ) => void;
          prompt: () => void;
        };
      };
    };
  }
}

const GOOGLE_CLIENT_ID = (process.env.REACT_APP_GOOGLE_CLIENT_ID || '').trim();
const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

const LOGOS = [
  { src: '/images/logowidit.jpg', alt: 'Logo Widyatama' },
  { src: '/images/logoif.jpg', alt: 'Logo IF' },
];

const BADGES = [
  { label: 'Teknik Informatika', cls: 'bg-orange-500 text-white' },
  { label: 'Universitas Widyatama', cls: 'bg-blue-600 text-white' },
];

const LEFT_BG = {
  backgroundColor: '#1d399c',
  backgroundImage:
    'radial-gradient(at 14% 20%, #e07016 0px, transparent 52%), radial-gradient(at 88% 18%, #25489e 0px, transparent 55%), radial-gradient(at 76% 84%, #e07016 0px, transparent 50%), radial-gradient(at 22% 86%, #13296e 0px, transparent 58%)',
};

const INP_CLS =
  'w-full rounded-full pl-10 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition';

function InputField({
  label,
  Icon,
  hasError,
  rightSlot,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  Icon: React.ElementType;
  hasError?: boolean;
  rightSlot?: React.ReactNode;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <span className="text-red-500">*</span>
      <div className="relative mt-1">
        <Icon className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" />
        <input
          {...props}
          required
          className={`${INP_CLS} ${rightSlot ? 'pr-10' : 'pr-4'} ${
            hasError
              ? 'bg-red-50/50 border border-red-400 focus:ring-red-400/30'
              : 'bg-slate-50/90 border border-slate-300 focus:bg-white focus:border-[#25489e] focus:ring-[#25489e]/20'
          }`}
        />
        {rightSlot}
      </div>
    </label>
  );
}

export default function Login() {
  const { user, signIn } = useAuth();
  const location = useLocation();
  const successMsg = (location.state as { success?: string } | null)?.success || '';
  const [email, setE] = useState('');
  const [pw, setP] = useState('');
  const [show, setS] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setB] = useState(false);
  const [gsiReady, setGsiReady] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  const run = useCallback(
    async (fn: () => Promise<User>) => {
      setB(true);
      setErr('');
      try {
        const loggedInUser = await fn();
        signIn(loggedInUser);
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'Terjadi kesalahan saat masuk.');
      } finally {
        setB(false);
      }
    },
    [signIn],
  );

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || user) return;

    let cancelled = false;

    const initGsi = () => {
      if (cancelled) return;
      const gsi = window.google?.accounts?.id;
      if (!gsi) return;

      gsi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          if (!response?.credential) {
            setErr('Token kredensial Google tidak diterima.');
            return;
          }
          void run(() => loginGoogle(response.credential as string));
        },
      });

      if (googleBtnRef.current) {
        googleBtnRef.current.innerHTML = '';
        const width = Math.min(400, Math.max(240, googleBtnRef.current.offsetWidth || 360));
        gsi.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'signin_with',
          width,
          locale: 'id',
        });
      }
      setGsiReady(true);
    };

    if (window.google?.accounts?.id) {
      initGsi();
      return () => {
        cancelled = true;
      };
    }

    let script = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SCRIPT_SRC}"]`);
    const onLoad = () => initGsi();
    const onError = () => {
      if (!cancelled) {
        setErr('Gagal memuat layanan Google Identity Services. Periksa koneksi internet Anda.');
      }
    };

    if (!script) {
      script = document.createElement('script');
      script.src = GSI_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);

    return () => {
      cancelled = true;
      script?.removeEventListener('load', onLoad);
      script?.removeEventListener('error', onError);
    };
  }, [run, user]);

  if (user) return <Navigate to="/modules" replace />;

  const handleFallbackGoogleClick = () => {
    if (!GOOGLE_CLIENT_ID) {
      setErr('Login dengan Google belum dikonfigurasi (REACT_APP_GOOGLE_CLIENT_ID belum diisi).');
      return;
    }
    const gsi = window.google?.accounts?.id;
    if (gsi) {
      gsi.prompt();
    } else {
      setErr('Layanan Google Sign-In belum siap. Silakan muat ulang halaman.');
    }
  };

  const ToggleIcon = show ? FiEye : FiEyeOff;

  return (
    <div className="relative min-h-screen flex items-center justify-center p-3 sm:p-6 lg:p-10 overflow-x-hidden">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-cover bg-center scale-105 blur-md"
        style={{ backgroundImage: "url('/images/gedung.jpeg')" }}
      />
      <div aria-hidden="true" className="fixed inset-0 bg-slate-950/55" />

      <div className="relative z-10 w-full max-w-6xl rounded-3xl sm:rounded-32px overflow-hidden bg-white/95 backdrop-blur-xl border border-white/80 shadow-[0_25px_70px_-15px_rgba(0,0,0,0.65)] ring-1 ring-black/10 grid grid-cols-1 lg:grid-cols-2">
        <section
          className="relative flex flex-col justify-center px-5 sm:px-10 lg:px-14 py-8 sm:py-12 lg:py-16 overflow-hidden"
          style={LEFT_BG}
        >
          <div className="relative z-10 space-y-4 sm:space-y-5 text-white drop-shadow-[0_2px_10px_rgba(15,23,42,0.4)]">
            <p className="text-xl sm:text-3xl lg:text-4xl font-bold leading-tight tracking-tight">
              Sistem Informasi
              <br />
              Kerja Praktek &amp; Tugas Akhir
            </p>
            <hr className="border-white/55" />
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm xl:text-base font-bold uppercase tracking-wider">
              {BADGES.map((b) => (
                <span key={b.label} className={`rounded-md px-2.5 py-1 ${b.cls}`}>
                  {b.label}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-center px-5 sm:px-10 lg:px-14 py-8 sm:py-10 lg:py-16 bg-white shadow-[-12px_0_30px_-15px_rgba(15,23,42,0.12)]">
          <div className="flex justify-center items-center gap-5 sm:gap-6 mb-5 sm:mb-6">
            {LOGOS.map((l) => (
              <img key={l.src} src={l.src} alt={l.alt} className="h-12 sm:h-14 object-contain" />
            ))}
          </div>

          <h2 className="text-center text-lg sm:text-xl font-bold text-slate-800">
            Masuk dan Verifikasi
          </h2>
          <p className="mt-1 text-center text-xs sm:text-sm text-slate-500">
            Silakan masuk menggunakan kredensial akun Anda
          </p>

          {successMsg && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-700">
              <FiCheckCircle className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className={`relative mt-5 w-full ${busy ? 'pointer-events-none opacity-60' : ''}`}>
            <Btn
              v="soft"
              type="button"
              disabled={busy}
              onClick={handleFallbackGoogleClick}
              className="w-full h-11 flex items-center justify-center gap-2.5 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <FcGoogle className="w-5 h-5 shrink-0" />
              <span>Login dengan Google</span>
            </Btn>
            {GOOGLE_CLIENT_ID && (
              <div
                ref={googleBtnRef}
                aria-hidden={!gsiReady}
                className={`absolute inset-0 flex items-center justify-center overflow-hidden rounded-full ${
                  gsiReady ? 'opacity-[0.01] cursor-pointer' : 'pointer-events-none opacity-0'
                }`}
              />
            )}
          </div>

          <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
            <hr className="flex-1 border-slate-200" />
            atau lanjutkan dengan
            <hr className="flex-1 border-slate-200" />
          </div>

          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              run(() => login(email, pw));
            }}
            className="space-y-4"
          >
            <InputField
              label="Email / Akun Pengguna"
              Icon={FiUser}
              hasError={Boolean(err)}
              type="text"
              placeholder="Masukkan email/NPM/NIP/username yang terdaftar"
              value={email}
              onChange={(e) => setE(e.target.value)}
            />
            <InputField
              label="Password"
              Icon={FiLock}
              hasError={Boolean(err)}
              type={show ? 'text' : 'password'}
              placeholder="Masukkan password"
              value={pw}
              onChange={(e) => setP(e.target.value)}
              rightSlot={
                <button
                  type="button"
                  aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                  onClick={() => setS((s) => !s)}
                >
                  <ToggleIcon className="w-5 h-5" />
                </button>
              }
            />
            <div className="flex justify-end -mt-1">
              <Link
                to="/lupa-password"
                className="text-xs text-[#25489e] font-medium underline hover:text-[#1e3b82] transition"
              >
                Lupa Kata Sandi?
              </Link>
            </div>
            {err && (
              <p className="flex items-center gap-1.5 text-sm text-red-500">
                <FiAlertCircle className="w-4 h-4 shrink-0" />
                {err}
              </p>
            )}
            <Btn
              v="primary"
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-full bg-blue-600 text-white font-bold shadow-md shadow-blue-950/15 hover:bg-[#1e3b82]"
            >
              {busy ? 'Memproses...' : 'MASUK'}
            </Btn>
          </form>

            <Footer highlightBrand className="mt-8 rounded-xl" />
        </section>
      </div>
    </div>
  );
}