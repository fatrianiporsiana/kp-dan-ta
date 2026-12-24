import React, { useState, useRef, useEffect } from 'react';
import { Send, ArrowLeft, ArrowRight, FilePlus2 } from 'lucide-react';
import { useAuth } from '../../../Auth';
import { Alert } from '../../../components/ui';
import {
  DsSectionCard,
  DsPrimaryButton,
  DsAccentButton,
} from '../../../components/DesignSystem';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import {
  type Form,
  type F,
  type PreviewTarget,
  useSnapshot,
  isPdfFileName,
  savePdfToDb,
  deletePdfFromDb,
  JALUR_OPTIONS,
  DOC_INFO,
  isValidUploadFileName,
  formatIpkFloat,
  autoResizeTextarea,
  LoadingCard,
  KpStepper,
  FieldLabel,
  getInputCls,
  ComboInput,
  CityAutocomplete,
  UploadFileCard,
  FileReaderModal,
  createFilePreviewTarget,
  resolveFilePreview,
} from './shared';
import {
  kpApi,
  DOSEN_OPTIONS,
  type DosenOption,
  loadKpDraft,
  saveKpDraft,
  clearKpDraft,
} from './api';
import { DOC_FIELDS, StatusCard } from './RegisterDocs';

const S1: F = [
  ['semester', 'Semester Saat Ini', 'number'],
  ['ipk', 'IPK Terakhir', 'number'],
  ['ttl', 'Tempat Lahir'],
  ['tgl', 'Tanggal Lahir', 'date'],
  ['email', 'Email Widyatama (@widyatama.ac.id)', 'email'],
  ['telp', 'Nomor Telepon/WhatsApp', 'tel'],
  ['alamat', 'Alamat Tempat Tinggal Sekarang'],
  ['judul', 'Judul KP (Rencana Topik)'],
  ['dosen', 'Usulan Dosen Pembimbing 1'],
  ['dosen2', 'Usulan Dosen Pembimbing 2'],
];

const S2: F = [
  ['company', 'Nama Perusahaan/Instansi'],
  ['field', 'Bidang Usaha/Industri'],
  ['companyAddress', 'Alamat Lengkap Perusahaan'],
  ['city', 'Kota/Kabupaten'],
  ['companyContact', 'Nomor Telepon/Email Perusahaan'],
  ['fieldSupervisor', 'Nama Pembimbing di Lapangan (Mentor Industri)'],
];

const WIDE = new Set(['alamat', 'judul', 'companyAddress']);
const OPTIONAL_KEYS = new Set(['dosen2']);
const STEP_LABELS = ['Data Diri', 'Data Instansi', 'Upload Berkas'];

const isStepOneValid = (f: Form) => {
  if (!S1.every(([k]) => OPTIONAL_KEYS.has(k) || Boolean(f[k]?.trim()))) return false;
  const ipk = Number(f.ipk);
  if (!f.ipk || Number.isNaN(ipk) || ipk < 0 || ipk > 4) return false;
  return Boolean(f.email?.trim().toLowerCase().endsWith('@widyatama.ac.id'));
};

const isStepTwoValid = (f: Form) =>
  S2.every(([k]) => OPTIONAL_KEYS.has(k) || Boolean(f[k]?.trim()));

export function Register() {
  const { user } = useAuth();
  const { data, loading, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [step, setStep] = useState(0);
  const [err, setErr] = useState('');
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedPending, setSubmittedPending] = useState(false);
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const [pickedFiles, setPickedFiles] = useState<Record<string, File>>({});
  const [dosenList, setDosenList] = useState<DosenOption[]>([]);
  const [dosenLoaded, setDosenLoaded] = useState(false);
  const [f, setF] = useState<Form>(() => {
    const today = new Date().toISOString().slice(0, 10);
    const parsed = loadKpDraft();
    return {
      tanggalPengajuan: today,
      jalurKp: 'Magang',
      ...parsed,
      ...(parsed.ipk ? { ipk: formatIpkFloat(parsed.ipk) } : {}),
    };
  });

  const inputRefs = useRef<(HTMLInputElement | HTMLTextAreaElement | null)[]>([]);

  useEffect(() => {
    inputRefs.current = [];
  }, [step]);

  useEffect(() => {
    inputRefs.current.forEach((el) => {
      if (el instanceof HTMLTextAreaElement) autoResizeTextarea(el);
    });
  }, [step, f.alamat, f.judul, f.companyAddress]);

  useEffect(() => {
    let active = true;
    kpApi
      .getDosenOptions()
      .then((list) => {
        if (!active) return;
        setDosenList(list);
        setDosenLoaded(true);
      })
      .catch(() => {
        // Fallback ke DOSEN_OPTIONS jika gagal memuat daftar dosen
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading || !data) {
    return <LoadingCard text="Memuat…" />;
  }

  const st =
    submittedPending && (data.regStatus === 'NONE' || !data.regStatus) ? 'PENDING' : data.regStatus;
  const isAlreadySubmitted = st !== 'NONE' && st !== 'REJECTED';

  const set = (k: string, v: string) => {
    const nextForm = { ...f, [k]: v };
    if (
      k === 'dosen' &&
      nextForm.dosen2 &&
      nextForm.dosen2.trim().toLowerCase() === v.trim().toLowerCase()
    ) {
      nextForm.dosen2 = '';
    }
    if (
      k === 'dosen2' &&
      nextForm.dosen &&
      nextForm.dosen.trim().toLowerCase() === v.trim().toLowerCase()
    ) {
      nextForm.dosen2 = '';
    }
    setF(nextForm);
    saveKpDraft(nextForm);
  };

  const clearFile = (key: string) => {
    set(key, '');
    setPickedFiles((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    void deletePdfFromDb(key);
  };

  const handleChooseFile = (key: string, file: File | null, error: string | null) => {
    if (error) {
      clearFile(key);
      setErr(error);
      showError('Berkas Tidak Valid', error);
      return;
    }
    if (!file) {
      setErr('');
      clearFile(key);
      return;
    }
    setErr('');
    set(key, file.name);
    setPickedFiles((prev) => ({ ...prev, [key]: file }));
    if (isPdfFileName(file.name)) void savePdfToDb(key, file);
  };

  const handleOpenUploaded = async (key: string, label: string) => {
    const fileName = f[key];
    if (!fileName) return;
    const localFile = pickedFiles[key];
    if (localFile) {
      setPreview(createFilePreviewTarget(label, fileName, localFile));
      return;
    }
    const target = await resolveFilePreview(key, label, fileName, f);
    if (!target) {
      showError('Pratinjau Gagal', `Berkas "${label}" tidak dapat dimuat.`);
      return;
    }
    setPreview(target);
  };

  const fields = step === 0 ? S1 : S2;
  const canProceed = step === 0 ? isStepOneValid(f) : step === 1 ? isStepTwoValid(f) : false;

  const next = () => {
    if ((step === 0 || step === 1) && fields.some(([k]) => !OPTIONAL_KEYS.has(k) && !f[k]?.trim())) {
      return setErr('Lengkapi semua data bertanda wajib (*) terlebih dahulu.');
    }
    if (step === 0) {
      const ipk = Number(f.ipk);
      if (Number.isNaN(ipk) || ipk < 0 || ipk > 4) {
        return setErr('IPK harus berupa angka antara 0.00 sampai 4.00.');
      }
      if (!f.email?.trim().toLowerCase().endsWith('@widyatama.ac.id')) {
        return setErr('Gunakan email resmi @widyatama.ac.id.');
      }
    }
    setErr('');
    setStep((prev) => prev + 1);
  };

  const focusNext = (idx: number) => {
    const target = inputRefs.current[idx + 1];
    if (target) target.focus();
    else if (canProceed) next();
  };

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'PageDown' && step < 2 && canProceed) {
      e.preventDefault();
      next();
    } else if (e.key === 'PageUp' && step > 0) {
      e.preventDefault();
      setErr('');
      setStep((prev) => prev - 1);
    } else if (e.ctrlKey && (e.key === 'Home' || e.key === 'End')) {
      const list = inputRefs.current.filter(Boolean);
      if (!list.length) return;
      e.preventDefault();
      (e.key === 'Home' ? list[0] : list[list.length - 1])?.focus();
    }
  };

  const submit = async () => {
    for (const [k, l] of DOC_FIELDS) {
      const allowImage = Boolean(DOC_INFO[k]?.accept.includes('image'));
      if (!f[k]) {
        const msg = `Unggah berkas "${l}" (${allowImage ? 'PDF/JPG/PNG' : 'PDF'}, maks. 2 MB) terlebih dahulu.`;
        setErr(msg);
        showError('Berkas Belum Lengkap', msg);
        return;
      }
      if (!isValidUploadFileName(k, f[k])) {
        const msg = allowImage
          ? `Berkas "${l}" harus berformat PDF atau gambar (.pdf, .jpg, .jpeg, .png).`
          : `Berkas "${l}" harus berformat PDF (application/pdf, ekstensi .pdf).`;
        setErr(msg);
        showError('Format Berkas Tidak Valid', msg);
        return;
      }
    }
    if (!agree) {
      const msg = 'Centang pernyataan kebenaran data.';
      setErr(msg);
      showError('Pernyataan Belum Dicentang', msg);
      return;
    }
    if (!user?.nim) {
      const msg = 'NIM tidak ditemukan.';
      setErr(msg);
      showError('Data Pengguna Tidak Lengkap', msg);
      return;
    }

    setErr('');
    setSubmitting(true);
    try {
      await kpApi.submitRegistration(
        user.nim,
        {
          nama: user.name || '',
          jalurKp: f.jalurKp || 'Magang',
          ...f,
        },
        pickedFiles,
        dosenList,
      );
      clearKpDraft();
      setSubmittedPending(true);
      await reload();
      showSuccess(
        'Pendaftaran Berhasil Terkirim',
        'Pendaftaran Kerja Praktek Anda berhasil dikirim ke Staff dan menunggu proses verifikasi.',
      );
    } catch (e) {
      const msg = e instanceof Error && e.message ? e.message : 'Gagal mengirim pendaftaran. Coba lagi.';
      setErr(msg);
      showError(
        'Pendaftaran Gagal Terkirim',
        msg,
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (isAlreadySubmitted) {
    return (
      <>
        <StatusCard
          st={st}
          regData={data.regData && Object.keys(data.regData).length > 0 ? data.regData : f}
          regFormDoc={data.regFormDoc}
          regSubmittedAt={data.regSubmittedAt}
          assignedDosen={data.assignedDosen}
          company={data.company}
          nim={user?.nim || data.nim}
          name={user?.name || data.name}
        />
        <ActionPopup popup={popup} onClose={closePopup} />
      </>
    );
  }

  return (
    <div onKeyDown={handleFormKeyDown} className="max-w-3xl mx-auto">
      <DsSectionCard className="rounded-3xl space-y-5">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
          <span className="rounded-xl bg-[#FEF3E2] text-[#EF8F00] p-2.5 shrink-0">
            <FilePlus2 className="w-5 h-5" />
          </span>
          <h2 className="font-bold text-base sm:text-lg text-[#0038BC]">
            Pendaftaran Kerja Praktek
          </h2>
        </div>

        <KpStepper steps={STEP_LABELS} currentIndex={step} />

        {st === 'REJECTED' && (
          <Alert t="error">
            Pendaftaran ditolak. Catatan: {data.regNote}. Silakan perbaiki dan kirim ulang.
          </Alert>
        )}

        <div className="border-t border-slate-200 pt-5 space-y-5">
          {step < 2 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-start gap-x-4 gap-y-4">
              {step === 0 && (
                <>
                  {(
                    [
                      ['Nama Lengkap', user?.name || ''],
                      ['Nomor Pokok Mahasiswa (NPM)', user?.nim || ''],
                    ] as const
                  ).map(([label, val]) => (
                    <div key={label} className="min-w-0">
                      <FieldLabel label={label} required />
                      <input
                        type="text"
                        value={val}
                        readOnly
                        aria-readonly="true"
                        className={getInputCls(val, true)}
                      />
                    </div>
                  ))}

                  <div className="sm:col-span-2 min-w-0">
                    <FieldLabel label="Jalur Kerja Praktek" required />
                    <div
                      role="radiogroup"
                      className="rounded-xl border border-[#0038BC]/20 bg-[#eef2fa] p-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                    >
                      {JALUR_OPTIONS.map((opt) => {
                        const active = (f.jalurKp || 'Magang') === opt.value;
                        const jalurLabel =
                          opt.value === 'Magang Rekognisi' ? 'Rekognisi' : 'Non-Rekognisi';
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => set('jalurKp', opt.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                set('jalurKp', opt.value);
                                inputRefs.current[0]?.focus();
                              }
                            }}
                            className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors cursor-pointer focus:outline-none focus:ring-0 focus:shadow-none ${
                              active
                                ? 'border-[#0038BC] bg-[#e9effb] text-[#0038BC] font-semibold hover:bg-[#e9effb] focus:border-[#0038BC]'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-[#0038BC] hover:bg-[#e9effb] hover:text-[#0038BC] focus:border-[#0038BC]'
                            }`}
                          >
                            <span
                              className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                                active ? 'border-2 border-[#0038BC]' : 'border-slate-300'
                              }`}
                            >
                              {active && <span className="h-2 w-2 rounded-full bg-[#0038BC]" />}
                            </span>
                            <span>{jalurLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {fields.map(([k, l, t], idx) => {
                const isOptional = OPTIONAL_KEYS.has(k);
                const isWide = WIDE.has(k);

                if (k === 'city' || k === 'ttl') {
                  return (
                    <div key={k} className={isWide ? 'sm:col-span-2 min-w-0' : 'min-w-0'}>
                      <CityAutocomplete
                        label={l}
                        required={!isOptional}
                        optional={isOptional}
                        value={f[k] || ''}
                        placeholder={
                          k === 'ttl' ? 'Ketik atau pilih kota/kabupaten tempat lahir...' : undefined
                        }
                        autoAdvanceOnPick
                        onChange={(val) => set(k, val)}
                        onEnterNext={() => focusNext(idx)}
                        inputRef={(el) => {
                          inputRefs.current[idx] = el;
                        }}
                      />
                    </div>
                  );
                }

                if (k === 'dosen' || k === 'dosen2') {
                  const isDosen2 = k === 'dosen2';
                  const allDosenNames = dosenLoaded
                    ? dosenList.map((d) => d.name)
                    : DOSEN_OPTIONS;
                  const dosenOptions = isDosen2
                    ? allDosenNames.filter(
                        (opt) => opt.trim().toLowerCase() !== (f.dosen || '').trim().toLowerCase(),
                      )
                    : allDosenNames;
                  return (
                    <div key={k} className={isWide ? 'sm:col-span-2 min-w-0' : 'min-w-0'}>
                      <ComboInput
                        label={l}
                        required={!isOptional}
                        optional={isOptional}
                        value={f[k] || ''}
                        options={dosenOptions}
                        placeholder="Ketik atau pilih nama dosen..."
                        autoAdvanceOnPick={!isDosen2}
                        onChange={(val) => set(k, val)}
                        onEnterNext={isDosen2 ? undefined : () => focusNext(idx)}
                        inputRef={(el) => {
                          inputRefs.current[idx] = el;
                        }}
                      />
                    </div>
                  );
                }

                if (isWide) {
                  return (
                    <div key={k} className="sm:col-span-2 min-w-0">
                      <FieldLabel label={l} required={!isOptional} />
                      <textarea
                        ref={(el) => {
                          inputRefs.current[idx] = el;
                          autoResizeTextarea(el);
                        }}
                        rows={2}
                        value={f[k] || ''}
                        onChange={(e) => {
                          autoResizeTextarea(e.currentTarget);
                          set(k, e.target.value);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            focusNext(idx);
                          }
                        }}
                        className={`${getInputCls(f[k])} h-auto min-h-14 py-2.5 resize-none overflow-hidden leading-relaxed`}
                      />
                    </div>
                  );
                }

                return (
                  <div key={k} className="min-w-0">
                    <FieldLabel label={l} required={!isOptional} />
                    <input
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type={t || 'text'}
                      min={k === 'ipk' ? 0 : k === 'semester' ? 1 : undefined}
                      max={k === 'ipk' ? 4 : k === 'semester' ? 14 : undefined}
                      step={k === 'ipk' ? '0.01' : undefined}
                      value={f[k] || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (k === 'ipk' && val !== '') {
                          const num = Number(val);
                          if (!Number.isNaN(num) && (num < 0 || num > 4)) return;
                        }
                        set(k, val);
                      }}
                      onBlur={() => {
                        if (k === 'ipk' && f.ipk?.trim()) set('ipk', formatIpkFloat(f.ipk));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (k === 'ipk' && f.ipk?.trim()) set('ipk', formatIpkFloat(f.ipk));
                          focusNext(idx);
                        }
                      }}
                      className={getInputCls(f[k])}
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              <h3 className="font-bold text-base text-[#0038BC]">Upload Berkas Persyaratan KP</h3>

              <div className="space-y-3.5">
                {DOC_FIELDS.map(([k, l]) => {
                  const info = DOC_INFO[k];
                  const allowImage = Boolean(info?.accept.includes('image'));

                  return (
                    <UploadFileCard
                      key={k}
                      label={l}
                      helperText={info?.helper}
                      badgeText={info?.badge}
                      fileName={f[k] || ''}
                      allowImage={allowImage}
                      onSelectFile={(file, error) => handleChooseFile(k, file, error)}
                      onPreview={() => void handleOpenUploaded(k, l)}
                      onClear={() => clearFile(k)}
                    />
                  );
                })}
              </div>

              <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  className="mt-1 accent-[#0038BC] cursor-pointer"
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                />
                <span>
                  Saya menyatakan bahwa data dan berkas yang dilampirkan adalah benar dan dapat
                  dipertanggungjawabkan sesuai ketentuan akademik.
                  <span className="text-red-600 font-bold">*</span>
                </span>
              </label>
            </div>
          )}

          {err && <Alert t="error">{err}</Alert>}

          {step === 0 && (
            <div className="flex justify-end border-t border-slate-200 pt-4">
              <DsPrimaryButton disabled={!canProceed} onClick={next}>
                <span>Selanjutnya</span>
                <ArrowRight className="w-4 h-4" />
              </DsPrimaryButton>
            </div>
          )}

          {step === 1 && (
            <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <DsAccentButton onClick={() => setStep(0)}>
                <ArrowLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </DsAccentButton>
              <DsPrimaryButton disabled={!canProceed} onClick={next}>
                <span>Selanjutnya</span>
                <ArrowRight className="w-4 h-4" />
              </DsPrimaryButton>
            </div>
          )}

          {step === 2 && !submittedPending && (
            <div className="flex flex-col sm:flex-row-reverse items-stretch sm:items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <DsPrimaryButton disabled={submittedPending} loading={submitting} onClick={submit}>
                <Send className="w-4 h-4" />
                <span>Kirim</span>
              </DsPrimaryButton>
              <DsAccentButton onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </DsAccentButton>
            </div>
          )}
        </div>
      </DsSectionCard>

      <FileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
