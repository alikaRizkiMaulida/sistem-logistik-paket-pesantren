-- =============================================================================
-- Seed Data: Sistem Paket & Logistik Pesantren TPQ / Pesantren Ulul Albab
-- Jalankan setelah schema.sql berhasil dieksekusi di Neon SQL Editor.
--
-- CATATAN KEAMANAN PASSWORD:
-- Nilai password_hash di bawah menggunakan format placeholder bcrypt/scrypt.
-- Saat menjalankan server Express/Next.js di produksi, buat ulang hash
-- menggunakan helper scrypt/bcrypt server (mis. `node -e ...`) sebelum
-- mengaktifkan login berbasis password di lingkungan publik.
-- =============================================================================

-- 1. Users (4 akun RBAC)
INSERT INTO users (username, password_hash, nama_lengkap, role, no_wa) VALUES
    ('admin',   'REPLACE_WITH_SCRYPT_HASH_FOR_ADMIN',   'Ust. Ahmad Fauzan',       'admin',   '6281234567801'),
    ('petugas', 'REPLACE_WITH_SCRYPT_HASH_FOR_PETUGAS', 'Hendra Kurniawan',        'petugas', '6281234567802'),
    ('kepsek',  'REPLACE_WITH_SCRYPT_HASH_FOR_KEPSEK',  'KH. Dr. M. Hidayatullah', 'kepsek',  '6281234567803'),
    ('ortu',    'REPLACE_WITH_SCRYPT_HASH_FOR_ORTU',    'Bpk. Budi Santoso',       'ortu',    '6281234567804')
ON CONFLICT (username) DO NOTHING;

-- 2. Lokasi Rak Penyimpanan
INSERT INTO lokasi_rak (kode_rak, keterangan) VALUES
    ('Rak A1',        'Makanan kering & snack ringan'),
    ('Rak A2',        'Makanan kering & kebutuhan dapur santri'),
    ('Rak B1',        'Pakaian & seragam asrama putra'),
    ('Rak B2',        'Pakaian & perlengkapan asrama putri'),
    ('Rak C1',        'Buku, Al-Qur''an & kitab pelajaran'),
    ('Lemari Khusus', 'Uang titipan & barang berharga / verifikasi ketat'),
    ('Rak Karantina', 'Paket ditahan sementara menunggu konfirmasi wali')
ON CONFLICT (kode_rak) DO NOTHING;

-- 3. Santri (6 data santri realistis)
-- Akun 'ortu' (Bpk. Budi Santoso) menjadi wali dari Aisyah Putri Ramadhani & Zaidan Al-Farizi
INSERT INTO santri (nis, nama_lengkap, kamar_asrama, nama_wali, no_wa_wali, wali_user_id) VALUES
    ('UA-2026-001', 'Aisyah Putri Ramadhani', 'Asrama Putri 2', 'Bpk. Budi Santoso',   '6281234567804', (SELECT id FROM users WHERE username = 'ortu')),
    ('UA-2026-002', 'Muhammad Rizky Pratama', 'Asrama Putra 1', 'Ibu Siti Aminah',     '6281298765401', NULL),
    ('UA-2026-003', 'Nabila Azzahra',         'Kelas Tahfidz',  'Bpk. Hendri Wijaya',  '6281387654302', NULL),
    ('UA-2026-004', 'Fajar Sidik Maulana',    'Asrama Putra 2', 'Ibu Ratna Sari',      '6281576543203', NULL),
    ('UA-2026-005', 'Siti Khadijah',          'Asrama Putri 1', 'Bpk. Yusuf Rahman',   '6281665432104', NULL),
    ('UA-2026-006', 'Zaidan Al-Farizi',       'Kelas Tahfidz',  'Bpk. Budi Santoso',   '6281234567804', (SELECT id FROM users WHERE username = 'ortu'))
ON CONFLICT (nis) DO NOTHING;

-- 4. Paket Logistik (10 paket dengan variasi ekspedisi, jenis barang, rak, dan status)
INSERT INTO paket_logistik (
    kode_paket, santri_id, petugas_terima_id, ekspedisi, no_resi, nama_pengirim,
    jenis_barang, lokasi_rak, status_paket, catatan_pemeriksaan, tanggal_tiba, tanggal_diambil, nama_penerima
) VALUES
(
    'PKT-2026-0001',
    (SELECT id FROM santri WHERE nis = 'UA-2026-001'),
    (SELECT id FROM users WHERE username = 'petugas'),
    'JNE', 'JNE8829103847', 'Ibu Dewi (Wali Aisyah)',
    'makanan_kering', 'Rak A1', 'siap_diambil',
    'Isi biskuit, kurma, dan susu kotak kemasan rapat. Aman sesuai aturan.',
    NOW() - INTERVAL '1 day', NULL, NULL
),
(
    'PKT-2026-0002',
    (SELECT id FROM santri WHERE nis = 'UA-2026-002'),
    (SELECT id FROM users WHERE username = 'petugas'),
    'J&T Express', 'JP4491028374', 'Toko Busana Muslim Cileungsi',
    'pakaian', 'Rak B1', 'sudah_diambil',
    '2 setel baju koko & sarung. Telah diperiksa rapi.',
    NOW() - INTERVAL '3 days', NOW() - INTERVAL '2 days', 'Muhammad Rizky Pratama'
),
(
    'PKT-2026-0003',
    (SELECT id FROM santri WHERE nis = 'UA-2026-003'),
    (SELECT id FROM users WHERE username = 'petugas'),
    'SiCepat', '002938475610', 'Pustaka Imam Syafi''i',
    'buku_kitab', 'Rak C1', 'siap_diambil',
    'Mushaf Al-Qur''an Tikrar & Kitab Riyadush Shalihin. Siap diambil di pos.',
    NOW() - INTERVAL '4 days', NULL, NULL
),
(
    'PKT-2026-0004',
    (SELECT id FROM santri WHERE nis = 'UA-2026-004'),
    (SELECT id FROM users WHERE username = 'petugas'),
    'Shopee Xpress', 'SPXID0492817263', 'Keluarga Maulana',
    'lainnya', 'Rak Karantina', 'ditahan',
    'Terdeteksi 1 unit ponsel android di dalam kardus. Ditahan sementara menunggu konfirmasi wali.',
    NOW() - INTERVAL '2 days', NULL, NULL
),
(
    'PKT-2026-0005',
    (SELECT id FROM santri WHERE nis = 'UA-2026-005'),
    (SELECT id FROM users WHERE username = 'petugas'),
    'Titipan Orang Tua', '-', 'Bpk. Yusuf Rahman',
    'uang_titipan', 'Lemari Khusus', 'siap_diambil',
    'Amplop tertutup berisi uang saku bulanan Rp300.000. Disimpan di lemari berkunci.',
    NOW() - INTERVAL '5 days', NULL, NULL
),
(
    'PKT-2026-0006',
    (SELECT id FROM santri WHERE nis = 'UA-2026-006'),
    (SELECT id FROM users WHERE username = 'petugas'),
    'JNE', 'JNE7718293041', 'Bpk. Budi Santoso',
    'buku_kitab', 'Rak C1', 'tiba',
    'Baru diterima kurir pagi ini. Menunggu giliran pemeriksaan isi.',
    NOW() - INTERVAL '3 hours', NULL, NULL
),
(
    'PKT-2026-0007',
    (SELECT id FROM santri WHERE nis = 'UA-2026-001'),
    (SELECT id FROM users WHERE username = 'petugas'),
    'AnterAja', '1000293847561', 'Toko Sabun Al-Amin',
    'perlengkapan_mandi', 'Rak B2', 'sudah_diambil',
    'Sabun, sampo, pasta gigi, dan handuk kecil. Lengkap dan aman.',
    NOW() - INTERVAL '6 days', NOW() - INTERVAL '5 days', 'Aisyah Putri Ramadhani'
),
(
    'PKT-2026-0008',
    (SELECT id FROM santri WHERE nis = 'UA-2026-002'),
    (SELECT id FROM users WHERE username = 'petugas'),
    'Titipan Orang Tua', '-', 'Ibu Siti Aminah',
    'makanan_kering', 'Rak A2', 'tiba',
    'Kue kering kaleng & abon sapi buatan rumah. Perlu pengecekan tanggal kedaluwarsa.',
    NOW() - INTERVAL '5 hours', NULL, NULL
),
(
    'PKT-2026-0009',
    (SELECT id FROM santri WHERE nis = 'UA-2026-003'),
    (SELECT id FROM users WHERE username = 'petugas'),
    'J&T Express', 'JP9918273645', 'Ibu Diah Puspita',
    'pakaian', 'Rak B2', 'siap_diambil',
    'Gamis seragam & jilbab hitam 3 pcs. Sudah dicek dan diletakkan di Rak B2.',
    NOW() - INTERVAL '4 days', NULL, NULL
),
(
    'PKT-2026-0010',
    (SELECT id FROM santri WHERE nis = 'UA-2026-006'),
    (SELECT id FROM users WHERE username = 'petugas'),
    'SiCepat', '008811223344', 'Paman Zaidan',
    'makanan_kering', 'Rak Karantina', 'ditahan',
    'Ditemukan makanan basah mudah basi tanpa kemasan vakum. Mohon segera dikomunikasikan ke wali.',
    NOW() - INTERVAL '1 day', NULL, NULL
)
ON CONFLICT (kode_paket) DO NOTHING;

-- 5. Log Aktivitas Paket (jejak awal untuk setiap paket)
INSERT INTO log_aktivitas_paket (paket_id, status_lama, status_baru, catatan, diubah_oleh, waktu_ubah)
SELECT p.id, NULL, 'tiba', 'Paket diterima di Pos Keamanan Pesantren Ulul Albab.', p.petugas_terima_id, p.tanggal_tiba
FROM paket_logistik p
WHERE NOT EXISTS (SELECT 1 FROM log_aktivitas_paket l WHERE l.paket_id = p.id);

INSERT INTO log_aktivitas_paket (paket_id, status_lama, status_baru, catatan, diubah_oleh, waktu_ubah)
SELECT p.id, 'tiba', p.status_paket, p.catatan_pemeriksaan, p.petugas_terima_id, p.tanggal_tiba + INTERVAL '1 hour'
FROM paket_logistik p
WHERE p.status_paket IN ('siap_diambil', 'ditahan', 'sudah_diambil');

INSERT INTO log_aktivitas_paket (paket_id, status_lama, status_baru, catatan, diubah_oleh, waktu_ubah)
SELECT p.id, 'siap_diambil', 'sudah_diambil', 'Paket diserahterimakan kepada ' || COALESCE(p.nama_penerima, 'santri') || '.', p.petugas_terima_id, COALESCE(p.tanggal_diambil, NOW())
FROM paket_logistik p
WHERE p.status_paket = 'sudah_diambil';
