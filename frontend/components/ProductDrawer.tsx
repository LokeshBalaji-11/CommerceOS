"use client";

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, ShieldCheck, Sparkles, Tag, X } from 'lucide-react';
import type { CatalogProduct } from '../src/contracts/types';
import { POLICIES } from '../src/contracts/mockServer';
import { Button } from './Button';

interface ProductDrawerProps {
  product: CatalogProduct | null;
  onClose: () => void;
  onTestMarkdown: (product: CatalogProduct, discountPct: number) => void;
}

export function ProductDrawer({ product, onClose, onTestMarkdown }: ProductDrawerProps) {
  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [product, onClose]);

  const marginPct = product ? product.margin * 100 : 0;
  const floorPct = POLICIES.margin_floor * 100;
  const isThinMargin = product ? product.margin < POLICIES.margin_floor : false;
  const isDeadStock = product ? product.age_days >= 45 : false;

  return (
    <AnimatePresence>
      {product && (
        <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={product.name}>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
          />

          <motion.aside
            key="panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="relative z-10 w-full max-w-md bg-[#F6F3EE] text-[#111111] h-full overflow-y-auto p-6 sm:p-8 flex flex-col justify-between shadow-2xl border-l border-neutral-300"
          >
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-widest text-neutral-500">
                    {product.sku} · {product.category}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold font-display tracking-tight mt-1">
                    {product.name}
                  </h2>
                </div>
                <button
                  onClick={onClose}
                  aria-label="Close product notes"
                  className="p-2 rounded-full border border-neutral-300 bg-white hover:bg-neutral-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4 text-neutral-700" />
                </button>
              </div>

              {/* Editorial color swatch card */}
              <div
                className="rounded-2xl p-6 text-white relative overflow-hidden min-h-[150px] flex flex-col justify-between"
                style={{ backgroundColor: product.accent }}
              >
                <div className="flex justify-between items-start font-mono text-[11px] opacity-80">
                  <span>STOCK: {product.stock} UNITS</span>
                  <span>AGE: {product.age_days} DAYS</span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-xs opacity-75 font-mono">UNIT PRICE</div>
                    <div className="text-4xl font-bold font-display tabular-nums">
                      ${product.price.toFixed(2)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs opacity-75 font-mono">UNIT COST</div>
                    <div className="text-lg font-mono tabular-nums">${product.cost.toFixed(2)}</div>
                  </div>
                </div>
              </div>

              {/* Margin vs Profit Guard bar */}
              <div className="bg-white rounded-xl p-4 border border-neutral-200 space-y-2.5">
                <div className="flex justify-between items-center text-xs font-mono">
                  <span className="text-neutral-600 uppercase">Gross Margin</span>
                  <span className={isThinMargin ? 'text-rose-600 font-bold tabular-nums' : 'text-emerald-700 font-bold tabular-nums'}>
                    {marginPct.toFixed(1)}%
                  </span>
                </div>
                <div className="relative h-2.5 rounded-full bg-neutral-200 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.max(0, marginPct))}%`,
                      backgroundColor: isThinMargin ? '#DC2626' : '#059669',
                    }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-neutral-900"
                    style={{ left: `${floorPct}%` }}
                    title={`Profit Guard floor: ${floorPct}%`}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-neutral-500 font-mono">
                  <span>0%</span>
                  <span>Sentinel Floor: {floorPct.toFixed(1)}%</span>
                  <span>100%</span>
                </div>
              </div>

              {/* AI Notes */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-500">
                  <Sparkles className="w-3.5 h-3.5 text-teal-700" />
                  Concierge &amp; Return Intelligence
                </div>
                <div className="bg-white rounded-xl p-4 border border-neutral-200 space-y-2">
                  <p className="text-sm text-neutral-800 leading-relaxed">
                    {product.fit_note ??
                      'Healthy velocity and standard sizing profile. Zero abnormal return clusters detected.'}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {isThinMargin && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                        <AlertTriangle className="w-3 h-3" /> Thin Margin Risk
                      </span>
                    )}
                    {isDeadStock && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                        <Tag className="w-3 h-3" /> Slow Moving ({product.age_days}d)
                      </span>
                    )}
                    {!isThinMargin && !isDeadStock && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <ShieldCheck className="w-3 h-3" /> Healthy Margin
                      </span>
                    )}
                  </div>
                </div>
                {product.bundle_with && (
                  <div className="text-xs text-neutral-600 font-mono bg-[#ECE7DF] rounded-lg px-3 py-2">
                    Recommended bundle pair: <span className="text-[#111] font-semibold">{product.bundle_with}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-neutral-300 space-y-2.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
                Dispatch Live Sentinel Check
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  variant="outline-light"
                  size="sm"
                  magnetic={false}
                  onClick={() => onTestMarkdown(product, 15)}
                >
                  Test -15% Cut
                </Button>
                <Button
                  variant="dark"
                  size="sm"
                  magnetic={false}
                  onClick={() => onTestMarkdown(product, 40)}
                >
                  Test -40% Cut
                </Button>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
