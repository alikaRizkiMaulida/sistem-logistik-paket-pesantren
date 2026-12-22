export type Role = 'admin' | 'petugas' | 'kepsek' | 'ortu';

export type StatusPaket = 'tiba' | 'siap_diambil' | 'sudah_diambil' | 'ditahan';

export type JenisBarang =
  | 'makanan_kering'
  | 'pakaian'
  | 'buku_kitab'
  | 'perlengkapan_mandi'
  | 'uang_titipan'
  | 'lainnya';

export interface User {
  id: number;
  username: string;
  nama_lengkap: string;
  role: Role;
  no_wa: string;
  created_at: string;
}

export interface Santri {
  id: number;
  nis: string;
  nama_lengkap: string;
  kamar_asrama: string;
  nama_wali: string;
  no_wa_wali: string;
  wali_user_id: number | null;
  created_at: string;
}

export interface RakLocation {
  id: number;
  kode_rak: string;
  keterangan: string;
  created_at: string;
}

export interface Paket {
  id: number;
  kode_paket: string;
  santri_id: number;
  nis: string;
  santri_nama: string;
  kamar_asrama: string;
  nama_wali: string;
  no_wa_wali: string;
  petugas_terima_id: number;
  petugas_nama: string;
  ekspedisi: string;
  no_resi: string;
  nama_pengirim: string;
  jenis_barang: JenisBarang;
  lokasi_rak: string;
  status_paket: StatusPaket;
  catatan_pemeriksaan: string;
  tanda_tangan_penerima: string | null;
  nama_penerima: string | null;
  tanggal_tiba: string;
  tanggal_diambil: string | null;
  created_at: string;
}

export interface LogAktivitas {
  id: number;
  paket_id: number;
  status_lama: StatusPaket | null;
  status_baru: StatusPaket;
  catatan: string;
  diubah_oleh: number;
  oleh_nama: string;
  waktu_ubah: string;
}

export interface DistributionItem {
  label: string;
  count: number;
}

export interface DashboardStats {
  total: number;
  tiba: number;
  siap_diambil: number;
  sudah_diambil: number;
  ditahan: number;
  bulan_ini: number;
  belum_diambil_3_hari: number;
  total_santri: number;
  by_ekspedisi: DistributionItem[];
  by_jenis_barang: DistributionItem[];
  by_rak: DistributionItem[];
}
