import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, User as UserIcon, Sun, Moon, ArrowRight } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Role, User } from '../types';
import { BrandMark } from './BrandMark';

interface LoginViewProps {
  onSuccess: (token: string, user: User) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const DEMO_ROLES: { role: Role; title: string; username: string; desc: string }[] = [
  {
    role: 'admin',
    title: 'Admin Logistik',
    username: 'admin',
    desc: 'Akses penuh: santri, rak, hapus paket & export CSV',
  },
  {
    role: 'petugas',
    title: 'Petugas Pos',
    username: 'petugas',
    desc: 'Input paket, verifikasi, tanda tangan & WhatsApp',
  },
  {
    role: 'kepsek',
    title: 'Kepala Sekolah',
    username: 'kepsek',
    desc: 'Executive dashboard read-only & cetak laporan resmi',
  },
  {
    role: 'ortu',
    title: 'Orang Tua / Wali',
    username: 'ortu',
    desc: 'Lacak kiriman khusus ananda secara privat',
  },
];

export function LoginView({ onSuccess, theme, onToggleTheme }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState<Role | null>(null);
  const [allowDemoLogin, setAllowDemoLogin] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/meta')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (typeof data?.allowDemoLogin === 'boolean') {
          setAllowDemoLogin(data.allowDemoLogin);
        }
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoEnter(role: Role) {
    setError(null);
    setDemoLoadingRole(role);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/demo-session', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka sesi demo.');
    } finally {
      setDemoLoadingRole(null);
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg-body)] text-[var(--text-main)]">
      {/* Left Identity Panel */}
      <div className="relative lg:w-[46%] xl:w-[44%] bg-[#1E3A52] text-white overflow-hidden flex flex-col justify-between p-8 sm:p-10 lg:p-12">
        <div className="absolute inset-0 islamic-pattern-subtle pointer-events-none" />
        <div
          className="absolute -bottom-24 -right-24 w-72 h-72 rounded-full opacity-15 pointer-events-none"
          style={{ background: 'radial-gradient(circle, #C9A24B 0%, transparent 70%)' }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark size={40} />
            <div>
              <div className="text-lg font-bold tracking-tight leading-tight">Ulul Albab</div>
              <div className="text-xs text-slate-300 leading-tight">Logistik &amp; Paket Santri</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl border border-white/15 bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
            aria-label="Ganti tema tampilan"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="relative z-10 my-8 lg:my-0 max-w-md">
          <p className="font-arabic text-2xl sm:text-3xl text-[#E5C97B] mb-2 leading-relaxed">
            الأَمَانَةُ
          </p>
          <h1 className="text-2xl sm:text-3xl xl:text-4xl font-bold tracking-tight leading-tight text-balance">
            Menjaga Setiap Titipan dengan Tertib dan Transparan
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-200 leading-relaxed">
            Sistem pencatatan paket masuk, pemeriksaan aturan barang, penataan rak, serah terima bertanda tangan digital, serta notifikasi WhatsApp untuk Pesantren TPQ / Pesantren Ulul Albab.
          </p>
        </div>

        <div className="relative z-10 pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <span>Yayasan Adrikma Ulul Albab</span>
          <span>Cileungsi, Bogor</span>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10 lg:p-14 relative">
        <button
          type="button"
          onClick={onToggleTheme}
          className="hidden lg:flex absolute top-6 right-6 items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
        </button>

        <div className="w-full max-w-md">
          <div className="mb-7">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">
              Masuk ke Sistem
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-1.5">
              Gunakan akun resmi pesantren atau pilih peran di bawah untuk melihat antarmuka.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 px-4 py-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-medium text-[var(--text-main)] mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: petugas"
                  required
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40 focus:border-[#2F5D7C]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[var(--text-main)] mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  required
                  className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-main)] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F5D7C]/40 focus:border-[#2F5D7C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded-xl bg-[#2F5D7C] hover:bg-[#1E3A52] text-white font-semibold text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{loading ? 'Memverifikasi...' : 'Masuk'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {allowDemoLogin && (
            <div className="mt-8 pt-6 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck className="w-4 h-4 text-[#C9A24B]" />
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  Akses Cepat Peran (Mode Pratinjau)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEMO_ROLES.map((item) => (
                  <button
                    key={item.role}
                    type="button"
                    disabled={demoLoadingRole !== null}
                    onClick={() => handleDemoEnter(item.role)}
                    className="text-left p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[#2F5D7C] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--text-main)]">
                        {item.title}
                      </span>
                      <span className="text-[11px] font-mono-data text-[var(--text-muted)]">
                        {demoLoadingRole === item.role ? '...' : item.username}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-1 leading-snug">
                      {item.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
