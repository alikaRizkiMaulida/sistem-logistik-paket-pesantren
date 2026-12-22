import { FormEvent, useState } from 'react';
import { ClipboardCheck, MessageCircle, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { buildWhatsAppUrl, STATUS_META } from '../lib/format';
import type { Paket, RakLocation, StatusPaket } from '../types';

interface StatusModalProps {
  paket: Paket;
  rakList: RakLocation[];
  operatorName: string;
  onClose: () => void;
  onUpdated: (updated: Paket) => void;
}

const STATUS_OPTIONS: StatusPaket[] = ['tiba', 'siap_diambil', 'ditahan', 'sudah_diambil'];

export function StatusModal({
  paket,
  rakList,
  operatorName,
  onClose,
  onUpdated,
}: StatusModalProps) {
  const [status, setStatus] = useState<StatusPaket>(paket.status_paket);
  const [lokasiRak, setLokasiRak] = useState(paket.lokasi_rak);
  const [catatan, setCatatan] = useState(paket.catatan_pemeriksaan || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await apiRequest<{ data: Paket }>(`/api/paket/${paket.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status_paket: status,
          lokasi_rak: lokasiRak,
          catatan_pemeriksaan: catatan,
        }),
      });
      onUpdated(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden max-h-[92vh] flex flex-col">
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mt-3 sm:hidden" />

        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text-main)]">
              Verifikasi &amp; Perbarui Status
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              <span className="font-mono-data">{paket.kode_paket}</span> · {paket.santri_nama}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <span className="block text-xs font-semibold text-[var(--text-main)] mb-2">
              Status Pemeriksaan
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {STATUS_OPTIONS.map((st) => {
                const meta = STATUS_META[st];
                const selected = status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatus(st);
                      if (st === 'ditahan') setLokasiRak('Rak Karantina');
                    }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'border-transparent text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] hover:bg-[var(--bg-subtle)]'
                    }`}
                    style={selected ? { backgroundColor: meta.color } : undefined}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="st-rak" className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
              Lokasi Rak
            </label>
            <select
              id="st-rak"
              value={lokasiRak}
              onChange={(e) => setLokasiRak(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm"
            >
              {rakList.map((r) => (
                <option key={r.id} value={r.kode_rak}>
                  {r.kode_rak}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="st-catatan" className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
              Catatan Pemeriksaan
            </label>
            <textarea
              id="st-catatan"
              rows={3}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Tuliskan hasil verifikasi isi paket atau alasan penahanan..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm"
            />
          </div>

          <div className="pt-1 flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#2F5D7C] hover:bg-[#1E3A52] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Status'}</span>
            </button>
            <a
              href={buildWhatsAppUrl(
                { ...paket, status_paket: status, lokasi_rak: lokasiRak, catatan_pemeriksaan: catatan },
                operatorName
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Kabari WA</span>
            </a>
          </div>
        </form>
      </div>
    </div>
  );
}
