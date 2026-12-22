import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  PackagePlus,
  Sun,
  Users,
  Printer,
} from 'lucide-react';
import { apiRequest, downloadAuthenticatedCsv, setAuthToken } from './lib/api';
import { ROLE_LABELS } from './lib/format';
import type { DashboardStats, Paket, RakLocation, Santri, User } from './types';
import { BrandMark } from './components/BrandMark';
import { LoginView } from './components/LoginView';
import { DashboardStatsView } from './components/DashboardStats';
import { PackageList } from './components/PackageList';
import { PackageForm } from './components/PackageForm';
import { SantriManager } from './components/SantriManager';
import { ParentPortal } from './components/ParentPortal';
import { SignatureModal } from './components/SignatureModal';
import { StatusModal } from './components/StatusModal';
import { PackageDetailModal } from './components/PackageDetailModal';
import { PrintableExecutiveReport, PrintablePackageLabel } from './components/PrintViews';

type TabKey = 'dashboard' | 'paket' | 'input' | 'santri' | 'ortu';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('ua-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [paketList, setPaketList] = useState<Paket[]>([]);
  const [santriList, setSantriList] = useState<Santri[]>([]);
  const [rakList, setRakList] = useState<RakLocation[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [detailPaket, setDetailPaket] = useState<Paket | null>(null);
  const [statusPaket, setStatusPaket] = useState<Paket | null>(null);
  const [signaturePaket, setSignaturePaket] = useState<Paket | null>(null);
  const [printMode, setPrintMode] = useState<{ type: 'label'; paket: Paket } | { type: 'report' } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('ua-theme', theme);
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setLoadingData(true);
    setErrorBanner(null);
    try {
      const [pRes, sRes, rRes, stRes] = await Promise.all([
        apiRequest<{ data: Paket[] }>('/api/paket'),
        apiRequest<{ data: Santri[] }>('/api/santri'),
        apiRequest<{ data: RakLocation[] }>('/api/rak'),
        apiRequest<DashboardStats>('/api/stats'),
      ]);
      setPaketList(pRes.data);
      setSantriList(sRes.data);
      setRakList(rRes.data);
      setStats(stRes);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gagal memuat data.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  function handleLoginSuccess(token: string, loggedUser: User) {
    setAuthToken(token);
    setUser(loggedUser);
    setStatusFilter('all');
    if (loggedUser.role === 'ortu') {
      setActiveTab('ortu');
    } else {
      setActiveTab('dashboard');
    }
    void loadWorkspaceData();
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setPaketList([]);
    setSantriList([]);
    setStats(null);
  }

  async function handleDeletePaket(id: number) {
    try {
      await apiRequest(`/api/paket/${id}`, { method: 'DELETE' });
      showToast('Paket berhasil dihapus.');
      await loadWorkspaceData();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gagal menghapus paket.');
    }
  }

  async function handleExportCsv() {
    try {
      const filename = `laporan-paket-ulul-albab-${new Date().toISOString().slice(0, 10)}.csv`;
      await downloadAuthenticatedCsv(filename);
      showToast('File CSV berhasil diunduh.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gagal mengunduh CSV.');
    }
  }

  function triggerPrintLabel(paket: Paket) {
    setPrintMode({ type: 'label', paket });
    setTimeout(() => {
      window.print();
    }, 120);
  }

  function triggerPrintReport() {
    setPrintMode({ type: 'report' });
    setTimeout(() => {
      window.print();
    }, 120);
  }

  useEffect(() => {
    const clearAfterPrint = () => setPrintMode(null);
    window.addEventListener('afterprint', clearAfterPrint);
    return () => window.removeEventListener('afterprint', clearAfterPrint);
  }, []);

  if (!user) {
    return (
      <LoginView
        onSuccess={handleLoginSuccess}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />
    );
  }

  const navItems: { key: TabKey; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] =
    user.role === 'ortu'
      ? [{ key: 'ortu', label: 'Paket Ananda', shortLabel: 'Paket', icon: Package }]
      : [
          { key: 'dashboard', label: 'Ringkasan', shortLabel: 'Ringkasan', icon: LayoutDashboard },
          { key: 'paket', label: 'Daftar Paket', shortLabel: 'Paket', icon: Package },
          ...(user.role === 'admin' || user.role === 'petugas'
            ? [{ key: 'input' as TabKey, label: 'Catat Paket', shortLabel: 'Input', icon: PackagePlus }]
            : []),
          ...(user.role === 'admin'
            ? [{ key: 'santri' as TabKey, label: 'Santri & Rak', shortLabel: 'Santri', icon: Users }]
            : []),
        ];

  return (
    <>
      {/* Print-only layouts */}
      {printMode?.type === 'label' && <PrintablePackageLabel paket={printMode.paket} />}
      {printMode?.type === 'report' && stats && (
        <PrintableExecutiveReport
          stats={stats}
          paketList={paketList}
          printedBy={user.nama_lengkap}
        />
      )}

      {/* Main interactive app (hidden in print) */}
      <div className="no-print min-h-screen flex bg-[var(--bg-body)] text-[var(--text-main)]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-card)] sticky top-0 h-screen">
          <div className="px-5 py-5 flex items-center gap-3 border-b border-[var(--border-subtle)]">
            <BrandMark size={36} />
            <div className="min-w-0">
              <div className="text-base font-bold tracking-tight truncate">Ulul Albab</div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">Logistik Pesantren</div>
            </div>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navigasi utama">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2F5D7C] text-white'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {(user.role === 'kepsek' || user.role === 'admin') && (
              <div className="pt-4 mt-4 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={triggerPrintReport}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-subtle)] flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>Cetak Laporan Resmi</span>
                </button>
              </div>
            )}
          </nav>

          <div className="p-4 border-t border-[var(--border-subtle)] space-y-3">
            <div className="px-1">
              <div className="text-sm font-semibold text-[var(--text-main)] truncate">
                {user.nama_lengkap}
              </div>
              <div className="text-xs text-[var(--text-muted)] truncate">
                {ROLE_LABELS[user.role]}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="flex-1 min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center gap-1.5 cursor-pointer"
                title="Keluar"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile / Tablet Compact Sticky Top Bar */}
          <header className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/92 backdrop-blur-md flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandMark size={30} />
              <span className="text-sm font-bold tracking-tight truncate">Ulul Albab</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                aria-label="Ganti tema"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                aria-label="Keluar"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Desktop Contextual Top Bar */}
          <header className="hidden lg:flex items-center justify-between gap-8 px-8 h-16 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]">
            <div className="text-sm font-medium text-[var(--text-muted)] whitespace-nowrap">
              Yayasan Adrikma Ulul Albab <span aria-hidden="true" className="mx-1.5">/</span>
              <span className="text-[var(--text-main)] font-semibold">
                {navItems.find((n) => n.key === activeTab)?.label ?? 'Ringkasan'}
              </span>
            </div>
            <div className="text-xs text-[var(--text-muted)] whitespace-nowrap">
              {ROLE_LABELS[user.role]}
            </div>
          </header>

          <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-10">
            {errorBanner && (
              <div
                role="alert"
                className="mb-5 px-4 py-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm flex items-center justify-between gap-3"
              >
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="text-xs font-semibold underline cursor-pointer shrink-0"
                >
                  Tutup
                </button>
              </div>
            )}

            {loadingData && !stats ? (
              <div className="space-y-4">
                <div className="h-36 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] animate-pulse" />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-28 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] animate-pulse" />
                  ))}
                </div>
              </div>
            ) : (
              <>
                {activeTab === 'dashboard' && stats && user.role !== 'ortu' && (
                  <DashboardStatsView
                    stats={stats}
                    paketList={paketList}
                    role={user.role}
                    userName={user.nama_lengkap}
                    onQuickAdd={() => setActiveTab('input')}
                    onPrintReport={triggerPrintReport}
                    onExportCsv={handleExportCsv}
                    onFilterStatus={(st) => {
                      setStatusFilter(st);
                      setActiveTab('paket');
                    }}
                    onOpenDetail={(p) => setDetailPaket(p)}
                  />
                )}

                {activeTab === 'paket' && user.role !== 'ortu' && (
                  <PackageList
                    paketList={paketList}
                    rakList={rakList}
                    role={user.role}
                    operatorName={user.nama_lengkap}
                    initialStatusFilter={statusFilter}
                    onStatusFilterChange={setStatusFilter}
                    onOpenDetail={(p) => setDetailPaket(p)}
                    onOpenStatus={(p) => setStatusPaket(p)}
                    onOpenSignature={(p) => setSignaturePaket(p)}
                    onPrintLabel={triggerPrintLabel}
                    onDelete={handleDeletePaket}
                  />
                )}

                {activeTab === 'input' && (user.role === 'admin' || user.role === 'petugas') && (
                  <PackageForm
                    santriList={santriList}
                    rakList={rakList}
                    operatorName={user.nama_lengkap}
                    onCreated={async () => {
                      showToast('Paket masuk berhasil dicatat.');
                      await loadWorkspaceData();
                    }}
                    onPrintLabel={triggerPrintLabel}
                    onGoToList={() => setActiveTab('paket')}
                  />
                )}

                {activeTab === 'santri' && user.role === 'admin' && (
                  <SantriManager
                    santriList={santriList}
                    rakList={rakList}
                    onRefresh={loadWorkspaceData}
                    onExportCsv={handleExportCsv}
                  />
                )}

                {activeTab === 'ortu' && user.role === 'ortu' && (
                  <ParentPortal
                    userName={user.nama_lengkap}
                    santriList={santriList}
                    paketList={paketList}
                    onOpenDetail={(p) => setDetailPaket(p)}
                  />
                )}
              </>
            )}
          </main>
        </div>

        {/* Mobile Bottom Tab Bar */}
        {navItems.length > 1 && (
          <nav
            className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/95 backdrop-blur-md pb-safe"
            aria-label="Navigasi bawah"
          >
            <div
              className="grid h-16 items-center"
              style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={`h-full flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      active ? 'text-[#2F5D7C] dark:text-[#68A6CF] font-semibold' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* Modals */}
        {detailPaket && (
          <PackageDetailModal
            paket={detailPaket}
            role={user.role}
            operatorName={user.nama_lengkap}
            onClose={() => setDetailPaket(null)}
            onPrintLabel={triggerPrintLabel}
          />
        )}

        {statusPaket && (
          <StatusModal
            paket={statusPaket}
            rakList={rakList}
            operatorName={user.nama_lengkap}
            onClose={() => setStatusPaket(null)}
            onUpdated={async () => {
              setStatusPaket(null);
              showToast('Status pemeriksaan paket diperbarui.');
              await loadWorkspaceData();
            }}
          />
        )}

        {signaturePaket && (
          <SignatureModal
            paket={signaturePaket}
            onClose={() => setSignaturePaket(null)}
            onSaved={async () => {
              setSignaturePaket(null);
              showToast('Serah terima selesai. Tanda tangan digital tersimpan.');
              await loadWorkspaceData();
            }}
          />
        )}

        {/* Toast feedback */}
        {toast && (
          <div
            role="status"
            className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 px-4 py-3 rounded-xl bg-[#1E3A52] text-white text-sm font-medium shadow-lg border border-white/10"
          >
            {toast}
          </div>
        )}
      </div>
    </>
  );
}
