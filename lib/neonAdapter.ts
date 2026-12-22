import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import crypto from 'node:crypto';

export type Role = 'admin' | 'petugas' | 'kepsek' | 'ortu';
export type StatusPaket = 'tiba' | 'siap_diambil' | 'sudah_diambil' | 'ditahan';
export type JenisBarang =
  | 'makanan_kering'
  | 'pakaian'
  | 'buku_kitab'
  | 'perlengkapan_mandi'
  | 'uang_titipan'
  | 'lainnya';

export interface UserRow {
  id: number;
  username: string;
  password_hash: string;
  nama_lengkap: string;
  role: Role;
  no_wa: string;
  created_at: string;
}

export interface SantriRow {
  id: number;
  nis: string;
  nama_lengkap: string;
  kamar_asrama: string;
  nama_wali: string;
  no_wa_wali: string;
  wali_user_id: number | null;
  created_at: string;
}

export interface RakRow {
  id: number;
  kode_rak: string;
  keterangan: string;
  created_at: string;
}

export interface PaketHydratedRow {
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

export interface LogRow {
  id: number;
  paket_id: number;
  status_lama: StatusPaket | null;
  status_baru: StatusPaket;
  catatan: string;
  diubah_oleh: number;
  oleh_nama: string;
  waktu_ubah: string;
}

function hashPasswordScrypt(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export class NeonRepository {
  private readonly sql: NeonQueryFunction<false, false>;
  private initPromise: Promise<void> | null = null;

  constructor(databaseUrl: string) {
    this.sql = neon(databaseUrl);
  }

  /** Ensures tables, additive columns, indexes, and initial seed rows exist without overwriting existing data. */
  async ensureReady(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.bootstrap().catch((err) => {
        // Allow retry on next request if transient network error occurs
        this.initPromise = null;
        throw err;
      });
    }
    return this.initPromise;
  }

  private async bootstrap(): Promise<void> {
    await this.sql`
      CREATE TABLE IF NOT EXISTS users (
        id            SERIAL PRIMARY KEY,
        username      VARCHAR(60) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        nama_lengkap  VARCHAR(120) NOT NULL,
        role          VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'petugas', 'kepsek', 'ortu')),
        no_wa         VARCHAR(30) DEFAULT '',
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await this.sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS no_wa VARCHAR(30) DEFAULT ''`;

    await this.sql`
      CREATE TABLE IF NOT EXISTS santri (
        id           SERIAL PRIMARY KEY,
        nis          VARCHAR(30) NOT NULL UNIQUE,
        nama_lengkap VARCHAR(120) NOT NULL,
        kamar_asrama VARCHAR(80) NOT NULL,
        nama_wali    VARCHAR(120) NOT NULL,
        no_wa_wali   VARCHAR(30) NOT NULL,
        wali_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await this.sql`
      CREATE TABLE IF NOT EXISTS lokasi_rak (
        id         SERIAL PRIMARY KEY,
        kode_rak   VARCHAR(40) NOT NULL UNIQUE,
        keterangan VARCHAR(150) DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await this.sql`
      CREATE TABLE IF NOT EXISTS paket_logistik (
        id                    SERIAL PRIMARY KEY,
        kode_paket            VARCHAR(30) NOT NULL UNIQUE,
        santri_id             INTEGER NOT NULL REFERENCES santri(id) ON DELETE RESTRICT,
        petugas_terima_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        ekspedisi             VARCHAR(60) NOT NULL,
        no_resi               VARCHAR(80) DEFAULT '-',
        nama_pengirim         VARCHAR(120) NOT NULL,
        jenis_barang          VARCHAR(30) NOT NULL CHECK (
                                jenis_barang IN (
                                  'makanan_kering',
                                  'pakaian',
                                  'buku_kitab',
                                  'perlengkapan_mandi',
                                  'uang_titipan',
                                  'lainnya'
                                )
                              ),
        lokasi_rak            VARCHAR(40) NOT NULL,
        status_paket          VARCHAR(20) NOT NULL DEFAULT 'tiba' CHECK (
                                status_paket IN ('tiba', 'siap_diambil', 'sudah_diambil', 'ditahan')
                              ),
        catatan_pemeriksaan   TEXT DEFAULT '',
        tanda_tangan_penerima TEXT,
        nama_penerima         VARCHAR(120),
        tanggal_tiba          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        tanggal_diambil       TIMESTAMPTZ,
        created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await this.sql`ALTER TABLE paket_logistik ADD COLUMN IF NOT EXISTS nama_penerima VARCHAR(120)`;

    await this.sql`
      CREATE TABLE IF NOT EXISTS log_aktivitas_paket (
        id          SERIAL PRIMARY KEY,
        paket_id    INTEGER NOT NULL REFERENCES paket_logistik(id) ON DELETE CASCADE,
        status_lama VARCHAR(20),
        status_baru VARCHAR(20) NOT NULL CHECK (
                      status_baru IN ('tiba', 'siap_diambil', 'sudah_diambil', 'ditahan')
                    ),
        catatan     TEXT DEFAULT '',
        diubah_oleh INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        waktu_ubah  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await this.sql`ALTER TABLE log_aktivitas_paket ADD COLUMN IF NOT EXISTS catatan TEXT DEFAULT ''`;

    // Indexes (idempotent)
    await this.sql`CREATE INDEX IF NOT EXISTS idx_paket_santri_id ON paket_logistik (santri_id)`;
    await this.sql`CREATE INDEX IF NOT EXISTS idx_paket_status ON paket_logistik (status_paket)`;
    await this.sql`CREATE INDEX IF NOT EXISTS idx_paket_tanggal_tiba ON paket_logistik (tanggal_tiba DESC)`;
    await this.sql`CREATE INDEX IF NOT EXISTS idx_log_paket_id ON log_aktivitas_paket (paket_id, waktu_ubah DESC)`;

    // Seed users if empty
    const userCountRows = await this.sql`SELECT COUNT(*)::int AS cnt FROM users`;
    if ((userCountRows[0]?.cnt ?? 0) === 0) {
      const bootstrapSecret =
        process.env.DEMO_USER_PASSWORD || crypto.randomBytes(18).toString('base64url');
      await this.sql`
        INSERT INTO users (username, password_hash, nama_lengkap, role, no_wa) VALUES
          ('admin',   ${hashPasswordScrypt(process.env.ADMIN_PASSWORD || bootstrapSecret)},   'Ust. Ahmad Fauzan',       'admin',   '6281234567801'),
          ('petugas', ${hashPasswordScrypt(process.env.PETUGAS_PASSWORD || bootstrapSecret)}, 'Hendra Kurniawan',        'petugas', '6281234567802'),
          ('kepsek',  ${hashPasswordScrypt(process.env.KEPSEK_PASSWORD || bootstrapSecret)},  'KH. Dr. M. Hidayatullah', 'kepsek',  '6281234567803'),
          ('ortu',    ${hashPasswordScrypt(process.env.ORTU_PASSWORD || bootstrapSecret)},    'Bpk. Budi Santoso',       'ortu',    '6281234567804')
        ON CONFLICT (username) DO NOTHING
      `;
    }

    // Seed rack locations if empty
    const rakCountRows = await this.sql`SELECT COUNT(*)::int AS cnt FROM lokasi_rak`;
    if ((rakCountRows[0]?.cnt ?? 0) === 0) {
      await this.sql`
        INSERT INTO lokasi_rak (kode_rak, keterangan) VALUES
          ('Rak A1',        'Makanan kering & snack ringan'),
          ('Rak A2',        'Makanan kering & kebutuhan dapur santri'),
          ('Rak B1',        'Pakaian & seragam asrama putra'),
          ('Rak B2',        'Pakaian & perlengkapan asrama putri'),
          ('Rak C1',        'Buku, Al-Qur''an & kitab pelajaran'),
          ('Lemari Khusus', 'Uang titipan & barang berharga / verifikasi ketat'),
          ('Rak Karantina', 'Paket ditahan sementara menunggu konfirmasi wali')
        ON CONFLICT (kode_rak) DO NOTHING
      `;
    }

    // Seed santri if empty
    const santriCountRows = await this.sql`SELECT COUNT(*)::int AS cnt FROM santri`;
    if ((santriCountRows[0]?.cnt ?? 0) === 0) {
      await this.sql`
        INSERT INTO santri (nis, nama_lengkap, kamar_asrama, nama_wali, no_wa_wali, wali_user_id) VALUES
          ('UA-2026-001', 'Aisyah Putri Ramadhani', 'Asrama Putri 2', 'Bpk. Budi Santoso',  '6281234567804', (SELECT id FROM users WHERE username = 'ortu' LIMIT 1)),
          ('UA-2026-002', 'Muhammad Rizky Pratama', 'Asrama Putra 1', 'Ibu Siti Aminah',    '6281298765401', NULL),
          ('UA-2026-003', 'Nabila Azzahra',         'Kelas Tahfidz',  'Bpk. Hendri Wijaya', '6281387654302', NULL),
          ('UA-2026-004', 'Fajar Sidik Maulana',    'Asrama Putra 2', 'Ibu Ratna Sari',     '6281576543203', NULL),
          ('UA-2026-005', 'Siti Khadijah',          'Asrama Putri 1', 'Bpk. Yusuf Rahman',  '6281665432104', NULL),
          ('UA-2026-006', 'Zaidan Al-Farizi',       'Kelas Tahfidz',  'Bpk. Budi Santoso',  '6281234567804', (SELECT id FROM users WHERE username = 'ortu' LIMIT 1))
        ON CONFLICT (nis) DO NOTHING
      `;
    }

    // Seed packages if empty
    const paketCountRows = await this.sql`SELECT COUNT(*)::int AS cnt FROM paket_logistik`;
    if ((paketCountRows[0]?.cnt ?? 0) === 0) {
      await this.sql`
        INSERT INTO paket_logistik (
          kode_paket, santri_id, petugas_terima_id, ekspedisi, no_resi, nama_pengirim,
          jenis_barang, lokasi_rak, status_paket, catatan_pemeriksaan, tanggal_tiba, tanggal_diambil, nama_penerima
        ) VALUES
        ('PKT-2026-0001', (SELECT id FROM santri WHERE nis = 'UA-2026-001' LIMIT 1), (SELECT id FROM users WHERE role = 'petugas' LIMIT 1), 'JNE', 'JNE8829103847', 'Ibu Dewi (Wali Aisyah)', 'makanan_kering', 'Rak A1', 'siap_diambil', 'Isi biskuit, kurma, dan susu kotak kemasan rapat. Aman sesuai aturan.', NOW() - INTERVAL '1 day', NULL, NULL),
        ('PKT-2026-0002', (SELECT id FROM santri WHERE nis = 'UA-2026-002' LIMIT 1), (SELECT id FROM users WHERE role = 'petugas' LIMIT 1), 'J&T Express', 'JP4491028374', 'Toko Busana Muslim Cileungsi', 'pakaian', 'Rak B1', 'sudah_diambil', '2 setel baju koko & sarung. Telah diperiksa rapi.', NOW() - INTERVAL '3 days', NOW() - INTERVAL '2 days', 'Muhammad Rizky Pratama'),
        ('PKT-2026-0003', (SELECT id FROM santri WHERE nis = 'UA-2026-003' LIMIT 1), (SELECT id FROM users WHERE role = 'petugas' LIMIT 1), 'SiCepat', '002938475610', 'Pustaka Imam Syafi''i', 'buku_kitab', 'Rak C1', 'siap_diambil', 'Mushaf Al-Qur''an Tikrar & Kitab Riyadush Shalihin. Siap diambil di pos.', NOW() - INTERVAL '4 days', NULL, NULL),
        ('PKT-2026-0004', (SELECT id FROM santri WHERE nis = 'UA-2026-004' LIMIT 1), (SELECT id FROM users WHERE role = 'petugas' LIMIT 1), 'Shopee Xpress', 'SPXID0492817263', 'Keluarga Maulana', 'lainnya', 'Rak Karantina', 'ditahan', 'Terdeteksi 1 unit ponsel android di dalam kardus. Ditahan sementara menunggu konfirmasi wali.', NOW() - INTERVAL '2 days', NULL, NULL),
        ('PKT-2026-0005', (SELECT id FROM santri WHERE nis = 'UA-2026-005' LIMIT 1), (SELECT id FROM users WHERE role = 'petugas' LIMIT 1), 'Titipan Orang Tua', '-', 'Bpk. Yusuf Rahman', 'uang_titipan', 'Lemari Khusus', 'siap_diambil', 'Amplop tertutup berisi uang saku bulanan Rp300.000. Disimpan di lemari berkunci.', NOW() - INTERVAL '5 days', NULL, NULL),
        ('PKT-2026-0006', (SELECT id FROM santri WHERE nis = 'UA-2026-006' LIMIT 1), (SELECT id FROM users WHERE role = 'petugas' LIMIT 1), 'JNE', 'JNE7718293041', 'Bpk. Budi Santoso', 'buku_kitab', 'Rak C1', 'tiba', 'Baru diterima kurir pagi ini. Menunggu giliran pemeriksaan isi.', NOW() - INTERVAL '3 hours', NULL, NULL),
        ('PKT-2026-0007', (SELECT id FROM santri WHERE nis = 'UA-2026-001' LIMIT 1), (SELECT id FROM users WHERE role = 'petugas' LIMIT 1), 'AnterAja', '1000293847561', 'Toko Sabun Al-Amin', 'perlengkapan_mandi', 'Rak B2', 'sudah_diambil', 'Sabun, sampo, pasta gigi, dan handuk kecil. Lengkap dan aman.', NOW() - INTERVAL '6 days', NOW() - INTERVAL '5 days', 'Aisyah Putri Ramadhani'),
        ('PKT-2026-0008', (SELECT id FROM santri WHERE nis = 'UA-2026-002' LIMIT 1), (SELECT id FROM users WHERE role = 'petugas' LIMIT 1), 'Titipan Orang Tua', '-', 'Ibu Siti Aminah', 'makanan_kering', 'Rak A2', 'tiba', 'Kue kering kaleng & abon sapi buatan rumah. Perlu pengecekan tanggal kedaluwarsa.', NOW() - INTERVAL '5 hours', NULL, NULL),
        ('PKT-2026-0009', (SELECT id FROM santri WHERE nis = 'UA-2026-003' LIMIT 1), (SELECT id FROM users WHERE role = 'petugas' LIMIT 1), 'J&T Express', 'JP9918273645', 'Ibu Diah Puspita', 'pakaian', 'Rak B2', 'siap_diambil', 'Gamis seragam & jilbab hitam 3 pcs. Sudah dicek dan diletakkan di Rak B2.', NOW() - INTERVAL '4 days', NULL, NULL),
        ('PKT-2026-0010', (SELECT id FROM santri WHERE nis = 'UA-2026-006' LIMIT 1), (SELECT id FROM users WHERE role = 'petugas' LIMIT 1), 'SiCepat', '008811223344', 'Paman Zaidan', 'makanan_kering', 'Rak Karantina', 'ditahan', 'Ditemukan makanan basah mudah basi tanpa kemasan vakum. Mohon segera dikomunikasikan ke wali.', NOW() - INTERVAL '1 day', NULL, NULL)
        ON CONFLICT (kode_paket) DO NOTHING
      `;

      await this.sql`
        INSERT INTO log_aktivitas_paket (paket_id, status_lama, status_baru, catatan, diubah_oleh, waktu_ubah)
        SELECT p.id, NULL, 'tiba', 'Paket diterima di Pos Keamanan Pesantren Ulul Albab.', p.petugas_terima_id, p.tanggal_tiba
        FROM paket_logistik p
        WHERE NOT EXISTS (SELECT 1 FROM log_aktivitas_paket l WHERE l.paket_id = p.id)
      `;
      await this.sql`
        INSERT INTO log_aktivitas_paket (paket_id, status_lama, status_baru, catatan, diubah_oleh, waktu_ubah)
        SELECT p.id, 'tiba',
               CASE WHEN p.status_paket = 'sudah_diambil' THEN 'siap_diambil' ELSE p.status_paket END,
               COALESCE(p.catatan_pemeriksaan, ''),
               p.petugas_terima_id,
               p.tanggal_tiba + INTERVAL '45 minutes'
        FROM paket_logistik p
        WHERE p.status_paket IN ('siap_diambil', 'ditahan', 'sudah_diambil')
      `;
      await this.sql`
        INSERT INTO log_aktivitas_paket (paket_id, status_lama, status_baru, catatan, diubah_oleh, waktu_ubah)
        SELECT p.id, 'siap_diambil', 'sudah_diambil',
               'Paket diserahterimakan kepada ' || COALESCE(p.nama_penerima, 'santri') || '.',
               p.petugas_terima_id,
               COALESCE(p.tanggal_diambil, NOW())
        FROM paket_logistik p
        WHERE p.status_paket = 'sudah_diambil'
      `;
    }
  }

  // ---- Users ----
  async findUserByUsername(username: string): Promise<UserRow | null> {
    await this.ensureReady();
    const rows = await this.sql`
      SELECT id, username, password_hash, nama_lengkap, role, COALESCE(no_wa, '') AS no_wa, created_at
      FROM users
      WHERE LOWER(username) = LOWER(${username})
      LIMIT 1
    `;
    return (rows[0] as UserRow | undefined) ?? null;
  }

  async findUserById(id: number): Promise<UserRow | null> {
    await this.ensureReady();
    const rows = await this.sql`
      SELECT id, username, password_hash, nama_lengkap, role, COALESCE(no_wa, '') AS no_wa, created_at
      FROM users
      WHERE id = ${id}
      LIMIT 1
    `;
    return (rows[0] as UserRow | undefined) ?? null;
  }

  async findUserByRole(role: Role): Promise<UserRow | null> {
    await this.ensureReady();
    const rows = await this.sql`
      SELECT id, username, password_hash, nama_lengkap, role, COALESCE(no_wa, '') AS no_wa, created_at
      FROM users
      WHERE role = ${role}
      ORDER BY id ASC
      LIMIT 1
    `;
    return (rows[0] as UserRow | undefined) ?? null;
  }

  // ---- Santri ----
  async listSantri(waliUserId: number | null): Promise<SantriRow[]> {
    await this.ensureReady();
    const rows = await this.sql`
      SELECT id, nis, nama_lengkap, kamar_asrama, nama_wali, no_wa_wali, wali_user_id, created_at
      FROM santri
      WHERE (${waliUserId}::int IS NULL OR wali_user_id = ${waliUserId}::int)
      ORDER BY nama_lengkap ASC
    `;
    return rows as SantriRow[];
  }

  async findSantriById(id: number): Promise<SantriRow | null> {
    await this.ensureReady();
    const rows = await this.sql`
      SELECT id, nis, nama_lengkap, kamar_asrama, nama_wali, no_wa_wali, wali_user_id, created_at
      FROM santri
      WHERE id = ${id}
      LIMIT 1
    `;
    return (rows[0] as SantriRow | undefined) ?? null;
  }

  async createSantri(input: {
    nis: string;
    nama_lengkap: string;
    kamar_asrama: string;
    nama_wali: string;
    no_wa_wali: string;
  }): Promise<SantriRow> {
    await this.ensureReady();
    const rows = await this.sql`
      INSERT INTO santri (nis, nama_lengkap, kamar_asrama, nama_wali, no_wa_wali)
      VALUES (${input.nis}, ${input.nama_lengkap}, ${input.kamar_asrama}, ${input.nama_wali}, ${input.no_wa_wali})
      RETURNING id, nis, nama_lengkap, kamar_asrama, nama_wali, no_wa_wali, wali_user_id, created_at
    `;
    return rows[0] as SantriRow;
  }

  async updateSantri(
    id: number,
    input: {
      nis: string;
      nama_lengkap: string;
      kamar_asrama: string;
      nama_wali: string;
      no_wa_wali: string;
    }
  ): Promise<SantriRow | null> {
    await this.ensureReady();
    const rows = await this.sql`
      UPDATE santri
      SET nis = ${input.nis},
          nama_lengkap = ${input.nama_lengkap},
          kamar_asrama = ${input.kamar_asrama},
          nama_wali = ${input.nama_wali},
          no_wa_wali = ${input.no_wa_wali}
      WHERE id = ${id}
      RETURNING id, nis, nama_lengkap, kamar_asrama, nama_wali, no_wa_wali, wali_user_id, created_at
    `;
    return (rows[0] as SantriRow | undefined) ?? null;
  }

  async deleteSantri(id: number): Promise<'ok' | 'not_found' | 'has_paket'> {
    await this.ensureReady();
    const existing = await this.findSantriById(id);
    if (!existing) return 'not_found';
    const pkgCheck = await this.sql`
      SELECT COUNT(*)::int AS cnt FROM paket_logistik WHERE santri_id = ${id}
    `;
    if ((pkgCheck[0]?.cnt ?? 0) > 0) return 'has_paket';
    await this.sql`DELETE FROM santri WHERE id = ${id}`;
    return 'ok';
  }

  // ---- Lokasi Rak ----
  async listRak(): Promise<RakRow[]> {
    await this.ensureReady();
    const rows = await this.sql`
      SELECT id, kode_rak, COALESCE(keterangan, '') AS keterangan, created_at
      FROM lokasi_rak
      ORDER BY id ASC
    `;
    return rows as RakRow[];
  }

  async createRak(kode_rak: string, keterangan: string): Promise<RakRow> {
    await this.ensureReady();
    const rows = await this.sql`
      INSERT INTO lokasi_rak (kode_rak, keterangan)
      VALUES (${kode_rak}, ${keterangan})
      RETURNING id, kode_rak, COALESCE(keterangan, '') AS keterangan, created_at
    `;
    return rows[0] as RakRow;
  }

  async deleteRak(id: number): Promise<boolean> {
    await this.ensureReady();
    const rows = await this.sql`
      DELETE FROM lokasi_rak WHERE id = ${id} RETURNING id
    `;
    return rows.length > 0;
  }

  // ---- Paket Logistik ----
  async listPaket(filters: {
    waliUserId: number | null;
    santriId: number | null;
    status: string | null;
    ekspedisi: string | null;
    rak: string | null;
    q: string | null;
  }): Promise<PaketHydratedRow[]> {
    await this.ensureReady();
    const search = filters.q ? filters.q.toLowerCase() : null;
    const rows = await this.sql`
      SELECT
        p.id,
        p.kode_paket,
        p.santri_id,
        s.nis,
        s.nama_lengkap AS santri_nama,
        s.kamar_asrama,
        s.nama_wali,
        s.no_wa_wali,
        p.petugas_terima_id,
        u.nama_lengkap AS petugas_nama,
        p.ekspedisi,
        COALESCE(p.no_resi, '-') AS no_resi,
        p.nama_pengirim,
        p.jenis_barang,
        p.lokasi_rak,
        p.status_paket,
        COALESCE(p.catatan_pemeriksaan, '') AS catatan_pemeriksaan,
        p.tanda_tangan_penerima,
        p.nama_penerima,
        p.tanggal_tiba,
        p.tanggal_diambil,
        p.created_at
      FROM paket_logistik p
      INNER JOIN santri s ON s.id = p.santri_id
      INNER JOIN users u ON u.id = p.petugas_terima_id
      WHERE (${filters.waliUserId}::int IS NULL OR s.wali_user_id = ${filters.waliUserId}::int)
        AND (${filters.santriId}::int IS NULL OR p.santri_id = ${filters.santriId}::int)
        AND (${filters.status}::text IS NULL OR p.status_paket = ${filters.status}::text)
        AND (${filters.ekspedisi}::text IS NULL OR LOWER(p.ekspedisi) = LOWER(${filters.ekspedisi}::text))
        AND (${filters.rak}::text IS NULL OR LOWER(p.lokasi_rak) = LOWER(${filters.rak}::text))
        AND (
          ${search}::text IS NULL
          OR LOWER(p.kode_paket) LIKE '%' || ${search ?? ''} || '%'
          OR LOWER(COALESCE(p.no_resi, '')) LIKE '%' || ${search ?? ''} || '%'
          OR LOWER(s.nama_lengkap) LIKE '%' || ${search ?? ''} || '%'
          OR LOWER(p.nama_pengirim) LIKE '%' || ${search ?? ''} || '%'
          OR LOWER(p.lokasi_rak) LIKE '%' || ${search ?? ''} || '%'
          OR LOWER(p.ekspedisi) LIKE '%' || ${search ?? ''} || '%'
        )
      ORDER BY p.tanggal_tiba DESC
    `;
    return rows as PaketHydratedRow[];
  }

  async findPaketById(id: number): Promise<(PaketHydratedRow & { wali_user_id: number | null }) | null> {
    await this.ensureReady();
    const rows = await this.sql`
      SELECT
        p.id,
        p.kode_paket,
        p.santri_id,
        s.nis,
        s.nama_lengkap AS santri_nama,
        s.kamar_asrama,
        s.nama_wali,
        s.no_wa_wali,
        s.wali_user_id,
        p.petugas_terima_id,
        u.nama_lengkap AS petugas_nama,
        p.ekspedisi,
        COALESCE(p.no_resi, '-') AS no_resi,
        p.nama_pengirim,
        p.jenis_barang,
        p.lokasi_rak,
        p.status_paket,
        COALESCE(p.catatan_pemeriksaan, '') AS catatan_pemeriksaan,
        p.tanda_tangan_penerima,
        p.nama_penerima,
        p.tanggal_tiba,
        p.tanggal_diambil,
        p.created_at
      FROM paket_logistik p
      INNER JOIN santri s ON s.id = p.santri_id
      INNER JOIN users u ON u.id = p.petugas_terima_id
      WHERE p.id = ${id}
      LIMIT 1
    `;
    return (rows[0] as (PaketHydratedRow & { wali_user_id: number | null }) | undefined) ?? null;
  }

  private async nextKodePaket(): Promise<string> {
    const year = new Date().getFullYear();
    const rows = await this.sql`
      SELECT kode_paket FROM paket_logistik ORDER BY id DESC LIMIT 50
    `;
    let maxNum = 0;
    for (const r of rows) {
      const m = String(r.kode_paket || '').match(/(\d+)$/);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
    return `PKT-${year}-${String(maxNum + 1).padStart(4, '0')}`;
  }

  async createPaket(input: {
    santri_id: number;
    petugas_terima_id: number;
    ekspedisi: string;
    no_resi: string;
    nama_pengirim: string;
    jenis_barang: JenisBarang;
    lokasi_rak: string;
    status_paket: StatusPaket;
    catatan_pemeriksaan: string;
  }): Promise<PaketHydratedRow> {
    await this.ensureReady();
    const kode = await this.nextKodePaket();
    const inserted = await this.sql`
      INSERT INTO paket_logistik (
        kode_paket, santri_id, petugas_terima_id, ekspedisi, no_resi, nama_pengirim,
        jenis_barang, lokasi_rak, status_paket, catatan_pemeriksaan
      ) VALUES (
        ${kode}, ${input.santri_id}, ${input.petugas_terima_id}, ${input.ekspedisi},
        ${input.no_resi}, ${input.nama_pengirim}, ${input.jenis_barang}, ${input.lokasi_rak},
        ${input.status_paket}, ${input.catatan_pemeriksaan}
      )
      RETURNING id
    `;
    const newId = Number(inserted[0].id);
    await this.sql`
      INSERT INTO log_aktivitas_paket (paket_id, status_lama, status_baru, catatan, diubah_oleh)
      VALUES (
        ${newId}, NULL, ${input.status_paket},
        ${input.catatan_pemeriksaan || 'Paket baru dicatat di Pos Keamanan.'},
        ${input.petugas_terima_id}
      )
    `;
    const hydrated = await this.findPaketById(newId);
    if (!hydrated) throw new Error('Gagal membaca kembali paket yang baru dibuat.');
    return hydrated;
  }

  async updatePaketStatus(
    id: number,
    userId: number,
    input: {
      status_paket: StatusPaket;
      lokasi_rak: string;
      catatan_pemeriksaan: string;
    }
  ): Promise<PaketHydratedRow | null> {
    await this.ensureReady();
    const existing = await this.findPaketById(id);
    if (!existing) return null;

    const nextRak = input.lokasi_rak || existing.lokasi_rak;
    const setDiambilNow = input.status_paket === 'sudah_diambil' && !existing.tanggal_diambil;

    if (setDiambilNow) {
      await this.sql`
        UPDATE paket_logistik
        SET status_paket = ${input.status_paket},
            lokasi_rak = ${nextRak},
            catatan_pemeriksaan = ${input.catatan_pemeriksaan},
            tanggal_diambil = NOW()
        WHERE id = ${id}
      `;
    } else {
      await this.sql`
        UPDATE paket_logistik
        SET status_paket = ${input.status_paket},
            lokasi_rak = ${nextRak},
            catatan_pemeriksaan = ${input.catatan_pemeriksaan}
        WHERE id = ${id}
      `;
    }

    await this.sql`
      INSERT INTO log_aktivitas_paket (paket_id, status_lama, status_baru, catatan, diubah_oleh)
      VALUES (
        ${id},
        ${existing.status_paket},
        ${input.status_paket},
        ${input.catatan_pemeriksaan || `Status diubah ke ${input.status_paket.replace('_', ' ')}.`},
        ${userId}
      )
    `;

    return this.findPaketById(id);
  }

  async serahTerimaPaket(
    id: number,
    userId: number,
    input: {
      tanda_tangan_penerima: string;
      nama_penerima: string;
      catatan: string;
    }
  ): Promise<PaketHydratedRow | null> {
    await this.ensureReady();
    const existing = await this.findPaketById(id);
    if (!existing) return null;

    const mergedNote = input.catatan
      ? existing.catatan_pemeriksaan
        ? `${existing.catatan_pemeriksaan} | Serah terima: ${input.catatan}`
        : input.catatan
      : existing.catatan_pemeriksaan;

    await this.sql`
      UPDATE paket_logistik
      SET tanda_tangan_penerima = ${input.tanda_tangan_penerima},
          nama_penerima = ${input.nama_penerima},
          status_paket = 'sudah_diambil',
          tanggal_diambil = NOW(),
          catatan_pemeriksaan = ${mergedNote}
      WHERE id = ${id}
    `;

    await this.sql`
      INSERT INTO log_aktivitas_paket (paket_id, status_lama, status_baru, catatan, diubah_oleh)
      VALUES (
        ${id},
        ${existing.status_paket},
        'sudah_diambil',
        ${input.catatan || `Paket diterima langsung oleh ${input.nama_penerima} dengan tanda tangan digital.`},
        ${userId}
      )
    `;

    return this.findPaketById(id);
  }

  async deletePaket(id: number): Promise<boolean> {
    await this.ensureReady();
    const rows = await this.sql`
      DELETE FROM paket_logistik WHERE id = ${id} RETURNING id
    `;
    return rows.length > 0;
  }

  async listLogs(paketId: number): Promise<LogRow[]> {
    await this.ensureReady();
    const rows = await this.sql`
      SELECT
        l.id,
        l.paket_id,
        l.status_lama,
        l.status_baru,
        COALESCE(l.catatan, '') AS catatan,
        l.diubah_oleh,
        u.nama_lengkap AS oleh_nama,
        l.waktu_ubah
      FROM log_aktivitas_paket l
      INNER JOIN users u ON u.id = l.diubah_oleh
      WHERE l.paket_id = ${paketId}
      ORDER BY l.waktu_ubah DESC
    `;
    return rows as LogRow[];
  }

  async getStats(waliUserId: number | null) {
    await this.ensureReady();
    const rows = await this.listPaket({
      waliUserId,
      santriId: null,
      status: null,
      ekspedisi: null,
      rak: null,
      q: null,
    });
    const santriRows = await this.listSantri(waliUserId);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;

    const byEkspedisi = new Map<string, number>();
    const byJenis = new Map<string, number>();
    const byRak = new Map<string, number>();

    let tiba = 0;
    let siap_diambil = 0;
    let sudah_diambil = 0;
    let ditahan = 0;
    let bulan_ini = 0;
    let belum_diambil_3_hari = 0;

    for (const p of rows) {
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

      byEkspedisi.set(p.ekspedisi, (byEkspedisi.get(p.ekspedisi) ?? 0) + 1);
      byJenis.set(p.jenis_barang, (byJenis.get(p.jenis_barang) ?? 0) + 1);
      if (p.status_paket !== 'sudah_diambil') {
        byRak.set(p.lokasi_rak, (byRak.get(p.lokasi_rak) ?? 0) + 1);
      }
    }

    const toSorted = (m: Map<string, number>) =>
      Array.from(m.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);

    return {
      total: rows.length,
      tiba,
      siap_diambil,
      sudah_diambil,
      ditahan,
      bulan_ini,
      belum_diambil_3_hari,
      total_santri: santriRows.length,
      by_ekspedisi: toSorted(byEkspedisi),
      by_jenis_barang: toSorted(byJenis),
      by_rak: toSorted(byRak),
    };
  }
}
