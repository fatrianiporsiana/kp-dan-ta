import { useNavigate } from 'react-router-dom';
import { Eye, Pencil } from 'lucide-react';
import { Card, EmptyState, LoadError, Page, PageHeader, PageLoader, useSnapshot } from './shared';

export default function PenetapanDosen() {
  const { data, loading, error, reload } = useSnapshot();
  const nav = useNavigate();

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  const { pendingKpAcc } = data;

  return (
    <Page>
      <PageHeader
        title="Plotting"
        subtitle="Tetapkan dosen pembimbing KP dari pendaftaran yang lolos verifikasi Staff."
      />

      <Card title="Daftar Plotting Pembimbing KP">
        {pendingKpAcc.length === 0 ? (
          <EmptyState title="Belum ada pendaftaran KP">
            Belum ada pendaftaran KP yang lolos verifikasi Staff untuk ditetapkan pembimbingnya.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase text-slate-500">
                  <th className="px-3 py-2.5">Nomor</th>
                  <th className="px-3 py-2.5">Nama Mahasiswa</th>
                  <th className="px-3 py-2.5">NPM</th>
                  <th className="px-3 py-2.5">Jalur KP</th>
                  <th className="px-3 py-2.5">Usulan Pembimbing 1 &amp; 2</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pendingKpAcc.map((item, idx) => {
                  const isDecided =
                    item.prodiApprovalStatus === 'APPROVED' ||
                    item.prodiApprovalStatus === 'REJECTED';
                  const statusBadge =
                    item.prodiApprovalStatus === 'APPROVED'
                      ? {
                          label: 'Disetujui',
                          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                        }
                      : item.prodiApprovalStatus === 'REJECTED'
                      ? {
                          label: 'Ditolak',
                          cls: 'bg-red-50 text-red-700 border-red-200',
                        }
                      : {
                          label: 'Menunggu Penetapan',
                          cls: 'bg-amber-50 text-amber-700 border-amber-200',
                        };

                  return (
                    <tr
                      key={item.nim}
                      className="border-b border-slate-100 hover:bg-slate-50/80 transition"
                    >
                      <td className="px-3 py-3 text-slate-600 font-medium">{idx + 1}</td>
                      <td className="px-3 py-3 font-semibold text-slate-900">{item.name}</td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-600">{item.nim}</td>
                      <td className="px-3 py-3 text-slate-700">{item.jalurKp}</td>
                      <td className="px-3 py-3 text-xs text-slate-700">
                        <div>1. {item.proposedDosen || '-'}</div>
                        <div className="text-slate-500">2. {item.proposedDosen2 || '-'}</div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              nav(`/app/prodi/penetapan-dosen/${encodeURIComponent(item.nim)}`)
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-[#002a8f] px-3 py-1.5 text-xs font-bold text-white transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Detail</span>
                          </button>
                          {isDecided && (
                            <button
                              type="button"
                              onClick={() =>
                                nav(
                                  `/app/prodi/penetapan-dosen/${encodeURIComponent(item.nim)}?mode=edit`,
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/30 bg-white hover:bg-[#0038BC]/5 px-3 py-1.5 text-xs font-bold text-[#0038BC] transition cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </Page>
  );
}
