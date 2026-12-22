import { FormEvent, useState } from 'react';
import { CheckCircle2, MessageCircle, PackagePlus, Printer } from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  buildWhatsAppUrl,
  EKSPEDISI_OPTIONS,
  JENIS_BARANG_LABELS,
} from '../lib/format';
import type { JenisBarang, Paket, RakLocation, Santri, StatusPaket } from '../types';

interface PackageFormProps {
  santriList: Santri[];
  rakList: RakLocation[];
  operatorName: string;
  onCreated: (paket: Paket) => void;
  onPrintLabel: (paket: Paket) => void;
  onGoToList: () => void;
}

const QUICK_NOTES = [
  'Kemasan rapi dan aman, sesuai aturan pesantren.',
  'Perlu pemeriksaan lebih lanjut oleh petugas piket.',
  'Terdeteksi ponsel / barang elektronik (ditahan).',
  'Makanan basah mudah basi tanpa kemasan vakum.',
];

export function PackageForm({
  santriList,
  rakList,
  operatorName,
  onCreated,
  onPrintLabel,
  onGoToList,
}: PackageFormProps) {
  const [santriId, setSantriId] = useState<string>(santriList[0]?.id ? String(santriList[0].id) : '');
  const [ekspedisi, setEkspedisi] = useState<string>('JNE');
  const [noResi, setNoResi] = useState('');
  const [namaPengirim, setNamaPengirim] = useState('');
  const [jenisBarang, setJenisBarang] = useState<JenisBarang>('makanan_kering');
  const [lokasiRak, setLokasiRak] = useState<string>(rakList[0]?.kode_rak || 'Rak A1');
  const [statusAwal, setStatusAwal] = useState<StatusPaket>('tiba');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdPaket, setCreatedPaket] = useState<Paket | null>(null);

  const selectedSantri = santriList.find((s) => String(s.id) === santriId);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ data: Paket }>('/api/paket', {
        method: 'POST',
        body: JSON.stringify({
          santri_id: Number(santriId),
          ekspedisi,
          no_resi: noResi || '-',
          nama_pengirim: namaPengirim,
          jenis_barang: jenisBarang,
          lokasi_rak: lokasiRak,
          status_paket: statusAwal,
          catatan_pemeriksaan: catatan,
        }),
      });
      setCreatedPaket(res.data);
      onCreated(res.data);
      setNoResi('');
      setNamaPengirim('');
      setCatatan('');
      setStatusAwal('tiba');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan paket.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">
          Catat Paket Masuk
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Formulir cepat petugas pos keamanan. Kode paket dibuat otomatis berurutan.
        </p>
      </div>

      {createdPaket && (
        <div className="p-5 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-[var(--text-main)]">
                Paket berhasil dicatat —{' '}
                <span className="font-mono-data">{createdPaket.kode_paket}</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Penerima: {createdPaket.santri_nama} ({createdPaket.kamar_asrama}) · {createdPaket.lokasi_rak}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <a
              href={buildWhatsAppUrl(createdPaket, operatorName)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Kabari Ortu (WhatsApp)</span>
            </a>
            <button
              type="button"
              onClick={() => onPrintLabel(createdPaket)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-main)] text-xs font-semibold flex items-center gap-2 hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Label Paket</span>
            </button>
            <button
              type="button"
              onClick={onGoToList}
              className="min-h-[42px] px-4 py-2 rounded-xl text-[#2F5D7C] dark:text-[#68A6CF] text-xs font-semibold hover:underline cursor-pointer"
            >
              Lihat Daftar Paket
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm"
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-5"
      >
        {/* 1. Santri */}
        <div>
          <label htmlFor="pkg-santri" className="block text-sm font-semibold text-[var(--text-main)] mb-1.5">
            Santri Penerima
          </label>
          <select
            id="pkg-santri"
            value={santriId}
            onChange={(e) => setSantriId(e.target.value)}
            required
            className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40 focus:border-[#2F5D7C]"
          >
            {santriList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama_lengkap} — {s.kamar_asrama} ({s.nis})
              </option>
            ))}
          </select>
          {selectedSantri && (
            <p className="text-xs text-[var(--text-muted)] mt-1.5">
              Wali: {selectedSantri.nama_wali} · WhatsApp: <span className="font-mono-data">{selectedSantri.no_wa_wali}</span>
            </p>
          )}
        </div>

        {/* 2. Ekspedisi quick selector */}
        <div>
          <label htmlFor="pkg-ekspedisi" className="block text-sm font-semibold text-[var(--text-main)] mb-1.5">
            Ekspedisi / Sumber Kiriman
          </label>
          <div className="flex flex-wrap gap-2 mb-2.5">
            {EKSPEDISI_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setEkspedisi(opt)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  ekspedisi === opt
                    ? 'bg-[#2F5D7C] text-white border-[#2F5D7C]'
                    : 'bg-[var(--bg-body)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-main)]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
          <input
            id="pkg-ekspedisi"
            type="text"
            value={ekspedisi}
            onChange={(e) => setEkspedisi(e.target.value)}
            placeholder="Ketik ekspedisi lain jika tidak ada di daftar"
            required
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40"
          />
        </div>

        {/* 3. Resi & Pengirim */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pkg-resi" className="block text-sm font-semibold text-[var(--text-main)] mb-1.5">
              No. Resi <span className="font-normal text-[var(--text-muted)]">(opsional)</span>
            </label>
            <input
              id="pkg-resi"
              type="text"
              value={noResi}
              onChange={(e) => setNoResi(e.target.value)}
              placeholder="Contoh: JNE8829103847"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm font-mono-data focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40"
            />
          </div>
          <div>
            <label htmlFor="pkg-pengirim" className="block text-sm font-semibold text-[var(--text-main)] mb-1.5">
              Nama Pengirim
            </label>
            <input
              id="pkg-pengirim"
              type="text"
              value={namaPengirim}
              onChange={(e) => setNamaPengirim(e.target.value)}
              placeholder="Contoh: Ibu Dewi / Toko Online"
              required
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40"
            />
          </div>
        </div>

        {/* 4. Jenis Barang */}
        <div>
          <span className="block text-sm font-semibold text-[var(--text-main)] mb-2">
            Jenis Barang
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(Object.keys(JENIS_BARANG_LABELS) as JenisBarang[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setJenisBarang(key)}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer ${
                  jenisBarang === key
                    ? 'bg-[#2F5D7C] text-white border-[#2F5D7C]'
                    : 'bg-[var(--bg-body)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[#2F5D7C]'
                }`}
              >
                {JENIS_BARANG_LABELS[key]}
              </button>
            ))}
          </div>
        </div>

        {/* 5. Lokasi Rak & Status Awal */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pkg-rak" className="block text-sm font-semibold text-[var(--text-main)] mb-1.5">
              Lokasi Rak Penyimpanan
            </label>
            <select
              id="pkg-rak"
              value={lokasiRak}
              onChange={(e) => setLokasiRak(e.target.value)}
              required
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40"
            >
              {rakList.map((r) => (
                <option key={r.id} value={r.kode_rak}>
                  {r.kode_rak}{r.keterangan ? ` — ${r.keterangan}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pkg-status" className="block text-sm font-semibold text-[var(--text-main)] mb-1.5">
              Status Awal
            </label>
            <select
              id="pkg-status"
              value={statusAwal}
              onChange={(e) => {
                const next = e.target.value as StatusPaket;
                setStatusAwal(next);
                if (next === 'ditahan') setLokasiRak('Rak Karantina');
              }}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40"
            >
              <option value="tiba">Tiba di Pos / Menunggu Cek</option>
              <option value="siap_diambil">Siap Diambil (Sudah Dicek)</option>
              <option value="ditahan">Ditahan / Ditolak (Melanggar Aturan)</option>
            </select>
          </div>
        </div>

        {/* 6. Catatan Pemeriksaan */}
        <div>
          <label htmlFor="pkg-catatan" className="block text-sm font-semibold text-[var(--text-main)] mb-1.5">
            Catatan Pemeriksaan
          </label>
          <textarea
            id="pkg-catatan"
            rows={3}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Catat kondisi kemasan, isi paket, atau alasan jika ditahan..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {QUICK_NOTES.map((note) => (
              <button
                key={note}
                type="button"
                onClick={() => setCatatan(note)}
                className="text-[11px] px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
              >
                + {note.slice(0, 36)}...
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="submit"
            disabled={submitting || santriList.length === 0}
            className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#2F5D7C] hover:bg-[#1E3A52] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            <PackagePlus className="w-4 h-4" />
            <span>{submitting ? 'Menyimpan...' : 'Simpan Paket Masuk'}</span>
          </button>
          <button
            type="button"
            onClick={onGoToList}
            className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[var(--border-subtle)] text-[var(--text-main)] font-medium text-sm hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            Batal
          </button>
        </div>
      </form>
    </div>
  );
}
