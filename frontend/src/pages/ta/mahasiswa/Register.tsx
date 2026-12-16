import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  FilePlus2,
  Printer,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import {
  DsOutlineButton,
  DsPrimaryButton,
  DsSectionCard,
  DsStepIndicator,
} from '../../../components/DesignSystem';
import { TaFormPreviewModal } from '../TaFormPreviewModal';
import { generateTaFormPdf, type TaFormDocData } from '../taDocumentsPdf';
import {
  Alert,
  Field,
  FileReaderModal,
  LoadError,
  LoadingCard,
  OptionGroup,
  Page,
  PageHeader,
  RejectionNote,
  UploadFileCard,
  createFilePreviewTarget,
  inputCls,
  missingAttachments,
  registrationAttachments,
  scrollToFirstError,
  taPath,
  useDraft,
  useLecturers,
  useSnapshot,
  type PreviewTarget,
} from './shared';
import {
  buildTaFormDocFromRegistration,
  getKpPrefillForTa,
  taApi,
  type Regular,
  type Registration,
  type Track,
} from './api';
import { isTaActivationAllowedForStudent } from '../staff/api';

interface FormState {
  track: Track | '';
  regular: Regular | '';
  address: string;
  birthPlace: string;
  birthDate: string;
  phone: string;
  email: string;
  title: string;
  sup1: string;
  sup2: string;
  gpa: string;
  toefl: string;
}

const EMPTY: FormState = {
  track: '',
  regular: '',
  address: '',
  birthPlace: '',
  birthDate: '',
  phone: '',
  email: '',
  title: '',
  sup1: '',
  sup2: '',
  gpa: '',
  toefl: '',
};

const DRAFT_KEY = 'ta:mahasiswa:register-draft';
const REG_STEPS = ['Data Pendaftaran', 'Lampiran & Kirim'];

function fromRegistration(r: Registration): FormState {
  return {
    track: r.track,
    regular: r.regular,
    address: r.address,
    birthPlace: r.birthPlace,
    birthDate: r.birthDate,
    phone: r.phone,
    email: r.email,
    title: r.title,
    sup1: r.proposedSupervisors[0],
    sup2: r.proposedSupervisors[1],
    gpa: r.gpa,
    toefl: r.toeflScore,
  };
}

function validateData(f: FormState): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.track) e.track = 'Pilih jalur TA.';
  if (!f.regular) e.regular = 'Pilih kelas / jalur reguler.';
  if (f.address.trim().length < 10) e.address = 'Isi alamat lengkap.';
  if (!f.birthPlace.trim()) e.birthPlace = 'Isi tempat lahir.';
  if (!f.birthDate) e.birthDate = 'Pilih tanggal lahir.';
  if (!/^\+?\d{8,15}$/.test(f.phone.replace(/[\s()-]/g, ''))) {
    e.phone = 'Masukkan nomor HP/WhatsApp yang valid (8–15 digit, boleh diawali + kode negara).';
  }
  if (!/^\S+@\S+\.\S+$/.test(f.email) || !f.email.toLowerCase().includes('widyatama.ac.id'))
    e.email = 'Gunakan email Widyatama.';
  if (f.title.trim().length < 10) e.title = 'Judul TA minimal 10 karakter.';
  if (!f.sup1) e.sup1 = 'Pilih usulan pembimbing pertama.';
  if (f.sup1 && f.sup2 && f.sup1 === f.sup2) {
    e.sup2 = 'Usulan kedua harus berbeda dari usulan pertama.';
  }
  const gpa = Number(f.gpa.replace(',', '.'));
  if (!f.gpa || Number.isNaN(gpa) || gpa < 0 || gpa > 4) e.gpa = 'IPK harus antara 0 dan 4.';
  if (f.toefl && (Number(f.toefl) < 0 || Number(f.toefl) > 677)) e.toefl = 'Skor TOEFL ITP 0–677.';
  return e;
}

/* ─────────────────────────── Halaman utama ─────────────────────────── */

export default function Register() {
  const { data, loading, error, reload } = useSnapshot();
  const lecturers = useLecturers();
  const [form, setForm, clearDraft] = useDraft<FormState>(DRAFT_KEY, EMPTY);
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [agreed, setAgreed] = useState(false);
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [livePreviewDoc, setLivePreviewDoc] = useState<TaFormDocData | null>(null);
  const [filePreview, setFilePreview] = useState<PreviewTarget | null>(null);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const existing = data?.registration;
  const rejected = existing?.status === 'REJECTED';
  const taActivation = data?.profile.npm
    ? isTaActivationAllowedForStudent(data.profile.npm)
    : { allowed: true, kpCompleted: true, allowOverride: false };

  useEffect(() => {
    if (rejected && existing) {
      setForm(fromRegistration(existing));
      return;
    }
    if (!existing && data?.profile.npm) {
      const kpPrefill = getKpPrefillForTa(data.profile.npm);
      setForm((prev) => ({
        ...prev,
        address: prev.address || kpPrefill.address,
        birthPlace: prev.birthPlace || kpPrefill.birthPlace,
        birthDate: prev.birthDate || kpPrefill.birthDate,
        phone: prev.phone || kpPrefill.phone,
        email: prev.email || kpPrefill.email,
        gpa: prev.gpa || kpPrefill.gpa,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rejected, data?.profile.npm]);

  const defs = useMemo(() => registrationAttachments(form.track, form.regular), [form.track, form.regular]);

  if (loading) return <LoadingCard text="Memuat pendaftaran Tugas Akhir…" />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: '' }));
  };

  if (!existing && !taActivation.allowed) {
    return (
      <Page>
        <PageHeader title="Pendaftaran Tugas Akhir" />
        <Alert tone="locked" title="Pendaftaran TA Belum Diaktifkan">
          Anda belum menyelesaikan Kerja Praktek (KP). Pendaftaran Tugas Akhir dapat dibuka setelah KP selesai atau jika Staff mengaktifkan izin aktivasi TA pada Pengaturan TA.
        </Alert>
      </Page>
    );
  }

  if (existing && !rejected) {
    return (
      <Page>
        <PageHeader title="Pendaftaran Tugas Akhir" />
        <Alert
          tone="info"
          title="Anda sudah mendaftar TA"
          action={
            <Link
              to={taPath('status-pendaftaran')}
              className="rounded-xl bg-[#1d399c] px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#162c7a]"
            >
              Lihat Status
            </Link>
          }
        >
          Pantau verifikasi dan penetapan pembimbing di halaman status.
        </Alert>
        <ActionPopup popup={popup} onClose={closePopup} />
      </Page>
    );
  }

  const next = () => {
    const e = validateData(form);
    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      scrollToFirstError();
      showError('Data Belum Lengkap', 'Periksa kembali isian formulir yang ditandai merah.');
      return;
    }
    setStep(1);
  };

  const submit = async () => {
    const e: Record<string, string> = {};
    Object.assign(e, missingAttachments(defs, files));
    if (!agreed) e.agreed = 'Centang pernyataan sebelum mengirim.';
    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      scrollToFirstError();
      showError(
        'Lampiran Belum Lengkap',
        'Pastikan seluruh berkas wajib sudah diunggah dan pernyataan telah dicentang.',
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(undefined);
    try {
      await taApi.submitRegistration(
        {
          track: form.track as Track,
          regular: form.regular as Regular,
          address: form.address.trim(),
          birthPlace: form.birthPlace.trim(),
          birthDate: form.birthDate,
          phone: form.phone.trim(),
          email: form.email.trim(),
          title: form.title.trim(),
          proposedSupervisors: [form.sup1, form.sup2],
          gpa: form.gpa.replace(',', '.'),
          toeflScore: form.toefl,
        },
        files as Record<string, File>,
      );
      clearDraft();
      await reload();
      showSuccess(
        'Pendaftaran TA Terkirim',
        'Pendaftaran dan form otomatis TA Anda berhasil dikirim ke Staff untuk diverifikasi.',
      );
    } catch {
      const msg = 'Pendaftaran gagal dikirim. Data Anda tidak hilang, silakan coba lagi.';
      setSubmitError(msg);
      showError('Gagal Mengirim Pendaftaran', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const supOptions = (exclude: string) =>
    lecturers.map((l) => (
      <option key={l.id} value={l.id} disabled={Boolean(exclude) && l.id === exclude}>
        {l.name}
      </option>
    ));

  const buildCurrentDoc = () =>
    buildTaFormDocFromRegistration(data.profile, {
      track: (form.track || 'SKRIPSI') as Track,
      regular: (form.regular || 'A') as Regular,
      birthPlace: form.birthPlace.trim(),
      birthDate: form.birthDate,
      address: form.address.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      title: form.title.trim(),
      proposedSupervisors: [form.sup1, form.sup2],
      submittedAt: new Date().toISOString(),
    });

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <DsSectionCard className="p-4 sm:p-5">
        <DsStepIndicator steps={REG_STEPS} currentIndex={step} />
      </DsSectionCard>

      {rejected && <RejectionNote note={existing?.staffNote} title="Pendaftaran ditolak" />}

      {/* ═══ STEP 1: DATA DIRI ═══ */}
      {step === 0 && (
        <DsSectionCard className="space-y-5">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
            <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
              <FilePlus2 className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-[#1d399c]">
                Pendaftaran Tugas Akhir
              </h2>
              <p className="text-xs text-slate-500">
                Data pribadi dari KP terisi otomatis bila tersedia dan tetap dapat diedit.
              </p>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 divide-y divide-slate-200">
            <div className="pb-2">
              <OptionGroup<Track>
                legend="Jalur Tugas Akhir"
                value={form.track}
                onChange={(v) => set('track', v)}
                error={errors.track}
                options={[
                  { value: 'SKRIPSI', label: 'Skripsi', hint: 'Form TA Skripsi' },
                  { value: 'JURNAL', label: 'Jurnal Mandiri', hint: 'Form Jurnal Mandiri' },
                ]}
              />
            </div>

            <div className="pt-4">
              <OptionGroup<Regular>
                legend="Kelas / Jalur Reguler"
                value={form.regular}
                onChange={(v) => set('regular', v)}
                error={errors.regular}
                options={[
                  { value: 'A', label: 'Reguler A', hint: 'Lampiran: Sertifikat PKM/Kompetisi' },
                  { value: 'B', label: 'Reguler B', hint: 'Lampiran: Sertifikat Kegiatan Ilmiah' },
                ]}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 pt-1">
            <Field label="Nama Lengkap">
              <input className={inputCls} value={data.profile.name} readOnly />
            </Field>
            <Field label="Nomor Pokok Mahasiswa (NPM)">
              <input className={inputCls} value={data.profile.npm} readOnly />
            </Field>

            <Field label="Alamat Tempat Tinggal Sekarang" required error={errors.address} className="sm:col-span-2">
              <textarea
                rows={2}
                className={inputCls}
                value={form.address}
                onChange={(e) => set('address', e.target.value)}
              />
            </Field>

            <Field label="Tempat Lahir" required error={errors.birthPlace}>
              <input
                className={inputCls}
                value={form.birthPlace}
                onChange={(e) => set('birthPlace', e.target.value)}
              />
            </Field>
            <Field label="Tanggal Lahir" required error={errors.birthDate}>
              <input
                type="date"
                className={inputCls}
                value={form.birthDate}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => set('birthDate', e.target.value)}
              />
            </Field>

            <Field label="Email Widyatama (@widyatama.ac.id)" required error={errors.email}>
              <input
                type="email"
                className={inputCls}
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
              />
            </Field>
            <Field label="Nomor Telepon/WhatsApp" required error={errors.phone}>
              <input
                type="tel"
                inputMode="tel"
                className={inputCls}
                placeholder="+62812... / +65..."
                value={form.phone}
                onChange={(e) => set('phone', e.target.value)}
              />
            </Field>

            <Field label="IPK Terakhir" required error={errors.gpa}>
              <input
                inputMode="decimal"
                className={inputCls}
                placeholder="3.45"
                value={form.gpa}
                onChange={(e) => set('gpa', e.target.value)}
              />
            </Field>
            <Field
              label="Skor TOEFL"
              error={errors.toefl}
              hint="Kosongkan jika baru punya bukti pendaftaran."
            >
              <input
                inputMode="numeric"
                className={inputCls}
                value={form.toefl}
                onChange={(e) => set('toefl', e.target.value.replace(/\D/g, ''))}
              />
            </Field>

            <Field label="Judul TA (Rencana Topik)" required error={errors.title} className="sm:col-span-2">
              <textarea
                rows={2}
                className={inputCls}
                value={form.title}
                onChange={(e) => set('title', e.target.value)}
              />
            </Field>

            <Field label="Usulan Dosen Pembimbing 1" required error={errors.sup1}>
              <select
                className={inputCls}
                value={form.sup1}
                onChange={(e) => set('sup1', e.target.value)}
              >
                <option value="">Pilih dosen</option>
                {supOptions(form.sup2)}
              </select>
            </Field>
            <Field label="Usulan Dosen Pembimbing 2 (Opsional)" error={errors.sup2}>
              <select
                className={inputCls}
                value={form.sup2}
                onChange={(e) => set('sup2', e.target.value)}
              >
                <option value="">Opsional — pilih dosen</option>
                {supOptions(form.sup1)}
              </select>
            </Field>
          </div>

          <div className="flex justify-end pt-2">
            <DsPrimaryButton onClick={next}>
              <span>Selanjutnya</span>
              <ArrowRight className="w-4 h-4" />
            </DsPrimaryButton>
          </div>
        </DsSectionCard>
      )}

      {/* ═══ STEP 2: LAMPIRAN + SUBMIT ═══ */}
      {step === 1 && (
        <DsSectionCard className="space-y-5">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
            <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
              <FilePlus2 className="w-5 h-5" />
            </span>
            <h2 className="font-bold text-base sm:text-lg text-[#1d399c]">
              Form Tugas Akhir — Unggah Lampiran
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/40 p-3 text-sm font-medium">
            <span>
              Form {form.track === 'JURNAL' ? 'Jurnal Mandiri' : 'TA Skripsi'} (Auto-Generated)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <DsOutlineButton onClick={() => setLivePreviewDoc(buildCurrentDoc())}>
                <Eye className="w-4 h-4" />
                Pratinjau Form TA
              </DsOutlineButton>
              <DsPrimaryButton onClick={() => generateTaFormPdf(buildCurrentDoc(), true)}>
                <Printer className="w-4 h-4" />
                Cetak PDF
              </DsPrimaryButton>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {defs.map((d, i) => {
              const picked = files[d.key] || null;
              return (
                <div key={d.key} data-error={errors[d.key] ? 'true' : undefined}>
                  <UploadFileCard
                    label={`${i + 1}. ${d.label}`}
                    helperText={d.hint}
                    fileName={picked?.name || ''}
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

          <div data-error={errors.agreed ? 'true' : undefined}>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1 accent-[#e07016]"
                checked={agreed}
                onChange={(e) => {
                  setAgreed(e.target.checked);
                  setErrors((p) => ({ ...p, agreed: '' }));
                }}
              />
              Saya menyatakan bahwa data dan berkas yang dilampirkan adalah benar dan dapat
              dipertanggungjawabkan sesuai ketentuan akademik.
            </label>
            {errors.agreed && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.agreed}
              </p>
            )}
          </div>

          {submitError && <Alert tone="danger">{submitError}</Alert>}

          <div className="flex items-center justify-between gap-3 pt-2">
            <DsOutlineButton onClick={() => setStep(0)}>
              <ArrowLeft className="w-4 h-4" />
              Sebelumnya
            </DsOutlineButton>
            <DsPrimaryButton loading={submitting} onClick={() => void submit()}>
              <Check className="w-4 h-4" />
              Kirim Permohonan TA
            </DsPrimaryButton>
          </div>
        </DsSectionCard>
      )}

      <TaFormPreviewModal doc={livePreviewDoc} onClose={() => setLivePreviewDoc(null)} />
      <FileReaderModal preview={filePreview} onClose={() => setFilePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
