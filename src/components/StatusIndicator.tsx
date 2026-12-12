import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
} from 'lucide-react';
import type { ValidationStatus } from '../shared/types.ts';

interface StatusIndicatorProps {
  status: ValidationStatus;
  compact?: boolean;
}

const STATUS_META: Record<
  ValidationStatus,
  {
    label: string;
    colorClass: string;
    icon: typeof CheckCircle2;
  }
> = {
  verified: {
    label: 'Verified',
    colorClass: 'text-[#2E6F4E]',
    icon: CheckCircle2,
  },
  calculation_mismatch: {
    label: 'Calculation mismatch',
    colorClass: 'text-[#672F29]',
    icon: AlertOctagon,
  },
  missing_info: {
    label: 'Missing fields',
    colorClass: 'text-[#85827C]',
    icon: HelpCircle,
  },
  needs_review: {
    label: 'Needs review',
    colorClass: 'text-[#C76B48]',
    icon: AlertTriangle,
  },
};

export function StatusIndicator({
  status,
  compact = false,
}: StatusIndicatorProps) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 ${
        compact ? 'text-xs' : 'text-sm'
      } ${meta.colorClass}`}
    >
      <Icon className={compact ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'} />
      <span>{meta.label}</span>
    </span>
  );
}
