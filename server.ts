import express from 'express';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import {
  NeonRepository,
  type JenisBarang,
  type Role,
  type StatusPaket,
  type UserRow,
} from './lib/neonAdapter.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const ALLOW_DEMO_LOGIN = !IS_PROD && process.env.ALLOW_DEMO_LOGIN !== 'false';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const DATABASE_URL = process.env.DATABASE_URL?.trim() || '';
const neonRepo = DATABASE_URL ? new NeonRepository(DATABASE_URL) : null;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

// -----------------------------------------------------------------------------
// Types for Local Fallback Store (used ONLY if DATABASE_URL is absent)
// -----------------------------------------------------------------------------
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
  users: UserRow[];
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
// Security Helpers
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

function publicUser(user: UserRow) {
  return {
    id: user.id,
    username: user.username,
    nama_lengkap: user.nama_lengkap,
    role: user.role,
    no_wa: user.no_wa ?? '',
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

function handleServerError(res: express.Response, context: string, err: unknown) {
  console.error(`[${context}]`, err instanceof Error ? err.message : 'Unknown error');
  const pgCode = (err as { code?: string })?.code;
  if (pgCode === '23505') {
    res.status(409).json({ error: 'Data dengan kode/NIS tersebut sudah terdaftar.' });
    return;
  }
  if (pgCode === '23503') {
    res.status(409).json({ error: 'Data masih terhubung dengan catatan lain.' });
    return;
  }
  res.status(500).json({ error: 'Terjadi kendala pada server database. Silakan coba lagi.' });
}

// -----------------------------------------------------------------------------
// Local Fallback Store (only loaded if DATABASE_URL is empty)
// -----------------------------------------------------------------------------
function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600_000).toISOString();
}

function createInitialStore(): StoreData {
  const now = new Date().toISOString();
  const bootstrapSecret =
    process.env.DEMO_USER_PASSWORD || crypto.randomBytes(18).toString('base64url');

  const users: UserRow[] = [
    { id: 1, username: 'admin', password_hash: hashPassword(process.env.ADMIN_PASSWORD || bootstrapSecret), nama_lengkap: 'Ust. Ahmad Fauzan', role: 'admin', no_wa: '6281234567801', created_at: now },
    { id: 2, username: 'petugas', password_hash: hashPassword(process.env.PETUGAS_PASSWORD || bootstrapSecret), nama_lengkap: 'Hendra Kurniawan', role: 'petugas', no_wa: '6281234567802', created_at: now },
    { id: 3, username: 'kepsek', password_hash: hashPassword(process.env.KEPSEK_PASSWORD || bootstrapSecret), nama_lengkap: 'KH. Dr. M. Hidayatullah', role: 'kepsek', no_wa: '6281234567803', created_at: now },
    { id: 4, username: 'ortu', password_hash: hashPassword(process.env.ORTU_PASSWORD || bootstrapSecret), nama_lengkap: 'Bpk. Budi Santoso', role: 'ortu', no_wa: '6281234567804', created_at: now },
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
    { id: 1, nis: 'UA-2026-001', nama_lengkap: 'Aisyah Putri Ramadhani', kamar_asrama: 'Asrama Putri 2', nama_wali: 'Bpk. Budi Santoso', no_wa_wali: '6281234567804', wali_user_id: 4, created_at: now },
    { id: 2, nis: 'UA-2026-002', nama_lengkap: 'Muhammad Rizky Pratama', kamar_asrama: 'Asrama Putra 1', nama_wali: 'Ibu Siti Aminah', no_wa_wali: '6281298765401', wali_user_id: null, created_at: now },
    { id: 3, nis: 'UA-2026-003', nama_lengkap: 'Nabila Azzahra', kamar_asrama: 'Kelas Tahfidz', nama_wali: 'Bpk. Hendri Wijaya', no_wa_wali: '6281387654302', wali_user_id: null, created_at: now },
    { id: 4, nis: 'UA-2026-004', nama_lengkap: 'Fajar Sidik Maulana', kamar_asrama: 'Asrama Putra 2', nama_wali: 'Ibu Ratna Sari', no_wa_wali: '6281576543203', wali_user_id: null, created_at: now },
    { id: 5, nis: 'UA-2026-005', nama_lengkap: 'Siti Khadijah', kamar_asrama: 'Asrama Putri 1', nama_wali: 'Bpk. Yusuf Rahman', no_wa_wali: '6281665432104', wali_user_id: null, created_at: now },
    { id: 6, nis: 'UA-2026-006', nama_lengkap: 'Zaidan Al-Farizi', kamar_asrama: 'Kelas Tahfidz', nama_wali: 'Bpk. Budi Santoso', no_wa_wali: '6281234567804', wali_user_id: 4, created_at: now },
  ];

  const paket_logistik: PaketRecord[] = [
    { id: 1, kode_paket: 'PKT-2026-0001', santri_id: 1, petugas_terima_id: 2, ekspedisi: 'JNE', no_resi: 'JNE8829103847', nama_pengirim: 'Ibu Dewi (Wali Aisyah)', jenis_barang: 'makanan_kering', lokasi_rak: 'Rak A1', status_paket: 'siap_diambil', catatan_pemeriksaan: 'Isi biskuit, kurma, dan susu kotak kemasan rapat. Aman sesuai aturan.', tanda_tangan_penerima: null, nama_penerima: null, tanggal_tiba: isoHoursAgo(26), tanggal_diambil: null, created_at: isoHoursAgo(26) },
    { id: 2, kode_paket: 'PKT-2026-0002', santri_id: 2, petugas_terima_id: 2, ekspedisi: 'J&T Express', no_resi: 'JP4491028374', nama_pengirim: 'Toko Busana Muslim Cileungsi', jenis_barang: 'pakaian', lokasi_rak: 'Rak B1', status_paket: 'sudah_diambil', catatan_pemeriksaan: '2 setel baju koko & sarung. Telah diperiksa rapi.', tanda_tangan_penerima: null, nama_penerima: 'Muhammad Rizky Pratama', tanggal_tiba: isoHoursAgo(74), tanggal_diambil: isoHoursAgo(48), created_at: isoHoursAgo(74) },
  ];

  return {
    users,
    santri,
    lokasi_rak,
    paket_logistik,
    log_aktivitas_paket: [],
    sequences: { users: 5, santri: 7, lokasi_rak: 8, paket_logistik: 3, log_aktivitas_paket: 1 },
  };
}

let localStore: StoreData | null = null;
function getLocalStore(): StoreData {
  if (localStore) return localStore;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE_PATH)) {
    localStore = createInitialStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(localStore, null, 2), 'utf-8');
    return localStore;
  }
  try {
    localStore = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8')) as StoreData;
    return localStore;
  } catch {
    localStore = createInitialStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(localStore, null, 2), 'utf-8');
    return localStore;
  }
}

function saveLocalStore() {
  if (!localStore) return;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(localStore, null, 2), 'utf-8');
}

// -----------------------------------------------------------------------------
// Sessions (in-memory Bearer tokens)
// -----------------------------------------------------------------------------
const sessions = new Map<string, SessionEntry>();

function issueSession(user: UserRow): string {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(token, { userId: user.id, role: user.role, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

async function resolveUser(req: express.Request): Promise<UserRow | null> {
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
  if (neonRepo) {
    return neonRepo.findUserById(session.userId);
  }
  return getLocalStore().users.find((u) => u.id === session.userId) ?? null;
}

async function requireAuth(
  req: express.Request,
  res: express.Response,
  roles?: Role[]
): Promise<UserRow | null> {
  try {
    const user = await resolveUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' });
      return null;
    }
    if (roles && !roles.includes(user.role)) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk tindakan ini.' });
      return null;
    }
    return user;
  } catch (err) {
    handleServerError(res, 'auth', err);
    return null;
  }
}

function hydrateLocalPaket(s: StoreData, p: PaketRecord) {
  const santri = s.santri.find((x) => x.id === p.santri_id);
  const petugas = s.users.find((x) => x.id === p.petugas_terima_id);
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

// -----------------------------------------------------------------------------
// Server Start
// -----------------------------------------------------------------------------
async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1.2mb' }));

  app.get('/api/meta', (_req, res) => {
    res.json({
      allowDemoLogin: ALLOW_DEMO_LOGIN,
      storageMode: neonRepo ? 'neon' : 'local',
    });
  });

  // ---------------------------------------------------------------------------
  // AUTH
  // ---------------------------------------------------------------------------
  app.post('/api/auth/login', async (req, res) => {
    try {
      const username = sanitizeText(req.body?.username, 60).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!username || !password) {
        res.status(400).json({ error: 'Username dan kata sandi wajib diisi.' });
        return;
      }
      const user = neonRepo
        ? await neonRepo.findUserByUsername(username)
        : getLocalStore().users.find((u) => u.username.toLowerCase() === username) ?? null;

      if (!user || !verifyPassword(password, user.password_hash)) {
        res.status(401).json({ error: 'Username atau kata sandi tidak sesuai.' });
        return;
      }
      const token = issueSession(user);
      res.json({ token, user: publicUser(user) });
    } catch (err) {
      handleServerError(res, 'auth/login', err);
    }
  });

  app.post('/api/auth/demo-session', async (req, res) => {
    try {
      if (!ALLOW_DEMO_LOGIN) {
        res.status(403).json({ error: 'Akses demo dinonaktifkan pada lingkungan produksi.' });
        return;
      }
      const role = sanitizeText(req.body?.role, 20) as Role;
      if (!['admin', 'petugas', 'kepsek', 'ortu'].includes(role)) {
        res.status(400).json({ error: 'Peran demo tidak valid.' });
        return;
      }
      const user = neonRepo
        ? await neonRepo.findUserByRole(role)
        : getLocalStore().users.find((u) => u.role === role) ?? null;
      if (!user) {
        res.status(404).json({ error: 'Akun demo tidak ditemukan.' });
        return;
      }
      const token = issueSession(user);
      res.json({ token, user: publicUser(user) });
    } catch (err) {
      handleServerError(res, 'auth/demo-session', err);
    }
  });

  app.get('/api/auth/me', async (req, res) => {
    const user = await requireAuth(req, res);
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
  // SANTRI
  // ---------------------------------------------------------------------------
  app.get('/api/santri', async (req, res) => {
    const user = await requireAuth(req, res);
    if (!user) return;
    try {
      const waliScope = user.role === 'ortu' ? user.id : null;
      if (neonRepo) {
        const data = await neonRepo.listSantri(waliScope);
        res.json({ data });
        return;
      }
      const s = getLocalStore();
      const data = s.santri
        .filter((x) => (waliScope ? x.wali_user_id === waliScope : true))
        .sort((a, b) => a.nama_lengkap.localeCompare(b.nama_lengkap));
      res.json({ data });
    } catch (err) {
      handleServerError(res, 'santri/list', err);
    }
  });

  app.post('/api/santri', async (req, res) => {
    const user = await requireAuth(req, res, ['admin']);
    if (!user) return;
    try {
      const nis = sanitizeText(req.body?.nis, 30);
      const nama_lengkap = sanitizeText(req.body?.nama_lengkap, 120);
      const kamar_asrama = sanitizeText(req.body?.kamar_asrama, 80);
      const nama_wali = sanitizeText(req.body?.nama_wali, 120);
      const no_wa_wali = sanitizePhone(req.body?.no_wa_wali);
      if (!nis || !nama_lengkap || !kamar_asrama || !nama_wali || !no_wa_wali) {
        res.status(400).json({ error: 'Seluruh field santri dan nomor WhatsApp wali wajib diisi.' });
        return;
      }
      if (neonRepo) {
        const created = await neonRepo.createSantri({ nis, nama_lengkap, kamar_asrama, nama_wali, no_wa_wali });
        res.status(201).json({ data: created });
        return;
      }
      const s = getLocalStore();
      if (s.santri.some((x) => x.nis.toLowerCase() === nis.toLowerCase())) {
        res.status(409).json({ error: `NIS ${nis} sudah terdaftar.` });
        return;
      }
      const record: SantriRecord = {
        id: s.sequences.santri++,
        nis, nama_lengkap, kamar_asrama, nama_wali, no_wa_wali,
        wali_user_id: null,
        created_at: new Date().toISOString(),
      };
      s.santri.push(record);
      saveLocalStore();
      res.status(201).json({ data: record });
    } catch (err) {
      handleServerError(res, 'santri/create', err);
    }
  });

  app.put('/api/santri/:id', async (req, res) => {
    const user = await requireAuth(req, res, ['admin']);
    if (!user) return;
    try {
      const id = Number(req.params.id);
      if (neonRepo) {
        const target = await neonRepo.findSantriById(id);
        if (!target) {
          res.status(404).json({ error: 'Data santri tidak ditemukan.' });
          return;
        }
        const updated = await neonRepo.updateSantri(id, {
          nis: sanitizeText(req.body?.nis, 30) || target.nis,
          nama_lengkap: sanitizeText(req.body?.nama_lengkap, 120) || target.nama_lengkap,
          kamar_asrama: sanitizeText(req.body?.kamar_asrama, 80) || target.kamar_asrama,
          nama_wali: sanitizeText(req.body?.nama_wali, 120) || target.nama_wali,
          no_wa_wali: req.body?.no_wa_wali ? sanitizePhone(req.body.no_wa_wali) : target.no_wa_wali,
        });
        res.json({ data: updated });
        return;
      }
      const s = getLocalStore();
      const target = s.santri.find((x) => x.id === id);
      if (!target) {
        res.status(404).json({ error: 'Data santri tidak ditemukan.' });
        return;
      }
      target.nis = sanitizeText(req.body?.nis, 30) || target.nis;
      target.nama_lengkap = sanitizeText(req.body?.nama_lengkap, 120) || target.nama_lengkap;
      target.kamar_asrama = sanitizeText(req.body?.kamar_asrama, 80) || target.kamar_asrama;
      target.nama_wali = sanitizeText(req.body?.nama_wali, 120) || target.nama_wali;
      if (req.body?.no_wa_wali) target.no_wa_wali = sanitizePhone(req.body.no_wa_wali);
      saveLocalStore();
      res.json({ data: target });
    } catch (err) {
      handleServerError(res, 'santri/update', err);
    }
  });

  app.delete('/api/santri/:id', async (req, res) => {
    const user = await requireAuth(req, res, ['admin']);
    if (!user) return;
    try {
      const id = Number(req.params.id);
      if (neonRepo) {
        const result = await neonRepo.deleteSantri(id);
        if (result === 'not_found') {
          res.status(404).json({ error: 'Data santri tidak ditemukan.' });
          return;
        }
        if (result === 'has_paket') {
          res.status(409).json({ error: 'Santri ini masih memiliki riwayat paket. Hapus paket terkait terlebih dahulu.' });
          return;
        }
        res.json({ ok: true });
        return;
      }
      const s = getLocalStore();
      const idx = s.santri.findIndex((x) => x.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Data santri tidak ditemukan.' });
        return;
      }
      if (s.paket_logistik.some((p) => p.santri_id === id)) {
        res.status(409).json({ error: 'Santri ini masih memiliki riwayat paket. Hapus paket terkait terlebih dahulu.' });
        return;
      }
      s.santri.splice(idx, 1);
      saveLocalStore();
      res.json({ ok: true });
    } catch (err) {
      handleServerError(res, 'santri/delete', err);
    }
  });

  // ---------------------------------------------------------------------------
  // LOKASI RAK
  // ---------------------------------------------------------------------------
  app.get('/api/rak', async (req, res) => {
    const user = await requireAuth(req, res);
    if (!user) return;
    try {
      const data = neonRepo ? await neonRepo.listRak() : getLocalStore().lokasi_rak;
      res.json({ data });
    } catch (err) {
      handleServerError(res, 'rak/list', err);
    }
  });

  app.post('/api/rak', async (req, res) => {
    const user = await requireAuth(req, res, ['admin']);
    if (!user) return;
    try {
      const kode_rak = sanitizeText(req.body?.kode_rak, 40);
      const keterangan = sanitizeText(req.body?.keterangan, 150);
      if (!kode_rak) {
        res.status(400).json({ error: 'Kode lokasi rak wajib diisi.' });
        return;
      }
      if (neonRepo) {
        const created = await neonRepo.createRak(kode_rak, keterangan);
        res.status(201).json({ data: created });
        return;
      }
      const s = getLocalStore();
      const rak: RakRecord = { id: s.sequences.lokasi_rak++, kode_rak, keterangan, created_at: new Date().toISOString() };
      s.lokasi_rak.push(rak);
      saveLocalStore();
      res.status(201).json({ data: rak });
    } catch (err) {
      handleServerError(res, 'rak/create', err);
    }
  });

  app.delete('/api/rak/:id', async (req, res) => {
    const user = await requireAuth(req, res, ['admin']);
    if (!user) return;
    try {
      const id = Number(req.params.id);
      if (neonRepo) {
        const ok = await neonRepo.deleteRak(id);
        if (!ok) {
          res.status(404).json({ error: 'Lokasi rak tidak ditemukan.' });
          return;
        }
        res.json({ ok: true });
        return;
      }
      const s = getLocalStore();
      const idx = s.lokasi_rak.findIndex((r) => r.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Lokasi rak tidak ditemukan.' });
        return;
      }
      s.lokasi_rak.splice(idx, 1);
      saveLocalStore();
      res.json({ ok: true });
    } catch (err) {
      handleServerError(res, 'rak/delete', err);
    }
  });

  // ---------------------------------------------------------------------------
  // PAKET LOGISTIK
  // ---------------------------------------------------------------------------
  app.get('/api/paket', async (req, res) => {
    const user = await requireAuth(req, res);
    if (!user) return;
    try {
      const waliUserId = user.role === 'ortu' ? user.id : null;
      const santriId = req.query.santri_id ? Number(req.query.santri_id) : null;
      const statusRaw = sanitizeText(req.query.status, 30);
      const status = statusRaw && statusRaw !== 'all' ? statusRaw : null;
      const ekspedisiRaw = sanitizeText(req.query.ekspedisi, 60);
      const ekspedisi = ekspedisiRaw && ekspedisiRaw !== 'all' ? ekspedisiRaw : null;
      const rakRaw = sanitizeText(req.query.rak, 40);
      const rak = rakRaw && rakRaw !== 'all' ? rakRaw : null;
      const q = sanitizeText(req.query.q, 100) || null;

      if (neonRepo) {
        const data = await neonRepo.listPaket({ waliUserId, santriId, status, ekspedisi, rak, q });
        res.json({ data });
        return;
      }

      const s = getLocalStore();
      const allowed = waliUserId
        ? new Set(s.santri.filter((x) => x.wali_user_id === waliUserId).map((x) => x.id))
        : null;
      const data = s.paket_logistik
        .filter((p) => (allowed ? allowed.has(p.santri_id) : true))
        .filter((p) => (santriId ? p.santri_id === santriId : true))
        .filter((p) => (status ? p.status_paket === status : true))
        .filter((p) => (ekspedisi ? p.ekspedisi.toLowerCase() === ekspedisi.toLowerCase() : true))
        .filter((p) => (rak ? p.lokasi_rak.toLowerCase() === rak.toLowerCase() : true))
        .map((p) => hydrateLocalPaket(s, p))
        .filter((p) => {
          if (!q) return true;
          const lower = q.toLowerCase();
          return (
            p.kode_paket.toLowerCase().includes(lower) ||
            p.no_resi.toLowerCase().includes(lower) ||
            p.santri_nama.toLowerCase().includes(lower) ||
            p.nama_pengirim.toLowerCase().includes(lower)
          );
        })
        .sort((a, b) => new Date(b.tanggal_tiba).getTime() - new Date(a.tanggal_tiba).getTime());
      res.json({ data });
    } catch (err) {
      handleServerError(res, 'paket/list', err);
    }
  });

  app.get('/api/paket/:id/logs', async (req, res) => {
    const user = await requireAuth(req, res);
    if (!user) return;
    try {
      const id = Number(req.params.id);
      if (neonRepo) {
        const paket = await neonRepo.findPaketById(id);
        if (!paket) {
          res.status(404).json({ error: 'Paket tidak ditemukan.' });
          return;
        }
        if (user.role === 'ortu' && paket.wali_user_id !== user.id) {
          res.status(403).json({ error: 'Anda tidak memiliki akses ke log paket ini.' });
          return;
        }
        const data = await neonRepo.listLogs(id);
        res.json({ data });
        return;
      }

      const s = getLocalStore();
      const paket = s.paket_logistik.find((p) => p.id === id);
      if (!paket) {
        res.status(404).json({ error: 'Paket tidak ditemukan.' });
        return;
      }
      const data = s.log_aktivitas_paket
        .filter((l) => l.paket_id === id)
        .sort((a, b) => new Date(b.waktu_ubah).getTime() - new Date(a.waktu_ubah).getTime())
        .map((l) => ({
          ...l,
          oleh_nama: s.users.find((u) => u.id === l.diubah_oleh)?.nama_lengkap ?? 'Sistem',
        }));
      res.json({ data });
    } catch (err) {
      handleServerError(res, 'paket/logs', err);
    }
  });

  app.post('/api/paket', async (req, res) => {
    const user = await requireAuth(req, res, ['admin', 'petugas']);
    if (!user) return;
    try {
      const santri_id = Number(req.body?.santri_id);
      const ekspedisi = sanitizeText(req.body?.ekspedisi, 60);
      const no_resi = sanitizeText(req.body?.no_resi, 80) || '-';
      const nama_pengirim = sanitizeText(req.body?.nama_pengirim, 120);
      const jenis_barang = sanitizeText(req.body?.jenis_barang, 30);
      const lokasi_rak = sanitizeText(req.body?.lokasi_rak, 40);
      const status_awal = sanitizeText(req.body?.status_paket || 'tiba', 20);
      const catatan_pemeriksaan = sanitizeText(req.body?.catatan_pemeriksaan, 600);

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

      if (neonRepo) {
        const santri = await neonRepo.findSantriById(santri_id);
        if (!santri) {
          res.status(400).json({ error: 'Santri penerima tidak valid.' });
          return;
        }
        const created = await neonRepo.createPaket({
          santri_id,
          petugas_terima_id: user.id,
          ekspedisi,
          no_resi,
          nama_pengirim,
          jenis_barang,
          lokasi_rak,
          status_paket: status_awal as StatusPaket,
          catatan_pemeriksaan,
        });
        res.status(201).json({ data: created });
        return;
      }

      const s = getLocalStore();
      if (!s.santri.some((x) => x.id === santri_id)) {
        res.status(400).json({ error: 'Santri penerima tidak valid.' });
        return;
      }
      const now = new Date().toISOString();
      const record: PaketRecord = {
        id: s.sequences.paket_logistik++,
        kode_paket: `PKT-${new Date().getFullYear()}-${String(s.paket_logistik.length + 1).padStart(4, '0')}`,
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
      s.paket_logistik.push(record);
      saveLocalStore();
      res.status(201).json({ data: hydrateLocalPaket(s, record) });
    } catch (err) {
      handleServerError(res, 'paket/create', err);
    }
  });

  app.patch('/api/paket/:id/status', async (req, res) => {
    const user = await requireAuth(req, res, ['admin', 'petugas']);
    if (!user) return;
    try {
      const id = Number(req.params.id);
      const status_paket = sanitizeText(req.body?.status_paket, 20);
      if (!isValidStatus(status_paket)) {
        res.status(400).json({ error: 'Status paket tidak valid.' });
        return;
      }
      const lokasi_rak = sanitizeText(req.body?.lokasi_rak, 40);
      const catatan_pemeriksaan = sanitizeText(req.body?.catatan_pemeriksaan, 600);

      if (neonRepo) {
        const updated = await neonRepo.updatePaketStatus(id, user.id, {
          status_paket,
          lokasi_rak,
          catatan_pemeriksaan,
        });
        if (!updated) {
          res.status(404).json({ error: 'Paket tidak ditemukan.' });
          return;
        }
        res.json({ data: updated });
        return;
      }

      const s = getLocalStore();
      const target = s.paket_logistik.find((p) => p.id === id);
      if (!target) {
        res.status(404).json({ error: 'Paket tidak ditemukan.' });
        return;
      }
      target.status_paket = status_paket;
      if (lokasi_rak) target.lokasi_rak = lokasi_rak;
      target.catatan_pemeriksaan = catatan_pemeriksaan;
      if (status_paket === 'sudah_diambil' && !target.tanggal_diambil) {
        target.tanggal_diambil = new Date().toISOString();
      }
      saveLocalStore();
      res.json({ data: hydrateLocalPaket(s, target) });
    } catch (err) {
      handleServerError(res, 'paket/status', err);
    }
  });

  app.patch('/api/paket/:id/serah-terima', async (req, res) => {
    const user = await requireAuth(req, res, ['admin', 'petugas']);
    if (!user) return;
    try {
      const id = Number(req.params.id);
      const tanda_tangan_penerima = req.body?.tanda_tangan_penerima;
      const nama_penerima = sanitizeText(req.body?.nama_penerima, 120);
      const catatan = sanitizeText(req.body?.catatan, 400);

      if (!isValidPngDataUrl(tanda_tangan_penerima)) {
        res.status(400).json({ error: 'Tanda tangan digital PNG wajib dibubuhkan terlebih dahulu.' });
        return;
      }
      if (!nama_penerima) {
        res.status(400).json({ error: 'Nama penerima wajib diisi.' });
        return;
      }

      if (neonRepo) {
        const updated = await neonRepo.serahTerimaPaket(id, user.id, {
          tanda_tangan_penerima,
          nama_penerima,
          catatan,
        });
        if (!updated) {
          res.status(404).json({ error: 'Paket tidak ditemukan.' });
          return;
        }
        res.json({ data: updated });
        return;
      }

      const s = getLocalStore();
      const target = s.paket_logistik.find((p) => p.id === id);
      if (!target) {
        res.status(404).json({ error: 'Paket tidak ditemukan.' });
        return;
      }
      target.tanda_tangan_penerima = tanda_tangan_penerima;
      target.nama_penerima = nama_penerima;
      target.status_paket = 'sudah_diambil';
      target.tanggal_diambil = new Date().toISOString();
      saveLocalStore();
      res.json({ data: hydrateLocalPaket(s, target) });
    } catch (err) {
      handleServerError(res, 'paket/serah-terima', err);
    }
  });

  app.delete('/api/paket/:id', async (req, res) => {
    const user = await requireAuth(req, res, ['admin']);
    if (!user) return;
    try {
      const id = Number(req.params.id);
      if (neonRepo) {
        const ok = await neonRepo.deletePaket(id);
        if (!ok) {
          res.status(404).json({ error: 'Paket tidak ditemukan.' });
          return;
        }
        res.json({ ok: true });
        return;
      }
      const s = getLocalStore();
      const idx = s.paket_logistik.findIndex((p) => p.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Paket tidak ditemukan.' });
        return;
      }
      s.paket_logistik.splice(idx, 1);
      saveLocalStore();
      res.json({ ok: true });
    } catch (err) {
      handleServerError(res, 'paket/delete', err);
    }
  });

  // ---------------------------------------------------------------------------
  // STATS & EXPORT CSV
  // ---------------------------------------------------------------------------
  app.get('/api/stats', async (req, res) => {
    const user = await requireAuth(req, res);
    if (!user) return;
    try {
      const waliUserId = user.role === 'ortu' ? user.id : null;
      if (neonRepo) {
        const stats = await neonRepo.getStats(waliUserId);
        res.json(stats);
        return;
      }

      const s = getLocalStore();
      const allowed = waliUserId
        ? new Set(s.santri.filter((x) => x.wali_user_id === waliUserId).map((x) => x.id))
        : null;
      const scoped = s.paket_logistik.filter((p) => (allowed ? allowed.has(p.santri_id) : true));
      res.json({
        total: scoped.length,
        tiba: scoped.filter((p) => p.status_paket === 'tiba').length,
        siap_diambil: scoped.filter((p) => p.status_paket === 'siap_diambil').length,
        sudah_diambil: scoped.filter((p) => p.status_paket === 'sudah_diambil').length,
        ditahan: scoped.filter((p) => p.status_paket === 'ditahan').length,
        bulan_ini: scoped.length,
        belum_diambil_3_hari: 0,
        total_santri: allowed ? allowed.size : s.santri.length,
        by_ekspedisi: [],
        by_jenis_barang: [],
        by_rak: [],
      });
    } catch (err) {
      handleServerError(res, 'stats', err);
    }
  });

  app.get('/api/export/csv', async (req, res) => {
    const user = await requireAuth(req, res, ['admin']);
    if (!user) return;
    try {
      const rowsData = neonRepo
        ? await neonRepo.listPaket({
            waliUserId: null,
            santriId: null,
            status: null,
            ekspedisi: null,
            rak: null,
            q: null,
          })
        : getLocalStore().paket_logistik.map((p) => hydrateLocalPaket(getLocalStore(), p));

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
      const rows = rowsData.map((p) =>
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
    } catch (err) {
      handleServerError(res, 'export/csv', err);
    }
  });

  // ---------------------------------------------------------------------------
  // Frontend Serving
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
    console.log(
      `Logistik Ulul Albab berjalan di http://localhost:${PORT} (mode penyimpanan: ${
        neonRepo ? 'Neon PostgreSQL' : 'Lokal JSON'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
