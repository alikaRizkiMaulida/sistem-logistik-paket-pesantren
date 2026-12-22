import { useEffect, useState } from 'react';
import { MessageCircle, Printer, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  buildWhatsAppUrl,
  formatTanggal,
  JENIS_BARANG_LABELS,
  STATUS_META,
} from '../lib/format';
import type { LogAktivitas, Paket, Role } from '../types';
import { TrackingStepper } from './TrackingStepper';

interface PackageDetailModalProps {
  paket: Paket;
  role: Role;
  operatorName: string;
  onClose: () => void;
  onPrintLabel: (paket: Paket) => void;
}

export function PackageDetailModal({
  paket,
  role,
  operatorName,
  onClose,
  onPrintLabel,
}: PackageDetailModalProps) {
  const [logs, setLogs] = useState<LogAktivitas[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  useEffect(() => {
    setLoadingLogs(true);
    apiRequest<{ data: LogAktivitas[] }>(`/api/paket/${paket.id}/logs`)
      .then((res) => setLogs(res.data))
      .catch(() => setLogs([]))
      .finally(() => setLoadingLogs(false));
  }, [paket.id]);

  const meta = STATUS_META[paket.status_paket];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden max-h-[92vh] flex flex-col">
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mt-3 sm:hidden" />

        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-mono-data font-semibold text-[var(--text-main)]">
                {paket.kode_paket}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold" style={{ color: meta.color }}>
                {meta.shortLabel}
              </span>
            </div>
            <h2 className="text-base font-bold text-[var(--text-main)] mt-0.5">
              {paket.santri_nama}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            aria-label="Tutup detail"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          <TrackingStepper status={paket.status_paket} />

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs pt-2 border-t border-[var(--border-subtle)]">
            <div>
              <dt className="text-[var(--text-muted)]">Kamar / Asrama</dt>
              <dd className="font-semibold text-[var(--text-main)] mt-0.5">{paket.kamar_asrama}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Lokasi Rak</dt>
              <dd className="font-semibold text-[var(--text-main)] mt-0.5">{paket.lokasi_rak}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Ekspedisi &amp; Resi</dt>
              <dd className="font-semibold text-[var(--text-main)] mt-0.5">
                {paket.ekspedisi} · <span className="font-mono-data">{paket.no_resi || '-'}</span>
              </dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Jenis Barang</dt>
              <dd className="font-semibold text-[var(--text-main)] mt-0.5">
                {JENIS_BARANG_LABELS[paket.jenis_barang]}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Pengirim</dt>
              <dd className="font-semibold text-[var(--text-main)] mt-0.5">{paket.nama_pengirim}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Wali Santri</dt>
              <dd className="font-semibold text-[var(--text-main)] mt-0.5">
                {paket.nama_wali}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Tanggal Tiba</dt>
              <dd className="font-semibold text-[var(--text-main)] mt-0.5 tabular-nums">
                {formatTanggal(paket.tanggal_tiba)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--text-muted)]">Tanggal Diambil</dt>
              <dd className="font-semibold text-[var(--text-main)] mt-0.5 tabular-nums">
                {formatTanggal(paket.tanggal_diambil)}
              </dd>
            </div>
          </dl>

          {paket.catatan_pemeriksaan && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] text-xs text-[var(--text-main)] leading-relaxed">
              <span className="font-semibold block mb-1 text-[var(--text-muted)]">Catatan Pemeriksaan</span>
              {paket.catatan_pemeriksaan}
            </div>
          )}

          {paket.status_paket === 'sudah_diambil' && (
            <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-main)]">Bukti Tanda Tangan Penerima</span>
                <span className="text-[var(--text-muted)]">{paket.nama_penerima || paket.santri_nama}</span>
              </div>
              {paket.tanda_tangan_penerima ? (
                <div className="bg-white rounded-lg border border-[var(--border-subtle)] p-2">
                  <img
                    src={paket.tanda_tangan_penerima}
                    alt={`Tanda tangan ${paket.nama_penerima || paket.santri_nama}`}
                    className="max-h-32 mx-auto object-contain"
                  />
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)] italic">
                  Diserahterimakan sebelum pencatatan kanvas digital diaktifkan.
                </p>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <h3 className="text-xs font-semibold text-[var(--text-muted)] mb-3">
              Riwayat Aktivitas Paket
            </h3>
            {loadingLogs ? (
              <p className="text-xs text-[var(--text-muted)]">Memuat riwayat...</p>
            ) : logs.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Belum ada riwayat perubahan.</p>
            ) : (
              <ol className="space-y-3">
                {logs.map((log) => (
                  <li key={log.id} className="text-xs flex items-start justify-between gap-3">
                    <div>
                      <span className="font-semibold text-[var(--text-main)]">
                        {STATUS_META[log.status_baru]?.label ?? log.status_baru}
                      </span>
                      <p className="text-[var(--text-muted)] mt-0.5">{log.catatan}</p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Oleh: {log.oleh_nama}</p>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                      {formatTanggal(log.waktu_ubah)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex flex-wrap gap-2">
          {(role === 'admin' || role === 'petugas') && (
            <a
              href={buildWhatsAppUrl(paket, operatorName)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Kabari Ortu (WhatsApp)</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => onPrintLabel(paket)}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-main)] text-xs font-semibold flex items-center gap-1.5 hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Struk</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] ml-auto cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
