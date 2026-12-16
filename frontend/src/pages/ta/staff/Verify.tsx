import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardCheck, Eye } from 'lucide-react';
import { Badge, Alert } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { LoadError, StaffLoadingCard, staffBtnCls, useSnapshot } from './shared';
import { RegistrationDetail } from './RegistrationDetail';

export default function Verify() {
  const { data, loading, error, reload } = useSnapshot();
  const [searchParams, setSearchParams] = useSearchParams();
  const nimParam = searchParams.get('nim');
  const [selectedNim, setSelectedNim] = useState<string | null>(nimParam);

  useEffect(() => {
    setSelectedNim(nimParam);
  }, [nimParam]);

  const openDetail = (nim: string) => {
    setSelectedNim(nim);
    setSearchParams({ nim });
  };

  const closeDetail = () => {
    setSelectedNim(null);
    setSearchParams({});
  };

  if (loading) {
    return <StaffLoadingCard text="Memuat data pendaftaran TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  if (selectedNim) {
    const targetStudent = data.students.find((s) => s.nim === selectedNim);
    if (targetStudent) {
      return (
        <RegistrationDetail
          student={targetStudent}
          allStudents={data.students}
          onBack={closeDetail}
          onReload={reload}
        />
      );
    }
  }

  const applicants = data.students.filter((s) => s.regStatus && s.regStatus !== 'NONE');

  return (
    <DsSectionCard className="p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
            <ClipboardCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-bold text-lg text-[#1d399c]">Pendaftaran TA</h2>
            <p className="text-xs text-slate-500">
              Klik nama mahasiswa atau tombol aksi untuk melihat seluruh data pendaftaran &amp; dokumen PDF.
            </p>
          </div>
        </div>
        <span className="text-xs font-bold text-[#1d399c]">Total: {applicants.length}</span>
      </div>

      {applicants.length === 0 ? (
        <Alert>Belum ada pendaftaran Tugas Akhir dari mahasiswa.</Alert>
      ) : (
        <div className="space-y-2.5">
          {applicants.map((s) => (
            <div
              key={s.nim}
              className="rounded-xl border border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/40 active:border-blue-500 active:bg-blue-100/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openDetail(s.nim)}
                    className="font-bold text-sm text-[#1d399c] hover:text-blue-800 hover:underline active:text-blue-950 active:bg-blue-100/60 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 rounded px-1 -mx-1 transition-colors"
                  >
                    {s.name}
                  </button>
                  <span className="font-mono text-xs text-slate-500">({s.nim})</span>
                  <Badge s={s.regStatus} />
                  <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-semibold text-[#1d399c]">
                    {s.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi'} · Reg. {s.regular}
                  </span>
                </div>
                <p className="text-xs text-slate-700">
                  Topik: <b>{s.title || '-'}</b>
                </p>
              </div>

              <button type="button" onClick={() => openDetail(s.nim)} className={staffBtnCls.outlineBlue}>
                <Eye className="w-4 h-4" />
                Detail &amp; Aksi
              </button>
            </div>
          ))}
        </div>
      )}
    </DsSectionCard>
  );
}
