import React, { ReactElement } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './Auth';
import Layout from './components/Layout';
import Login from './pages/Login';
import Profile from './pages/Profile';
import { Modules } from './pages/Select';
import {
  Dashboard,
  Register,
  Logbook,
  Completion,
  Extension,
  Nilai,
} from './pages/kp/mahasiswa';
import Notifications from './pages/Notifications';

// ─── KP Staff ───
import {
  KpStaffDashboard,
  KpStaffVerify,
  KpStaffCompletion,
  KpStaffCompletionDetail,
  KpStaffExtension,
  KpStaffExtensionDetail,
  KpStaffKpiSummary,
  KpStaffRekapPendaftaranDetail,
  KpStaffRekapPerpanjanganDetail,
  KpStaffRekapCompletionDetail,
  KpStaffRekapNilaiDetail,
  KpStaffDocumentSettings,
} from './pages/kp/staff';

// ─── KP Dosen ───
import {
  DosenDashboardPage,
  DosenBimbinganListPage,
  DosenAdviseeDetailPage,
  DosenLogbookDetailPage,
  DosenNilaiListPage,
  DosenNilaiDetailPage,
  DosenSettingsPage,
} from './pages/kp/dosen';

// ─── TA Mahasiswa ───
import TADashboard from './pages/ta/mahasiswa/Dashboard';
import TARegister from './pages/ta/mahasiswa/Register';
import TAStatus from './pages/ta/mahasiswa/Status';
import TAExtension from './pages/ta/mahasiswa/Extension';
import TADefense from './pages/ta/mahasiswa/Defense';
import TADefenseStatus from './pages/ta/mahasiswa/DefenseStatus';
import TANilai from './pages/ta/mahasiswa/Nilai';
import TACompletion from './pages/ta/mahasiswa/Completion';

// ─── TA Staff ───
import {
  TaStaffDashboard,
  TaStaffVerify,
  TaStaffVerifyDefense,
  TaStaffScheduleDefense,
  TaStaffKpiSummary,
  TaStaffExtension,
  TaStaffCompletion,
  TaStaffCompletionDetail,
  TaStaffNilai,
  TaStaffDocumentSettings,
} from './pages/ta/staff';

// ─── TA Dosen ───
import {
  TaDosenDashboard,
  TaDosenAdvisees,
  TaDosenSchedule,
  TaDosenScheduleDetail,
  TaDosenBAP,
  TaDosenRevision,
} from './pages/ta/dosen';

// ─── Prodi (Kaprodi + Sekprodi) ───
import {
  ProdiDashboard,
  ProdiRekapKP,
  ProdiPenetapanDosen,
  ProdiPlottingDetail,
  TaProdiDashboard,
  TaProdiPlottingPembimbing,
  TaProdiPlottingPenguji,
  TaProdiRekap,
  KaprodiPengesahanNilaiListPage,
  KaprodiPengesahanNilaiDetailPage,
  KaprodiPengaturanPage,
} from './pages/prodi';

// ─── Forgot Password ───
import {
  LupaPassword,
  VerifikasiEmail,
  GantiPassword,
  ResetPassword,
} from './pages/ForgotPassword';
import AdminUsersPage from './pages/admin/UsersPage';

function Guard({ need, children }: { need: 'user' | 'mod' | 'role'; children: ReactElement }) {
  const a = useAuth();
  if (a.checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Memeriksa sesi…
      </div>
    );
  }
  if (!a.user) return <Navigate to="/login" replace />;
  if (need !== 'user' && !a.mod) return <Navigate to="/modules" replace />;
  if (need === 'role' && !a.role) return <Navigate to="/roles" replace />;
  return children;
}

function Only({ r, children }: { r: 'm' | 's' | 'd'; children: ReactElement }) {
  const { role } = useAuth();
  const k =
    role === 'mahasiswa'
      ? 'm'
      : role?.startsWith('dosen')
      ? 'd'
      : role === 'staff'
      ? 's'
      : 'p';
  return k === r ? children : <Navigate to="/app" replace />;
}

function ProdiOnly({ children }: { children: ReactElement }) {
  const { role } = useAuth();
  return role === 'kaprodi' || role === 'sekprodi' ? children : <Navigate to="/app" replace />;
}

function AdminOnly({ children }: { children: ReactElement }) {
  const { role } = useAuth();
  return role === 'super_admin' ? children : <Navigate to="/app" replace />;
}

/** Index /app — KP */
function Index() {
  const { mod, role } = useAuth();
  if (role === 'super_admin') return <Navigate to="/app/admin" replace />;
  if (mod === 'ta') return <Navigate to="/app/ta" replace />;

  if (role === 'kaprodi' || role === 'sekprodi') {
    return <Navigate to="/app/prodi" replace />;
  }

  if (role !== 'mahasiswa' && !role?.startsWith('dosen')) return <KpStaffDashboard />;
  if (role?.startsWith('dosen')) return <DosenDashboardPage />;
  return <Dashboard />;
}

/** Index /app/ta — dinamis per role */
function TAIndex() {
  const { role } = useAuth();

  if (role === 'kaprodi' || role === 'sekprodi') return <TaProdiDashboard />;

  if (role === 'mahasiswa') return <TADashboard />;
  if (role?.startsWith('dosen')) return <TaDosenDashboard />;
  return <TaStaffDashboard />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* ═══ Auth ═══ */}
          <Route path="/login" element={<Login />} />
          <Route path="/lupa-password" element={<LupaPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verifikasi-email" element={<VerifikasiEmail />} />
          <Route path="/ganti-password" element={<GantiPassword />} />

          {/* ═══ Select Modul & Role ═══ */}
          <Route
            path="/modules"
            element={
              <Guard need="user">
                <Modules />
              </Guard>
            }
          />
          <Route path="/roles" element={<Navigate to="/modules" replace />} />

          {/* ═══ Modul KP ═══ */}
          <Route
            path="/app"
            element={
              <Guard need="role">
                <Layout />
              </Guard>
            }
          >
            <Route index element={<Index />} />

            {/* Mahasiswa KP */}
            <Route path="pendaftaran" element={<Only r="m"><Register /></Only>} />
            <Route path="logbook" element={<Only r="m"><Logbook /></Only>} />
            <Route path="penyelesaian" element={<Only r="m"><Completion /></Only>} />
            <Route path="perpanjangan" element={<Only r="m"><Extension /></Only>} />
            <Route path="nilai" element={<Only r="m"><Nilai /></Only>} />

            {/* Mahasiswa KP (prefix /app/kp/mahasiswa) */}
            <Route path="kp/mahasiswa">
              <Route index element={<Only r="m"><Dashboard /></Only>} />
              <Route path="pendaftaran" element={<Only r="m"><Register /></Only>} />
              <Route path="logbook" element={<Only r="m"><Logbook /></Only>} />
              <Route path="penyelesaian" element={<Only r="m"><Completion /></Only>} />
              <Route path="perpanjangan" element={<Only r="m"><Extension /></Only>} />
              <Route path="nilai" element={<Only r="m"><Nilai /></Only>} />
            </Route>

            {/* Staff KP */}
            <Route path="rekap-kp">
              <Route index element={<Only r="s"><KpStaffKpiSummary /></Only>} />
              <Route path=":nim/pendaftaran" element={<Only r="s"><KpStaffRekapPendaftaranDetail /></Only>} />
              <Route path=":nim/perpanjangan" element={<Only r="s"><KpStaffRekapPerpanjanganDetail /></Only>} />
              <Route path=":nim/penyelesaian" element={<Only r="s"><KpStaffRekapCompletionDetail /></Only>} />
              <Route path=":nim/nilai" element={<Only r="s"><KpStaffRekapNilaiDetail /></Only>} />
            </Route>
            <Route path="verifikasi" element={<Only r="s"><KpStaffVerify /></Only>} />
            <Route path="penyelesaian-kp">
              <Route index element={<Only r="s"><KpStaffCompletion /></Only>} />
              <Route path=":nim" element={<Only r="s"><KpStaffCompletionDetail /></Only>} />
            </Route>
            <Route path="perpanjangan-kp">
              <Route index element={<Only r="s"><KpStaffExtension /></Only>} />
              <Route path=":nim" element={<Only r="s"><KpStaffExtensionDetail /></Only>} />
            </Route>
            <Route path="pengaturan-kp">
              <Route index element={<Only r="s"><KpStaffDocumentSettings section="menu" /></Only>} />
              <Route path="template" element={<Only r="s"><KpStaffDocumentSettings section="template" /></Only>} />
              <Route path="periode" element={<Only r="s"><KpStaffDocumentSettings section="periode" /></Only>} />
              <Route path="pengumuman" element={<Only r="s"><KpStaffDocumentSettings section="pengumuman" /></Only>} />
              <Route path="pengumuman/tambah" element={<Only r="s"><KpStaffDocumentSettings section="pengumuman-tambah" /></Only>} />
              <Route path="pengumuman/:announcementId" element={<Only r="s"><KpStaffDocumentSettings section="pengumuman-detail" /></Only>} />
              <Route path="pengumuman/:announcementId/edit" element={<Only r="s"><KpStaffDocumentSettings section="pengumuman-edit" /></Only>} />
            </Route>

            {/* Dosen KP */}
            <Route path="bimbingan">
              <Route index element={<Only r="d"><DosenBimbinganListPage /></Only>} />
              <Route path=":nim" element={<Only r="d"><DosenAdviseeDetailPage /></Only>} />
              <Route path=":nim/logbook/:logbookId" element={<Only r="d"><DosenLogbookDetailPage /></Only>} />
            </Route>
            <Route path="nilai-kp">
              <Route index element={<Only r="d"><DosenNilaiListPage /></Only>} />
              <Route path=":nim" element={<Only r="d"><DosenNilaiDetailPage /></Only>} />
            </Route>
            <Route path="pengaturan-dosen" element={<Only r="d"><DosenSettingsPage /></Only>} />

            <Route path="admin" element={<AdminOnly><AdminUsersPage /></AdminOnly>} />
            <Route path="notifikasi" element={<Notifications />} />
            <Route path="profil" element={<Profile />} />
          </Route>

          {/* ═══ Modul TA ═══ */}
          <Route
            path="/app/ta"
            element={
              <Guard need="role">
                <Layout />
              </Guard>
            }
          >
            <Route index element={<TAIndex />} />

            {/* Mahasiswa TA */}
            <Route path="pendaftaran" element={<Only r="m"><TARegister /></Only>} />
            <Route path="status-pendaftaran" element={<Only r="m"><TAStatus /></Only>} />
            <Route path="perpanjangan" element={<Only r="m"><TAExtension /></Only>} />
            <Route path="pengajuan-sidang" element={<Only r="m"><TADefense /></Only>} />
            <Route path="status-sidang" element={<Only r="m"><TADefenseStatus /></Only>} />
            <Route path="penyelesaian" element={<Only r="m"><TACompletion /></Only>} />
            <Route path="nilai" element={<Only r="m"><TANilai /></Only>} />

            {/* Staff TA */}
            <Route path="verifikasi" element={<Only r="s"><TaStaffVerify /></Only>} />
            <Route path="verifikasi-sidang" element={<Only r="s"><TaStaffVerifyDefense /></Only>} />
            <Route path="jadwal-sidang" element={<Only r="s"><TaStaffScheduleDefense /></Only>} />
            <Route path="rekap-ta" element={<Only r="s"><TaStaffKpiSummary /></Only>} />
            <Route path="perpanjangan-ta" element={<Only r="s"><TaStaffExtension /></Only>} />
            <Route path="penyelesaian-ta">
              <Route index element={<Only r="s"><TaStaffCompletion /></Only>} />
              <Route path=":nim" element={<Only r="s"><TaStaffCompletionDetail /></Only>} />
            </Route>
            <Route path="nilai-ta" element={<Only r="s"><TaStaffNilai /></Only>} />
            <Route path="pengaturan-ta">
              <Route index element={<Only r="s"><TaStaffDocumentSettings section="menu" /></Only>} />
              <Route path="template" element={<Only r="s"><TaStaffDocumentSettings section="template" /></Only>} />
              <Route path="periode" element={<Only r="s"><TaStaffDocumentSettings section="periode" /></Only>} />
              <Route path="pengumuman" element={<Only r="s"><TaStaffDocumentSettings section="pengumuman" /></Only>} />
              <Route path="pengumuman/tambah" element={<Only r="s"><TaStaffDocumentSettings section="pengumuman-tambah" /></Only>} />
              <Route path="pengumuman/:announcementId" element={<Only r="s"><TaStaffDocumentSettings section="pengumuman-detail" /></Only>} />
              <Route path="pengumuman/:announcementId/edit" element={<Only r="s"><TaStaffDocumentSettings section="pengumuman-edit" /></Only>} />
            </Route>

            {/* Dosen TA */}
            <Route path="bimbingan" element={<Only r="d"><TaDosenAdvisees /></Only>} />
            <Route path="jadwal-menguji" element={<Only r="d"><TaDosenSchedule /></Only>} />
            <Route path="jadwal-menguji/:nim" element={<Only r="d"><TaDosenScheduleDetail /></Only>} />
            <Route path="bap-sidang" element={<Only r="d"><TaDosenBAP /></Only>} />
            <Route path="revisi-sidang" element={<Only r="d"><TaDosenRevision /></Only>} />

            {/* Prodi TA (Kaprodi + Sekprodi) */}
            <Route path="prodi">
              <Route
                path="plotting-pembimbing"
                element={
                  <ProdiOnly>
                    <TaProdiPlottingPembimbing />
                  </ProdiOnly>
                }
              />
              <Route
                path="plotting-penguji"
                element={
                  <ProdiOnly>
                    <TaProdiPlottingPenguji />
                  </ProdiOnly>
                }
              />
              <Route
                path="rekap"
                element={
                  <ProdiOnly>
                    <TaProdiRekap />
                  </ProdiOnly>
                }
              />
            </Route>

            <Route path="notifikasi" element={<Notifications />} />
            <Route path="profil" element={<Profile />} />
          </Route>

          {/* ═══ Modul Prodi (Kaprodi + Sekprodi) ═══ */}
          <Route
            path="/app/prodi"
            element={
              <Guard need="role">
                <ProdiOnly>
                  <Layout />
                </ProdiOnly>
              </Guard>
            }
          >
            <Route index element={<ProdiDashboard />} />
            <Route path="penetapan-dosen" element={<ProdiPenetapanDosen />} />
            <Route path="penetapan-dosen/:nim" element={<ProdiPlottingDetail />} />
            <Route path="rekap-kp">
              <Route index element={<ProdiRekapKP />} />
              <Route
                path=":nim/pendaftaran"
                element={<KpStaffRekapPendaftaranDetail basePath="/app/prodi/rekap-kp" />}
              />
              <Route
                path=":nim/perpanjangan"
                element={<KpStaffRekapPerpanjanganDetail basePath="/app/prodi/rekap-kp" />}
              />
              <Route
                path=":nim/penyelesaian"
                element={<KpStaffRekapCompletionDetail basePath="/app/prodi/rekap-kp" />}
              />
              <Route
                path=":nim/nilai"
                element={<KpStaffRekapNilaiDetail basePath="/app/prodi/rekap-kp" />}
              />
            </Route>
            <Route path="nilai" element={<KaprodiPengesahanNilaiListPage />} />
            <Route path="nilai/:nim" element={<KaprodiPengesahanNilaiDetailPage />} />
            <Route
              path="pengesahan-nilai-kp"
              element={<Navigate to="/app/prodi/nilai" replace />}
            />
            <Route
              path="pengesahan-nilai-kp/:nim"
              element={<Navigate to="/app/prodi/nilai" replace />}
            />
            <Route path="pengaturan" element={<KaprodiPengaturanPage />} />
            <Route path="notifikasi" element={<Notifications />} />
            <Route path="profil" element={<Profile />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}