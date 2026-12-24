import { useNavigate, useParams } from 'react-router-dom';
import { Alert } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { RegistrationDetail } from './RegistrationDetail';
import ExtensionDetail from './ExtensionDetail';
import { CompletionDetailPage } from './Completion';
import { LoadError, StaffLoadingCard, useSnapshot } from './shared';

function RekapStageNav({
  nim,
  active,
  hasExtension,
  hasCompletion,
}: {
  nim: string;
  active: 'pendaftaran' | 'perpanjangan' | 'penyelesaian';
  hasExtension: boolean;
  hasCompletion: boolean;
}) {
  const nav = useNavigate();
  const encodedNim = encodeURIComponent(nim);

  const tabs: Array<{
    key: 'pendaftaran' | 'perpanjangan' | 'penyelesaian';
    label: string;
    enabled: boolean;
  }> = [
    { key: 'pendaftaran', label: 'Pendaftaran', enabled: true },
    { key: 'perpanjangan', label: 'Perpanjangan', enabled: hasExtension },
    { key: 'penyelesaian', label: 'Penyelesaian', enabled: hasCompletion },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          disabled={!tab.enabled}
          onClick={() => nav(`/app/rekap-kp/${encodedNim}/${tab.key}`)}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            active === tab.key
              ? 'bg-[#0038BC] text-white'
              : tab.enabled
              ? 'bg-white border border-slate-200 text-slate-600 hover:bg-[#eef2fa] hover:text-[#0038BC] cursor-pointer'
              : 'bg-slate-50 border border-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function RekapPendaftaranDetailPage() {
  const { nim = '' } = useParams<{ nim: string }>();
  const decodedNim = decodeURIComponent(nim);
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();

  if (loading) {
    return <StaffLoadingCard text="Memuat detail pendaftaran mahasiswa…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const student = data.students.find((s) => s.nim === decodedNim) ?? null;
  if (!student) {
    return (
      <DsSectionCard className="p-5 sm:p-6 space-y-4 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <Alert t="error">Data mahasiswa KP (NIM: {decodedNim || '-'}) tidak ditemukan.</Alert>
      </DsSectionCard>
    );
  }

  const hasExtension = Boolean(student.extStatus && student.extStatus !== 'NONE');
  const hasCompletion = Boolean(
    (student.c1Status && student.c1Status !== 'NONE') ||
      (student.c2Status && student.c2Status !== 'NONE'),
  );

  return (
    <div className="space-y-4">
      <RekapStageNav
        nim={student.nim}
        active="pendaftaran"
        hasExtension={hasExtension}
        hasCompletion={hasCompletion}
      />
      <RegistrationDetail
        student={student}
        allStudents={data.students}
        onBack={() => nav('/app/rekap-kp')}
        onReload={reload}
        contextLabel="Detail Rekap KP — Pendaftaran"
      />
    </div>
  );
}

export function RekapPerpanjanganDetailPage() {
  const { nim = '' } = useParams<{ nim: string }>();
  const decodedNim = decodeURIComponent(nim);
  const { data } = useSnapshot();
  const student = data?.students.find((s) => s.nim === decodedNim);
  const hasCompletion = Boolean(
    (student?.c1Status && student.c1Status !== 'NONE') ||
      (student?.c2Status && student.c2Status !== 'NONE'),
  );

  return (
    <div className="space-y-4">
      {decodedNim && (
        <RekapStageNav
          nim={decodedNim}
          active="perpanjangan"
          hasExtension={Boolean(student?.extStatus && student.extStatus !== 'NONE')}
          hasCompletion={hasCompletion}
        />
      )}
      <ExtensionDetail backTo="/app/rekap-kp" backLabel="Kembali ke Rekap KP" />
    </div>
  );
}

export function RekapCompletionDetailPage() {
  const { nim = '' } = useParams<{ nim: string }>();
  const decodedNim = decodeURIComponent(nim);
  const { data } = useSnapshot();
  const student = data?.students.find((s) => s.nim === decodedNim);
  const hasExtension = Boolean(student?.extStatus && student.extStatus !== 'NONE');

  return (
    <div className="space-y-4">
      {decodedNim && (
        <RekapStageNav
          nim={decodedNim}
          active="penyelesaian"
          hasExtension={hasExtension}
          hasCompletion={Boolean(
            (student?.c1Status && student.c1Status !== 'NONE') ||
              (student?.c2Status && student.c2Status !== 'NONE'),
          )}
        />
      )}
      <CompletionDetailPage />
    </div>
  );
}
