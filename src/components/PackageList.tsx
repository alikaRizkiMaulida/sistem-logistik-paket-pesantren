import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Eye,
  MessageCircle,
  PenTool,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import {
  buildWhatsAppUrl,
  formatTanggal,
  isOverdue3Days,
  JENIS_BARANG_LABELS,
  STATUS_META,
} from '../lib/format';
import type { Paket, RakLocation, Role } from '../types';

interface PackageListProps {
  paketList: Paket[];
  rakList: RakLocation[];
  role: Role;
  operatorName: string;
  initialStatusFilter: string;
  onStatusFilterChange: (status: string) => void;
  onOpenDetail: (paket: Paket) => void;
  onOpenStatus: (paket: Paket) => void;
  onOpenSignature: (paket: Paket) => void;
  onPrintLabel: (paket: Paket) => void;
  onDelete: (id: number) => Promise<void>;
}

const FILTER_TABS = [
  { key: 'all', label: 'Semua' },
  { key: 'tiba', label: 'Menunggu Cek' },
  { key: 'siap_diambil', label: 'Siap Diambil' },
  { key: 'sudah_diambil', label: 'Sudah Diambil' },
  { key: 'ditahan', label: 'Ditahan' },
];

export function PackageList({
  paketList,
  rakList,
  role,
  operatorName,
  initialStatusFilter,
  onStatusFilterChange,
  onOpenDetail,
  onOpenStatus,
  onOpenSignature,
  onPrintLabel,
  onDelete,
}: PackageListProps) {
  const [search, setSearch] = useState('');
  const [ekspedisiFilter, setEkspedisiFilter] = useState('all');
  const [rakFilter, setRakFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const canOperate = role === 'admin' || role === 'petugas';
  const isAdmin = role === 'admin';

  const ekspedisiOptions = useMemo(() => {
    return Array.from(new Set(paketList.map((p) => p.ekspedisi))).sort();
  }, [paketList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return paketList.filter((p) => {
      if (initialStatusFilter !== 'all' && p.status_paket !== initialStatusFilter) return false;
      if (ekspedisiFilter !== 'all' && p.ekspedisi !== ekspedisiFilter) return false;
      if (rakFilter !== 'all' && p.lokasi_rak !== rakFilter) return false;
      if (!q) return true;
      return (
        p.kode_paket.toLowerCase().includes(q) ||
        p.santri_nama.toLowerCase().includes(q) ||
        p.no_resi.toLowerCase().includes(q) ||
        p.nama_pengirim.toLowerCase().includes(q) ||
        p.lokasi_rak.toLowerCase().includes(q)
      );
    });
  }, [paketList, initialStatusFilter, ekspedisiFilter, rakFilter, search]);

  async function confirmDelete(id: number) {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">
            Daftar Paket &amp; Antrean Rak
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1 tabular-nums">
            Menampilkan {filtered.length} dari {paketList.length} paket tercatat.
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="space-y-3">
        {/* Segmented status filter buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {FILTER_TABS.map((tab) => {
            const active = initialStatusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onStatusFilterChange(tab.key)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2F5D7C] text-white'
                    : 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-subtle)] hover:text-[var(--text-main)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode paket, nama santri, resi, atau pengirim..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={ekspedisiFilter}
              onChange={(e) => setEkspedisiFilter(e.target.value)}
              aria-label="Filter ekspedisi"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40"
            >
              <option value="all">Semua Ekspedisi</option>
              {ekspedisiOptions.map((ex) => (
                <option key={ex} value={ex}>{ex}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={rakFilter}
              onChange={(e) => setRakFilter(e.target.value)}
              aria-label="Filter lokasi rak"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40"
            >
              <option value="all">Semua Lokasi Rak</option>
              {rakList.map((r) => (
                <option key={r.id} value={r.kode_rak}>{r.kode_rak}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-center">
          <p className="text-sm font-semibold text-[var(--text-main)]">
            Tidak ada paket yang cocok dengan filter saat ini.
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Ubah kata kunci pencarian atau pilih tab "Semua" untuk menampilkan seluruh kiriman.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                    <th className="py-3 px-4">Kode &amp; Waktu</th>
                    <th className="py-3 px-4">Santri &amp; Asrama</th>
                    <th className="py-3 px-4">Ekspedisi &amp; Barang</th>
                    <th className="py-3 px-4">Lokasi Rak</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                  {filtered.map((p) => {
                    const meta = STATUS_META[p.status_paket];
                    const overdue = isOverdue3Days(p);
                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-[var(--bg-subtle)]/60 transition-colors"
                      >
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <div className="font-mono-data text-xs font-semibold text-[var(--text-main)]">
                            {p.kode_paket}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                            {formatTanggal(p.tanggal_tiba, false)}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <div className="font-semibold text-[var(--text-main)]">
                            {p.santri_nama}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] mt-0.5">
                            {p.kamar_asrama} · Wali: {p.nama_wali}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <div className="font-medium text-[var(--text-main)]">
                            {p.ekspedisi}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] mt-0.5">
                            {JENIS_BARANG_LABELS[p.jenis_barang]} · Resi: <span className="font-mono-data">{p.no_resi || '-'}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <span className="text-sm font-medium text-[var(--text-main)]">
                            {p.lokasi_rak}
                          </span>
                          {overdue && (
                            <div className="text-[11px] font-medium text-[#D97706] mt-0.5">
                              &gt; 3 hari belum diambil
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <span className="text-xs font-semibold" style={{ color: meta.color }}>
                            {meta.shortLabel}
                          </span>
                          {p.status_paket === 'sudah_diambil' && p.nama_penerima && (
                            <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-[#16A34A]" />
                              <span>{p.nama_penerima}</span>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenDetail(p)}
                              title="Detail & riwayat"
                              className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {canOperate && (
                              <button
                                type="button"
                                onClick={() => onOpenStatus(p)}
                                title="Verifikasi / Ubah Status"
                                className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#2F5D7C] dark:text-[#68A6CF] hover:bg-[var(--bg-subtle)] cursor-pointer"
                              >
                                <ClipboardCheck className="w-4 h-4" />
                              </button>
                            )}

                            {canOperate && p.status_paket !== 'sudah_diambil' && (
                              <button
                                type="button"
                                onClick={() => onOpenSignature(p)}
                                title="Serah Terima + Tanda Tangan"
                                className="min-h-[34px] px-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <PenTool className="w-3.5 h-3.5" />
                                <span>Serahkan</span>
                              </button>
                            )}

                            {canOperate && (
                              <a
                                href={buildWhatsAppUrl(p, operatorName)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Kabari Ortu via WhatsApp"
                                className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#16A34A] hover:bg-[var(--bg-subtle)]"
                              >
                                <MessageCircle className="w-4 h-4" />
                              </a>
                            )}

                            <button
                              type="button"
                              onClick={() => onPrintLabel(p)}
                              title="Cetak Label / Struk Paket"
                              className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                            >
                              <Printer className="w-4 h-4" />
                            </button>

                            {isAdmin && (
                              confirmDeleteId === p.id ? (
                                <div className="flex items-center gap-1 ml-1">
                                  <button
                                    type="button"
                                    disabled={deletingId === p.id}
                                    onClick={() => confirmDelete(p.id)}
                                    className="px-2 py-1 rounded-lg bg-[#DC2626] text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    {deletingId === p.id ? '...' : 'Hapus'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(p.id)}
                                  title="Hapus Paket"
                                  className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile & Tablet Card Feed */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-3.5">
            {filtered.map((p) => {
              const meta = STATUS_META[p.status_paket];
              const overdue = isOverdue3Days(p);
              return (
                <article
                  key={p.id}
                  className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span className="font-mono-data font-semibold text-[var(--text-main)]">
                          {p.kode_paket}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatTanggal(p.tanggal_tiba, false)}</span>
                      </div>
                      <h3 className="text-base font-bold text-[var(--text-main)] mt-1 truncate">
                        {p.santri_nama}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        {p.kamar_asrama} · {p.lokasi_rak}
                      </p>
                    </div>

                    <span
                      className="text-xs font-semibold shrink-0 whitespace-nowrap"
                      style={{ color: meta.color }}
                    >
                      {meta.shortLabel}
                    </span>
                  </div>

                  <div className="text-xs text-[var(--text-muted)] space-y-0.5">
                    <p>
                      {p.ekspedisi} · {JENIS_BARANG_LABELS[p.jenis_barang]} · Resi:{' '}
                      <span className="font-mono-data">{p.no_resi || '-'}</span>
                    </p>
                    {p.catatan_pemeriksaan && (
                      <p className="line-clamp-2 text-[var(--text-main)]/80 pt-0.5">
                        {p.catatan_pemeriksaan}
                      </p>
                    )}
                    {overdue && (
                      <p className="text-[#D97706] font-medium pt-0.5">
                        Menunggu lebih dari 3 hari
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(p)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-main)] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Detail</span>
                    </button>

                    {canOperate && (
                      <button
                        type="button"
                        onClick={() => onOpenStatus(p)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[#2F5D7C] dark:text-[#68A6CF] flex items-center gap-1.5 cursor-pointer"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>Cek</span>
                      </button>
                    )}

                    {canOperate && p.status_paket !== 'sudah_diambil' && (
                      <button
                        type="button"
                        onClick={() => onOpenSignature(p)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#16A34A] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        <span>Serahkan</span>
                      </button>
                    )}

                    {canOperate && (
                      <a
                        href={buildWhatsAppUrl(p, operatorName)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[#16A34A] flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WA</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => onPrintLabel(p)}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-[var(--border-subtle)] text-[var(--text-muted)] flex items-center justify-center cursor-pointer"
                      aria-label="Cetak label paket"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDeleteId === p.id) {
                            confirmDelete(p.id);
                          } else {
                            setConfirmDeleteId(p.id);
                          }
                        }}
                        className="min-h-[40px] px-2.5 rounded-xl text-xs font-medium text-[#DC2626] border border-red-200 dark:border-red-900/60 flex items-center gap-1 cursor-pointer ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{confirmDeleteId === p.id ? 'Konfirmasi' : 'Hapus'}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
