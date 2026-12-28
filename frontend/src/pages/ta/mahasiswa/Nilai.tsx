import { useState } from 'react';
import { Award, BookOpen, CheckCircle2, Eye, FileText, GraduationCap, User } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { DsOutlineButton, DsSectionCard } from '../../../components/DesignSystem';
import { TaFormPreviewModal } from '../TaFormPreviewModal';
import type { TaFormDocData } from '../taDocumentsPdf';
import { buildTaFormDocFromRegistration } from './api';
import { Alert, LoadError, LoadingCard, Page, fmtDate, useSnapshot } from './shared';

export default function Nilai() {
  const { data, loading, error, reload } = useSnapshot();
  const [previewDoc, setPreviewDoc] = useState<TaFormDocData | null>(null);
  const { popup, showError, closePopup } = useActionPopup();

  if (loading) return <LoadingCard text="Memuat nilai Tugas Akhir…" />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  const grade = data.grade;
  const reg = data.registration;
  const reportTitle = reg?.title || 'Laporan Tugas Akhir';
  const trackLabel = reg?.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi';
  const stage2Files = data.completion.stage2?.files;
  const reportFileName =
    stage2Files?.naskahFinal?.name ||
    stage2Files?.tandaTerimaPerpus?.name ||
    reg?.files?.proposal?.name ||
    '';

  const handleOpenPreview = () => {
    if (!reg) {
      showError(
        'Pratinjau Belum Tersedia',
        'Data pendaftaran Tugas Akhir tidak ditemukan untuk membuat pratinjau Form TA.',
      );
      return;
    }
    setPreviewDoc(reg.formDoc || buildTaFormDocFromRegistration(data.profile, reg));
  };

  return (
    <div className="max-w-3xl mx-auto">
      <DsSectionCard className="p-4 sm:p-6 border border-slate-200 bg-white shadow-lg rounded-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-[#EF8F00]/10 text-[#EF8F00] p-2.5">
              <Award className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-[#0038BC]">
                Nilai Tugas Akhir
              </h2>
              <p className="text-xs text-slate-500">
                Hasil penilaian sidang dan rincian komponen nilai akhir Tugas Akhir.
              </p>
            </div>
          </div>

          {reg && (
            <span className="rounded-full bg-[#0038BC]/5 border border-[#0038BC]/25 px-3 py-1 text-xs font-bold text-[#0038BC]">
              {trackLabel} · Reg {reg.regular}
            </span>
          )}
        </div>

        {!grade ? (
          <Alert tone="info" title="Nilai belum tersedia">
            Nilai Tugas Akhir akan ditampilkan setelah sidang selesai dan hasil akhir ditetapkan oleh Ketua Sidang.
          </Alert>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              {/* Cover Preview Naskah / Form TA */}
              <div className="md:col-span-4">
                <button
                  type="button"
                  onClick={handleOpenPreview}
                  className="group w-full h-full min-h-52 rounded-2xl border border-[#0038BC] bg-[#0038BC] text-white p-5 flex flex-col justify-between text-left shadow-sm hover:bg-[#002c96] transition cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-xl bg-white/15 text-[#EF8F00] p-2">
                      <BookOpen className="w-5 h-5" />
                    </span>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-100">
                      {trackLabel}
                    </span>
                  </div>

                  <div className="my-4 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-100">
                      Arsip Tugas Akhir
                    </p>
                    <p className="text-sm font-bold leading-snug line-clamp-3">
                      {reportTitle}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-white/20 pt-3 text-xs text-blue-100">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {reportFileName || 'Naskah Tugas Akhir'}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-white/15 group-hover:bg-white/25 px-2.5 py-1 text-[11px] font-bold text-white shrink-0 transition">
                      <Eye className="w-3.5 h-3.5" />
                      Form TA
                    </span>
                  </div>
                </button>
              </div>

              {/* Judul, Metadata, Nilai Akhir */}
              <div className="md:col-span-8 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#EF8F00]">
                      Ringkasan Penilaian
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        grade.passed === false
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {grade.decisionLabel || (grade.passed === false ? 'Tidak Lulus' : 'Final')}
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-extrabold text-[#0038BC] leading-snug">
                    {reportTitle}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600">
                    <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 px-3 py-2.5 flex items-center gap-2">
                      <User className="w-4 h-4 text-[#0038BC] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-500">Penulis</p>
                        <p className="font-semibold text-slate-800 truncate">
                          {data.profile.name} ({data.profile.npm})
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 px-3 py-2.5 flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-[#EF8F00] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-500">Pembimbing Utama</p>
                        <p className="font-semibold text-slate-800 truncate">
                          {reg?.mainSupervisor?.name || grade.gradedBy || '-'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#0038BC]/30 bg-[#0038BC]/[0.04] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-[#0038BC]">Nilai Akhir Tugas Akhir</p>
                    <p className="text-[11px] text-slate-600">
                      Ditetapkan oleh: <b className="text-slate-800">{grade.gradedBy || '-'}</b>
                      {(grade.finalizedAt || grade.gradedAt) && (
                        <> · {fmtDate(grade.finalizedAt || grade.gradedAt)}</>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-3xl font-extrabold text-[#0038BC] tabular-nums">
                      {grade.score.toFixed(2)}
                    </span>
                    <span className="rounded-xl bg-[#0038BC] px-3 py-1.5 text-sm font-extrabold text-white shadow-xs">
                      {grade.gradeLetter}
                    </span>
                  </div>
                </div>

                {reg && (
                  <div className="flex justify-end">
                    <DsOutlineButton onClick={handleOpenPreview}>
                      <Eye className="h-4 w-4" />
                      Pratinjau Form TA ({trackLabel})
                    </DsOutlineButton>
                  </div>
                )}
              </div>
            </div>

            {grade.components && grade.components.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 bg-[#EEEEEE]/50 px-4 py-3">
                  <h3 className="text-sm font-bold text-[#0038BC]">
                    Rincian Komponen Penilaian Sidang
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Penilai</th>
                        <th className="px-4 py-2.5 font-semibold">Nama Dosen</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Bobot</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Nilai</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Kontribusi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {grade.components.map((c, idx) => (
                        <tr key={`${c.label}-${idx}`} className="hover:bg-slate-50/60">
                          <td className="px-4 py-2.5 font-medium text-slate-800">{c.label}</td>
                          <td className="px-4 py-2.5 text-slate-600">{c.assessorName}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                            {c.weight}%
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-800">
                            {c.score.toFixed(2)}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-bold text-[#0038BC]">
                            {c.weightedScore.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {grade.note && <Alert tone="info">Catatan Sidang: {grade.note}</Alert>}
          </div>
        )}
      </DsSectionCard>

      <TaFormPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
