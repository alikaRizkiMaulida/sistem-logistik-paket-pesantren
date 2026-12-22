import { MessageCircle, AlertTriangle, Package } from 'lucide-react';
import { formatTanggal, JENIS_BARANG_LABELS, STATUS_META } from '../lib/format';
import type { Paket, Santri } from '../types';
import { TrackingStepper } from './TrackingStepper';

interface ParentPortalProps {
  userName: string;
  santriList: Santri[];
  paketList: Paket[];
  onOpenDetail: (paket: Paket) => void;
}

export function ParentPortal({
  userName,
  santriList,
  paketList,
  onOpenDetail,
}: ParentPortalProps) {
  const posPhone = '6281234567802';

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-[#1E3A52] text-white p-6 sm:p-7">
        <div className="absolute inset-0 islamic-pattern-subtle pointer-events-none" />
        <div className="relative z-10 max-w-2xl">
          <p className="font-arabic text-xl text-[#E5C97B] mb-1">
            الأَمَانَةُ فِي حِفْظِ الوَدَائِعِ
          </p>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Portal Pelacakan Wali Santri
          </h1>
          <p className="text-sm text-slate-200 mt-1.5 leading-relaxed">
            Assalamu&apos;alaikum, {userName}. Halaman ini menjaga privasi keluarga — hanya menampilkan paket kiriman untuk ananda yang terhubung dengan akun Anda.
          </p>
          {santriList.length > 0 && (
            <p className="text-xs text-[#E5C97B] mt-3">
              Ananda terdaftar:{' '}
              {santriList.map((s) => `${s.nama_lengkap} (${s.kamar_asrama})`).join(' · ')}
            </p>
          )}
        </div>
      </section>

      {paketList.length === 0 ? (
        <div className="p-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-center space-y-2">
          <Package className="w-7 h-7 mx-auto text-[var(--text-muted)] opacity-60" />
          <p className="text-sm font-semibold text-[var(--text-main)]">
            Belum ada paket tercatat untuk ananda.
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Status akan muncul otomatis begitu kurir menyerahkan titipan di Pos Keamanan.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {paketList.map((p) => {
            const meta = STATUS_META[p.status_paket];
            const inquiryUrl = `https://wa.me/${posPhone}?text=${encodeURIComponent(
              `Assalamu'alaikum Petugas Pos Ulul Albab, saya ${userName} ingin menanyakan status paket ${p.kode_paket} untuk ananda ${p.santri_nama}. Terima kasih.`
            )}`;

            return (
              <article
                key={p.id}
                className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                      <span className="font-mono-data font-semibold text-[var(--text-main)]">
                        {p.kode_paket}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{p.ekspedisi}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTanggal(p.tanggal_tiba, false)}</span>
                    </div>
                    <h2 className="text-lg font-bold text-[var(--text-main)] mt-1">
                      {p.santri_nama}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      {JENIS_BARANG_LABELS[p.jenis_barang]} · Pengirim: {p.nama_pengirim} · Rak: {p.lokasi_rak}
                    </p>
                  </div>

                  <span className="text-sm font-semibold whitespace-nowrap" style={{ color: meta.color }}>
                    {meta.label}
                  </span>
                </div>

                <TrackingStepper status={p.status_paket} />

                {p.status_paket === 'ditahan' && (
                  <div className="p-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                    <div className="text-xs text-red-800 dark:text-red-200 leading-relaxed">
                      <p className="font-semibold">Perlu Konfirmasi Wali</p>
                      <p className="mt-0.5">
                        {p.catatan_pemeriksaan || 'Terdapat barang yang perlu dikonfirmasi sesuai aturan pesantren.'}
                      </p>
                    </div>
                  </div>
                )}

                {p.status_paket !== 'ditahan' && p.catatan_pemeriksaan && (
                  <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-subtle)] rounded-xl px-4 py-3">
                    Catatan petugas: {p.catatan_pemeriksaan}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(p)}
                    className="text-xs font-semibold text-[#2F5D7C] dark:text-[#68A6CF] hover:underline cursor-pointer"
                  >
                    Lihat Riwayat &amp; Bukti Terima
                  </button>

                  <a
                    href={inquiryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[#16A34A] hover:bg-[var(--bg-subtle)] flex items-center gap-1.5 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Hubungi Pos Keamanan</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
