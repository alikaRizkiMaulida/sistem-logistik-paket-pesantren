import type { DashboardStats, Paket } from '../types';
import { formatTanggal, JENIS_BARANG_LABELS, STATUS_META } from '../lib/format';

export function PrintablePackageLabel({ paket }: { paket: Paket }) {
  return (
    <div className="print-only p-6 text-slate-900 bg-white max-w-md mx-auto border-2 border-slate-900 rounded-lg">
      <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
        <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-600">
          Yayasan Adrikma Ulul Albab · Cileungsi, Bogor
        </p>
        <h1 className="text-lg font-bold text-slate-900 mt-0.5">
          LABEL &amp; STRUK PAKET SANTRI
        </h1>
      </div>

      {/* Deterministic CSS barcode motif representing package code */}
      <div className="flex flex-col items-center mb-4">
        <div className="flex items-stretch h-12 gap-[2px]" aria-hidden="true">
          {paket.kode_paket.split('').map((ch, i) => {
            const w = ((ch.charCodeAt(0) + i) % 3) + 2;
            return (
              <div
                key={`${ch}-${i}`}
                className="flex gap-[2px]"
              >
                <span className="bg-slate-900 block" style={{ width: `${w}px` }} />
                <span className="bg-slate-900 block w-[1px]" />
              </div>
            );
          })}
        </div>
        <div className="font-mono-data text-base font-bold tracking-wider mt-1.5">
          {paket.kode_paket}
        </div>
      </div>

      <table className="w-full text-xs border-collapse mb-4">
        <tbody>
          <tr className="border-b border-slate-200">
            <td className="py-1.5 text-slate-500 w-32">Penerima</td>
            <td className="py-1.5 font-bold text-slate-900">{paket.santri_nama}</td>
          </tr>
          <tr className="border-b border-slate-200">
            <td className="py-1.5 text-slate-500">Kamar / Asrama</td>
            <td className="py-1.5 font-semibold">{paket.kamar_asrama}</td>
          </tr>
          <tr className="border-b border-slate-200">
            <td className="py-1.5 text-slate-500">Lokasi Rak</td>
            <td className="py-1.5 font-bold text-base">{paket.lokasi_rak}</td>
          </tr>
          <tr className="border-b border-slate-200">
            <td className="py-1.5 text-slate-500">Ekspedisi / Resi</td>
            <td className="py-1.5">{paket.ekspedisi} ({paket.no_resi || '-'})</td>
          </tr>
          <tr className="border-b border-slate-200">
            <td className="py-1.5 text-slate-500">Jenis Barang</td>
            <td className="py-1.5">{JENIS_BARANG_LABELS[paket.jenis_barang]}</td>
          </tr>
          <tr className="border-b border-slate-200">
            <td className="py-1.5 text-slate-500">Pengirim</td>
            <td className="py-1.5">{paket.nama_pengirim}</td>
          </tr>
          <tr className="border-b border-slate-200">
            <td className="py-1.5 text-slate-500">Waktu Tiba</td>
            <td className="py-1.5 tabular-nums">{formatTanggal(paket.tanggal_tiba)}</td>
          </tr>
          <tr>
            <td className="py-1.5 text-slate-500">Status</td>
            <td className="py-1.5 font-bold">{STATUS_META[paket.status_paket].label}</td>
          </tr>
        </tbody>
      </table>

      {paket.catatan_pemeriksaan && (
        <div className="p-2.5 border border-slate-300 rounded text-[11px] mb-4">
          <span className="font-semibold block">Catatan Pemeriksaan:</span>
          {paket.catatan_pemeriksaan}
        </div>
      )}

      {paket.tanda_tangan_penerima && (
        <div className="text-center border-t border-slate-300 pt-3">
          <p className="text-[11px] text-slate-500 mb-1">Tanda Tangan Penerima ({paket.nama_penerima})</p>
          <img
            src={paket.tanda_tangan_penerima}
            alt="Tanda tangan penerima"
            className="max-h-16 mx-auto"
          />
        </div>
      )}

      <p className="text-center text-[10px] text-slate-500 mt-4 pt-2 border-t border-dashed border-slate-300">
        Dicetak oleh Pos Keamanan &amp; Logistik Ulul Albab
      </p>
    </div>
  );
}

export function PrintableExecutiveReport({
  stats,
  paketList,
  printedBy,
}: {
  stats: DashboardStats;
  paketList: Paket[];
  printedBy: string;
}) {
  return (
    <div className="print-only p-6 text-slate-900 bg-white">
      <header className="text-center border-b-2 border-slate-900 pb-4 mb-6">
        <p className="text-xs font-semibold tracking-wider uppercase text-slate-600">
          Yayasan Adrikma Ulul Albab
        </p>
        <h1 className="text-xl font-bold text-slate-900 mt-0.5">
          Laporan Resmi Paket &amp; Logistik Pesantren Ulul Albab
        </h1>
        <p className="text-xs text-slate-600 mt-1">
          Cileungsi, Bogor · Dicetak pada {formatTanggal(new Date().toISOString())} oleh {printedBy}
        </p>
      </header>

      <section className="grid grid-cols-4 gap-3 mb-6">
        <div className="border border-slate-300 rounded p-3">
          <p className="text-[11px] text-slate-500">Total Paket</p>
          <p className="text-2xl font-bold tabular-nums">{stats.total}</p>
        </div>
        <div className="border border-slate-300 rounded p-3">
          <p className="text-[11px] text-slate-500">Bulan Ini</p>
          <p className="text-2xl font-bold tabular-nums">{stats.bulan_ini}</p>
        </div>
        <div className="border border-slate-300 rounded p-3">
          <p className="text-[11px] text-slate-500">Belum Diambil (&gt;3 Hari)</p>
          <p className="text-2xl font-bold tabular-nums">{stats.belum_diambil_3_hari}</p>
        </div>
        <div className="border border-slate-300 rounded p-3">
          <p className="text-[11px] text-slate-500">Ditahan / Karantina</p>
          <p className="text-2xl font-bold tabular-nums">{stats.ditahan}</p>
        </div>
      </section>

      <h2 className="text-sm font-bold mb-2">Rekapitulasi Daftar Paket</h2>
      <table className="w-full text-[11px] border-collapse border border-slate-300 mb-8">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-300 py-1.5 px-2 text-left">Kode</th>
            <th className="border border-slate-300 py-1.5 px-2 text-left">Santri</th>
            <th className="border border-slate-300 py-1.5 px-2 text-left">Asrama</th>
            <th className="border border-slate-300 py-1.5 px-2 text-left">Ekspedisi</th>
            <th className="border border-slate-300 py-1.5 px-2 text-left">Jenis</th>
            <th className="border border-slate-300 py-1.5 px-2 text-left">Rak</th>
            <th className="border border-slate-300 py-1.5 px-2 text-left">Status</th>
            <th className="border border-slate-300 py-1.5 px-2 text-left">Tiba</th>
          </tr>
        </thead>
        <tbody>
          {paketList.map((p) => (
            <tr key={p.id} className="print-break-inside-avoid">
              <td className="border border-slate-300 py-1 px-2 font-mono-data">{p.kode_paket}</td>
              <td className="border border-slate-300 py-1 px-2">{p.santri_nama}</td>
              <td className="border border-slate-300 py-1 px-2">{p.kamar_asrama}</td>
              <td className="border border-slate-300 py-1 px-2">{p.ekspedisi}</td>
              <td className="border border-slate-300 py-1 px-2">{JENIS_BARANG_LABELS[p.jenis_barang]}</td>
              <td className="border border-slate-300 py-1 px-2">{p.lokasi_rak}</td>
              <td className="border border-slate-300 py-1 px-2">{STATUS_META[p.status_paket].shortLabel}</td>
              <td className="border border-slate-300 py-1 px-2 tabular-nums">{formatTanggal(p.tanggal_tiba, false)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-between pt-6 text-xs print-break-inside-avoid">
        <div className="text-center w-52">
          <p>Mengetahui,</p>
          <p className="font-semibold">Pengasuh / Kepala Sekolah</p>
          <div className="h-16" />
          <p className="border-t border-slate-400 pt-1">KH. Dr. M. Hidayatullah</p>
        </div>
        <div className="text-center w-52">
          <p>Cileungsi, {formatTanggal(new Date().toISOString(), false)}</p>
          <p className="font-semibold">Petugas Logistik</p>
          <div className="h-16" />
          <p className="border-t border-slate-400 pt-1">{printedBy}</p>
        </div>
      </div>
    </div>
  );
}
