import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  CheckSquare,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ACADEMY_TIMEZONE } from '../utils/date';
import { InstallAppButton } from './InstallAppButton';
import { Modal } from './ui/Modal';

export function AppLayout() {
  const { profile, signOut, updateOwnName } = useAuth();
  const { showToast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [nameInput, setNameInput] = useState(profile?.full_name ?? '');
  const [savingName, setSavingName] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNameInput(profile?.full_name ?? '');
  }, [profile?.full_name]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isTeacher = profile?.role === 'teacher';

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { to: '/attendance', label: 'Take Attendance', icon: CheckSquare, show: isTeacher },
    { to: '/students', label: 'Students', icon: Users, show: true },
    { to: '/reports', label: 'Reports', icon: BarChart3, show: true },
  ].filter((item) => item.show);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      showToast('error', 'Display name cannot be empty.');
      return;
    }
    setSavingName(true);
    try {
      await updateOwnName(nameInput);
      showToast('success', 'Profile updated.');
      setSettingsOpen(false);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--bg-canvas)]/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.jpg"
                alt="StepUp Academy Logo"
                className="h-11 w-auto object-contain mix-blend-multiply"
              />
              <div className="hidden sm:block">
                <div className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
                  STEP UP ACADEMY
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  CBSE Physics · Classes 11th &amp; 12th
                </div>
              </div>
            </div>

            {/* Desktop Navigation (4 primary sections) */}
            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `flex items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors ${isActive
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <InstallAppButton variant="header" />
            {/* Separate Profile Menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm hover:bg-[var(--bg-subtle)]"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                  <User className="h-4 w-4" />
                </div>
                <div className="hidden text-left sm:block">
                  <div className="text-xs font-semibold leading-tight text-[var(--text-primary)]">
                    {profile?.full_name}
                  </div>
                  <div className="text-[11px] leading-tight text-[var(--text-muted)]">
                    {profile?.role === 'owner' ? 'Owner / Admin' : 'Teacher'}
                  </div>
                </div>
                <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-md)]"
                >
                  <div className="border-b border-[var(--border-default)] px-3 py-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {profile?.full_name}
                    </p>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {profile?.email}
                    </p>
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                      <ShieldCheck className="h-3 w-3" />
                      {profile?.role === 'owner' ? 'Owner (Read-Only)' : 'Teacher Access'}
                    </span>
                  </div>

                  <InstallAppButton
                    variant="menu"
                    onInstalled={() => setMenuOpen(false)}
                  />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setSettingsOpen(true);
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-left text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  >
                    <Settings className="h-4 w-4" />
                    Account Settings
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={async () => {
                      setMenuOpen(false);
                      await signOut();
                    }}
                    className="flex w-full items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-left text-sm text-[var(--status-absent-text)] hover:bg-[var(--status-absent-bg)]"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 md:pb-10">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Primary"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-default)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="flex items-center justify-around px-2 py-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 rounded-[var(--radius-md)] px-3 py-1.5 text-[11px] font-medium ${isActive
                    ? 'text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)]'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Account Settings Modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Account Settings"
        description="Manage your STEP UP ACADEMY profile details."
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label
              htmlFor="profile-name"
              className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
            >
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
              <div className="text-xs text-[var(--text-muted)]">Email</div>
              <div className="mt-0.5 truncate text-sm font-medium text-[var(--text-primary)]">
                {profile?.email}
              </div>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
              <div className="text-xs text-[var(--text-muted)]">Role</div>
              <div className="mt-0.5 text-sm font-medium text-[var(--text-primary)]">
                {profile?.role === 'owner' ? 'Owner / Admin (Read-Only)' : 'Teacher'}
              </div>
            </div>
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
            Academy Timezone: <span className="font-semibold">{ACADEMY_TIMEZONE}</span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="rounded-[var(--radius-md)] border border-[var(--border-default)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingName}
              className="rounded-[var(--radius-md)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
            >
              {savingName ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
