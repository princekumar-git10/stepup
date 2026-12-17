import type { AttendanceStatus } from '../../types';
import { ATTENDANCE_STATUS_META } from '../../types';

type BadgeVariant = AttendanceStatus | 'unmarked' | 'active' | 'inactive';

const VARIANT_STYLES: Record<
  BadgeVariant,
  { bg: string; text: string; border: string; label: string }
> = {
  present: {
    bg: 'var(--status-present-bg)',
    text: 'var(--status-present-text)',
    border: 'var(--status-present-border)',
    label: ATTENDANCE_STATUS_META.present.label,
  },
  absent: {
    bg: 'var(--status-absent-bg)',
    text: 'var(--status-absent-text)',
    border: 'var(--status-absent-border)',
    label: ATTENDANCE_STATUS_META.absent.label,
  },
  late: {
    bg: 'var(--status-late-bg)',
    text: 'var(--status-late-text)',
    border: 'var(--status-late-border)',
    label: ATTENDANCE_STATUS_META.late.label,
  },
  leave: {
    bg: 'var(--status-leave-bg)',
    text: 'var(--status-leave-text)',
    border: 'var(--status-leave-border)',
    label: ATTENDANCE_STATUS_META.leave.label,
  },
  unmarked: {
    bg: 'var(--status-unmarked-bg)',
    text: 'var(--status-unmarked-text)',
    border: 'var(--status-unmarked-border)',
    label: 'Unmarked',
  },
  active: {
    bg: 'var(--status-present-bg)',
    text: 'var(--status-present-text)',
    border: 'var(--status-present-border)',
    label: 'Active',
  },
  inactive: {
    bg: 'var(--bg-subtle)',
    text: 'var(--text-muted)',
    border: 'var(--border-default)',
    label: 'Inactive',
  },
};

export function StatusBadge({
  variant,
  labelOverride,
}: {
  variant: BadgeVariant;
  labelOverride?: string;
}) {
  const style = VARIANT_STYLES[variant];
  return (
    <span
      className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium"
      style={{
        backgroundColor: style.bg,
        color: style.text,
        borderColor: style.border,
      }}
    >
      {labelOverride ?? style.label}
    </span>
  );
}
