import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CalendarClock, Eye, Printer, RotateCcw, Search } from 'lucide-react';
import { DsSectionCard } from '../../../components/DesignSystem';
import type { Examinee, Snapshot } from './api';
import {
  EmptyState,
  LoadError,
  Page,
  PageLoader,
  fmtDayDate,
  getDayName,
  taDosenPath,
  useSnapshot,
} from './shared';

const fieldCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition';

const detailBtnCls =
  'inline-flex items-center gap-1 rounded-xl border border-[#0038BC]/25 bg-white hover:bg-[#0038BC]/10 px-2.5 py-1 text-xs font-bold text-[#0038BC] cursor-pointer transition';

type BapFilter = 'ALL' | 'NOT_FILLED' | 'FILLED';

const DAY_OPTIONS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const esc = (v: unknown = ''): string =>
  String(v ?? '').replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!),
  );

function openFilteredSchedulePrint(
  examinees: Examinee[],
  dosen: Snapshot['dosen'],
  filterSummary: string,
): boolean {
  const rowsHtml = examinees
    .map((e, idx) => {
      const p1 = e.roleBap.penguji1.filled ? 'Terisi' : 'Belum';
      const p2 = e.roleBap.penguji2.required
        ? e.roleBap.penguji2.filled
          ? 'Terisi'
          : 'Belum'
        : '-';
      const pem = e.roleBap.pembimbing.filled
        ? 'Terisi'
        : e.roleBap.pembimbing.unlocked
        ? 'Belum'
        : 'Terkunci';

      return `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td>${esc(fmtDayDate(e.schedule.date))}</td>
          <td>${esc(e.schedule.time)} WIB</td>
          <td><b>${esc(e.name)}</b><br/><span style="color:#475569;">${esc(e.nim)}</span></td>
          <td>${esc(e.title)}</td>
          <td>${esc(e.schedule.room)}</td>
          <td>${e.examiners.map((ex, i) => `${i + 1}. ${esc(ex.name)}`).join('<br/>') || '-'}</td>
          <td>${esc(e.supervisor.name)}${e.coSupervisor ? `<br/><span style="color:#475569;">Co: ${esc(e.coSupervisor.name)}</span>` : ''}</td>
          <td>P1: ${esc(p1)}<br/>P2: ${esc(p2)}<br/>Pemb: ${esc(pem)}</td>
        </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<title>Jadwal Sidang TA - ${esc(dosen.name)}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; font-family: Arial, Helvetica, sans-serif; color: #0f172a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  h1 { margin: 0 0 4pt; font-size: 13pt; color: #0038BC; }
  .meta { margin: 0 0 10pt; font-size: 9pt; color: #475569; }
  table { width: 100%; border-collapse: collapse; font-size: 8pt; table-layout: fixed; }
  th, td { border: 0.75pt solid #cbd5e1; padding: 4pt 5pt; vertical-align: top; text-align: left; word-break: break-word; overflow-wrap: anywhere; }
  th { background: #f1f5f9; font-weight: bold; color: #1e293b; }
  tr { break-inside: avoid; }
</style>
</head>
<body>
  <h1>Jadwal Sidang Tugas Akhir</h1>
  <p class="meta">Dosen Pembimbing: <b>${esc(dosen.name)}</b> (NIDN ${esc(dosen.nidn)}) &middot; Filter: ${esc(filterSummary)} &middot; Total: ${examinees.length}</p>
  <table>
    <thead>
      <tr>
        <th style="width:24pt;text-align:center;">No</th>
        <th style="width:82pt;">Hari &amp; Tanggal</th>
        <th style="width:48pt;">Jam</th>
        <th style="width:85pt;">Mahasiswa</th>
        <th>Judul Skripsi</th>
        <th style="width:62pt;">Ruangan</th>
        <th style="width:92pt;">Penguji</th>
        <th style="width:92pt;">Pembimbing</th>
        <th style="width:66pt;">Status</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <script>
    window.onload = function () { setTimeout(function () { window.print(); }, 120); };
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const win = window.open(blobUrl, '_blank', 'width=1024,height=760');
  if (!win) {
    URL.revokeObjectURL(blobUrl);
    return false;
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  return true;
}

export default function Schedule() {
  const { data, loading, error, reload } = useSnapshot();
  const [search, setSearch] = useState('');
  const [dayFilter, setDayFilter] = useState('ALL');
  const [bapFilter, setBapFilter] = useState<BapFilter>('ALL');

  const examinees = useMemo(() => data?.examinees ?? [], [data]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return examinees.filter((e) => {
      if (
        q &&
        !e.name.toLowerCase().includes(q) &&
        !e.nim.toLowerCase().includes(q) &&
        !e.title.toLowerCase().includes(q) &&
        !e.schedule.room.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (dayFilter !== 'ALL') {
        const dayName = getDayName(e.schedule.date).toLowerCase();
        if (dayName !== dayFilter.toLowerCase()) return false;
      }
      if (bapFilter !== 'ALL' && e.bapStatus !== bapFilter) {
        return false;
      }
      return true;
    });
  }, [examinees, search, dayFilter, bapFilter]);

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  const { dosen } = data;

  const handlePrint = () => {
    if (filtered.length === 0) return;
    const summaryParts = [
      dayFilter === 'ALL' ? 'Semua Hari' : dayFilter,
      bapFilter === 'ALL' ? 'Semua BAP' : bapFilter === 'FILLED' ? 'BAP Terisi' : 'BAP Belum',
      search.trim() ? `"${search.trim()}"` : '',
    ].filter(Boolean);
    openFilteredSchedulePrint(filtered, dosen, summaryParts.join(' · '));
  };

  const hasActiveFilter =
    search.trim() !== '' || dayFilter !== 'ALL' || bapFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setDayFilter('ALL');
    setBapFilter('ALL');
  };

  return (
    <Page>
      <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <CalendarClock className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h1 className="font-bold text-xl text-[#0038BC] leading-tight">
                Jadwal Sidang TA
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar jadwal sidang tugas akhir sebagai pembimbing maupun penguji.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
              Total: {filtered.length}
            </span>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed px-3.5 py-2 text-xs font-bold text-white transition cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Cetak / PDF ({filtered.length})
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIM, judul, atau ruangan..."
                className={`${fieldCls} pl-10`}
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={dayFilter}
                onChange={(e) => setDayFilter(e.target.value)}
                aria-label="Filter hari sidang"
                className={fieldCls}
              >
                <option value="ALL">Semua Hari</option>
                {DAY_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={bapFilter}
                onChange={(e) => setBapFilter(e.target.value as BapFilter)}
                aria-label="Filter status BAP"
                className={fieldCls}
              >
                <option value="ALL">Semua Status BAP</option>
                <option value="NOT_FILLED">BAP Belum Diisi</option>
                <option value="FILLED">BAP Terisi</option>
              </select>
            </div>
          </div>

          {hasActiveFilter && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Menampilkan <b className="text-[#0038BC]">{filtered.length}</b> dari{' '}
                <b className="text-slate-800">{examinees.length}</b> jadwal
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-[#EF8F00] hover:text-[#d97e00] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filter
              </button>
            </div>
          )}
        </div>

        {examinees.length === 0 ? (
          <EmptyState title="Belum ada jadwal sidang" />
        ) : filtered.length === 0 ? (
          <EmptyState title="Tidak ada jadwal sesuai filter" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[1040px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#EEEEEE]/70 text-xs font-bold uppercase text-[#0038BC]">
                  <th className="w-10 px-3 py-3 text-center">No</th>
                  <th className="px-3 py-3">Hari &amp; Tanggal</th>
                  <th className="px-3 py-3">Jam</th>
                  <th className="px-3 py-3">Mahasiswa</th>
                  <th className="px-3 py-3">Judul Skripsi</th>
                  <th className="px-3 py-3">Ruangan</th>
                  <th className="px-3 py-3">Penguji</th>
                  <th className="px-3 py-3">Pembimbing</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filtered.map((e, idx) => (
                  <tr key={e.nim} className="hover:bg-[#0038BC]/[0.03] align-top transition-colors">
                    <td className="px-3 py-3 text-center text-xs font-bold text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs font-semibold text-slate-800">
                      {fmtDayDate(e.schedule.date)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs font-semibold text-slate-700 tabular-nums">
                      {e.schedule.time} WIB
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <p className="font-bold text-slate-900">{e.name}</p>
                      <p className="text-xs text-slate-500 tabular-nums">{e.nim}</p>
                    </td>
                    <td className="px-3 py-3 max-w-[230px]">
                      <p className="line-clamp-2 text-xs text-slate-800">{e.title}</p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs font-semibold text-slate-700">
                      {e.schedule.room}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-700">
                      <ul className="space-y-0.5">
                        {e.examiners.map((ex, i) => (
                          <li key={ex.id} className="whitespace-nowrap">
                            {i + 1}. {ex.name}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-700">
                      <p className="whitespace-nowrap font-semibold">{e.supervisor.name}</p>
                      {e.coSupervisor && (
                        <p className="whitespace-nowrap text-slate-500">Co: {e.coSupervisor.name}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {e.bapStatus === 'FILLED' ? (
                        <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
                          BAP Terisi
                        </span>
                      ) : (
                        <span className="inline-block rounded-full bg-[#EF8F00]/15 border border-[#EF8F00]/35 px-2.5 py-0.5 text-[11px] font-bold text-[#c66010]">
                          BAP Belum
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <Link
                          to={taDosenPath(`jadwal-menguji/${encodeURIComponent(e.nim)}`)}
                          className={detailBtnCls}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Detail
                        </Link>
                        <Link
                          to={`${taDosenPath('bap-sidang')}?nim=${encodeURIComponent(e.nim)}`}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#EF8F00] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#d97e00] transition"
                        >
                          <Award className="h-3.5 w-3.5" />
                          Nilai
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DsSectionCard>
    </Page>
  );
}
