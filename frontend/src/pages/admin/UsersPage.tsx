import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../components/ActionPopup';
import { DsSectionCard } from '../../components/DesignSystem';
import { Alert } from '../../components/ui';
import {
  ASSIGNABLE_ROLE_OPTIONS,
  adminApi,
  type AdminUser,
  type AdminUserListMeta,
  type AssignableRole,
} from './api';

const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'Semua Role' },
  { value: 'mahasiswa', label: 'Mahasiswa' },
  { value: 'dosen', label: 'Dosen' },
  { value: 'staff', label: 'Staff' },
  { value: 'sekprodi', label: 'Sekprodi' },
  { value: 'kaprodi', label: 'Kaprodi' },
  { value: 'super_admin', label: 'Super Admin' },
];

const ROLE_BADGE_LABEL: Record<string, string> = {
  mahasiswa: 'Mahasiswa',
  dosen: 'Dosen',
  staff: 'Staff',
  sekprodi: 'Sekprodi',
  kaprodi: 'Kaprodi',
  super_admin: 'Super Admin',
};

export default function AdminUsersPage() {
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [items, setItems] = useState<AdminUser[]>([]);
  const [meta, setMeta] = useState<AdminUserListMeta>({
    current_page: 1,
    per_page: 20,
    total: 0,
    last_page: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | '1' | '0'>('');
  const [page, setPage] = useState(1);

  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<AssignableRole[]>([]);
  const [savingRoles, setSavingRoles] = useState(false);
  const [modalError, setModalError] = useState('');
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.listUsers({
        q: appliedQuery,
        role: roleFilter,
        is_active: statusFilter,
        page,
        per_page: 20,
      });
      setItems(res.items);
      setMeta(res.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar akun.');
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, roleFilter, statusFilter, page]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedQuery(searchInput.trim());
  };

  const resetFilters = () => {
    setSearchInput('');
    setAppliedQuery('');
    setRoleFilter('');
    setStatusFilter('');
    setPage(1);
  };

  const openRoleModal = (u: AdminUser) => {
    setEditingUser(u);
    const assignable = u.roles.filter((r): r is AssignableRole =>
      ASSIGNABLE_ROLE_OPTIONS.some((opt) => opt.value === r),
    );
    setSelectedRoles(assignable);
    setModalError('');
  };

  const toggleRoleOption = (roleValue: AssignableRole) => {
    setModalError('');
    setSelectedRoles((prev) => {
      if (prev.includes(roleValue)) {
        return prev.filter((r) => r !== roleValue);
      }
      if (roleValue === 'mahasiswa') {
        return ['mahasiswa'];
      }
      const withoutMhs = prev.filter((r) => r !== 'mahasiswa');
      if (roleValue === 'dosen') {
        return [...withoutMhs.filter((r) => r === 'sekprodi' || r === 'kaprodi'), 'dosen'];
      }
      if (roleValue === 'staff' && withoutMhs.includes('dosen')) {
        return [...withoutMhs.filter((r) => r !== 'dosen'), 'staff'];
      }
      return [...withoutMhs, roleValue];
    });
  };

  const handleSaveRoles = async () => {
    if (!editingUser || savingRoles) return;
    setSavingRoles(true);
    setModalError('');
    try {
      const res = await adminApi.updateUserRoles(editingUser.id, selectedRoles);
      setItems((prev) => prev.map((item) => (item.id === res.user.id ? res.user : item)));
      setEditingUser(null);
      showSuccess('Role Diperbarui', res.message);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Gagal memperbarui role akun.');
    } finally {
      setSavingRoles(false);
    }
  };

  const handleToggleStatus = async (u: AdminUser) => {
    if (togglingId !== null || u.roles.includes('super_admin')) return;
    setTogglingId(u.id);
    try {
      const res = await adminApi.updateUserStatus(u.id, !u.is_active);
      setItems((prev) => prev.map((item) => (item.id === res.user.id ? res.user : item)));
      showSuccess('Status Diperbarui', res.message);
    } catch (err) {
      showError(
        'Gagal Memperbarui Status',
        err instanceof Error ? err.message : 'Gagal mengubah status akun.',
      );
    } finally {
      setTogglingId(null);
    }
  };

  const hasFilters = Boolean(appliedQuery || roleFilter || statusFilter);

  return (
    <>
      <ActionPopup popup={popup} onClose={closePopup} />

      <div className="space-y-5">
        <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <span
                className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
                style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
              >
                <ShieldCheck className="w-5 h-5" strokeWidth={2} />
              </span>
              <div>
                <h2 className="font-bold text-lg text-[#0038BC]">Kelola Akun &amp; Role</h2>
                <p className="text-xs text-slate-500">
                  Atur role dan status aktif pengguna sistem KP &amp; TA.
                </p>
              </div>
            </div>

            <span className="rounded-full bg-[#EEEEEE] border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700">
              Total Akun: {meta.total}
            </span>
          </div>

          <form onSubmit={handleSearchSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama, email, atau nomor induk..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-800 focus:border-[#0038BC] focus:outline-none"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#0038BC] focus:outline-none"
            >
              {ROLE_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as '' | '1' | '0');
                  setPage(1);
                }}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#0038BC] focus:outline-none"
              >
                <option value="">Semua Status</option>
                <option value="1">Aktif</option>
                <option value="0">Nonaktif</option>
              </select>

              <button
                type="submit"
                className="rounded-xl bg-[#0038BC] hover:bg-[#002d99] px-3.5 py-2 text-xs font-bold text-white transition cursor-pointer shrink-0"
              >
                Cari
              </button>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  title="Reset filter"
                  className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 p-2 text-slate-600 transition cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#0038BC]" />
              <span>Memuat daftar akun...</span>
            </div>
          ) : error ? (
            <div className="space-y-3">
              <Alert t="error">{error}</Alert>
              <button
                type="button"
                onClick={() => void loadUsers()}
                className="rounded-xl bg-[#0038BC] hover:bg-[#002d99] px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
              >
                Coba Lagi
              </button>
            </div>
          ) : items.length === 0 ? (
            <Alert t="info">Belum ada akun yang sesuai dengan filter.</Alert>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#EEEEEE] text-slate-700 border-b border-slate-200">
                    <th className="px-4 py-3 font-bold">Nama &amp; Nomor Induk</th>
                    <th className="px-4 py-3 font-bold">Email</th>
                    <th className="px-4 py-3 font-bold">Role</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {items.map((u) => {
                    const isSuperAdmin = u.roles.includes('super_admin');
                    const isToggling = togglingId === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">{u.name}</p>
                          <p className="text-xs text-slate-500 font-mono">
                            {u.nomor_induk || '-'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{u.email}</td>
                        <td className="px-4 py-3">
                          {u.roles.length ? (
                            <div className="flex flex-wrap gap-1.5">
                              {u.roles.map((r) => (
                                <span
                                  key={r}
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    r === 'super_admin'
                                      ? 'bg-[#EF8F00]/15 text-[#c66010]'
                                      : 'bg-[#0038BC]/10 text-[#0038BC]'
                                  }`}
                                >
                                  {ROLE_BADGE_LABEL[r] || r}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Belum ada role</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              u.is_active
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-red-200 bg-red-50 text-red-700'
                            }`}
                          >
                            {u.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isSuperAdmin ? (
                            <span className="text-xs text-slate-400">Terkunci</span>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openRoleModal(u)}
                                className="rounded-lg bg-[#0038BC] hover:bg-[#002d99] px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
                              >
                                Atur Role
                              </button>
                              <button
                                type="button"
                                disabled={isToggling}
                                onClick={() => void handleToggleStatus(u)}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold border transition cursor-pointer disabled:opacity-50 ${
                                  u.is_active
                                    ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                }`}
                              >
                                {isToggling ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : u.is_active ? (
                                  <UserX className="w-3.5 h-3.5" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5" />
                                )}
                                <span>{u.is_active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {meta.last_page > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs">
              <span className="text-slate-500">
                Halaman {meta.current_page} dari {meta.last_page}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.current_page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-xl bg-[#EF8F00] hover:bg-[#d97f00] disabled:opacity-45 disabled:cursor-not-allowed px-3.5 py-1.5 font-bold text-white transition cursor-pointer"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={meta.current_page >= meta.last_page || loading}
                  onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                  className="rounded-xl bg-[#0038BC] hover:bg-[#002d99] disabled:opacity-45 disabled:cursor-not-allowed px-3.5 py-1.5 font-bold text-white transition cursor-pointer"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          )}
        </DsSectionCard>
      </div>

      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="font-bold text-base text-[#0038BC]">Atur Role Akun</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingUser.name} ({editingUser.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-500 leading-relaxed">
                Aturan kombinasi: <strong>Mahasiswa</strong> tidak dapat digabung role lain;{' '}
                <strong>Dosen</strong> hanya dapat digabung dengan <strong>Sekprodi</strong>/
                <strong>Kaprodi</strong>; <strong>Staff</strong>, <strong>Sekprodi</strong>, dan{' '}
                <strong>Kaprodi</strong> dapat digabung satu sama lain.
              </p>

              {modalError && <Alert t="error">{modalError}</Alert>}

              <div className="space-y-2">
                {ASSIGNABLE_ROLE_OPTIONS.map((opt) => {
                  const checked = selectedRoles.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm cursor-pointer transition ${
                        checked
                          ? 'border-[#0038BC] bg-[#0038BC]/5 text-[#0038BC] font-semibold'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRoleOption(opt.value)}
                        className="h-4 w-4 accent-[#0038BC]"
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                disabled={savingRoles}
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingRoles}
                onClick={() => void handleSaveRoles()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-[#002d99] disabled:opacity-50 px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
              >
                {savingRoles ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>{savingRoles ? 'Menyimpan...' : 'Simpan Role'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
