import type { JenisBarang, Paket, Role, StatusPaket } from '../types';

export const STATUS_META: Record<
  StatusPaket,
  { label: string; shortLabel: string; color: string; bgSoft: string; darkBgSoft: string }
> = {
  tiba: {
    label: 'Tiba di Pos / Menunggu Cek',
    shortLabel: 'Menunggu Cek',
    color: '#D97706',
    bgSoft: '#FEF3C7',
    darkBgSoft: 'rgba(217, 119, 6, 0.16)',
  },
  siap_diambil: {
    label: 'Siap Diambil (Di Rak)',
    shortLabel: 'Siap Diambil',
    color: '#2563EB',
    bgSoft: '#DBEAFE',
    darkBgSoft: 'rgba(37, 99, 235, 0.18)',
  },
  sudah_diambil: {
    label: 'Sudah Diambil',
    shortLabel: 'Sudah Diambil',
    color: '#16A34A',
    bgSoft: '#DCFCE7',
    darkBgSoft: 'rgba(22, 163, 74, 0.18)',
  },
  ditahan: {
    label: 'Ditahan / Ditolak',
    shortLabel: 'Ditahan',
    color: '#DC2626',
    bgSoft: '#FEE2E2',
    darkBgSoft: 'rgba(220, 38, 38, 0.18)',
  },
};

export const JENIS_BARANG_LABELS: Record<JenisBarang, string> = {
  makanan_kering: 'Makanan Kering',
  pakaian: 'Pakaian',
  buku_kitab: 'Buku / Kitab',
  perlengkapan_mandi: 'Perlengkapan Mandi',
  uang_titipan: 'Uang Titipan',
  lainnya: 'Lainnya',
};

export const EKSPEDISI_OPTIONS = [
  'JNE',
  'J&T Express',
  'SiCepat',
  'Shopee Xpress',
  'AnterAja',
  'Pos Indonesia',
  'Titipan Orang Tua',
  'Kurir Instan',
];

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin Logistik',
  petugas: 'Petugas Pos & Keamanan',
  kepsek: 'Kepala Sekolah / Pengasuh',
  ortu: 'Orang Tua / Wali Santri',
};

export function formatTanggal(iso: string | null | undefined, includeTime = true): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function daysSince(iso: string): number {
  const diff = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(diff / (24 * 60 * 60 * 1000)));
}

export function isOverdue3Days(p: Paket): boolean {
  return (p.status_paket === 'tiba' || p.status_paket === 'siap_diambil') && daysSince(p.tanggal_tiba) >= 3;
}

export function sanitizeWaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('0') ? '62' + digits.slice(1) : digits;
}

export function buildWhatsAppUrl(paket: Paket, senderName?: string): string {
  const phone = sanitizeWaPhone(paket.no_wa_wali);
  const statusInfo = STATUS_META[paket.status_paket];
  const lines = [
    `Assalamu'alaikum Warahmatullahi Wabarakatuh,`,
    `Bpk/Ibu ${paket.nama_wali} (Wali dari ananda *${paket.santri_nama}* - ${paket.kamar_asrama}).`,
    ``,
    `Kami dari Pos Keamanan & Logistik *Pesantren Ulul Albab* (Cileungsi, Bogor) menginformasikan perkembangan paket/titipan:`,
    `• Kode Paket: ${paket.kode_paket}`,
    `• Ekspedisi / Resi: ${paket.ekspedisi} (${paket.no_resi || '-'})`,
    `• Jenis Barang: ${JENIS_BARANG_LABELS[paket.jenis_barang]}`,
    `• Lokasi Rak: ${paket.lokasi_rak}`,
    `• Status Terkini: *${statusInfo.label}*`,
  ];

  if (paket.catatan_pemeriksaan) {
    lines.push(`• Catatan: ${paket.catatan_pemeriksaan}`);
  }
  if (paket.status_paket === 'siap_diambil') {
    lines.push(``, `Mohon ananda dapat mengambil paket di Pos Keamanan pada jam layanan dengan menunjukkan kartu santri.`);
  } else if (paket.status_paket === 'ditahan') {
    lines.push(``, `Mohon konfirmasi lebih lanjut terkait barang yang ditahan agar dapat segera ditindaklanjuti sesuai aturan pesantren.`);
  } else if (paket.status_paket === 'sudah_diambil') {
    lines.push(``, `Paket telah diterima oleh *${paket.nama_penerima || paket.santri_nama}* pada ${formatTanggal(paket.tanggal_diambil)}.`);
  }

  lines.push(
    ``,
    `Jazakumullahu khairan katsiran.`,
    `Wassalamu'alaikum Warahmatullahi Wabarakatuh.`,
    `_${senderName || 'Petugas Pos'} — Yayasan Adrikma Ulul Albab_`
  );

  const encoded = encodeURIComponent(lines.join('\n'));
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
