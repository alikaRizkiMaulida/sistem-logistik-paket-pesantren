// =============================================================================
// Koneksi Neon Database (Serverless PostgreSQL) — Server-Side Only
// =============================================================================
// Cara pakai di produksi (Vercel / Next.js App Router / Serverless Functions):
//   npm install @neondatabase/serverless
//   Set environment variable DATABASE_URL di Vercel Dashboard / .env.local
//
// PENTING: File ini HANYA boleh diimpor di sisi server (API routes / Server
// Components / server.ts). Jangan pernah mengekspos DATABASE_URL ke browser.
// =============================================================================

import { neon } from '@neondatabase/serverless';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    'Environment variable DATABASE_URL belum disetel. Tambahkan koneksi Neon PostgreSQL di file .env.local atau Vercel Environment Variables.'
  );
}

/**
 * Tagged template SQL parameterized client dari Neon.
 * Contoh aman (anti SQL Injection):
 *   const rows = await sql`SELECT * FROM santri WHERE id = ${id}`;
 */
export const sql = neon(databaseUrl);

/**
 * Contoh helper query untuk API Route Vercel / Next.js App Router.
 * Seluruh parameter diikat secara parameterized melalui tagged template sql`...`.
 */
export async function getPaketWithSantri({ santriId, status, ekspedisi, search }) {
  const rows = await sql`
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
      p.no_resi,
      p.nama_pengirim,
      p.jenis_barang,
      p.lokasi_rak,
      p.status_paket,
      p.catatan_pemeriksaan,
      p.tanda_tangan_penerima,
      p.nama_penerima,
      p.tanggal_tiba,
      p.tanggal_diambil,
      p.created_at
    FROM paket_logistik p
    INNER JOIN santri s ON s.id = p.santri_id
    INNER JOIN users u ON u.id = p.petugas_terima_id
    WHERE (${santriId ?? null}::int IS NULL OR p.santri_id = ${santriId ?? null}::int)
      AND (${status ?? null}::text IS NULL OR p.status_paket = ${status ?? null}::text)
      AND (${ekspedisi ?? null}::text IS NULL OR p.ekspedisi = ${ekspedisi ?? null}::text)
      AND (
        ${search ?? null}::text IS NULL
        OR p.kode_paket ILIKE '%' || ${search ?? ''} || '%'
        OR COALESCE(p.no_resi, '') ILIKE '%' || ${search ?? ''} || '%'
        OR s.nama_lengkap ILIKE '%' || ${search ?? ''} || '%'
        OR p.nama_pengirim ILIKE '%' || ${search ?? ''} || '%'
      )
    ORDER BY p.tanggal_tiba DESC
  `;
  return rows;
}
