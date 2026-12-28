import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FileCheck2, Loader2 } from 'lucide-react';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { kpStaffApi, type StudentKP } from './api';
import {
  KP_GRADING_WEIGHTS,
  resolveKpTrackLabel,
  resolveKpTrackType,
} from '../dosen/penilaianKp';
import { RegistrationDetail } from './RegistrationDetail';
import ExtensionDetail from './ExtensionDetail';
import { CompletionDetailPage } from './Completion';
import {
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[175px_1fr] gap-3 py-2 border-b border-slate-100 last:border-b-0 items-baseline">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <span
        className={`text-xs sm:text-sm font-semibold text-slate-900 wrap-break-words ${
          mono ? 'font-mono tabular-nums' : ''
        }`}
      >
        {value || <span className="text-slate-400 font-normal">-</span>}
      </span>
    </div>
  );
}

type RekapStageKey = 'pendaftaran' | 'perpanjangan' | 'penyelesaian' | 'nilai';

function getStudentStageFlags(student?: StudentKP | null) {
  const hasExtension = Boolean(student?.extStatus && student.extStatus !== 'NONE');
  const hasCompletion = Boolean(
    (student?.c1Status && student.c1Status !== 'NONE') ||
      (student?.c2Status && student.c2Status !== 'NONE'),
  );
  const hasGrade = Boolean(
    student?.grade && (student.grade.gradeLetter?.trim() || student.grade.pendaftaranKpId),
  );
  return { hasExtension, hasCompletion, hasGrade };
}

function RekapStageTabs({
  nim,
  active,
  basePath = '/app/rekap-kp',
  hasExtension,
  hasCompletion,
  hasGrade,
}: {
  nim: string;
  active: RekapStageKey;
  basePath?: string;
  hasExtension: boolean;
  hasCompletion: boolean;
  hasGrade: boolean;
}) {
  const nav = useNavigate();
  const encodedNim = encodeURIComponent(nim);

  const tabs: Array<{
    key: RekapStageKey;
    label: string;
    enabled: boolean;
  }> = [
    { key: 'pendaftaran', label: 'Pendaftaran', enabled: true },
    { key: 'perpanjangan', label: 'Perpanjangan', enabled: hasExtension },
    { key: 'penyelesaian', label: 'Penyelesaian', enabled: hasCompletion },
    { key: 'nilai', label: 'Nilai', enabled: hasGrade },
  ];

  return (
    <nav
      aria-label="Tahapan Detail KP"
      className="flex items-center gap-4 sm:gap-6 overflow-x-auto -mb-px"
    >
      {tabs.map((tab) => {
        const isActive = active === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            disabled={!tab.enabled}
            onClick={() => nav(`${basePath}/${encodedNim}/${tab.key}`)}
            className={`whitespace-nowrap border-b-2 py-2.5 text-xs sm:text-sm font-semibold transition ${
              isActive
                ? 'border-[#0038BC] text-[#0038BC]'
                : tab.enabled
                ? 'border-transparent text-slate-600 hover:border-slate-300 hover:text-[#0038BC] cursor-pointer'
                : 'border-transparent text-slate-400 cursor-not-allowed'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}

export function RekapPendaftaranDetailPage({
  basePath = '/app/rekap-kp',
}: {
  basePath?: string;
} = {}) {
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

  const flags = getStudentStageFlags(student);

  return (
    <RegistrationDetail
      student={student}
      allStudents={data.students}
      onBack={() => nav(basePath)}
      onReload={reload}
      contextLabel="Detail Rekap KP — Pendaftaran"
      headerTabs={
        <RekapStageTabs
          nim={student.nim}
          active="pendaftaran"
          basePath={basePath}
          {...flags}
        />
      }
    />
  );
}

export function RekapPerpanjanganDetailPage({
  basePath = '/app/rekap-kp',
}: {
  basePath?: string;
} = {}) {
  const { nim = '' } = useParams<{ nim: string }>();
  const decodedNim = decodeURIComponent(nim);
  const { data } = useSnapshot();
  const student = data?.students.find((s) => s.nim === decodedNim);
  const flags = getStudentStageFlags(student);

  return (
    <ExtensionDetail
      backTo={basePath}
      backLabel="Kembali ke Rekap KP"
      headerTabs={
        decodedNim ? (
          <RekapStageTabs
            nim={decodedNim}
            active="perpanjangan"
            basePath={basePath}
            {...flags}
          />
        ) : undefined
      }
    />
  );
}

export function RekapCompletionDetailPage({
  basePath = '/app/rekap-kp',
}: {
  basePath?: string;
} = {}) {
  const { nim = '' } = useParams<{ nim: string }>();
  const decodedNim = decodeURIComponent(nim);
  const { data } = useSnapshot();
  const student = data?.students.find((s) => s.nim === decodedNim);
  const flags = getStudentStageFlags(student);

  return (
    <CompletionDetailPage
      headerTabs={
        decodedNim ? (
          <RekapStageTabs
            nim={decodedNim}
            active="penyelesaian"
            basePath={basePath}
            {...flags}
          />
        ) : undefined
      }
    />
  );
}

export function RekapNilaiDetailPage({
  basePath = '/app/rekap-kp',
}: {
  basePath?: string;
} = {}) {
  const { nim = '' } = useParams<{ nim: string }>();
  const decodedNim = decodeURIComponent(nim);
  const { data, loading, error, reload } = useSnapshot();
  const [pdfPreview, setPdfPreview] = useState<StaffPreviewTarget | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const blobUrlRef = useRef<string | null>(null);

  const revokeBlobUrl = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      revokeBlobUrl();
    };
  }, []);

  if (loading) {
    return <StaffLoadingCard text="Memuat detail nilai KP…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const student = data?.students.find((s) => s.nim === decodedNim) ?? null;
  if (!student) {
    return (
      <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white">
        <Alert t="error">Data mahasiswa KP (NIM: {decodedNim || '-'}) tidak ditemukan.</Alert>
      </DsSectionCard>
    );
  }

  const grade = student.grade;
  const pendaftaranKpId = grade?.pendaftaranKpId;
  const flags = getStudentStageFlags(student);
  const curriculum = grade?.curriculum || '2024';
  const trackType = grade?.trackType || resolveKpTrackType({ regData: student.regData || {} });
  const jalurLabel = grade?.jalurKp || student.regData?.jalurKp || resolveKpTrackLabel(trackType);
  const fileName = `Form_Nilai_KP_${student.nim}.pdf`;

  const dbComponents =
    grade?.komponen && grade.komponen.length > 0
      ? (() => {
          const totalBobot = grade.komponen.reduce((sum, k) => sum + (Number(k.bobot) || 0), 0);
          return grade.komponen.map((k) => {
            const b = Number(k.bobot) || 0;
            const pct = totalBobot > 0 ? (b / totalBobot) * 100 : 0;
            return {
              kode: k.kode,
              nama: k.nama,
              persen: Number(pct.toFixed(2)),
              nilai: k.nilai,
            };
          });
        })()
      : curriculum === '2019'
      ? [
          {
            kode: 'bimbingan_tata_tulis',
            nama: 'Komponen A: Bimbingan & Tata Tulis',
            persen: Number((KP_GRADING_WEIGHTS['2019'][trackType].bimbinganTataTulis * 100).toFixed(2)),
            nilai: null,
          },
          {
            kode: 'presentasi',
            nama: 'Komponen B: Presentasi Hasil KP',
            persen: Number((KP_GRADING_WEIGHTS['2019'][trackType].presentasiHasil * 100).toFixed(2)),
            nilai: null,
          },
        ]
      : [
          {
            kode: 'komunikasi',
            nama: 'Komunikasi',
            persen: Number((KP_GRADING_WEIGHTS['2024'][trackType].komunikasi * 100).toFixed(2)),
            nilai: null,
          },
          {
            kode: 'problem_solving',
            nama: 'Problem Solving',
            persen: Number((KP_GRADING_WEIGHTS['2024'][trackType].problemSolving * 100).toFixed(2)),
            nilai: null,
          },
          {
            kode: 'adaptasi',
            nama: 'Adaptasi',
            persen: Number((KP_GRADING_WEIGHTS['2024'][trackType].adaptasi * 100).toFixed(2)),
            nilai: null,
          },
          {
            kode: 'berfikir_kritis',
            nama: 'Berfikir Kritis',
            persen: Number((KP_GRADING_WEIGHTS['2024'][trackType].berfikirKritis * 100).toFixed(2)),
            nilai: null,
          },
          {
            kode: 'kerjasama_tim',
            nama: 'Kerjasama Tim',
            persen: Number((KP_GRADING_WEIGHTS['2024'][trackType].kerjasamaTim * 100).toFixed(2)),
            nilai: null,
          },
          {
            kode: 'kreativitas',
            nama: 'Kreativitas',
            persen: Number((KP_GRADING_WEIGHTS['2024'][trackType].kreativitas * 100).toFixed(2)),
            nilai: null,
          },
        ];

  const handleOpenPdf = async () => {
    if (!pendaftaranKpId) {
      setPdfError('Form Nilai KP belum tersedia untuk mahasiswa ini.');
      return;
    }
    setPdfError('');
    setPdfLoading(true);
    try {
      const cacheBust = grade?.kaprodiSignedAt || grade?.formNilaiStatus || Date.now();
      const url = await kpStaffApi.fetchFormNilaiPdfUrl(pendaftaranKpId, cacheBust);
      revokeBlobUrl();
      blobUrlRef.current = url;
      setPdfPreview({
        label: `Form Nilai KP — ${student.name}`,
        fileName,
        url,
        kind: 'pdf',
      });
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Gagal memuat PDF Form Nilai KP.');
    } finally {
      setPdfLoading(false);
    }
  };

  const handleClosePreview = () => {
    revokeBlobUrl();
    setPdfPreview(null);
  };

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white space-y-6">
        <div className="border-b border-slate-200">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3">
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#0038BC] leading-tight">
                Detail Rekap KP — Nilai — {student.name}
              </h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                NPM: {student.nim} • Jalur: {jalurLabel}
              </p>
            </div>
            <Badge
              s={
                grade?.status === 'FINAL'
                  ? 'COMPLETED'
                  : grade
                  ? 'PENDING'
                  : 'NONE'
              }
            />
          </div>
          <RekapStageTabs
            nim={student.nim}
            active="nilai"
            basePath={basePath}
            {...flags}
          />
        </div>

        {!grade ? (
          <Alert t="info">Nilai KP untuk mahasiswa ini belum tersedia atau belum difinalisasi.</Alert>
        ) : (
          <>
            {/* Ringkasan Nilai */}
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
                Ringkasan Nilai
              </h3>
              <div className="rounded-xl border border-[#0038BC]/20 bg-[#EEEEEE]/45 p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 space-y-1 flex-1">
                  <InfoRow
                    label="Judul / Topik KP"
                    value={student.regData?.judul || 'Laporan Kerja Praktek'}
                  />
                  <InfoRow
                    label="Dosen Pembimbing"
                    value={grade.gradedBy || student.assignedDosen || '-'}
                  />
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {grade.score !== undefined && grade.score !== '' && (
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#0038BC] tabular-nums">
                      {grade.score}
                    </span>
                  )}
                  <span className="rounded-xl bg-[#0038BC] px-3 py-1.5 text-sm font-extrabold text-white">
                    {grade.gradeLetter || '-'}
                  </span>
                </div>
              </div>
            </section>

            {/* Rincian Komponen Penilaian + File PDF */}
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
                Rincian Komponen Penilaian
              </h3>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#EEEEEE]/70 border-b border-slate-200 text-slate-600 text-xs uppercase">
                      <th className="py-2.5 px-3.5">Aspek Penilaian</th>
                      <th className="py-2.5 px-3.5 text-right w-24">Bobot</th>
                      <th className="py-2.5 px-3.5 text-right w-24">Nilai</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dbComponents.map((comp) => (
                      <tr key={comp.kode} className="hover:bg-[#EEEEEE]/30">
                        <td className="py-2.5 px-3.5 font-medium text-slate-800">
                          {comp.nama}
                        </td>
                        <td className="py-2.5 px-3.5 text-right text-slate-600 tabular-nums">
                          {comp.persen}%
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-bold text-[#0038BC] tabular-nums">
                          {comp.nilai !== null && comp.nilai !== undefined ? comp.nilai : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
                <button
                  type="button"
                  disabled={pdfLoading || !pendaftaranKpId}
                  onClick={() => void handleOpenPdf()}
                  className={`w-full text-left px-4 py-3.5 flex items-center gap-3 transition ${
                    pdfLoading || !pendaftaranKpId
                      ? 'opacity-65 cursor-not-allowed bg-slate-50/50'
                      : 'hover:bg-[#eef2fa]/55 active:bg-[#eef2fa] cursor-pointer'
                  }`}
                >
                  {pdfLoading ? (
                    <Loader2 className="w-4 h-4 text-[#EF8F00] animate-spin shrink-0" />
                  ) : (
                    <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0" />
                  )}
                  <p className="text-xs sm:text-sm font-bold text-[#0038BC] truncate">
                    {fileName}
                  </p>
                </button>
              </div>

              {pdfError && <Alert t="error">{pdfError}</Alert>}
            </section>
          </>
        )}
      </DsSectionCard>

      <StaffFileReaderModal preview={pdfPreview} onClose={handleClosePreview} />
    </div>
  );
}
