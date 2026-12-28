import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarClock, Send } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import {
  DsOutlineButton,
  DsPrimaryButton,
  DsSectionCard,
  DsStepIndicator,
} from '../../../components/DesignSystem';
import { AutoTextarea } from '../../../components/ui';
import {
  Alert,
  Field,
  FileReaderModal,
  JOURNAL_EXTRA_ATTACHMENTS,
  LoadError,
  LoadingCard,
  Page,
  PageHeader,
  RejectionNote,
  UploadFileCard,
  createFilePreviewTarget,
  defenseAttachments,
  filledInputCls,
  scrollToFirstError,
  taPath,
  useDraft,
  useSnapshot,
  type AttachmentDef,
  type PreviewTarget,
} from './shared';
import {
  taApi,
  type DefenseData,
  type Regular,
} from './api';

interface FormState {
  address: string;
  birthPlace: string;
  birthDate: string;
  phone: string;
  email: string;
  title: string;
  gpa: string;
  toefl: string;
}

const EMPTY: FormState = {
  address: '',
  birthPlace: '',
  birthDate: '',
  phone: '',
  email: '',
  title: '',
  gpa: '',
  toefl: '',
};

const DRAFT_KEY = 'ta:mahasiswa:defense-draft';
const DEFENSE_STEPS = ['Data Sidang', 'Lampiran', 'Konfirmasi & Kirim'];

function validateData(f: FormState): Record<string, string> {
  const e: Record<string, string> = {};
  if (f.address.trim().length < 10) e.address = 'Isi alamat lengkap.';
  if (!f.birthPlace.trim()) e.birthPlace = 'Isi tempat lahir.';
  if (!f.birthDate) e.birthDate = 'Pilih tanggal lahir.';
  if (!/^\+?\d{8,15}$/.test(f.phone.replace(/[\s()-]/g, ''))) {
    e.phone = 'Masukkan nomor HP/WhatsApp yang valid (8–15 digit, boleh diawali + kode negara).';
  }
  if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Email tidak valid.';
  if (f.title.trim().length < 10) e.title = 'Judul TA minimal 10 karakter.';
  const gpa = Number(f.gpa.replace(',', '.'));
  if (!f.gpa || Number.isNaN(gpa) || gpa < 0 || gpa > 4) e.gpa = 'IPK harus antara 0 dan 4.';
  if (!f.toefl || Number(f.toefl) < 450) e.toefl = 'Skor TOEFL minimal 450.';
  return e;
}

export default function Defense() {
  const { data, loading, error, reload } = useSnapshot();
  const [form, setForm, clearDraft] = useDraft<FormState>(DRAFT_KEY, EMPTY);
  const [jurnalBerbayar, setJurnalBerbayar] = useState(false);
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [agreed, setAgreed] = useState(false);
  const [aktaConfirmed, setAktaConfirmed] = useState(false);
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [filePreview, setFilePreview] = useState<PreviewTarget | null>(null);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const existing = data?.defense;
  const rejected = existing?.status === 'REJECTED';
  const isDraft = existing?.rawStatus === 'DRAFT';
  const canEditExisting = rejected || isDraft;
  const reg = data?.registration;
  const track = reg?.track ?? 'SKRIPSI';
  const regular: Regular = reg?.regular ?? 'A';

  useEffect(() => {
    if (canEditExisting && existing) {
      setForm({
        address: existing.data.address,
        birthPlace: existing.data.birthPlace,
        birthDate: existing.data.birthDate,
        phone: existing.data.phone,
        email: existing.data.email,
        title: existing.data.title,
        gpa: existing.data.gpa,
        toefl: existing.data.toeflScore,
      });
      setJurnalBerbayar(Boolean(existing.jurnalBerbayar));
      return;
    }
    if (!existing && data?.profile.npm) {
      let active = true;
      setForm((prev) => ({
        address: prev.address || reg?.address || '',
        birthPlace: prev.birthPlace || reg?.birthPlace || '',
        birthDate: prev.birthDate || reg?.birthDate || '',
        phone: prev.phone || reg?.phone || '',
        email: prev.email || reg?.email || '',
        title: prev.title || reg?.title || '',
        gpa: prev.gpa || reg?.gpa || '',
        toefl: prev.toefl || reg?.toeflScore || '',
      }));
      if (!reg) {
        void taApi.getInitialPrefill().then((kpPrefill) => {
          if (!active) return;
          setForm((prev) => ({
            ...prev,
            address: prev.address || kpPrefill.address,
            birthPlace: prev.birthPlace || kpPrefill.birthPlace,
            birthDate: prev.birthDate || kpPrefill.birthDate,
            phone: prev.phone || kpPrefill.phone,
            email: prev.email || kpPrefill.email,
            gpa: prev.gpa || kpPrefill.gpa,
          }));
        });
      }
      return () => {
        active = false;
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEditExisting, reg?.submittedAt, data?.profile.npm]);

  const defs = useMemo(() => defenseAttachments(regular), [regular]);
  const isJurnal = track === 'JURNAL';
  const journalDefs = useMemo(
    () =>
      isJurnal
        ? JOURNAL_EXTRA_ATTACHMENTS.filter(
            (d) => d.key !== 'buktiBayarJurnal' || jurnalBerbayar,
          )
        : [],
    [isJurnal, jurnalBerbayar],
  );

  if (loading) return <LoadingCard text="Memuat data sidang…" />;
  if (error || !data)
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: '' }));
  };

  if (existing && !canEditExisting) {
    return (
      <Page>
        <PageHeader title="Sidang" />
        <Alert
          tone="info"
          title="Dokumen sidang sudah diajukan"
          action={
            <Link
              to={taPath('status-sidang')}
              className="rounded-xl bg-[#0038BC] px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#002c96]"
            >
              Lihat Status
            </Link>
          }
        >
          Pantau verifikasi dokumen, jadwal, dan dosen penguji di halaman status.
        </Alert>
        <ActionPopup popup={popup} onClose={closePopup} />
      </Page>
    );
  }

  const findMissingDefenseFiles = (list: AttachmentDef[]): Record<string, string> => {
    const errs: Record<string, string> = {};
    list.forEach((d) => {
      const hasNew = Boolean(files[d.key]);
      const hasExisting = Boolean(canEditExisting && existing?.files?.[d.key]?.name);
      if (!hasNew && !hasExisting) {
        errs[d.key] = 'Berkas wajib diunggah.';
      }
    });
    return errs;
  };

  const nextFromStep1 = () => {
    const e = validateData(form);
    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      scrollToFirstError();
      showError('Data Belum Lengkap', 'Periksa kembali data sidang yang ditandai merah.');
      return;
    }
    setStep(1);
  };

  const nextFromStep2 = () => {
    const e: Record<string, string> = {};
    Object.assign(e, findMissingDefenseFiles(defs));
    if (isJurnal) Object.assign(e, findMissingDefenseFiles(journalDefs));
    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      scrollToFirstError();
      showError('Lampiran Belum Lengkap', 'Pastikan seluruh berkas wajib sidang telah diunggah.');
      return;
    }
    setStep(2);
  };

  const submit = async () => {
    const e = validateData(form);
    Object.assign(e, findMissingDefenseFiles(defs));
    if (isJurnal) Object.assign(e, findMissingDefenseFiles(journalDefs));
    if (!aktaConfirmed) e.aktaConfirmed = 'Centang pernyataan keaslian Akta Kelahiran.';
    if (!agreed) e.agreed = 'Centang pernyataan sebelum mengirim.';
    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      scrollToFirstError();
      showError(
        'Konfirmasi Diperlukan',
        'Periksa kelengkapan data/berkas dan centang pernyataan sebelum mengirim.',
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(undefined);
    try {
      const defenseData: DefenseData & { jurnalBerbayar?: boolean } = {
        address: form.address.trim(),
        birthPlace: form.birthPlace.trim(),
        birthDate: form.birthDate,
        phone: form.phone.trim(),
        email: form.email.trim(),
        title: form.title.trim(),
        gpa: form.gpa.replace(',', '.'),
        toeflScore: form.toefl,
        jurnalBerbayar: isJurnal ? jurnalBerbayar : false,
      };
      await taApi.submitDefense(
        defenseData,
        files as Record<string, File>,
        canEditExisting ? existing?.id : undefined,
      );
      clearDraft();
      await reload();
      showSuccess(
        'Pendaftaran Sidang Terkirim',
        'Dokumen sidang Anda telah dikirim dan menunggu konfirmasi pembimbing serta verifikasi Staff.',
      );
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Pendaftaran sidang gagal dikirim. Coba lagi.';
      setSubmitError(msg);
      showError('Gagal Mengirim Sidang', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const renderUploadGrid = (list: AttachmentDef[]) => (
    <div className="grid gap-4 md:grid-cols-2">
      {list.map((d, i) => {
        const picked = files[d.key] || null;
        const savedName = canEditExisting ? existing?.files?.[d.key]?.name || '' : '';
        const shownName = picked?.name || savedName;
        return (
          <div key={d.key} data-error={errors[d.key] ? 'true' : undefined}>
            <UploadFileCard
              label={`${i + 1}. ${d.label}`}
              helperText={d.hint}
              fileName={shownName}
              allowImage={d.accept !== 'pdf'}
              maxMb={d.maxMB}
              onSelectFile={(f, errMsg) => {
                if (errMsg) {
                  setErrors((p) => ({ ...p, [d.key]: errMsg }));
                  showError('Berkas Tidak Valid', errMsg);
                  return;
                }
                setFiles((p) => ({ ...p, [d.key]: f }));
                setErrors((p) => ({ ...p, [d.key]: '' }));
              }}
              onPreview={() => {
                if (picked) {
                  setFilePreview(createFilePreviewTarget(d.label, picked.name, picked));
                }
              }}
              onClear={() => {
                setFiles((p) => ({ ...p, [d.key]: null }));
                setErrors((p) => ({ ...p, [d.key]: '' }));
              }}
            />
            {errors[d.key] && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors[d.key]}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto">
      <DsSectionCard className="p-4 sm:p-6 border border-slate-200 bg-white shadow-lg rounded-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-[#EF8F00]/10 text-[#EF8F00] p-2.5">
              <CalendarClock className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-[#0038BC]">
                Sidang Tugas Akhir
              </h2>
            </div>
          </div>
          <span className="rounded-full border border-[#0038BC]/25 bg-[#0038BC]/5 px-3 py-1 text-xs font-bold text-[#0038BC]">
            Jalur: {isJurnal ? 'Jurnal Mandiri' : 'Skripsi'} · Reg. {regular}
          </span>
        </div>

        <DsStepIndicator steps={DEFENSE_STEPS} currentIndex={step} />

        {rejected && <RejectionNote note={existing?.staffNote} title="Dokumen sidang ditolak" />}

        {step === 0 && (
          <div className="border-t border-slate-200 pt-5 space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Alamat lengkap" required error={errors.address} className="md:col-span-2">
                <AutoTextarea
                  rows={2}
                  className={filledInputCls(form.address)}
                  value={form.address}
                  onChange={(e) => set('address', e.target.value)}
                />
              </Field>
              <Field label="Tempat lahir" required error={errors.birthPlace}>
                <input className={filledInputCls(form.birthPlace)} value={form.birthPlace} onChange={(e) => set('birthPlace', e.target.value)} />
              </Field>
              <Field label="Tanggal lahir" required error={errors.birthDate}>
                <input
                  type="date"
                  className={filledInputCls(form.birthDate)}
                  value={form.birthDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => set('birthDate', e.target.value)}
                />
              </Field>
              <Field label="No. telepon / HP" required error={errors.phone}>
                <input
                  type="tel"
                  className={filledInputCls(form.phone)}
                  placeholder="+62812... / +65..."
                  value={form.phone}
                  onChange={(e) => set('phone', e.target.value)}
                />
              </Field>
              <Field label="Email" required error={errors.email}>
                <input type="email" className={filledInputCls(form.email)} value={form.email} onChange={(e) => set('email', e.target.value)} />
              </Field>
              <Field label="Judul TA" required error={errors.title} className="md:col-span-2">
                <AutoTextarea
                  rows={2}
                  className={filledInputCls(form.title)}
                  value={form.title}
                  onChange={(e) => set('title', e.target.value)}
                />
              </Field>
              <Field label="IPK terakhir" required error={errors.gpa}>
                <input inputMode="decimal" className={filledInputCls(form.gpa)} value={form.gpa} onChange={(e) => set('gpa', e.target.value)} />
              </Field>
              <Field label="Skor TOEFL (min. 450)" required error={errors.toefl}>
                <input
                  inputMode="numeric"
                  className={filledInputCls(form.toefl)}
                  value={form.toefl}
                  onChange={(e) => set('toefl', e.target.value.replace(/\D/g, ''))}
                />
              </Field>
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-4">
              <DsPrimaryButton onClick={nextFromStep1}>
                <span>Selanjutnya</span>
                <ArrowRight className="h-4 w-4" />
              </DsPrimaryButton>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="border-t border-slate-200 pt-5 space-y-5">
            <div className="space-y-4">
              <h3 className="font-bold text-sm sm:text-base text-[#0038BC]">
                Lampiran Wajib Sidang
              </h3>
              {renderUploadGrid(defs)}
            </div>

            {isJurnal && (
              <div className="rounded-2xl border border-slate-200 bg-[#EEEEEE]/50 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-sm sm:text-base text-[#0038BC]">
                    Lampiran Tambahan (Jalur Jurnal)
                  </h3>
                  <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={jurnalBerbayar}
                      onChange={(e) => setJurnalBerbayar(e.target.checked)}
                      className="h-4 w-4 accent-[#EF8F00]"
                    />
                    Jurnal berbayar (lampirkan bukti bayar)
                  </label>
                </div>
                {renderUploadGrid(journalDefs)}
              </div>
            )}

            <div className="flex justify-between gap-3 border-t border-slate-200 pt-4">
              <DsOutlineButton onClick={() => setStep(0)}>
                <ArrowLeft className="h-4 w-4" />
                Sebelumnya
              </DsOutlineButton>
              <DsPrimaryButton onClick={nextFromStep2}>
                <span>Selanjutnya</span>
                <ArrowRight className="h-4 w-4" />
              </DsPrimaryButton>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="border-t border-slate-200 pt-5 space-y-5">
            <h3 className="font-bold text-sm sm:text-base text-[#0038BC]">
              Konfirmasi &amp; Kirim Sidang
            </h3>

            <div className="rounded-2xl border border-slate-200 bg-[#EEEEEE]/50 p-4 text-xs sm:text-sm space-y-1.5">
              <p><b>Judul TA:</b> {form.title}</p>
              <p><b>IPK / TOEFL:</b> {form.gpa} / {form.toefl}</p>
              <p><b>No. HP / Email:</b> {form.phone} • {form.email}</p>
            </div>

            <div data-error={errors.aktaConfirmed ? 'true' : undefined}>
              <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aktaConfirmed}
                  onChange={(e) => {
                    setAktaConfirmed(e.target.checked);
                    setErrors((p) => ({ ...p, aktaConfirmed: '' }));
                  }}
                  className="mt-0.5 h-4 w-4 accent-[#0038BC]"
                />
                <span>
                  <b>Konfirmasi Akta Kelahiran:</b> Saya menyatakan scan Akta Kelahiran yang diunggah
                  asli, terbaca jelas, dan sesuai dengan data resmi (KTP/Ijazah).
                </span>
              </label>
              {errors.aktaConfirmed && (
                <p role="alert" className="mt-1 text-xs text-red-600">
                  {errors.aktaConfirmed}
                </p>
              )}
            </div>

            <div data-error={errors.agreed ? 'true' : undefined}>
              <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => {
                    setAgreed(e.target.checked);
                    setErrors((p) => ({ ...p, agreed: '' }));
                  }}
                  className="mt-0.5 h-4 w-4 accent-[#EF8F00]"
                />
                Saya menyatakan seluruh data dan berkas yang diunggah adalah benar.
              </label>
              {errors.agreed && (
                <p role="alert" className="mt-1 text-xs text-red-600">
                  {errors.agreed}
                </p>
              )}
            </div>

            {submitError && <Alert tone="danger">{submitError}</Alert>}

            <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-4">
              <DsOutlineButton onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4" />
                Sebelumnya
              </DsOutlineButton>
              <DsPrimaryButton loading={submitting} onClick={() => void submit()}>
                <Send className="h-4 w-4" aria-hidden />
                Kirim Sidang
              </DsPrimaryButton>
            </div>
          </div>
        )}
      </DsSectionCard>

      <FileReaderModal preview={filePreview} onClose={() => setFilePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
