import { Link } from 'react-router-dom';
import { Calendar, CalendarClock, Clock, MapPin, UserRound } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { DsSectionCard } from '../../../components/DesignSystem';
import {
  Alert,
  EmptyState,
  LABELS,
  LoadError,
  LoadingCard,
  Page,
  PageHeader,
  RejectionNote,
  StatusBadge,
  fmtDate,
  taPath,
  useSnapshot,
} from './shared';

const linkBtn =
  'inline-flex items-center rounded-xl bg-[#e07016] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#c66010] focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-300';

export default function DefenseStatus() {
  const { data, loading, error, reload } = useSnapshot();
  const { popup, closePopup } = useActionPopup();

  if (loading) return <LoadingCard text="Memuat status pengajuan sidang…" />;
  if (error || !data)
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );

  const defense = data.defense;

  if (!defense) {
    return (
      <Page>
        <PageHeader title="Status Pengajuan Sidang" />
        <EmptyState
          title="Belum ada pengajuan sidang"
          action={
            <Link to={taPath('pengajuan-sidang')} className={linkBtn}>
              Ajukan Sidang
            </Link>
          }
        >
          Anda belum mengirim dokumen pengajuan sidang.
        </EmptyState>
      </Page>
    );
  }

  return (
    <div className="space-y-5">
      <DsSectionCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
              <CalendarClock className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-[#1d399c]">
                Status Pengajuan Sidang
              </h2>
              <p className="text-xs text-slate-500">Dikirim pada {fmtDate(defense.submittedAt)}</p>
            </div>
          </div>
          <StatusBadge status={defense.status} labels={LABELS.documents} />
        </div>

        {defense.status === 'PENDING' && (
          <Alert tone="info">
            Dokumen Anda sedang diverifikasi Staff. Anda akan menerima notifikasi saat ada hasilnya.
          </Alert>
        )}
        {defense.status === 'APPROVED' && (
          <Alert tone="success" title="Dokumen diverifikasi">
            Berikut jadwal sidang dan dosen penguji Anda.
          </Alert>
        )}
        {defense.status === 'REJECTED' && (
          <>
            <RejectionNote note={defense.staffNote} title="Dokumen ditolak" />
            <Link to={taPath('pengajuan-sidang')} className={`${linkBtn} mt-3`}>
              Perbaiki &amp; kirim ulang
            </Link>
          </>
        )}
      </DsSectionCard>

      <DsSectionCard className="space-y-3">
        <h3 className="font-bold text-base text-[#1d399c]">Dosen Penguji</h3>
        {defense.examiners.length === 0 ? (
          <p className="text-sm text-slate-600">Dosen penguji akan ditetapkan setelah dokumen diverifikasi.</p>
        ) : (
          <ul className="space-y-3">
            {defense.examiners.map((l) => (
              <li key={l.id} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-[#1d399c]">
                  <UserRound className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-900">{l.name}</p>
                  <p className="text-xs text-slate-500">NIDN {l.nidn}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DsSectionCard>

      <DsSectionCard className="space-y-3">
        <h3 className="font-bold text-base text-[#1d399c]">Jadwal Sidang</h3>
        {!defense.schedule ? (
          <p className="text-sm text-slate-600">Jadwal sidang belum ditetapkan.</p>
        ) : (
          <ul className="space-y-3 text-sm">
            <li className="flex items-center gap-3">
              <Calendar className="h-4 w-4 text-[#e07016]" aria-hidden />
              <span className="text-slate-700">{fmtDate(defense.schedule.date)}</span>
            </li>
            <li className="flex items-center gap-3">
              <Clock className="h-4 w-4 text-[#e07016]" aria-hidden />
              <span className="text-slate-700">{defense.schedule.time} WIB</span>
            </li>
            <li className="flex items-center gap-3">
              <MapPin className="h-4 w-4 text-[#e07016]" aria-hidden />
              <span className="text-slate-700">{defense.schedule.room}</span>
            </li>
          </ul>
        )}
      </DsSectionCard>

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
