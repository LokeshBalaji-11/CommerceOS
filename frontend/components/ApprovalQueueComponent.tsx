"use client";

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx } from 'clsx';
import { Check, RotateCcw, X } from 'lucide-react';
import type { ApprovalQueueItem } from '../src/contracts/types';
import { Button } from './Button';

interface ApprovalQueueProps {
  items: ApprovalQueueItem[];
  onDecide: (proposalId: string, decision: 'approve' | 'reject' | 'rollback') => void;
}

function parsePayload(raw: string): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.fromEntries(
        Object.entries(parsed).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : String(v)])
      );
    }
    return { raw };
  } catch {
    return { raw };
  }
}

export function ApprovalQueueComponent({ items, onDecide }: ApprovalQueueProps) {
  if (items.length === 0) {
    return (
      <div className="text-neutral-400 font-mono text-xs p-6 text-center border border-dashed border-white/10 rounded-xl">
        No pending approval items. Sentinel queue is clear.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const payloadEntries = Object.entries(parsePayload(item.payload));
          const isApproved = item.status === 'approved';
          const isRejected = item.status === 'rejected' || item.status === 'rolled_back';
          const isPending = item.status === 'pending';

          return (
            <motion.div
              key={item.proposal_id}
              layout="position"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className={clsx(
                'p-4 rounded-xl border bg-[#0B0D14]/90 transition-colors space-y-3',
                isApproved && 'border-[#3DDC97]/40 bg-[#3DDC97]/[0.04]',
                isRejected && 'border-[#FF5C5C]/40 bg-[#FF5C5C]/[0.04] animate-shake',
                isPending && 'border-white/10 hover:border-white/20'
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[#7C9CFF] font-semibold">{item.proposal_id}</span>
                  <span className="text-neutral-500">/</span>
                  <span className="text-neutral-200 truncate">{item.agent}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-neutral-400 text-[10px]">{item.action_type}</span>
                  <span
                    className={clsx(
                      'px-2 py-0.5 rounded-full uppercase text-[10px] tracking-wider border',
                      isApproved && 'bg-[#3DDC97]/15 text-[#3DDC97] border-[#3DDC97]/30',
                      isRejected && 'bg-[#FF5C5C]/15 text-[#FF8A8A] border-[#FF5C5C]/30',
                      isPending && 'bg-amber-400/15 text-amber-300 border-amber-400/30'
                    )}
                  >
                    {item.status.replace('_', ' ')}
                  </span>
                </div>
              </div>

              <div className="bg-white/[0.03] border border-white/[0.06] p-3 rounded-lg font-mono text-xs space-y-1.5">
                <div className="text-neutral-500 text-[10px] uppercase tracking-wider">
                  Proposed State Diff
                </div>
                {payloadEntries.map(([k, v]) => (
                  <div key={k} className="flex items-start justify-between gap-4">
                    <span className="text-neutral-400 shrink-0">{k}</span>
                    <span className="text-neutral-100 text-right font-medium break-words">
                      {v}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-1 justify-end">
                <Button
                  size="sm"
                  variant="secondary"
                  magnetic={false}
                  disabled={item.status === 'rolled_back'}
                  onClick={() => onDecide(item.proposal_id, 'rollback')}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Rollback
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  magnetic={false}
                  disabled={item.status === 'rejected'}
                  onClick={() => onDecide(item.proposal_id, 'reject')}
                >
                  <X className="w-3.5 h-3.5" />
                  Reject
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  magnetic={false}
                  disabled={item.status === 'approved'}
                  onClick={() => onDecide(item.proposal_id, 'approve')}
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve
                </Button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
