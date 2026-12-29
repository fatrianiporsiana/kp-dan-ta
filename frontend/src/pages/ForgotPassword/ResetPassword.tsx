import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { AuthPage, Field, Header, Logo, PrimaryButton, Alert, inputCls } from './shared';
import { forgotApi } from './api';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const nav = useNavigate();

  const token = (searchParams.get('token') || '').trim();
  const email = (searchParams.get('email') || '').trim();
  const linkValid = Boolean(token && email);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [err, setErr] = useState('');
  const [errConfirm, setErrConfirm] = useState('');
  const [submitErr, setSubmitErr] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setErr('');
    setErrConfirm('');
    setSubmitErr('');

    if (!linkValid) {
      setSubmitErr('Tautan reset password tidak valid atau tidak lengkap.');
      return;
    }
    if (!password) return setErr('Kata sandi baru wajib diisi.');
    if (password.length < 8) return setErr('Kata sandi minimal 8 karakter.');
    if (!confirm) return setErrConfirm('Konfirmasi kata sandi wajib diisi.');
    if (password !== confirm) return setErrConfirm('Konfirmasi kata sandi tidak cocok.');

    setLoading(true);
    try {
      const res = await forgotApi.resetPasswordWithToken({
        token,
        email,
        password,
        password_confirmation: confirm,
      });
      nav('/login', {
        replace: true,
        state: { success: res.message },
      });
    } catch (e) {
      setSubmitErr(
        e instanceof Error
          ? e.message
          : 'Gagal mengatur ulang kata sandi. Silakan ajukan tautan baru.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPage>
      <Logo />

      <Header
        title="Atur Ulang Kata Sandi"
        subtitle="Masukkan kata sandi baru untuk akun Anda."
      />

      {!linkValid ? (
        <div className="space-y-4">
          <Alert tone="error">
            Tautan reset password tidak valid atau tidak lengkap. Silakan ajukan permintaan reset
            password baru.
          </Alert>
          <div className="flex flex-col gap-2 text-center">
            <Link
              to="/lupa-password"
              className="w-full inline-flex items-center justify-center rounded-lg bg-primary-700 text-white px-4 py-3 text-sm font-semibold hover:bg-primary-900 transition"
            >
              Minta Tautan Baru
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-primary-700 transition pt-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Login
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {submitErr && <Alert tone="error">{submitErr}</Alert>}

          <Field label="Email">
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary-500 pointer-events-none" />
              <input
                type="email"
                value={email}
                readOnly
                className={`${inputCls} text-slate-600 cursor-not-allowed`}
              />
            </div>
          </Field>

          <Field label="Kata Sandi Baru" error={err}>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary-500 pointer-events-none" />
              <input
                type={showPass ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErr('');
                }}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-primary-600 transition cursor-pointer"
                aria-label={showPass ? 'Sembunyikan' : 'Tampilkan'}
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          <Field label="Konfirmasi Kata Sandi Baru" error={errConfirm}>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary-500 pointer-events-none" />
              <input
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Ulangi kata sandi baru"
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  setErrConfirm('');
                }}
                onKeyDown={(e) => e.key === 'Enter' && void submit()}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-primary-600 transition cursor-pointer"
                aria-label={showConfirm ? 'Sembunyikan' : 'Tampilkan'}
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          <PrimaryButton
            onClick={() => void submit()}
            loading={loading}
            icon={<CheckCircle2 className="h-4 w-4" />}
          >
            {loading ? 'Menyimpan...' : 'Simpan Kata Sandi'}
          </PrimaryButton>

          <div className="text-center pt-1">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-primary-700 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Login
            </Link>
          </div>
        </div>
      )}
    </AuthPage>
  );
}
