import { AlertTriangle, Check, Package, ShieldCheck, Box } from 'lucide-react';
import type { StatusPaket } from '../types';

interface TrackingStepperProps {
  status: StatusPaket;
}

const STEPS = [
  { key: 'tiba', label: 'Diterima di Pos', desc: 'Tercatat kurir', icon: Package },
  { key: 'diperiksa', label: 'Diperiksa', desc: 'Cek keamanan', icon: ShieldCheck },
  { key: 'siap_diambil', label: 'Siap Diambil', desc: 'Disimpan di rak', icon: Box },
  { key: 'sudah_diambil', label: 'Diterima Santri', desc: 'Selesai', icon: Check },
];

export function TrackingStepper({ status }: TrackingStepperProps) {
  const isHeld = status === 'ditahan';
  const activeIndex =
    status === 'tiba'
      ? 0
      : status === 'ditahan'
      ? 1
      : status === 'siap_diambil'
      ? 2
      : 3;

  return (
    <div className="w-full">
      <div className="grid grid-cols-4 gap-2">
        {STEPS.map((step, idx) => {
          const isCompleted = !isHeld && idx < activeIndex;
          const isCurrent = idx === activeIndex;
          const Icon = isHeld && idx === 1 ? AlertTriangle : step.icon;

          const circleBg = isHeld && idx === 1
            ? '#DC2626'
            : isCompleted
            ? '#16A34A'
            : isCurrent
            ? status === 'siap_diambil'
              ? '#2563EB'
              : status === 'sudah_diambil'
              ? '#16A34A'
              : '#D97706'
            : 'var(--bg-subtle)';

          const iconColor =
            isCompleted || isCurrent ? '#FFFFFF' : 'var(--text-muted)';

          return (
            <div key={step.key} className="relative flex flex-col items-center text-center">
              {idx < STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className="absolute top-4 left-1/2 w-full h-0.5 -z-0"
                  style={{
                    backgroundColor:
                      !isHeld && idx < activeIndex ? '#16A34A' : 'var(--border-subtle)',
                  }}
                />
              )}

              <div
                className="relative z-10 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
                style={{ backgroundColor: circleBg, color: iconColor }}
              >
                <Icon className="w-4 h-4" />
              </div>

              <span className="mt-2 text-[11px] sm:text-xs font-semibold text-[var(--text-main)] leading-tight">
                {isHeld && idx === 1 ? 'Ditahan' : step.label}
              </span>
              <span className="text-[10px] sm:text-[11px] text-[var(--text-muted)] hidden sm:block mt-0.5">
                {isHeld && idx === 1 ? 'Konfirmasi wali' : step.desc}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
