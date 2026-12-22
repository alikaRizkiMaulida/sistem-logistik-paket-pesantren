import express from 'express';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const ALLOW_DEMO_LOGIN = !IS_PROD && process.env.ALLOW_DEMO_LOGIN !== 'false';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 jam
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------
type Role = 'admin' | 'petugas' | 'kepsek' | 'ortu';
type StatusPaket = 'tiba' | 'siap_diambil' | 'sudah_diambil' | 'ditahan';
type JenisBarang =
  | 'makanan_kering'
  | 'pakaian'
  | 'buku_kitab'
  | 'perlengkapan_mandi'
  | 'uang_titipan'
  | 'lainnya';

interface UserRecord {
  id: number;
  username: string;
  password_hash: string;
  nama_lengkap: string;
  role: Role;
  no_wa: string;
  created_at: string;
}

interface SantriRecord {
  id: number;
  nis: string;
  nama_lengkap: string;
  kamar_asrama: string;
  nama_wali: string;
  no_wa_wali: string;
  wali_user_id: number | null;
  created_at: string;
}

interface RakRecord {
  id: number;
  kode_rak: string;
  keterangan: string;
  created_at: string;
}

interface PaketRecord {
  id: number;
  kode_paket: string;
  santri_id: number;
  petugas_terima_id: number;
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

interface LogRecord {
  id: number;
  paket_id: number;
  status_lama: StatusPaket | null;
  status_baru: StatusPaket;
  catatan: string;
  diubah_oleh: number;
  waktu_ubah: string;
}

interface StoreData {
  users: UserRecord[];
  santri: SantriRecord[];
  lokasi_rak: RakRecord[];
  paket_logistik: PaketRecord[];
  log_aktivitas_paket: LogRecord[];
  sequences: {
    users: number;
    santri: number;
    lokasi_rak: number;
    paket_logistik: number;
    log_aktivitas_paket: number;
  };
}

interface SessionEntry {
  userId: number;
  role: Role;
  expiresAt: number;
}

// -----------------------------------------------------------------------------
// Security Helpers (scrypt password hashing + timing-safe comparison)
// -----------------------------------------------------------------------------
function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(keyHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function publicUser(user: UserRecord) {
  return {
    id: user.id,
    username: user.username,
    nama_lengkap: user.nama_lengkap,
    role: user.role,
    no_wa: user.no_wa,
    created_at: user.created_at,
  };
}

function sanitizeText(value: unknown, maxLen = 300): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  const digits = value.replace(/\D/g, '').slice(0, 18);
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  return digits;
}

function csvCell(value: unknown): string {
  const raw = value == null ? '' : String(value);
  // Neutralize CSV formula injection
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function isValidStatus(v: string): v is StatusPaket {
  return ['tiba', 'siap_diambil', 'sudah_diambil', 'ditahan'].includes(v);
}

function isValidJenis(v: string): v is JenisBarang {
  return [
    'makanan_kering',
    'pakaian',
    'buku_kitab',
    'perlengkapan_mandi',
    'uang_titipan',
    'lainnya',
  ].includes(v);
}

function isValidPngDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (!value.startsWith('data:image/png;base64,')) return false;
  if (value.length > 650_000) return false;
  const b64 = value.slice('data:image/png;base64,'.length);
  return b64.length > 60 && /^[A-Za-z0-9+/=]+$/.test(b64);
}

// -----------------------------------------------------------------------------
// Data Store (auto-seeded from realistic Ulul Albab dataset matching seed.sql)
// -----------------------------------------------------------------------------
function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600_000).toISOString();
}

function createInitialStore(): StoreData {
  const now = new Date().toISOString();
  // Default runtime bootstrap passwords generated securely from env or random salt
  const bootstrapSecret =
    process.env.DEMO_USER_PASSWORD || crypto.randomBytes(18).toString('base64url');

  const users: UserRecord[] = [
    {
      id: 1,
      username: 'admin',
      password_hash: hashPassword(process.env.ADMIN_PASSWORD || bootstrapSecret),
      nama_lengkap: 'Ust. Ahmad Fauzan',
      role: 'admin',
      no_wa: '6281234567801',
      created_at: now,
    },
    {
      id: 2,
      username: 'petugas',
      password_hash: hashPassword(process.env.PETUGAS_PASSWORD || bootstrapSecret),
      nama_lengkap: 'Hendra Kurniawan',
      role: 'petugas',
      no_wa: '6281234567802',
      created_at: now,
    },
    {
      id: 3,
      username: 'kepsek',
      password_hash: hashPassword(process.env.KEPSEK_PASSWORD || bootstrapSecret),
      nama_lengkap: 'KH. Dr. M. Hidayatullah',
      role: 'kepsek',
      no_wa: '6281234567803',
      created_at: now,
    },
    {
      id: 4,
      username: 'ortu',
      password_hash: hashPassword(process.env.ORTU_PASSWORD || bootstrapSecret),
      nama_lengkap: 'Bpk. Budi Santoso',
      role: 'ortu',
      no_wa: '6281234567804',
      created_at: now,
    },
  ];

  const lokasi_rak: RakRecord[] = [
    { id: 1, kode_rak: 'Rak A1', keterangan: 'Makanan kering & snack ringan', created_at: now },
    { id: 2, kode_rak: 'Rak A2', keterangan: 'Makanan kering & kebutuhan dapur santri', created_at: now },
    { id: 3, kode_rak: 'Rak B1', keterangan: 'Pakaian & seragam asrama putra', created_at: now },
    { id: 4, kode_rak: 'Rak B2', keterangan: 'Pakaian & perlengkapan asrama putri', created_at: now },
    { id: 5, kode_rak: 'Rak C1', keterangan: "Buku, Al-Qur'an & kitab pelajaran", created_at: now },
    { id: 6, kode_rak: 'Lemari Khusus', keterangan: 'Uang titipan & barang berharga / verifikasi ketat', created_at: now },
    { id: 7, kode_rak: 'Rak Karantina', keterangan: 'Paket ditahan sementara menunggu konfirmasi wali', created_at: now },
  ];

  const santri: SantriRecord[] = [
    {
      id: 1,
      nis: 'UA-2026-001',
      nama_lengkap: 'Aisyah Putri Ramadhani',
      kamar_asrama: 'Asrama Putri 2',
      nama_wali: 'Bpk. Budi Santoso',
      no_wa_wali: '6281234567804',
      wali_user_id: 4,
      created_at: now,
    },
    {
      id: 2,
      nis: 'UA-2026-002',
      nama_lengkap: 'Muhammad Rizky Pratama',
      kamar_asrama: 'Asrama Putra 1',
      nama_wali: 'Ibu Siti Aminah',
      no_wa_wali: '6281298765401',
      wali_user_id: null,
      created_at: now,
    },
    {
      id: 3,
      nis: 'UA-2026-003',
      nama_lengkap: 'Nabila Azzahra',
      kamar_asrama: 'Kelas Tahfidz',
      nama_wali: 'Bpk. Hendri Wijaya',
      no_wa_wali: '6281387654302',
      wali_user_id: null,
      created_at: now,
    },
    {
      id: 4,
      nis: 'UA-2026-004',
      nama_lengkap: 'Fajar Sidik Maulana',
      kamar_asrama: 'Asrama Putra 2',
      nama_wali: 'Ibu Ratna Sari',
      no_wa_wali: '6281576543203',
      wali_user_id: null,
      created_at: now,
    },
    {
      id: 5,
      nis: 'UA-2026-005',
      nama_lengkap: 'Siti Khadijah',
      kamar_asrama: 'Asrama Putri 1',
      nama_wali: 'Bpk. Yusuf Rahman',
      no_wa_wali: '6281665432104',
      wali_user_id: null,
      created_at: now,
    },
    {
      id: 6,
      nis: 'UA-2026-006',
      nama_lengkap: 'Zaidan Al-Farizi',
      kamar_asrama: 'Kelas Tahfidz',
      nama_wali: 'Bpk. Budi Santoso',
      no_wa_wali: '6281234567804',
      wali_user_id: 4,
      created_at: now,
    },
  ];

  const paket_logistik: PaketRecord[] = [
    {
      id: 1,
      kode_paket: 'PKT-2026-0001',
      santri_id: 1,
      petugas_terima_id: 2,
      ekspedisi: 'JNE',
      no_resi: 'JNE8829103847',
      nama_pengirim: 'Ibu Dewi (Wali Aisyah)',
      jenis_barang: 'makanan_kering',
      lokasi_rak: 'Rak A1',
      status_paket: 'siap_diambil',
      catatan_pemeriksaan: 'Isi biskuit, kurma, dan susu kotak kemasan rapat. Aman sesuai aturan.',
      tanda_tangan_penerima: null,
      nama_penerima: null,
      tanggal_tiba: isoHoursAgo(26),
      tanggal_diambil: null,
      created_at: isoHoursAgo(26),
    },
    {
      id: 2,
      kode_paket: 'PKT-2026-0002',
      santri_id: 2,
      petugas_terima_id: 2,
      ekspedisi: 'J&T Express',
      no_resi: 'JP4491028374',
      nama_pengirim: 'Toko Busana Muslim Cileungsi',
      jenis_barang: 'pakaian',
      lokasi_rak: 'Rak B1',
      status_paket: 'sudah_diambil',
      catatan_pemeriksaan: '2 setel baju koko & sarung. Telah diperiksa rapi.',
      tanda_tangan_penerima: null,
      nama_penerima: 'Muhammad Rizky Pratama',
      tanggal_tiba: isoHoursAgo(74),
      tanggal_diambil: isoHoursAgo(48),
      created_at: isoHoursAgo(74),
    },
    {
      id: 3,
      kode_paket: 'PKT-2026-0003',
      santri_id: 3,
      petugas_terima_id: 2,
      ekspedisi: 'SiCepat',
      no_resi: '002938475610',
      nama_pengirim: "Pustaka Imam Syafi'i",
      jenis_barang: 'buku_kitab',
      lokasi_rak: 'Rak C1',
      status_paket: 'siap_diambil',
      catatan_pemeriksaan: "Mushaf Al-Qur'an Tikrar & Kitab Riyadush Shalihin. Siap diambil di pos.",
      tanda_tangan_penerima: null,
      nama_penerima: null,
      tanggal_tiba: isoHoursAgo(102), // > 3 hari
      tanggal_diambil: null,
      created_at: isoHoursAgo(102),
    },
    {
      id: 4,
      kode_paket: 'PKT-2026-0004',
      santri_id: 4,
      petugas_terima_id: 2,
      ekspedisi: 'Shopee Xpress',
      no_resi: 'SPXID0492817263',
      nama_pengirim: 'Keluarga Maulana',
      jenis_barang: 'lainnya',
      lokasi_rak: 'Rak Karantina',
      status_paket: 'ditahan',
      catatan_pemeriksaan: 'Terdeteksi 1 unit ponsel android di dalam kardus. Ditahan sementara menunggu konfirmasi wali.',
      tanda_tangan_penerima: null,
      nama_penerima: null,
      tanggal_tiba: isoHoursAgo(52),
      tanggal_diambil: null,
      created_at: isoHoursAgo(52),
    },
    {
      id: 5,
      kode_paket: 'PKT-2026-0005',
      santri_id: 5,
      petugas_terima_id: 2,
      ekspedisi: 'Titipan Orang Tua',
      no_resi: '-',
      nama_pengirim: 'Bpk. Yusuf Rahman',
      jenis_barang: 'uang_titipan',
      lokasi_rak: 'Lemari Khusus',
      status_paket: 'siap_diambil',
      catatan_pemeriksaan: 'Amplop tertutup berisi uang saku bulanan Rp300.000. Disimpan di lemari berkunci.',
      tanda_tangan_penerima: null,
      nama_penerima: null,
      tanggal_tiba: isoHoursAgo(124), // > 3 hari
      tanggal_diambil: null,
      created_at: isoHoursAgo(124),
    },
    {
      id: 6,
      kode_paket: 'PKT-2026-0006',
      santri_id: 6,
      petugas_terima_id: 2,
      ekspedisi: 'JNE',
      no_resi: 'JNE7718293041',
      nama_pengirim: 'Bpk. Budi Santoso',
      jenis_barang: 'buku_kitab',
      lokasi_rak: 'Rak C1',
      status_paket: 'tiba',
      catatan_pemeriksaan: 'Baru diterima kurir pagi ini. Menunggu giliran pemeriksaan isi.',
      tanda_tangan_penerima: null,
      nama_penerima: null,
      tanggal_tiba: isoHoursAgo(3),
      tanggal_diambil: null,
      created_at: isoHoursAgo(3),
    },
    {
      id: 7,
      kode_paket: 'PKT-2026-0007',
      santri_id: 1,
      petugas_terima_id: 2,
      ekspedisi: 'AnterAja',
      no_resi: '1000293847561',
      nama_pengirim: 'Toko Sabun Al-Amin',
      jenis_barang: 'perlengkapan_mandi',
      lokasi_rak: 'Rak B2',
      status_paket: 'sudah_diambil',
      catatan_pemeriksaan: 'Sabun, sampo, pasta gigi, dan handuk kecil. Lengkap dan aman.',
      tanda_tangan_penerima: null,
      nama_penerima: 'Aisyah Putri Ramadhani',
      tanggal_tiba: isoHoursAgo(144),
      tanggal_diambil: isoHoursAgo(120),
      created_at: isoHoursAgo(144),
    },
    {
      id: 8,
      kode_paket: 'PKT-2026-0008',
      santri_id: 2,
      petugas_terima_id: 2,
      ekspedisi: 'Titipan Orang Tua',
      no_resi: '-',
      nama_pengirim: 'Ibu Siti Aminah',
      jenis_barang: 'makanan_kering',
      lokasi_rak: 'Rak A2',
      status_paket: 'tiba',
      catatan_pemeriksaan: 'Kue kering kaleng & abon sapi buatan rumah. Perlu pengecekan tanggal kedaluwarsa.',
      tanda_tangan_penerima: null,
      nama_penerima: null,
      tanggal_tiba: isoHoursAgo(5),
      tanggal_diambil: null,
      created_at: isoHoursAgo(5),
    },
    {
      id: 9,
      kode_paket: 'PKT-2026-0009',
      santri_id: 3,
      petugas_terima_id: 2,
      ekspedisi: 'J&T Express',
      no_resi: 'JP9918273645',
      nama_pengirim: 'Ibu Diah Puspita',
      jenis_barang: 'pakaian',
      lokasi_rak: 'Rak B2',
      status_paket: 'siap_diambil',
      catatan_pemeriksaan: 'Gamis seragam & jilbab hitam 3 pcs. Sudah dicek dan diletakkan di Rak B2.',
      tanda_tangan_penerima: null,
      nama_penerima: null,
      tanggal_tiba: isoHoursAgo(96), // > 3 hari
      tanggal_diambil: null,
      created_at: isoHoursAgo(96),
    },
    {
      id: 10,
      kode_paket: 'PKT-2026-0010',
      santri_id: 6,
      petugas_terima_id: 2,
      ekspedisi: 'SiCepat',
      no_resi: '008811223344',
      nama_pengirim: 'Paman Zaidan',
      jenis_barang: 'makanan_kering',
      lokasi_rak: 'Rak Karantina',
      status_paket: 'ditahan',
      catatan_pemeriksaan: 'Ditemukan makanan basah mudah basi tanpa kemasan vakum. Mohon segera dikomunikasikan ke wali.',
      tanda_tangan_penerima: null,
      nama_penerima: null,
      tanggal_tiba: isoHoursAgo(22),
      tanggal_diambil: null,
      created_at: isoHoursAgo(22),
    },
  ];

  const log_aktivitas_paket: LogRecord[] = [];
  let logId = 1;
  for (const p of paket_logistik) {
    log_aktivitas_paket.push({
      id: logId++,
      paket_id: p.id,
      status_lama: null,
      status_baru: 'tiba',
      catatan: 'Paket diterima di Pos Keamanan Pesantren Ulul Albab.',
      diubah_oleh: p.petugas_terima_id,
      waktu_ubah: p.tanggal_tiba,
    });
    if (p.status_paket === 'siap_diambil' || p.status_paket === 'ditahan' || p.status_paket === 'sudah_diambil') {
      const checkTime = new Date(new Date(p.tanggal_tiba).getTime() + 45 * 60_000).toISOString();
      log_aktivitas_paket.push({
        id: logId++,
        paket_id: p.id,
        status_lama: 'tiba',
        status_baru: p.status_paket === 'sudah_diambil' ? 'siap_diambil' : p.status_paket,
        catatan: p.catatan_pemeriksaan,
        diubah_oleh: p.petugas_terima_id,
        waktu_ubah: checkTime,
      });
    }
    if (p.status_paket === 'sudah_diambil' && p.tanggal_diambil) {
      log_aktivitas_paket.push({
        id: logId++,
        paket_id: p.id,
        status_lama: 'siap_diambil',
        status_baru: 'sudah_diambil',
        catatan: `Paket diserahterimakan kepada ${p.nama_penerima || 'santri'}.`,
        diubah_oleh: p.petugas_terima_id,
        waktu_ubah: p.tanggal_diambil,
      });
    }
  }

  return {
    users,
    santri,
    lokasi_rak,
    paket_logistik,
    log_aktivitas_paket,
    sequences: {
      users: users.length + 1,
      santri: santri.length + 1,
      lokasi_rak: lokasi_rak.length + 1,
      paket_logistik: paket_logistik.length + 1,
      log_aktivitas_paket: logId,
    },
  };
}

function ensureStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createInitialStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    return JSON.parse(raw) as StoreData;
  } catch {
    const fallback = createInitialStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), 'utf-8');
    return fallback;
  }
}

let store: StoreData = ensureStore();

function saveStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
}

// -----------------------------------------------------------------------------
// In-Memory Session Store (Bearer tokens only — never in localStorage)
// -----------------------------------------------------------------------------
const sessions = new Map<string, SessionEntry>();

function issueSession(user: UserRecord): string {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(token, {
    userId: user.id,
    role: user.role,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

function getAuthenticatedUser(req: express.Request): UserRecord | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  const user = store.users.find((u) => u.id === session.userId);
  return user ?? null;
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  roles?: Role[]
): UserRecord | null {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' });
    return null;
  }
  if (roles && !roles.includes(user.role)) {
    res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk tindakan ini.' });
    return null;
  }
  return user;
}

function getAllowedSantriIds(user: UserRecord): Set<number> | null {
  if (user.role !== 'ortu') return null;
  return new Set(
    store.santri.filter((s) => s.wali_user_id === user.id).map((s) => s.id)
  );
}

function hydratePaket(p: PaketRecord) {
  const santri = store.santri.find((s) => s.id === p.santri_id);
  const petugas = store.users.find((u) => u.id === p.petugas_terima_id);
  return {
    ...p,
    nis: santri?.nis ?? '-',
    santri_nama: santri?.nama_lengkap ?? 'Santri Tidak Ditemukan',
    kamar_asrama: santri?.kamar_asrama ?? '-',
    nama_wali: santri?.nama_wali ?? '-',
    no_wa_wali: santri?.no_wa_wali ?? '',
    petugas_nama: petugas?.nama_lengkap ?? 'Petugas Pos',
  };
}

function nextKodePaket(): string {
  const year = new Date().getFullYear();
  const maxExisting = store.paket_logistik.reduce((max, p) => {
    const match = p.kode_paket.match(/(\d+)$/);
    const num = match ? Number(match[1]) : 0;
    return Math.max(max, num);
  }, 0);
  const seq = String(maxExisting + 1).padStart(4, '0');
  return `PKT-${year}-${seq}`;
}

// -----------------------------------------------------------------------------
// Express Application
// -----------------------------------------------------------------------------
async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1.2mb' }));

  // Public runtime info (no secrets)
  app.get('/api/meta', (_req, res) => {
    res.json({
      allowDemoLogin: ALLOW_DEMO_LOGIN,
      storageMode: process.env.DATABASE_URL ? 'neon' : 'local',
    });
  });

  // ---------------------------------------------------------------------------
  // AUTH ROUTES
  // ---------------------------------------------------------------------------
  app.post('/api/auth/login', (req, res) => {
    const username = sanitizeText(req.body?.username, 60).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !password) {
      res.status(400).json({ error: 'Username dan kata sandi wajib diisi.' });
      return;
    }
    const user = store.users.find((u) => u.username.toLowerCase() === username);
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Username atau kata sandi tidak sesuai.' });
      return;
    }
    const token = issueSession(user);
    res.json({ token, user: publicUser(user) });
  });

  // Convenient role preview login (disabled in production or when ALLOW_DEMO_LOGIN=false)
  app.post('/api/auth/demo-session', (req, res) => {
    if (!ALLOW_DEMO_LOGIN) {
      res.status(403).json({ error: 'Akses demo dinonaktifkan pada lingkungan produksi.' });
      return;
    }
    const role = sanitizeText(req.body?.role, 20) as Role;
    if (!['admin', 'petugas', 'kepsek', 'ortu'].includes(role)) {
      res.status(400).json({ error: 'Peran demo tidak valid.' });
      return;
    }
    const user = store.users.find((u) => u.role === role);
    if (!user) {
      res.status(404).json({ error: 'Akun demo tidak ditemukan.' });
      return;
    }
    const token = issueSession(user);
    res.json({ token, user: publicUser(user) });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    res.json({ user: publicUser(user) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      sessions.delete(authHeader.slice('Bearer '.length).trim());
    }
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // SANTRI ROUTES
  // ---------------------------------------------------------------------------
  app.get('/api/santri', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const allowed = getAllowedSantriIds(user);
    const list = store.santri
      .filter((s) => (allowed ? allowed.has(s.id) : true))
      .sort((a, b) => a.nama_lengkap.localeCompare(b.nama_lengkap));
    res.json({ data: list });
  });

  app.post('/api/santri', (req, res) => {
    const user = requireAuth(req, res, ['admin']);
    if (!user) return;
    const nis = sanitizeText(req.body?.nis, 30);
    const nama_lengkap = sanitizeText(req.body?.nama_lengkap, 120);
    const kamar_asrama = sanitizeText(req.body?.kamar_asrama, 80);
    const nama_wali = sanitizeText(req.body?.nama_wali, 120);
    const no_wa_wali = sanitizePhone(req.body?.no_wa_wali);

    if (!nis || !nama_lengkap || !kamar_asrama || !nama_wali || !no_wa_wali) {
      res.status(400).json({ error: 'Seluruh field santri dan nomor WhatsApp wali wajib diisi.' });
      return;
    }
    if (store.santri.some((s) => s.nis.toLowerCase() === nis.toLowerCase())) {
      res.status(409).json({ error: `NIS ${nis} sudah terdaftar.` });
      return;
    }

    const record: SantriRecord = {
      id: store.sequences.santri++,
      nis,
      nama_lengkap,
      kamar_asrama,
      nama_wali,
      no_wa_wali,
      wali_user_id: null,
      created_at: new Date().toISOString(),
    };
    store.santri.push(record);
    saveStore();
    res.status(201).json({ data: record });
  });

  app.put('/api/santri/:id', (req, res) => {
    const user = requireAuth(req, res, ['admin']);
    if (!user) return;
    const id = Number(req.params.id);
    const target = store.santri.find((s) => s.id === id);
    if (!target) {
      res.status(404).json({ error: 'Data santri tidak ditemukan.' });
      return;
    }
    const nis = sanitizeText(req.body?.nis, 30) || target.nis;
    const nama_lengkap = sanitizeText(req.body?.nama_lengkap, 120) || target.nama_lengkap;
    const kamar_asrama = sanitizeText(req.body?.kamar_asrama, 80) || target.kamar_asrama;
    const nama_wali = sanitizeText(req.body?.nama_wali, 120) || target.nama_wali;
    const no_wa_wali = req.body?.no_wa_wali
      ? sanitizePhone(req.body.no_wa_wali)
      : target.no_wa_wali;

    if (store.santri.some((s) => s.id !== id && s.nis.toLowerCase() === nis.toLowerCase())) {
      res.status(409).json({ error: `NIS ${nis} sudah digunakan santri lain.` });
      return;
    }

    target.nis = nis;
    target.nama_lengkap = nama_lengkap;
    target.kamar_asrama = kamar_asrama;
    target.nama_wali = nama_wali;
    target.no_wa_wali = no_wa_wali;
    saveStore();
    res.json({ data: target });
  });

  app.delete('/api/santri/:id', (req, res) => {
    const user = requireAuth(req, res, ['admin']);
    if (!user) return;
    const id = Number(req.params.id);
    const idx = store.santri.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Data santri tidak ditemukan.' });
      return;
    }
    const hasPaket = store.paket_logistik.some((p) => p.santri_id === id);
    if (hasPaket) {
      res.status(409).json({
        error: 'Santri ini masih memiliki riwayat paket. Hapus paket terkait terlebih dahulu.',
      });
      return;
    }
    store.santri.splice(idx, 1);
    saveStore();
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // LOKASI RAK ROUTES
  // ---------------------------------------------------------------------------
  app.get('/api/rak', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    res.json({ data: store.lokasi_rak });
  });

  app.post('/api/rak', (req, res) => {
    const user = requireAuth(req, res, ['admin']);
    if (!user) return;
    const kode_rak = sanitizeText(req.body?.kode_rak, 40);
    const keterangan = sanitizeText(req.body?.keterangan, 150);
    if (!kode_rak) {
      res.status(400).json({ error: 'Kode lokasi rak wajib diisi.' });
      return;
    }
    if (store.lokasi_rak.some((r) => r.kode_rak.toLowerCase() === kode_rak.toLowerCase())) {
      res.status(409).json({ error: `Lokasi rak "${kode_rak}" sudah tersedia.` });
      return;
    }
    const rak: RakRecord = {
      id: store.sequences.lokasi_rak++,
      kode_rak,
      keterangan,
      created_at: new Date().toISOString(),
    };
    store.lokasi_rak.push(rak);
    saveStore();
    res.status(201).json({ data: rak });
  });

  app.delete('/api/rak/:id', (req, res) => {
    const user = requireAuth(req, res, ['admin']);
    if (!user) return;
    const id = Number(req.params.id);
    const idx = store.lokasi_rak.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Lokasi rak tidak ditemukan.' });
      return;
    }
    store.lokasi_rak.splice(idx, 1);
    saveStore();
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // PAKET LOGISTIK ROUTES
  // ---------------------------------------------------------------------------
  app.get('/api/paket', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;

    const allowedSantri = getAllowedSantriIds(user);
    const santriIdParam = req.query.santri_id ? Number(req.query.santri_id) : null;
    const statusParam = sanitizeText(req.query.status, 30);
    const ekspedisiParam = sanitizeText(req.query.ekspedisi, 60);
    const rakParam = sanitizeText(req.query.rak, 40);
    const qParam = sanitizeText(req.query.q, 100).toLowerCase();

    const rows = store.paket_logistik
      .filter((p) => (allowedSantri ? allowedSantri.has(p.santri_id) : true))
      .filter((p) => (santriIdParam ? p.santri_id === santriIdParam : true))
      .filter((p) => (statusParam && statusParam !== 'all' ? p.status_paket === statusParam : true))
      .filter((p) =>
        ekspedisiParam && ekspedisiParam !== 'all'
          ? p.ekspedisi.toLowerCase() === ekspedisiParam.toLowerCase()
          : true
      )
      .filter((p) =>
        rakParam && rakParam !== 'all'
          ? p.lokasi_rak.toLowerCase() === rakParam.toLowerCase()
          : true
      )
      .map(hydratePaket)
      .filter((p) => {
        if (!qParam) return true;
        return (
          p.kode_paket.toLowerCase().includes(qParam) ||
          p.no_resi.toLowerCase().includes(qParam) ||
          p.santri_nama.toLowerCase().includes(qParam) ||
          p.nama_pengirim.toLowerCase().includes(qParam) ||
          p.lokasi_rak.toLowerCase().includes(qParam) ||
          p.ekspedisi.toLowerCase().includes(qParam)
        );
      })
      .sort((a, b) => new Date(b.tanggal_tiba).getTime() - new Date(a.tanggal_tiba).getTime());

    res.json({ data: rows });
  });

  app.get('/api/paket/:id/logs', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const id = Number(req.params.id);
    const paket = store.paket_logistik.find((p) => p.id === id);
    if (!paket) {
      res.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    const allowed = getAllowedSantriIds(user);
    if (allowed && !allowed.has(paket.santri_id)) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke log paket ini.' });
      return;
    }
    const logs = store.log_aktivitas_paket
      .filter((l) => l.paket_id === id)
      .sort((a, b) => new Date(b.waktu_ubah).getTime() - new Date(a.waktu_ubah).getTime())
      .map((l) => ({
        ...l,
        oleh_nama: store.users.find((u) => u.id === l.diubah_oleh)?.nama_lengkap ?? 'Sistem',
      }));
    res.json({ data: logs });
  });

  app.post('/api/paket', (req, res) => {
    const user = requireAuth(req, res, ['admin', 'petugas']);
    if (!user) return;

    const santri_id = Number(req.body?.santri_id);
    const ekspedisi = sanitizeText(req.body?.ekspedisi, 60);
    const no_resi = sanitizeText(req.body?.no_resi, 80) || '-';
    const nama_pengirim = sanitizeText(req.body?.nama_pengirim, 120);
    const jenis_barang = sanitizeText(req.body?.jenis_barang, 30);
    const lokasi_rak = sanitizeText(req.body?.lokasi_rak, 40);
    const status_awal = sanitizeText(req.body?.status_paket || 'tiba', 20);
    const catatan_pemeriksaan = sanitizeText(req.body?.catatan_pemeriksaan, 600);

    if (!store.santri.some((s) => s.id === santri_id)) {
      res.status(400).json({ error: 'Santri penerima tidak valid.' });
      return;
    }
    if (!ekspedisi || !nama_pengirim || !lokasi_rak) {
      res.status(400).json({ error: 'Ekspedisi, pengirim, dan lokasi rak wajib diisi.' });
      return;
    }
    if (!isValidJenis(jenis_barang)) {
      res.status(400).json({ error: 'Jenis barang tidak valid.' });
      return;
    }
    if (!['tiba', 'siap_diambil', 'ditahan'].includes(status_awal)) {
      res.status(400).json({ error: 'Status awal paket tidak valid.' });
      return;
    }

    const now = new Date().toISOString();
    const record: PaketRecord = {
      id: store.sequences.paket_logistik++,
      kode_paket: nextKodePaket(),
      santri_id,
      petugas_terima_id: user.id,
      ekspedisi,
      no_resi,
      nama_pengirim,
      jenis_barang,
      lokasi_rak,
      status_paket: status_awal as StatusPaket,
      catatan_pemeriksaan,
      tanda_tangan_penerima: null,
      nama_penerima: null,
      tanggal_tiba: now,
      tanggal_diambil: null,
      created_at: now,
    };

    store.paket_logistik.push(record);
    store.log_aktivitas_paket.push({
      id: store.sequences.log_aktivitas_paket++,
      paket_id: record.id,
      status_lama: null,
      status_baru: record.status_paket,
      catatan: catatan_pemeriksaan || 'Paket baru dicatat di Pos Keamanan.',
      diubah_oleh: user.id,
      waktu_ubah: now,
    });
    saveStore();
    res.status(201).json({ data: hydratePaket(record) });
  });

  app.patch('/api/paket/:id/status', (req, res) => {
    const user = requireAuth(req, res, ['admin', 'petugas']);
    if (!user) return;
    const id = Number(req.params.id);
    const paket = store.paket_logistik.find((p) => p.id === id);
    if (!paket) {
      res.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    const status_baru = sanitizeText(req.body?.status_paket, 20);
    if (!isValidStatus(status_baru)) {
      res.status(400).json({ error: 'Status paket tidak valid.' });
      return;
    }
    const lokasi_rak = sanitizeText(req.body?.lokasi_rak, 40);
    const catatan = sanitizeText(req.body?.catatan_pemeriksaan, 600);

    const status_lama = paket.status_paket;
    paket.status_paket = status_baru;
    if (lokasi_rak) paket.lokasi_rak = lokasi_rak;
    if (catatan !== undefined) paket.catatan_pemeriksaan = catatan;
    if (status_baru === 'sudah_diambil' && !paket.tanggal_diambil) {
      paket.tanggal_diambil = new Date().toISOString();
    }

    store.log_aktivitas_paket.push({
      id: store.sequences.log_aktivitas_paket++,
      paket_id: paket.id,
      status_lama,
      status_baru,
      catatan: catatan || `Status diubah ke ${status_baru.replace('_', ' ')}.`,
      diubah_oleh: user.id,
      waktu_ubah: new Date().toISOString(),
    });
    saveStore();
    res.json({ data: hydratePaket(paket) });
  });

  app.patch('/api/paket/:id/serah-terima', (req, res) => {
    const user = requireAuth(req, res, ['admin', 'petugas']);
    if (!user) return;
    const id = Number(req.params.id);
    const paket = store.paket_logistik.find((p) => p.id === id);
    if (!paket) {
      res.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    const tanda_tangan = req.body?.tanda_tangan_penerima;
    const nama_penerima = sanitizeText(req.body?.nama_penerima, 120);
    const catatan = sanitizeText(req.body?.catatan, 400);

    if (!isValidPngDataUrl(tanda_tangan)) {
      res.status(400).json({ error: 'Tanda tangan digital PNG wajib dibubuhkan terlebih dahulu.' });
      return;
    }
    if (!nama_penerima) {
      res.status(400).json({ error: 'Nama penerima wajib diisi.' });
      return;
    }

    const status_lama = paket.status_paket;
    const now = new Date().toISOString();
    paket.tanda_tangan_penerima = tanda_tangan;
    paket.nama_penerima = nama_penerima;
    paket.status_paket = 'sudah_diambil';
    paket.tanggal_diambil = now;
    if (catatan) {
      paket.catatan_pemeriksaan = paket.catatan_pemeriksaan
        ? `${paket.catatan_pemeriksaan} | Serah terima: ${catatan}`
        : catatan;
    }

    store.log_aktivitas_paket.push({
      id: store.sequences.log_aktivitas_paket++,
      paket_id: paket.id,
      status_lama,
      status_baru: 'sudah_diambil',
      catatan: catatan || `Paket diterima langsung oleh ${nama_penerima} dengan tanda tangan digital.`,
      diubah_oleh: user.id,
      waktu_ubah: now,
    });
    saveStore();
    res.json({ data: hydratePaket(paket) });
  });

  app.delete('/api/paket/:id', (req, res) => {
    const user = requireAuth(req, res, ['admin']);
    if (!user) return;
    const id = Number(req.params.id);
    const idx = store.paket_logistik.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    store.paket_logistik.splice(idx, 1);
    store.log_aktivitas_paket = store.log_aktivitas_paket.filter((l) => l.paket_id !== id);
    saveStore();
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // STATS & CSV EXPORT
  // ---------------------------------------------------------------------------
  app.get('/api/stats', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const allowed = getAllowedSantriIds(user);
    const scoped = store.paket_logistik.filter((p) =>
      allowed ? allowed.has(p.santri_id) : true
    );

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;

    const byEkspedisiMap = new Map<string, number>();
    const byJenisMap = new Map<string, number>();
    const byRakMap = new Map<string, number>();

    let tiba = 0;
    let siap_diambil = 0;
    let sudah_diambil = 0;
    let ditahan = 0;
    let bulan_ini = 0;
    let belum_diambil_3_hari = 0;

    for (const p of scoped) {
      if (p.status_paket === 'tiba') tiba++;
      if (p.status_paket === 'siap_diambil') siap_diambil++;
      if (p.status_paket === 'sudah_diambil') sudah_diambil++;
      if (p.status_paket === 'ditahan') ditahan++;

      const arrivedAt = new Date(p.tanggal_tiba).getTime();
      if (arrivedAt >= startOfMonth) bulan_ini++;
      if (
        (p.status_paket === 'tiba' || p.status_paket === 'siap_diambil') &&
        now.getTime() - arrivedAt > threeDaysMs
      ) {
        belum_diambil_3_hari++;
      }

      byEkspedisiMap.set(p.ekspedisi, (byEkspedisiMap.get(p.ekspedisi) ?? 0) + 1);
      byJenisMap.set(p.jenis_barang, (byJenisMap.get(p.jenis_barang) ?? 0) + 1);
      if (p.status_paket !== 'sudah_diambil') {
        byRakMap.set(p.lokasi_rak, (byRakMap.get(p.lokasi_rak) ?? 0) + 1);
      }
    }

    const toSortedArray = (m: Map<string, number>) =>
      Array.from(m.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);

    res.json({
      total: scoped.length,
      tiba,
      siap_diambil,
      sudah_diambil,
      ditahan,
      bulan_ini,
      belum_diambil_3_hari,
      total_santri: allowed ? allowed.size : store.santri.length,
      by_ekspedisi: toSortedArray(byEkspedisiMap),
      by_jenis_barang: toSortedArray(byJenisMap),
      by_rak: toSortedArray(byRakMap),
    });
  });

  app.get('/api/export/csv', (req, res) => {
    const user = requireAuth(req, res, ['admin']);
    if (!user) return;
    const headers = [
      'Kode Paket',
      'Tanggal Tiba',
      'NIS',
      'Nama Santri',
      'Kamar Asrama',
      'Ekspedisi',
      'No Resi',
      'Pengirim',
      'Jenis Barang',
      'Lokasi Rak',
      'Status',
      'Catatan Pemeriksaan',
      'Nama Penerima',
      'Tanggal Diambil',
    ];
    const rows = store.paket_logistik
      .map(hydratePaket)
      .sort((a, b) => new Date(b.tanggal_tiba).getTime() - new Date(a.tanggal_tiba).getTime())
      .map((p) =>
        [
          p.kode_paket,
          p.tanggal_tiba,
          p.nis,
          p.santri_nama,
          p.kamar_asrama,
          p.ekspedisi,
          p.no_resi,
          p.nama_pengirim,
          p.jenis_barang,
          p.lokasi_rak,
          p.status_paket,
          p.catatan_pemeriksaan,
          p.nama_penerima ?? '',
          p.tanggal_diambil ?? '',
        ]
          .map(csvCell)
          .join(',')
      );

    const csv = '\uFEFF' + [headers.map(csvCell).join(','), ...rows].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="laporan-paket-ulul-albab-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.send(csv);
  });

  // ---------------------------------------------------------------------------
  // Frontend Serving (Vite Dev Middleware in dev, static dist/ in production)
  // ---------------------------------------------------------------------------
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Logistik Ulul Albab berjalan di http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
