import { Download } from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';

interface InstallAppButtonProps {
  variant?: 'header' | 'menu' | 'login';
  onInstalled?: () => void;
}

export function InstallAppButton({ variant = 'header', onInstalled }: InstallAppButtonProps) {
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();

  if (isInstalled || !canInstall) {
    return null;
  }

  const handleClick = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      onInstalled?.();
    }
  };

  if (variant === 'menu') {
    return (
      <button
        type="button"
        role="menuitem"
        onClick={handleClick}
        className="mt-1 flex w-full items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-left text-sm font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)]"
      >
        <Download className="h-4 w-4" />
        Install App
      </button>
    );
  }

  if (variant === 'login') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-subtle)] py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)]"
      >
        <Download className="h-4 w-4" />
        <span>Download / Install Android App</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
      title="Install StepUp Academy on your device"
    >
      <Download className="h-3.5 w-3.5" />
      <span>Install App</span>
    </button>
  );
}
