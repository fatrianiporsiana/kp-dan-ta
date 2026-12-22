import React, { FormEvent, useState } from 'react';
import { KeyRound, Save, UserRound } from 'lucide-react';
import { useAuth, ROLE_LABEL } from '../Auth';
import { changePassword, updateProfile } from '../store';
import { DsPrimaryButton, DsSectionCard } from '../components/DesignSystem';

const inputCls =
  'mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200';

export default function Profile() {
  const { user, role, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [profBusy, setProfBusy] = useState(false);
  const [profMsg, setProfMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confPw, setConfPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!user) return null;

  const onSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfBusy(true);
    setProfMsg(null);
    try {
      const updated = await updateProfile({ name: name.trim(), email: email.trim() });
      updateUser(updated);
      setProfMsg({ type: 'ok', text: 'Profil berhasil diperbarui.' });
    } catch (err) {
      setProfMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setProfBusy(false);
    }
  };

  const onSavePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwBusy(true);
    setPwMsg(null);
    try {
      const msg = await changePassword({
        current_password: curPw,
        password: newPw,
        password_confirmation: confPw,
      });
      setCurPw('');
      setNewPw('');
      setConfPw('');
      setPwMsg({ type: 'ok', text: msg });
    } catch (err) {
      setPwMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <DsSectionCard className="p-5 space-y-4">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
          <span className="rounded-xl bg-orange-50 p-2.5 text-[#EF8F00]">
            <UserRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#0038BC]">Profil Akun</h2>
            <p className="text-xs text-slate-500">
              {role ? ROLE_LABEL[role] : '-'} • Nomor induk dikelola oleh Staff/Admin
            </p>
          </div>
        </div>

        <form onSubmit={onSaveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold text-slate-700">
              Nomor Induk (NPM / NIDN)
              <input
                type="text"
                readOnly
                value={user.nim || '-'}
                className={`${inputCls} bg-slate-100 text-slate-500`}
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Nama Lengkap
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
          <label className="block text-xs font-bold text-slate-700">
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
            />
          </label>

          {profMsg && (
            <p
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                profMsg.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              {profMsg.text}
            </p>
          )}

          <div className="flex justify-end">
            <DsPrimaryButton type="submit" loading={profBusy}>
              <Save className="h-4 w-4" />
              Simpan Profil
            </DsPrimaryButton>
          </div>
        </form>
      </DsSectionCard>

      <DsSectionCard className="p-5 space-y-4">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
          <span className="rounded-xl bg-blue-50 p-2.5 text-[#0038BC]">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#0038BC]">Ganti Password</h2>
            <p className="text-xs text-slate-500">
              Minimal 8 karakter. Sesi di perangkat lain akan otomatis dikeluarkan.
            </p>
          </div>
        </div>

        <form onSubmit={onSavePassword} className="space-y-4">
          <label className="block text-xs font-bold text-slate-700">
            Password Saat Ini
            <input
              type="password"
              required
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              className={inputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold text-slate-700">
              Password Baru
              <input
                type="password"
                required
                minLength={8}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Konfirmasi Password Baru
              <input
                type="password"
                required
                minLength={8}
                value={confPw}
                onChange={(e) => setConfPw(e.target.value)}
                className={inputCls}
              />
            </label>
          </div>

          {pwMsg && (
            <p
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                pwMsg.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              {pwMsg.text}
            </p>
          )}

          <div className="flex justify-end">
            <DsPrimaryButton type="submit" loading={pwBusy}>
              <KeyRound className="h-4 w-4" />
              Perbarui Password
            </DsPrimaryButton>
          </div>
        </form>
      </DsSectionCard>
    </div>
  );
}
