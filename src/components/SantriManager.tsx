import { FormEvent, useState } from 'react';
import { Download, Plus, Trash2, UserPlus, Edit3, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { RakLocation, Santri } from '../types';

interface SantriManagerProps {
  santriList: Santri[];
  rakList: RakLocation[];
  onRefresh: () => Promise<void>;
  onExportCsv: () => void;
}

export function SantriManager({
  santriList,
  rakList,
  onRefresh,
  onExportCsv,
}: SantriManagerProps) {
  const [editing, setEditing] = useState<Santri | null>(null);
  const [showSantriForm, setShowSantriForm] = useState(false);

  const [nis, setNis] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [kamarAsrama, setKamarAsrama] = useState('');
  const [namaWali, setNamaWali] = useState('');
  const [noWaWali, setNoWaWali] = useState('');

  const [kodeRak, setKodeRak] = useState('');
  const [keteranganRak, setKeteranganRak] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteSantri, setConfirmDeleteSantri] = useState<number | null>(null);

  function openAddSantri() {
    setEditing(null);
    setNis('');
    setNamaLengkap('');
    setKamarAsrama('');
    setNamaWali('');
    setNoWaWali('');
    setError(null);
    setShowSantriForm(true);
  }

  function openEditSantri(s: Santri) {
    setEditing(s);
    setNis(s.nis);
    setNamaLengkap(s.nama_lengkap);
    setKamarAsrama(s.kamar_asrama);
    setNamaWali(s.nama_wali);
    setNoWaWali(s.no_wa_wali);
    setError(null);
    setShowSantriForm(true);
  }

  async function handleSaveSantri(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (editing) {
        await apiRequest(`/api/santri/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            nis,
            nama_lengkap: namaLengkap,
            kamar_asrama: kamarAsrama,
            nama_wali: namaWali,
            no_wa_wali: noWaWali,
          }),
        });
      } else {
        await apiRequest('/api/santri', {
          method: 'POST',
          body: JSON.stringify({
            nis,
            nama_lengkap: namaLengkap,
            kamar_asrama: kamarAsrama,
            nama_wali: namaWali,
            no_wa_wali: noWaWali,
          }),
        });
      }
      setShowSantriForm(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data santri.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSantri(id: number) {
    setError(null);
    try {
      await apiRequest(`/api/santri/${id}`, { method: 'DELETE' });
      setConfirmDeleteSantri(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus santri.');
    }
  }

  async function handleAddRak(e: FormEvent) {
    e.preventDefault();
    if (!kodeRak.trim()) return;
    setError(null);
    setBusy(true);
    try {
      await apiRequest('/api/rak', {
        method: 'POST',
        body: JSON.stringify({ kode_rak: kodeRak, keterangan: keteranganRak }),
      });
      setKodeRak('');
      setKeteranganRak('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah lokasi rak.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRak(id: number) {
    setError(null);
    try {
      await apiRequest(`/api/rak/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus rak.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">
            Kelola Data Santri &amp; Rak
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Manajemen master penerima paket, kontak WhatsApp wali, dan lokasi rak pos keamanan.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openAddSantri}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2F5D7C] hover:bg-[#1E3A52] text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Tambah Santri</span>
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-main)] text-xs font-semibold flex items-center gap-2 hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm"
        >
          {error}
        </div>
      )}

      {showSantriForm && (
        <form
          onSubmit={handleSaveSantri}
          className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-main)]">
              {editing ? 'Ubah Data Santri' : 'Tambah Santri Baru'}
            </h2>
            <button
              type="button"
              onClick={() => setShowSantriForm(false)}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              aria-label="Tutup form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">NIS</label>
              <input
                type="text"
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                placeholder="UA-2026-007"
                required
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm font-mono-data"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">Nama Lengkap Santri</label>
              <input
                type="text"
                value={namaLengkap}
                onChange={(e) => setNamaLengkap(e.target.value)}
                placeholder="Nama lengkap"
                required
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">Kamar / Asrama</label>
              <input
                type="text"
                value={kamarAsrama}
                onChange={(e) => setKamarAsrama(e.target.value)}
                placeholder="Asrama Putra 1"
                required
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">Nama Wali</label>
              <input
                type="text"
                value={namaWali}
                onChange={(e) => setNamaWali(e.target.value)}
                placeholder="Bpk. / Ibu ..."
                required
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">No. WhatsApp Wali</label>
              <input
                type="tel"
                value={noWaWali}
                onChange={(e) => setNoWaWali(e.target.value)}
                placeholder="6281234567890"
                required
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm font-mono-data"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#2F5D7C] hover:bg-[#1E3A52] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Daftarkan Santri'}
            </button>
            <button
              type="button"
              onClick={() => setShowSantriForm(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-muted)] cursor-pointer"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {/* Santri List */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                <th className="py-3 px-4">NIS</th>
                <th className="py-3 px-4">Nama Santri</th>
                <th className="py-3 px-4">Asrama / Kelas</th>
                <th className="py-3 px-4">Wali Santri</th>
                <th className="py-3 px-4">No. WhatsApp</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
              {santriList.map((s) => (
                <tr key={s.id} className="hover:bg-[var(--bg-subtle)]/50">
                  <td className="py-3 px-4 font-mono-data text-xs text-[var(--text-muted)] whitespace-nowrap">
                    {s.nis}
                  </td>
                  <td className="py-3 px-4 font-semibold text-[var(--text-main)]">
                    {s.nama_lengkap}
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">{s.kamar_asrama}</td>
                  <td className="py-3 px-4 text-[var(--text-main)]">{s.nama_wali}</td>
                  <td className="py-3 px-4 font-mono-data text-xs text-[var(--text-muted)] whitespace-nowrap">
                    {s.no_wa_wali}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEditSantri(s)}
                        className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#2F5D7C] dark:text-[#68A6CF] hover:bg-[var(--bg-subtle)] cursor-pointer"
                        aria-label="Edit santri"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {confirmDeleteSantri === s.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteSantri(s.id)}
                            className="px-2 py-1 rounded-lg bg-[#DC2626] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSantri(null)}
                            className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSantri(s.id)}
                          className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          aria-label="Hapus santri"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rack Location Manager */}
      <div className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-4">
        <div>
          <h2 className="text-base font-bold text-[var(--text-main)]">Lokasi Rak Penyimpanan</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Daftar rak yang tersedia saat petugas mencatat paket masuk atau memindahkan barang.
          </p>
        </div>

        <form onSubmit={handleAddRak} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={kodeRak}
            onChange={(e) => setKodeRak(e.target.value)}
            placeholder="Kode rak (mis. Rak D1)"
            required
            className="sm:col-span-4 min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm"
          />
          <input
            type="text"
            value={keteranganRak}
            onChange={(e) => setKeteranganRak(e.target.value)}
            placeholder="Keterangan peruntukan rak"
            className="sm:col-span-6 min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="sm:col-span-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#2F5D7C] hover:bg-[#1E3A52] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah</span>
          </button>
        </form>

        <div className="divide-y divide-[var(--border-subtle)]">
          {rakList.map((r) => (
            <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <span className="text-sm font-semibold text-[var(--text-main)]">{r.kode_rak}</span>
                {r.keterangan && (
                  <span className="text-xs text-[var(--text-muted)] ml-2">{r.keterangan}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleDeleteRak(r.id)}
                className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                aria-label={`Hapus ${r.kode_rak}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
