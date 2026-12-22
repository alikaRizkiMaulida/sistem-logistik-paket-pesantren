# Panduan Setup Neon Database & Deploy ke Vercel

Sistem Paket & Logistik Pesantren Ulul Albab dirancang siap pakai dengan **Neon Database (Serverless PostgreSQL)** dan **Vercel**.

## 1. Struktur Folder Proyek

```text
├── schema.sql                # DDL 5 tabel PostgreSQL + Foreign Key + Index
├── seed.sql                  # Data awal realistis (4 user, 6 santri, 10 paket)
├── lib/
│   └── db.js                 # Koneksi Neon (@neondatabase/serverless) server-side
├── server.ts                 # API Express lengkap (dev & live preview)
├── data/                     # Penyimpanan lokal otomatis saat DATABASE_URL belum disetel
├── src/
│   ├── main.tsx              # Entry React
│   ├── index.css             # Tailwind v4 + CSS Variables + Dark Mode + @media print
│   ├── types.ts              # Tipe TypeScript bersama
│   ├── lib/
│   │   ├── api.ts            # Fetch wrapper berautentikasi Bearer (di memori React)
│   │   └── format.ts         # Format tanggal, status, jenis barang, & link WhatsApp aman
│   ├── components/
│   │   ├── BrandMark.tsx     # Logo & pola geometris Islami SVG
│   │   ├── LoginView.tsx     # Login RBAC + pilihan peran demo
│   │   ├── TrackingStepper.tsx # Stepper 4 tahap (Tiba → Diperiksa → Siap → Diterima)
│   │   ├── SignatureModal.tsx  # Modal Serah Terima + Canvas Tanda Tangan Digital
│   │   ├── StatusModal.tsx     # Modal Verifikasi & Update Status + Lokasi Rak
│   │   ├── PackageDetailModal.tsx # Detail, Timeline Log, & Tanda Tangan
│   │   ├── PrintViews.tsx      # Struk/Label Paket & Laporan Resmi (@media print)
│   │   ├── PackageForm.tsx     # Form input paket masuk mobile-first
│   │   ├── PackageList.tsx     # Tabel desktop / kartu mobile + filter lengkap
│   │   ├── DashboardStats.tsx  # KPI & Grafik Batang CSS murni
│   │   ├── SantriManager.tsx   # CRUD Santri & Lokasi Rak (Admin)
│   │   └── ParentPortal.tsx    # Portal Pelacakan Khusus Orang Tua (privasi terjaga)
│   └── App.tsx               # Shell aplikasi, sidebar desktop, tab bar mobile, RBAC
├── .env.example              # Template environment variables
└── package.json
```

## 2. Setup Neon Database (Serverless PostgreSQL)

1. Buat akun di [neon.tech](https://neon.tech) lalu buat project baru (region disarankan: `Singapore / ap-southeast-1` agar latensi ke Bogor rendah).
2. Buka menu **SQL Editor** di dashboard Neon.
3. Jalankan seluruh isi file `schema.sql`.
4. Jalankan seluruh isi file `seed.sql`.
5. Salin **Connection String** (format `postgresql://...sslmode=require`) dari halaman **Connection Details**.

## 3. Instalasi Driver di Proyek Vercel / Next.js

```bash
npm install @neondatabase/serverless
```

Salin file `lib/db.js` ke folder `lib/` pada proyek Vercel atau Next.js App Router Anda, lalu gunakan `sql` tagged template untuk setiap query parameterized.

## 4. Environment Variables di Vercel

Di **Vercel Dashboard → Project Settings → Environment Variables**, tambahkan:

- `DATABASE_URL` = connection string dari Neon (tanpa awalan `VITE_` atau `NEXT_PUBLIC_`)
- `SESSION_SECRET` = string acak panjang (minimal 32 karakter)

Deploy menggunakan `vercel --prod` atau hubungkan repositori GitHub ke Vercel.

## 5. Daftar Endpoint RESTful API

| Method | Endpoint | Hak Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Publik | Autentikasi username & password (verifikasi `scrypt`) |
| `GET` | `/api/auth/me` | Terautentikasi | Mengambil sesi aktif |
| `POST` | `/api/auth/logout` | Terautentikasi | Mengakhiri sesi |
| `GET` | `/api/santri` | Semua role | `ortu` otomatis difilter hanya anaknya sendiri |
| `POST` | `/api/santri` | `admin` | Tambah santri baru |
| `PUT` | `/api/santri/:id` | `admin` | Edit data santri |
| `DELETE` | `/api/santri/:id` | `admin` | Hapus santri (jika belum punya paket) |
| `GET` | `/api/rak` | Semua role | Daftar lokasi rak |
| `POST` | `/api/rak` | `admin` | Tambah lokasi rak baru |
| `DELETE` | `/api/rak/:id` | `admin` | Hapus lokasi rak |
| `GET` | `/api/paket` | Semua role | Filter `santri_id`, `status`, `ekspedisi`, `q` |
| `POST` | `/api/paket` | `admin`, `petugas` | Catat paket masuk baru + kode otomatis |
| `PATCH` | `/api/paket/:id/status` | `admin`, `petugas` | Update status, rak, catatan + log aktivitas |
| `PATCH` | `/api/paket/:id/serah-terima` | `admin`, `petugas` | Simpan tanda tangan Base64 & ubah ke `sudah_diambil` |
| `DELETE` | `/api/paket/:id` | `admin` | Hapus paket |
| `GET` | `/api/stats` | Semua role | Ringkasan KPI, distribusi ekspedisi & jenis barang |
| `GET` | `/api/export/csv` | `admin` | Download CSV UTF-8 BOM aman |
