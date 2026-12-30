"use client";

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import type { AgentActivity } from '../src/contracts/types';

interface ActivityFeedProps {
  activities: AgentActivity[];
}

const AGENT_COLOR_MAP: Record<string, string> = {
  Concierge: '#5EEAD4',
  'Merchant Co-Pilot': '#F5B94A',
  'Ops & Pricing': '#7C9CFF',
  'Fulfillment & CX': '#FF7AB6',
  Sentinel: '#A78BFA',
};

export function ActivityFeed({ activities }: ActivityFeedProps) {
  if (activities.length === 0) {
    return (
      <div className="text-neutral-400 font-mono text-xs p-6 text-center border border-dashed border-white/10 rounded-xl">
        No activity recorded yet. Trigger a scenario or evaluate a price to populate the event bus.
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
      <AnimatePresence initial={false} mode="popLayout">
        {activities.map((act, idx) => {
          const color = AGENT_COLOR_MAP[act.agent] ?? '#7C9CFF';
          const readText = Array.isArray(act.read) ? act.read.join(', ') : act.read;
          const wroteText = Array.isArray(act.wrote) ? act.wrote.join(', ') : act.wrote;
          const key = `${act.timestamp}-${act.agent}-${idx}`;

          return (
            <motion.div
              key={key}
              layout
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] hover:border-white/15 transition-colors flex items-start justify-between gap-3"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider border"
                    style={{
                      color,
                      backgroundColor: `${color}18`,
                      borderColor: `${color}40`,
                    }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
                    {act.agent}
                  </span>
                  {act.handed_off_to && act.handed_off_to !== 'None' && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-neutral-400">
                      <ArrowRight className="w-3 h-3" />
                      {act.handed_off_to}
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-200 leading-relaxed">{act.reasoning}</p>
                <div className="text-[10px] font-mono text-neutral-500 flex flex-wrap gap-x-3 gap-y-0.5">
                  <span>read: {readText}</span>
                  <span>wrote: {wroteText}</span>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0 font-mono">
                <span className="px-1.5 py-0.5 rounded bg-white/[0.07] text-[9px] uppercase text-neutral-300">
                  {act.provider}
                </span>
                <span className="text-[10px] text-neutral-500 tabular-nums">{act.latency_ms}ms</span>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
