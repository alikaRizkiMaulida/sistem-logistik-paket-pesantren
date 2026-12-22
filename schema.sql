-- =============================================================================
-- Sistem Paket & Logistik Pesantren TPQ / Pesantren Ulul Albab
-- Yayasan Adrikma Ulul Albab, Cileungsi - Bogor
-- Dialek: PostgreSQL (Neon Serverless PostgreSQL)
-- Jalankan file ini terlebih dahulu di Neon SQL Editor.
-- =============================================================================

-- Hapus tabel lama jika ingin reset bersih (urutan memperhatikan Foreign Key)
DROP TABLE IF EXISTS log_aktivitas_paket CASCADE;
DROP TABLE IF EXISTS paket_logistik CASCADE;
DROP TABLE IF EXISTS santri CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- =============================================================================
-- 1. Tabel users (Pengguna & RBAC)
-- Role: 'admin' | 'petugas' | 'kepsek' | 'ortu'
-- =============================================================================
CREATE TABLE users (
    id              SERIAL PRIMARY KEY,
    username        VARCHAR(60) NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    nama_lengkap    VARCHAR(120) NOT NULL,
    role            VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'petugas', 'kepsek', 'ortu')),
    no_wa           VARCHAR(30),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role ON users (role);

-- =============================================================================
-- 2. Tabel santri (Data Santri & Relasi Wali)
-- =============================================================================
CREATE TABLE santri (
    id              SERIAL PRIMARY KEY,
    nis             VARCHAR(30) NOT NULL UNIQUE,
    nama_lengkap    VARCHAR(120) NOT NULL,
    kamar_asrama    VARCHAR(80) NOT NULL,
    nama_wali       VARCHAR(120) NOT NULL,
    no_wa_wali      VARCHAR(30) NOT NULL,
    wali_user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_santri_nama ON santri (nama_lengkap);
CREATE INDEX idx_santri_kamar ON santri (kamar_asrama);
CREATE INDEX idx_santri_wali_user_id ON santri (wali_user_id);

-- =============================================================================
-- 3. Tabel lokasi_rak (Master Rak Penyimpanan — Dikelola Admin)
-- =============================================================================
CREATE TABLE lokasi_rak (
    id              SERIAL PRIMARY KEY,
    kode_rak        VARCHAR(40) NOT NULL UNIQUE,
    keterangan      VARCHAR(150),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 4. Tabel paket_logistik (Transaksi Utama Paket / Titipan)
-- =============================================================================
CREATE TABLE paket_logistik (
    id                      SERIAL PRIMARY KEY,
    kode_paket              VARCHAR(30) NOT NULL UNIQUE,
    santri_id               INTEGER NOT NULL REFERENCES santri(id) ON DELETE RESTRICT,
    petugas_terima_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    ekspedisi               VARCHAR(60) NOT NULL,
    no_resi                 VARCHAR(80),
    nama_pengirim           VARCHAR(120) NOT NULL,
    jenis_barang            VARCHAR(30) NOT NULL CHECK (
                                jenis_barang IN (
                                    'makanan_kering',
                                    'pakaian',
                                    'buku_kitab',
                                    'perlengkapan_mandi',
                                    'uang_titipan',
                                    'lainnya'
                                )
                            ),
    lokasi_rak              VARCHAR(40) NOT NULL,
    status_paket            VARCHAR(20) NOT NULL DEFAULT 'tiba' CHECK (
                                status_paket IN ('tiba', 'siap_diambil', 'sudah_diambil', 'ditahan')
                            ),
    catatan_pemeriksaan     TEXT DEFAULT '',
    tanda_tangan_penerima   TEXT,
    nama_penerima           VARCHAR(120),
    tanggal_tiba            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    tanggal_diambil         TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_paket_santri_id ON paket_logistik (santri_id);
CREATE INDEX idx_paket_status ON paket_logistik (status_paket);
CREATE INDEX idx_paket_ekspedisi ON paket_logistik (ekspedisi);
CREATE INDEX idx_paket_tanggal_tiba ON paket_logistik (tanggal_tiba DESC);
CREATE INDEX idx_paket_lokasi_rak ON paket_logistik (lokasi_rak);
CREATE INDEX idx_paket_kode ON paket_logistik (kode_paket);

-- =============================================================================
-- 5. Tabel log_aktivitas_paket (Jejak Audit Perubahan Status)
-- =============================================================================
CREATE TABLE log_aktivitas_paket (
    id              SERIAL PRIMARY KEY,
    paket_id        INTEGER NOT NULL REFERENCES paket_logistik(id) ON DELETE CASCADE,
    status_lama     VARCHAR(20),
    status_baru     VARCHAR(20) NOT NULL CHECK (
                        status_baru IN ('tiba', 'siap_diambil', 'sudah_diambil', 'ditahan')
                    ),
    catatan         TEXT DEFAULT '',
    diubah_oleh     INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    waktu_ubah      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_log_paket_id ON log_aktivitas_paket (paket_id, waktu_ubah DESC);
CREATE INDEX idx_log_diubah_oleh ON log_aktivitas_paket (diubah_oleh);
