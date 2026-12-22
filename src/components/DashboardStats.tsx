import { AlertTriangle, Clock, Package, Printer, Plus, Download } from 'lucide-react';
import type { DashboardStats, Paket, Role } from '../types';
import { formatTanggal, isOverdue3Days, JENIS_BARANG_LABELS, STATUS_META } from '../lib/format';

interface DashboardStatsViewProps {
  stats: DashboardStats;
  paketList: Paket[];
  role: Role;
  userName: string;
  onQuickAdd: () => void;
  onPrintReport: () => void;
  onExportCsv: () => void;
  onFilterStatus: (status: string) => void;
  onOpenDetail: (paket: Paket) => void;
}

export function DashboardStatsView({
  stats,
  paketList,
  role,
  userName,
  onQuickAdd,
  onPrintReport,
  onExportCsv,
  onFilterStatus,
  onOpenDetail,
}: DashboardStatsViewProps) {
  const maxEkspedisi = Math.max(1, ...stats.by_ekspedisi.map((d) => d.count));
  const maxJenis = Math.max(1, ...stats.by_jenis_barang.map((d) => d.count));

  const attentionPackages = paketList
    .filter((p) => p.status_paket === 'ditahan' || isOverdue3Days(p))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Welcome / Hero Banner with subtle Islamic geometric motif */}
      <section className="relative overflow-hidden rounded-2xl bg-[#1E3A52] text-white p-6 sm:p-7">
        <div className="absolute inset-0 islamic-pattern-subtle pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="max-w-xl">
            <p className="font-arabic text-xl text-[#E5C97B] leading-tight mb-1">
              السَّلاَمُ عَلَيْكُمْ وَرَحْمَةُ اللهِ وَبَرَكَاتُهُ
            </p>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
              Selamat Datang, {userName}
            </h1>
            <p className="text-sm text-slate-200 mt-1.5 leading-relaxed">
              {role === 'kepsek'
                ? 'Ringkasan eksekutif pergerakan paket, antrean rak, dan kepatuhan barang santri bulan ini.'
                : 'Pantau paket masuk, selesaikan pemeriksaan keamanan, dan informasikan wali santri secara cepat.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {(role === 'admin' || role === 'petugas') && (
              <button
                type="button"
                onClick={onQuickAdd}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E89B5B] hover:bg-[#dc8a46] text-[#1E293B] font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Paket Masuk</span>
              </button>
            )}
            {(role === 'kepsek' || role === 'admin') && (
              <button
                type="button"
                onClick={onPrintReport}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white font-medium text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Laporan</span>
              </button>
            )}
            {role === 'admin' && (
              <button
                type="button"
                onClick={onExportCsv}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white font-medium text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Primary KPI Grid — single level border, tabular numerals, zero pills */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => onFilterStatus('all')}
          className="text-left p-4 sm:p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[#2F5D7C] transition-colors cursor-pointer"
        >
          <span className="text-xs font-medium text-[var(--text-muted)]">Total Paket Bulan Ini</span>
          <div className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text-main)]">
            {stats.bulan_ini}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)] tabular-nums">
            {stats.total} total tercatat · {stats.total_santri} santri
          </p>
        </button>

        <button
          type="button"
          onClick={() => onFilterStatus('tiba')}
          className="text-left p-4 sm:p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[#D97706] transition-colors cursor-pointer"
        >
          <span className="text-xs font-medium text-[var(--text-muted)]">Menunggu Pemeriksaan</span>
          <div className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums" style={{ color: '#D97706' }}>
            {stats.tiba}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Tiba di pos jaga
          </p>
        </button>

        <button
          type="button"
          onClick={() => onFilterStatus('siap_diambil')}
          className="text-left p-4 sm:p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[#2563EB] transition-colors cursor-pointer"
        >
          <span className="text-xs font-medium text-[var(--text-muted)]">Siap Diambil (Di Rak)</span>
          <div className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums" style={{ color: '#2563EB' }}>
            {stats.siap_diambil}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)] tabular-nums">
            {stats.belum_diambil_3_hari} lebih dari 3 hari
          </p>
        </button>

        <button
          type="button"
          onClick={() => onFilterStatus('ditahan')}
          className="text-left p-4 sm:p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[#DC2626] transition-colors cursor-pointer"
        >
          <span className="text-xs font-medium text-[var(--text-muted)]">Ditahan / Karantina</span>
          <div className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums" style={{ color: '#DC2626' }}>
            {stats.ditahan}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)] tabular-nums">
            {stats.sudah_diambil} telah diambil
          </p>
        </button>
      </section>

      {/* Pure CSS Bar Charts: Ekspedisi & Jenis Barang */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <div className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <div className="flex items-baseline justify-between gap-2 mb-5">
            <h2 className="text-base font-bold text-[var(--text-main)]">
              Distribusi Ekspedisi
            </h2>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {stats.total} paket
            </span>
          </div>

          {stats.by_ekspedisi.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-6 text-center">
              Belum ada data ekspedisi tercatat.
            </p>
          ) : (
            <div className="space-y-3.5">
              {stats.by_ekspedisi.map((item) => {
                const widthPct = Math.max(6, Math.round((item.count / maxEkspedisi) * 100));
                const sharePct = stats.total > 0 ? Math.round((item.count / stats.total) * 100) : 0;
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-[var(--text-main)] truncate pr-2">
                        {item.label}
                      </span>
                      <span className="text-[var(--text-muted)] tabular-nums shrink-0">
                        {item.count} ({sharePct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: '#2F5D7C',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <div className="flex items-baseline justify-between gap-2 mb-5">
            <h2 className="text-base font-bold text-[var(--text-main)]">
              Distribusi Jenis Barang
            </h2>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {stats.by_jenis_barang.length} kategori
            </span>
          </div>

          {stats.by_jenis_barang.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-6 text-center">
              Belum ada data kategori barang.
            </p>
          ) : (
            <div className="space-y-3.5">
              {stats.by_jenis_barang.map((item) => {
                const widthPct = Math.max(6, Math.round((item.count / maxJenis) * 100));
                const label =
                  JENIS_BARANG_LABELS[item.label as keyof typeof JENIS_BARANG_LABELS] || item.label;
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-[var(--text-main)] truncate pr-2">
                        {label}
                      </span>
                      <span className="text-[var(--text-muted)] tabular-nums shrink-0">
                        {item.count} paket
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: '#C9A24B',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Attention Queue & Rack Occupancy */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        <div className="lg:col-span-2 p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-[var(--text-main)]">
              Perlu Perhatian Segera
            </h2>
            <span className="text-xs text-[var(--text-muted)]">
              Ditahan atau menunggu &gt; 3 hari
            </span>
          </div>

          {attentionPackages.length === 0 ? (
            <div className="py-8 text-center text-sm text-[var(--text-muted)]">
              Seluruh paket berjalan lancar tanpa antrean kritis.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {attentionPackages.map((p) => {
                const meta = STATUS_META[p.status_paket];
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenDetail(p)}
                    className="w-full py-3.5 flex items-start justify-between gap-4 text-left hover:bg-[var(--bg-subtle)] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono-data text-xs font-semibold text-[var(--text-main)]">
                          {p.kode_paket}
                        </span>
                        <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                        <span className="text-sm font-semibold text-[var(--text-main)] truncate">
                          {p.santri_nama}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-1">
                        {p.kamar_asrama} · {p.ekspedisi} · {p.lokasi_rak} · {formatTanggal(p.tanggal_tiba, false)}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center gap-1.5 text-xs font-semibold" style={{ color: meta.color }}>
                      {p.status_paket === 'ditahan' ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      <span className="whitespace-nowrap">{meta.shortLabel}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-[var(--text-main)]">
              Isi Rak Aktif
            </h2>
            <span className="text-xs text-[var(--text-muted)]">Belum diambil</span>
          </div>

          {stats.by_rak.length === 0 ? (
            <div className="py-8 text-center text-sm text-[var(--text-muted)] flex flex-col items-center gap-2">
              <Package className="w-5 h-5 opacity-50" />
              <span>Seluruh rak sedang kosong.</span>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {stats.by_rak.map((r) => (
                <div key={r.label} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-[var(--text-main)]">{r.label}</span>
                  <span className="font-mono-data text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                    {r.count} paket
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
