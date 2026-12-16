import { useState } from 'react';
import { Award, BookOpen, Eye, FileText, GraduationCap, User } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { DsSectionCard } from '../../../components/DesignSystem';
import { Alert } from '../../../components/ui';
import { TaFormPreviewModal } from '../TaFormPreviewModal';
import type { TaFormDocData } from '../taDocumentsPdf';
import { buildTaFormDocFromRegistration } from './api';
import { Button, Page, PageLoader, LoadError, useSnapshot } from './shared';

export default function Nilai() {
  const { data, loading, error, reload } = useSnapshot();
  const [previewDoc, setPreviewDoc] = useState<TaFormDocData | null>(null);
  const { popup, showError, closePopup } = useActionPopup();

  if (loading) return <PageLoader />;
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
    stage2Files?.laporanPerpus?.name ||
    stage2Files?.naskahFinal?.name ||
    stage2Files?.naskah?.name ||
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
    <Page>
      <DsSectionCard className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
              <Award className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-[#1d399c]">
                Nilai Tugas Akhir
              </h2>
              <p className="text-xs text-slate-500">
                Katalog naskah dan hasil penilaian akhir Tugas Akhir.
              </p>
            </div>
          </div>

          {reg && (
            <span className="rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-bold text-[#1d399c]">
              {trackLabel} · Reg {reg.regular}
            </span>
          )}
        </div>

        {!grade ? (
          <Alert t="info">Nilai Tugas Akhir belum tersedia.</Alert>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs">
              {/* Kiri: Cover Preview Naskah / Form TA */}
              <div className="md:col-span-4">
                <button
                  type="button"
                  onClick={handleOpenPreview}
                  className="group w-full h-full min-h-55 rounded-2xl border border-blue-200 bg-linear-to-br from-[#1d399c] via-[#25489e] to-[#1e3a8a] text-white p-5 flex flex-col justify-between text-left shadow-sm hover:shadow-md hover:border-blue-400 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-xl bg-white/15 text-orange-200 p-2">
                      <BookOpen className="w-5 h-5" />
                    </span>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-100">
                      {trackLabel}
                    </span>
                  </div>

                  <div className="my-4 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-200">
                      Arsip Perpustakaan Digital
                    </p>
                    <p className="text-sm font-bold leading-snug line-clamp-3">
                      {reportTitle}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-white/15 pt-3 text-xs text-blue-100">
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

              {/* Kanan: Judul, Metadata, Nilai Akhir */}
              <div className="md:col-span-8 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#e07016]">
                      Katalog Tugas Akhir
                    </p>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#1d399c] leading-snug">
                      {reportTitle}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 flex items-center gap-2">
                      <User className="w-4 h-4 text-[#1d399c] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-400">Penulis</p>
                        <p className="font-semibold text-slate-800 truncate">
                          {data.profile.name} ({data.profile.npm})
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-[#e07016] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-400">Pembimbing Utama</p>
                        <p className="font-semibold text-slate-800 truncate">
                          {reg?.mainSupervisor?.name || grade.gradedBy || '-'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-[#1d399c]">Nilai Akhir Tugas Akhir</p>
                    <p className="text-[11px] text-slate-500">
                      Penilai: <b className="text-slate-700">{grade.gradedBy || '-'}</b>
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-3xl font-extrabold text-[#1d399c] tabular-nums">
                      {grade.score}
                    </span>
                    <span className="rounded-xl bg-[#1d399c] px-3 py-1.5 text-sm font-extrabold text-white shadow-xs">
                      {grade.gradeLetter}
                    </span>
                  </div>
                </div>

                {reg && (
                  <div className="flex justify-end">
                    <Button
                      variant="outline"
                      onClick={handleOpenPreview}
                      icon={<Eye className="h-4 w-4" />}
                    >
                      Pratinjau Form TA ({trackLabel})
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {grade.note && <Alert t="info">Catatan Dosen: {grade.note}</Alert>}
          </div>
        )}
      </DsSectionCard>

      <TaFormPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </Page>
  );
}
