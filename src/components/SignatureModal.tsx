import { FormEvent, useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Paket } from '../types';

interface SignatureModalProps {
  paket: Paket;
  onClose: () => void;
  onSaved: (updated: Paket) => void;
}

export function SignatureModal({ paket, onClose, onSaved }: SignatureModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const [hasStroke, setHasStroke] = useState(false);
  const [namaPenerima, setNamaPenerima] = useState(paket.santri_nama);
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(300, Math.floor(rect.width * dpr));
    canvas.height = Math.max(180, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPoint(e);
    lastPointRef.current = pt;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
      ctx.stroke();
      setHasStroke(true);
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !canvasRef.current || !lastPointRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
    setHasStroke(true);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    drawingRef.current = false;
    lastPointRef.current = null;
    if (canvasRef.current?.hasPointerCapture(e.pointerId)) {
      canvasRef.current.releasePointerCapture(e.pointerId);
    }
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, rect.width, rect.height);
    setHasStroke(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!hasStroke || !canvasRef.current) {
      setError('Mohon santri membubuhkan tanda tangan pada kotak di atas terlebih dahulu.');
      return;
    }
    if (!namaPenerima.trim()) {
      setError('Nama penerima wajib diisi.');
      return;
    }

    const dataUrl = canvasRef.current.toDataURL('image/png');
    setSaving(true);
    try {
      const res = await apiRequest<{ data: Paket }>(`/api/paket/${paket.id}/serah-terima`, {
        method: 'PATCH',
        body: JSON.stringify({
          nama_penerima: namaPenerima.trim(),
          tanda_tangan_penerima: dataUrl,
          catatan: catatan.trim(),
        }),
      });
      onSaved(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tanda tangan serah terima.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sig-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden max-h-[92vh] flex flex-col">
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mt-3 sm:hidden" />

        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div>
            <h2 id="sig-title" className="text-base font-bold text-[var(--text-main)]">
              Serah Terima &amp; Tanda Tangan
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              <span className="font-mono-data">{paket.kode_paket}</span> · {paket.santri_nama} ({paket.lokasi_rak})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="sig-penerima" className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
              Nama Penerima (Santri / Perwakilan)
            </label>
            <input
              id="sig-penerima"
              type="text"
              value={namaPenerima}
              onChange={(e) => setNamaPenerima(e.target.value)}
              required
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[var(--text-main)]">
                Tanda Tangan Digital
              </span>
              <button
                type="button"
                onClick={clearCanvas}
                className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center gap-1 cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Ulangi</span>
              </button>
            </div>
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-white overflow-hidden">
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full h-44 touch-none cursor-crosshair block"
                aria-label="Kanvas tanda tangan penerima"
              />
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              Tanda tangani langsung menggunakan jari atau stylus di layar perangkat.
            </p>
          </div>

          <div>
            <label htmlFor="sig-catatan" className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
              Catatan Serah Terima <span className="font-normal text-[var(--text-muted)]">(opsional)</span>
            </label>
            <input
              id="sig-catatan"
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Diambil bersama ustadz pembina kamar"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-body)] text-[var(--text-main)] text-sm"
            />
          </div>

          <div className="pt-1 flex gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <PenTool className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Selesaikan Serah Terima'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-main)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              Batal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
