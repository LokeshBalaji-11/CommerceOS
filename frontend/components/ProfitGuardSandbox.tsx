"use client";

import React, { useMemo, useState } from 'react';
import { ShieldAlert, ShieldCheck, UserCheck } from 'lucide-react';
import { evaluateFraudLocal, evaluatePriceLocal, evaluateRefundLocal, POLICIES } from '../src/contracts/mockServer';
import type { SentinelEvaluation } from '../src/contracts/types';
import { Button } from './Button';

interface ProfitGuardSandboxProps {
  onEvaluatePrice: (sku: string, cost: number, proposedPrice: number, originalPrice: number) => void;
  onEvaluateRefund: (amount: number) => void;
  onEvaluateFraud: (rtoRisk: number, isSuspicious: boolean) => void;
}

export function ProfitGuardSandbox({
  onEvaluatePrice,
  onEvaluateRefund,
  onEvaluateFraud,
}: ProfitGuardSandboxProps) {
  const [cost, setCost] = useState(85);
  const [originalPrice, setOriginalPrice] = useState(89);
  const [proposedPrice, setProposedPrice] = useState(82);
  const [refundAmount, setRefundAmount] = useState(180);
  const [rtoRisk, setRtoRisk] = useState(0.84);
  const [suspicious, setSuspicious] = useState(false);

  const priceEval = useMemo(
    () => evaluatePriceLocal(cost, proposedPrice, originalPrice),
    [cost, proposedPrice, originalPrice]
  );
  const refundEval = useMemo(() => evaluateRefundLocal(refundAmount), [refundAmount]);
  const fraudEval = useMemo(() => evaluateFraudLocal(rtoRisk, suspicious), [rtoRisk, suspicious]);

  const marginPct = proposedPrice > 0 ? ((proposedPrice - cost) / proposedPrice) * 100 : 0;
  const floorPct = POLICIES.margin_floor * 100;

  const renderVerdict = (ev: SentinelEvaluation) => {
    if (ev.decision === 'APPROVE') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#3DDC97]/15 text-[#3DDC97] border border-[#3DDC97]/30">
          <ShieldCheck className="w-3.5 h-3.5" /> APPROVE
        </span>
      );
    }
    if (ev.decision === 'BLOCK') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#FF5C5C]/15 text-[#FF8A8A] border border-[#FF5C5C]/30">
          <ShieldAlert className="w-3.5 h-3.5" /> BLOCK
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30">
        <UserCheck className="w-3.5 h-3.5" /> NEEDS HUMAN
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Margin Floor Evaluator */}
      <div className="p-4 rounded-xl bg-[#0B0D14] border border-white/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-semibold text-sm text-white">
              Profit Guard Price Simulator
            </h3>
            <p className="text-[11px] text-neutral-400">
              Enforces {floorPct.toFixed(1)}% hard margin floor and {(POLICIES.max_discount_pct * 100).toFixed(0)}% max discount.
            </p>
          </div>
          {renderVerdict(priceEval)}
        </div>

        <div className="space-y-2">
          <div className="flex justify-between font-mono text-xs">
            <span className="text-neutral-400">Computed Margin</span>
            <span
              className={
                marginPct < floorPct
                  ? 'text-[#FF8A8A] font-semibold tabular-nums'
                  : 'text-[#3DDC97] font-semibold tabular-nums'
              }
            >
              {marginPct.toFixed(1)}%
            </span>
          </div>
          <div className="relative h-3 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(0, marginPct))}%`,
                backgroundColor: marginPct < floorPct ? '#FF5C5C' : '#3DDC97',
              }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white"
              style={{ left: `${floorPct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
          <label className="space-y-1.5">
            <span className="flex justify-between text-neutral-400">
              <span>Cost</span>
              <span className="text-white tabular-nums">${cost}</span>
            </span>
            <input
              type="range"
              min={10}
              max={200}
              value={cost}
              onChange={(e) => setCost(Number(e.target.value))}
              className="guard-range w-full"
            />
          </label>
          <label className="space-y-1.5">
            <span className="flex justify-between text-neutral-400">
              <span>Original</span>
              <span className="text-white tabular-nums">${originalPrice}</span>
            </span>
            <input
              type="range"
              min={20}
              max={350}
              value={originalPrice}
              onChange={(e) => setOriginalPrice(Number(e.target.value))}
              className="guard-range w-full"
            />
          </label>
          <label className="space-y-1.5">
            <span className="flex justify-between text-neutral-400">
              <span>Proposed</span>
              <span className="text-white tabular-nums">${proposedPrice}</span>
            </span>
            <input
              type="range"
              min={20}
              max={350}
              value={proposedPrice}
              onChange={(e) => setProposedPrice(Number(e.target.value))}
              className="guard-range w-full"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-[11px] text-neutral-300">{priceEval.reason}</span>
          <Button
            size="sm"
            variant="primary"
            magnetic={false}
            onClick={() => onEvaluatePrice('SKU-JKT-002', cost, proposedPrice, originalPrice)}
          >
            Log Check to Sentinel
          </Button>
        </div>
      </div>

      {/* Refund & Fraud Evaluators */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-4 rounded-xl bg-[#0B0D14] border border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display font-semibold text-xs text-white">Refund Guard</span>
            {renderVerdict(refundEval)}
          </div>
          <label className="block space-y-1.5 font-mono text-xs">
            <span className="flex justify-between text-neutral-400">
              <span>Refund Amount</span>
              <span className="text-white tabular-nums">${refundAmount}</span>
            </span>
            <input
              type="range"
              min={20}
              max={450}
              step={10}
              value={refundAmount}
              onChange={(e) => setRefundAmount(Number(e.target.value))}
              className="guard-range w-full"
            />
          </label>
          <Button
            size="sm"
            variant="secondary"
            magnetic={false}
            className="w-full"
            onClick={() => onEvaluateRefund(refundAmount)}
          >
            Evaluate Refund
          </Button>
        </div>

        <div className="p-4 rounded-xl bg-[#0B0D14] border border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display font-semibold text-xs text-white">Fraud / RTO</span>
            {renderVerdict(fraudEval)}
          </div>
          <label className="block space-y-1.5 font-mono text-xs">
            <span className="flex justify-between text-neutral-400">
              <span>COD RTO Risk</span>
              <span className="text-white tabular-nums">{rtoRisk.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={rtoRisk}
              onChange={(e) => setRtoRisk(Number(e.target.value))}
              className="guard-range w-full"
            />
          </label>
          <label className="flex items-center gap-2 text-[11px] text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={suspicious}
              onChange={(e) => setSuspicious(e.target.checked)}
              className="rounded border-white/20"
            />
            Flag suspicious review text
          </label>
          <Button
            size="sm"
            variant="secondary"
            magnetic={false}
            className="w-full"
            onClick={() => onEvaluateFraud(rtoRisk, suspicious)}
          >
            Evaluate Order Risk
          </Button>
        </div>
      </div>
    </div>
  );
}
