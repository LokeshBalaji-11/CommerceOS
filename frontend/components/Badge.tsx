import React from 'react';
import { clsx } from 'clsx';

export type BadgeTone =
  | 'concierge'
  | 'merchant'
  | 'ops'
  | 'fulfillment'
  | 'sentinel'
  | 'success'
  | 'danger'
  | 'warning'
  | 'neutral';

interface BadgeProps {
  agent?: BadgeTone;
  pulse?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ agent = 'concierge', pulse = true, children, className }: BadgeProps) {
  const agentStyles: Record<BadgeTone, string> = {
    concierge: 'bg-[#5EEAD4]/12 text-[#5EEAD4] border-[#5EEAD4]/30',
    merchant: 'bg-[#F5B94A]/12 text-[#F5B94A] border-[#F5B94A]/30',
    ops: 'bg-[#7C9CFF]/12 text-[#7C9CFF] border-[#7C9CFF]/30',
    fulfillment: 'bg-[#FF7AB6]/12 text-[#FF7AB6] border-[#FF7AB6]/30',
    sentinel: 'bg-[#A78BFA]/12 text-[#C4B5FD] border-[#A78BFA]/30',
    success: 'bg-[#3DDC97]/12 text-[#3DDC97] border-[#3DDC97]/30',
    danger: 'bg-[#FF5C5C]/12 text-[#FF8A8A] border-[#FF5C5C]/30',
    warning: 'bg-amber-400/12 text-amber-300 border-amber-400/30',
    neutral: 'bg-white/[0.06] text-neutral-300 border-white/15',
  };

  return (
    <span
      className={clsx(
        'px-2.5 py-0.5 text-[10px] font-mono font-medium uppercase tracking-wider rounded-full border inline-flex items-center gap-1.5 whitespace-nowrap',
        agentStyles[agent],
        className
      )}
    >
      {pulse && <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />}
      {children}
    </span>
  );
}
