import { useState } from 'react';
import { Eye, FileCheck2, Printer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import {
  DsOutlineButton,
  DsPrimaryButton,
  DsSectionCard,
} from '../../../components/DesignSystem';
import { TaFormPreviewModal, TaKartuBimbinganPreviewModal } from '../TaFormPreviewModal';
import {
  generateTaFormPdf,
  generateTaKartuBimbinganPdf,
  getTaFormHeading,
  type TaFormDocData,
  type TaKartuBimbinganData,
} from '../taDocumentsPdf';
import { getTaDocumentSettings, formatRentangTanggalIndo } from '../staff/api';
import { buildTaFormDocFromRegistration } from './api';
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
  SupervisorList,
  fmtDate,
  taPath,
  useSnapshot,
} from './shared';

const linkBtn =
  'inline-flex items-center rounded-xl bg-[#e07016] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#c66010] focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-300';

/** TA-M-02 — Status Pendaftaran */
export default function Status() {
  const { data, loading, error, reload } = useSnapshot();
  const [previewDoc, setPreviewDoc] = useState<TaFormDocData | null>(null);
  const [previewKartu, setPreviewKartu] = useState<TaKartuBimbinganData | null>(null);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  if (loading) return <LoadingCard text="Memuat status pendaftaran…" />;
  if (error || !data)
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );

  const reg = data.registration;

  if (!reg) {
    return (
      <Page>
        <PageHeader title="Status Pendaftaran" />
        <EmptyState
          title="Belum ada pendaftaran"
          action={
            <Link to={taPath('pendaftaran')} className={linkBtn}>
              Daftar TA
            </Link>
          }
        >
          Anda belum mengirim pendaftaran Tugas Akhir.
        </EmptyState>
      </Page>
    );
  }

  const formDoc = reg.formDoc || buildTaFormDocFromRegistration(data.profile, reg);
  const formHeading = getTaFormHeading(formDoc.track);

  const docSettings = getTaDocumentSettings();
  const kartuData: TaKartuBimbinganData | null = reg.mainSupervisor
    ? {
        nim: data.profile.npm,
        nama: data.profile.name,
        alamat: reg.address,
        telp: reg.phone,
        email: reg.email,
        topik: reg.title,
        pembimbingUtama: reg.mainSupervisor.name,
        coPembimbing: reg.coSupervisor?.name,
        batasWaktuDisplay: formatRentangTanggalIndo(
          docSettings.tanggalMulaiBimbingan,
          docSettings.tanggalSelesaiBimbingan,
        ),
        entries: [],
      }
    : null;

  const handlePrintPdf = () => {
    try {
      generateTaFormPdf(formDoc, true);
      showSuccess('PDF Siap Dicetak', `Dokumen ${formHeading.code} berhasil disiapkan.`);
    } catch {
      showError('Gagal Mencetak PDF', 'Tidak dapat membuka jendela cetak PDF.');
    }
  };

  return (
    <div className="space-y-5">
      <DsSectionCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
              <FileCheck2 className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-[#1d399c]">
                Status Pendaftaran Tugas Akhir
              </h2>
              <p className="text-xs text-slate-500">Dikirim pada {fmtDate(reg.submittedAt)}</p>
            </div>
          </div>
          <StatusBadge status={reg.status} labels={LABELS.registration} />
        </div>

        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Jalur</dt>
            <dd className="font-medium text-slate-900">
              {reg.track === 'SKRIPSI' ? 'Skripsi' : 'Jurnal'} · Reg {reg.regular}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Judul TA</dt>
            <dd className="font-medium text-slate-900">{reg.title}</dd>
          </div>
        </dl>

        <div className="space-y-3">
          {reg.status === 'PENDING' && (
            <Alert tone="info">
              Pendaftaran dan form otomatis TA sedang diverifikasi Staff. Anda akan menerima notifikasi saat ada hasilnya.
            </Alert>
          )}
          {reg.status === 'APPROVED' && (
            <Alert tone="success" title="Pendaftaran diverifikasi">
              Anda dapat mulai bimbingan dengan dosen pembimbing di bawah.
            </Alert>
          )}
          {reg.status === 'REJECTED' && (
            <>
              <RejectionNote note={reg.staffNote} title="Pendaftaran ditolak" />
              <Link to={taPath('pendaftaran')} className={linkBtn}>
                Perbaiki &amp; kirim ulang
              </Link>
            </>
          )}
        </div>
      </DsSectionCard>

      <DsSectionCard className="space-y-3">
        <h3 className="font-bold text-base text-[#1d399c]">Dosen Pembimbing</h3>
        <SupervisorList main={reg.mainSupervisor} co={reg.coSupervisor} />
      </DsSectionCard>

      <DsSectionCard className="space-y-3">
        <h3 className="font-bold text-base text-[#1d399c]">
          Dokumen Otomatis: {formHeading.code}
        </h3>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">
            {reg.mainSupervisor
              ? 'Formulir sudah memuat Dosen Pembimbing Utama & Co-Pembimbing yang ditetapkan.'
              : 'Formulir pendaftaran otomatis siap dipratinjau atau dicetak.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <DsOutlineButton onClick={() => setPreviewDoc(formDoc)}>
              <Eye className="h-4 w-4" />
              Pratinjau Form TA
            </DsOutlineButton>
            <DsPrimaryButton onClick={handlePrintPdf}>
              <Printer className="h-4 w-4" />
              Cetak PDF
            </DsPrimaryButton>
            {kartuData && (
              <>
                <DsOutlineButton onClick={() => setPreviewKartu(kartuData)}>
                  <Eye className="h-4 w-4" />
                  Kartu Bimbingan
                </DsOutlineButton>
                <DsPrimaryButton
                  onClick={() => {
                    const ok = generateTaKartuBimbinganPdf(kartuData, true);
                    if (!ok) showError('Pop-up Diblokir', 'Izinkan pop-up browser untuk mencetak Kartu Bimbingan.');
                  }}
                >
                  <Printer className="h-4 w-4" />
                  Cetak Kartu Bimbingan
                </DsPrimaryButton>
              </>
            )}
          </div>
        </div>
      </DsSectionCard>

      <DsSectionCard className="space-y-2">
        <h3 className="font-bold text-base text-[#1d399c]">Catatan Staff</h3>
        {reg.staffNote ? (
          <p className="text-sm text-slate-800">{reg.staffNote}</p>
        ) : (
          <p className="text-sm text-slate-600">Belum ada catatan.</p>
        )}
      </DsSectionCard>

      <TaFormPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      <TaKartuBimbinganPreviewModal data={previewKartu} onClose={() => setPreviewKartu(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
