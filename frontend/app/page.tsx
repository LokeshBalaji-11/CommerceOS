"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MotionConfig,
  motion,
  AnimatePresence,
  useScroll,
} from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  GitBranch,
  Layers,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Preloader } from '@/components/Preloader';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Badge, type BadgeTone } from '@/components/Badge';
import { AgentGraph } from '@/components/AgentGraph';
import { ActivityFeed } from '@/components/ActivityFeed';
import { ApprovalQueueComponent } from '@/components/ApprovalQueueComponent';
import { ProductDrawer } from '@/components/ProductDrawer';
import { ProfitGuardSandbox } from '@/components/ProfitGuardSandbox';
import {
  AGENT_PROFILES,
  INITIAL_APPROVALS,
  INITIAL_AUDIT_LOG,
  INITIAL_CATALOG,
  INITIAL_SUMMARY,
  POLICIES,
  evaluateFraudLocal,
  evaluatePriceLocal,
  evaluateRefundLocal,
  mockEventReplayer,
  type DemoStep,
} from '@/src/contracts/mockServer';
import type {
  AgentActivity,
  AgentKey,
  AgentName,
  ApprovalQueueItem,
  AuditLogItem,
  CatalogProduct,
  NegotiationMessage,
  StoreSummary,
  ToastItem,
} from '@/src/contracts/types';

type TabId = 'overview' | 'graph' | 'approvals' | 'guard' | 'audit';
type ViewMode = 'split' | 'storefront' | 'control';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';

const AGENT_TO_KEY: Record<AgentName, AgentKey> = {
  Concierge: 'concierge',
  'Merchant Co-Pilot': 'merchant',
  'Ops & Pricing': 'ops',
  'Fulfillment & CX': 'fulfillment',
  Sentinel: 'sentinel',
};

const INITIAL_ACTIVITIES: AgentActivity[] = [
  {
    agent: 'Sentinel',
    read: ['products.SKU-JKT-002', 'policies.yaml'],
    wrote: ['approval_queue.PROP-001'],
    handed_off_to: 'Human',
    timestamp: new Date().toISOString(),
    reasoning: 'Flagged markdown on Urban Puffer Jacket (1.2% margin violates 12.0% Profit Guard floor).',
    provider: 'mock',
    latency_ms: 5,
  },
  {
    agent: 'Fulfillment & CX',
    read: ['returns', 'orders'],
    wrote: ['events.return'],
    handed_off_to: 'Concierge',
    timestamp: new Date().toISOString(),
    reasoning: 'Detected 8 returns on Aero Wool Overcoat citing "tight shoulders".',
    provider: 'mock',
    latency_ms: 11,
  },
  {
    agent: 'Ops & Pricing',
    read: ['inventory'],
    wrote: ['events.inventory_aged'],
    handed_off_to: 'Merchant Co-Pilot',
    timestamp: new Date().toISOString(),
    reasoning: 'Forecasted slow velocity: 4 outerwear SKUs unsold for 45+ days.',
    provider: 'mock',
    latency_ms: 9,
  },
];

export default function Home() {
  const [loaded, setLoaded] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [apiMode, setApiMode] = useState<'checking' | 'live' | 'simulation'>('checking');

  // Storefront state
  const [catalog] = useState<CatalogProduct[]>(INITIAL_CATALOG);
  const [category, setCategory] = useState<string>('All');
  const [query, setQuery] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null);

  // Control plane state
  const [summary, setSummary] = useState<StoreSummary>(INITIAL_SUMMARY);
  const [approvals, setApprovals] = useState<ApprovalQueueItem[]>(INITIAL_APPROVALS);
  const [auditLog, setAuditLog] = useState<AuditLogItem[]>(INITIAL_AUDIT_LOG);
  const [activities, setActivities] = useState<AgentActivity[]>(INITIAL_ACTIVITIES);
  const [negotiations, setNegotiations] = useState<NegotiationMessage[]>([]);
  const [activeAgent, setActiveAgent] = useState<AgentKey | null>('sentinel');
  const [selectedAgent, setSelectedAgent] = useState<AgentKey | null>('sentinel');
  const [runningScenario, setRunningScenario] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const scenarioTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { scrollYProgress } = useScroll();

  const pushToast = useCallback((title: string, message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [{ id, title, message, tone }, ...prev].slice(0, 4));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const flashAgent = useCallback((agent: AgentName) => {
    const key = AGENT_TO_KEY[agent];
    if (key) {
      setActiveAgent(key);
      setSelectedAgent(key);
    }
  }, []);

  // Probe local/configured backend API cleanly; fall back honestly to simulation mode
  useEffect(() => {
    let cancelled = false;
    let eventSource: EventSource | null = null;

    async function connect() {
      // Skip localhost probe when hosted over HTTPS to prevent mixed-content noise
      if (typeof window !== 'undefined' && window.location.protocol === 'https:' && API_BASE.startsWith('http://localhost')) {
        if (!cancelled) setApiMode('simulation');
        return;
      }
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 1800);
        const res = await fetch(`${API_BASE}/api/health`, { signal: controller.signal });
        clearTimeout(timeout);
        if (!res.ok) throw new Error('Health check failed');
        if (cancelled) return;
        setApiMode('live');

        const [sumRes, queueRes, auditRes, actRes] = await Promise.allSettled([
          fetch(`${API_BASE}/api/summary`),
          fetch(`${API_BASE}/api/approval-queue`),
          fetch(`${API_BASE}/api/audit-log`),
          fetch(`${API_BASE}/api/activities`),
        ]);
        if (cancelled) return;
        if (sumRes.status === 'fulfilled' && sumRes.value.ok) {
          setSummary(await sumRes.value.json());
        }
        if (queueRes.status === 'fulfilled' && queueRes.value.ok) {
          const data: ApprovalQueueItem[] = await queueRes.value.json();
          if (data.length > 0) setApprovals(data);
        }
        if (auditRes.status === 'fulfilled' && auditRes.value.ok) {
          const data: AuditLogItem[] = await auditRes.value.json();
          if (data.length > 0) setAuditLog(data);
        }
        if (actRes.status === 'fulfilled' && actRes.value.ok) {
          const data: AgentActivity[] = await actRes.value.json();
          if (data.length > 0) setActivities(data);
        }

        eventSource = new EventSource(`${API_BASE}/api/events/stream`);
        eventSource.onmessage = (evt) => {
          try {
            const parsed: Record<string, unknown> = JSON.parse(evt.data);
            if (parsed.ping || parsed.status === 'connected') return;
            if (typeof parsed.agent === 'string' && typeof parsed.reasoning === 'string') {
              const incoming = parsed as unknown as AgentActivity;
              setActivities((prev) => [incoming, ...prev].slice(0, 40));
              flashAgent(incoming.agent);
            }
          } catch {
            // Ignore malformed SSE frames
          }
        };
      } catch {
        if (!cancelled) setApiMode('simulation');
      }
    }

    connect();
    return () => {
      cancelled = true;
      eventSource?.close();
      mockEventReplayer.clear();
      if (scenarioTimerRef.current) clearTimeout(scenarioTimerRef.current);
    };
  }, [flashAgent]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(catalog.map((p) => p.category)))],
    [catalog]
  );

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((p) => {
      const catOk = category === 'All' || p.category === category;
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [catalog, category, query]);

  const pendingCount = useMemo(
    () => approvals.filter((a) => a.status === 'pending').length,
    [approvals]
  );

  const appendAudit = useCallback((action: string, agent: AgentName, details: string, status: string) => {
    setAuditLog((prev) => [
      {
        id: Date.now() + Math.floor(Math.random() * 100),
        action,
        agent,
        details,
        status,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  }, []);

  const appendActivity = useCallback(
    (agent: AgentName, read: string, wrote: string, reasoning: string, handed_off_to = 'None', latency_ms = 8) => {
      setActivities((prev) => [
        {
          agent,
          read,
          wrote,
          handed_off_to,
          reasoning,
          provider: apiMode === 'live' ? 'mock' : 'sim',
          latency_ms,
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ].slice(0, 40));
      flashAgent(agent);
    },
    [apiMode, flashAgent]
  );

  const handleDecision = useCallback(
    async (proposalId: string, decision: 'approve' | 'reject' | 'rollback') => {
      const statusMap = {
        approve: 'approved',
        reject: 'rejected',
        rollback: 'rolled_back',
      } as const;
      const newStatus = statusMap[decision];

      setApprovals((prev) =>
        prev.map((item) =>
          item.proposal_id === proposalId ? { ...item, status: newStatus } : item
        )
      );

      if (apiMode === 'live') {
        try {
          const res = await fetch(`${API_BASE}/api/approval-queue/${proposalId}/decide`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision }),
          });
          if (!res.ok) throw new Error('Decision failed');
        } catch {
          pushToast('API Sync Fallback', `Applied ${newStatus} locally.`, 'warning');
        }
      }

      appendAudit('PROPOSAL_' + newStatus.toUpperCase(), 'Sentinel', `${proposalId} marked ${newStatus} by operator.`, newStatus);
      appendActivity('Sentinel', `approval_queue.${proposalId}`, `audit_log.${proposalId}`, `Human operator marked ${proposalId} as ${newStatus}.`, 'None', 4);
      pushToast(
        decision === 'approve' ? 'Proposal Approved' : decision === 'reject' ? 'Proposal Rejected' : 'Action Rolled Back',
        `${proposalId} status updated to ${newStatus.replace('_', ' ')}.`,
        decision === 'approve' ? 'success' : 'danger'
      );
    },
    [apiMode, appendAudit, appendActivity, pushToast]
  );

  const handleEvaluatePrice = useCallback(
    async (sku: string, cost: number, proposedPrice: number, originalPrice: number) => {
      let evaluation = evaluatePriceLocal(cost, proposedPrice, originalPrice);
      if (apiMode === 'live') {
        try {
          const res = await fetch(`${API_BASE}/sentinel/evaluate-price`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sku, cost, proposed_price: proposedPrice, original_price: originalPrice }),
          });
          if (res.ok) evaluation = await res.json();
        } catch {
          // Keep local evaluation
        }
      }
      appendAudit('PRICE_EVALUATED', 'Sentinel', `${sku}: ${evaluation.decision} — ${evaluation.reason}`, evaluation.decision.toLowerCase());
      appendActivity('Sentinel', `products.${sku}`, `audit_log.${sku}`, evaluation.reason, evaluation.decision === 'BLOCK' ? 'Human' : 'None', 6);
      pushToast(
        evaluation.decision === 'BLOCK' ? 'Blocked by Profit Guard' : 'Price Check Approved',
        `${sku}: ${evaluation.reason}`,
        evaluation.decision === 'BLOCK' ? 'danger' : 'success'
      );
    },
    [apiMode, appendAudit, appendActivity, pushToast]
  );

  const handleEvaluateRefund = useCallback(
    async (amount: number) => {
      let evaluation = evaluateRefundLocal(amount);
      if (apiMode === 'live') {
        try {
          const res = await fetch(`${API_BASE}/sentinel/evaluate-refund`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount }),
          });
          if (res.ok) evaluation = await res.json();
        } catch {
          // Fallback to local policy
        }
      }
      appendAudit('REFUND_EVALUATED', 'Sentinel', evaluation.reason, evaluation.decision.toLowerCase());
      appendActivity('Fulfillment & CX', 'orders', 'sentinel.refund', evaluation.reason, 'Sentinel', 7);
      pushToast(
        evaluation.decision === 'NEEDS_HUMAN' ? 'Escalated to Human Review' : 'Refund Approved',
        evaluation.reason,
        evaluation.decision === 'NEEDS_HUMAN' ? 'warning' : 'success'
      );
    },
    [apiMode, appendAudit, appendActivity, pushToast]
  );

  const handleEvaluateFraud = useCallback(
    async (rtoRisk: number, isSuspicious: boolean) => {
      let evaluation = evaluateFraudLocal(rtoRisk, isSuspicious);
      if (apiMode === 'live') {
        try {
          const res = await fetch(`${API_BASE}/sentinel/evaluate-fraud`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rto_risk: rtoRisk, is_suspicious: isSuspicious }),
          });
          if (res.ok) evaluation = await res.json();
        } catch {
          // Fallback to local policy
        }
      }
      appendAudit('FRAUD_EVALUATED', 'Sentinel', evaluation.reason, evaluation.decision.toLowerCase());
      appendActivity('Fulfillment & CX', 'orders.cod', 'sentinel.fraud', evaluation.reason, 'Sentinel', 8);
      pushToast(
        evaluation.decision === 'BLOCK' ? 'COD Order Blocked' : evaluation.decision === 'NEEDS_HUMAN' ? 'Review Flagged' : 'Order Cleared',
        evaluation.reason,
        evaluation.decision === 'BLOCK' ? 'danger' : evaluation.decision === 'NEEDS_HUMAN' ? 'warning' : 'success'
      );
    },
    [apiMode, appendAudit, appendActivity, pushToast]
  );

  const runScenario = useCallback(
    (sequenceId: 'dead-stock-negotiation' | 'return-to-catalog') => {
      mockEventReplayer.clear();
      if (scenarioTimerRef.current) clearTimeout(scenarioTimerRef.current);
      setRunningScenario(sequenceId);
      setActiveTab(sequenceId === 'dead-stock-negotiation' ? 'overview' : 'graph');

      if (sequenceId === 'dead-stock-negotiation') {
        setNegotiations([]);
      }

      mockEventReplayer.replaySequence(sequenceId, (step: DemoStep) => {
        appendActivity(
          step.event.source_agent,
          step.read,
          step.wrote,
          step.reasoning,
          step.handed_off_to ?? 'Sentinel',
          Math.floor(Math.random() * 14 + 5)
        );
        if (step.negotiation) {
          setNegotiations((prev) => [...prev, step.negotiation as NegotiationMessage]);
        }
        if (step.queue_item) {
          setApprovals((prev) => {
            if (prev.some((p) => p.proposal_id === step.queue_item?.proposal_id)) return prev;
            return [step.queue_item as ApprovalQueueItem, ...prev];
          });
          pushToast('New Sentinel Proposal', `${step.queue_item.proposal_id} queued for approval.`, 'info');
        }
      });

      scenarioTimerRef.current = setTimeout(() => {
        setRunningScenario(null);
      }, 2850);
    },
    [appendActivity, pushToast]
  );

  const handleTestMarkdown = useCallback(
    (product: CatalogProduct, discountPct: number) => {
      const proposed = Number((product.price * (1 - discountPct / 100)).toFixed(2));
      setSelectedProduct(null);
      setActiveTab('guard');
      handleEvaluatePrice(product.sku, product.cost, proposed, product.price);
    },
    [handleEvaluatePrice]
  );

  const handleReset = useCallback(async () => {
    mockEventReplayer.clear();
    if (apiMode === 'live') {
      try {
        await fetch(`${API_BASE}/demo/reset`, { method: 'POST' });
        const [sumRes, queueRes, auditRes] = await Promise.all([
          fetch(`${API_BASE}/api/summary`),
          fetch(`${API_BASE}/api/approval-queue`),
          fetch(`${API_BASE}/api/audit-log`),
        ]);
        if (sumRes.ok) setSummary(await sumRes.json());
        if (queueRes.ok) setApprovals(await queueRes.json());
        if (auditRes.ok) setAuditLog(await auditRes.json());
        setActivities(INITIAL_ACTIVITIES);
        setNegotiations([]);
        pushToast('Database Reset', 'Backend re-seeded with fresh synthetic state.', 'success');
        return;
      } catch {
        // Fallback to client reset
      }
    }
    setSummary(INITIAL_SUMMARY);
    setApprovals(INITIAL_APPROVALS);
    setAuditLog(INITIAL_AUDIT_LOG);
    setActivities(INITIAL_ACTIVITIES);
    setNegotiations([]);
    pushToast('Demo Reset', 'Restored initial synthetic storefront and queue.', 'info');
  }, [apiMode, pushToast]);

  const handlePreloaderComplete = useCallback(() => setLoaded(true), []);

  const tabs: Array<{ id: TabId; label: string; badge?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'graph', label: 'Graph' },
    { id: 'approvals', label: 'Approvals', badge: pendingCount },
    { id: 'guard', label: 'Guard' },
    { id: 'audit', label: 'Audit' },
  ];

  return (
    <MotionConfig reducedMotion="user">
      {!loaded && <Preloader onComplete={handlePreloaderComplete} />}

      {/* Scroll progress hairline */}
      <motion.div
        className="fixed top-0 left-0 right-0 h-[2px] bg-[#7C9CFF] origin-left z-50 pointer-events-none"
        style={{ scaleX: scrollYProgress }}
      />

      {/* Sticky Global Command Bar */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-[#07080C]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#7C9CFF]" />
            <span className="font-display font-bold tracking-tight text-white text-sm sm:text-base">
              Commerce<span className="text-[#7C9CFF]">OS</span>
            </span>
          </div>
          <span
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider border border-white/12 bg-white/[0.04] text-neutral-300"
            title={
              apiMode === 'live'
                ? `Connected to FastAPI backend at ${API_BASE}`
                : 'Running deterministic offline simulation matching backend policies.yaml'
            }
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                apiMode === 'live' ? 'bg-[#3DDC97]' : 'bg-amber-400'
              }`}
            />
            {apiMode === 'live' ? 'Live API' : apiMode === 'checking' ? 'Probing API' : 'Simulation Mode'}
          </span>
        </div>

        {/* View switcher */}
        <nav aria-label="Workspace view" className="hidden md:flex items-center bg-white/[0.05] p-1 rounded-lg border border-white/10">
          {(['split', 'storefront', 'control'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`relative px-3 py-1 text-xs font-medium capitalize rounded-md transition-colors cursor-pointer ${
                viewMode === mode ? 'text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {viewMode === mode && (
                <motion.span
                  layoutId="viewModePill"
                  className="absolute inset-0 bg-white/12 rounded-md"
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                />
              )}
              <span className="relative z-10">{mode}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href="#control-plane"
            className="md:hidden px-2.5 py-1.5 rounded-lg border border-white/12 bg-white/[0.06] text-[11px] font-medium text-neutral-200 hover:text-white"
          >
            Control
          </a>
          <Button
            size="sm"
            variant="secondary"
            magnetic={false}
            onClick={() => runScenario('dead-stock-negotiation')}
            disabled={runningScenario !== null}
            aria-label="Run dead-stock negotiation scenario"
          >
            <Play className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Run Negotiation</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            magnetic={false}
            onClick={handleReset}
            aria-label="Reset demo data"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </Button>
        </div>
      </header>

      {/* Dual-World Workspace */}
      <main
        className={`flex-1 grid w-full min-h-[calc(100vh-3.5rem)] ${
          viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'
        }`}
      >
        {/* LEFT: Editorial Light Storefront */}
        {viewMode !== 'control' && (
          <section
            className={`bg-[#F6F3EE] text-[#111111] px-5 py-8 sm:p-10 lg:p-12 flex flex-col justify-between selection:bg-[#111111] selection:text-[#F6F3EE] ${
              viewMode === 'split' ? 'lg:col-span-6 lg:border-r lg:border-neutral-300/70' : 'max-w-7xl mx-auto w-full'
            }`}
          >
            <div className="space-y-8">
              {/* Hero */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 font-mono text-[10px] font-medium uppercase tracking-wider">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Profit Guard {summary.margin_floor_pct.toFixed(1)}% Floor
                  </span>
                  <span className="font-mono text-[11px] text-neutral-500 tabular-nums">
                    {summary.products_count} SKUs · {summary.risky_cod_count} COD Flags
                  </span>
                </div>

                <h1 className="text-4xl sm:text-5xl xl:text-[3.4rem] leading-[1.03] font-bold tracking-tight font-display text-[#111111] max-w-xl">
                  Curated fashion, governed by five live agents.
                </h1>
                <p className="text-neutral-700 text-base max-w-lg leading-relaxed">
                  Click any product to inspect real-time return clusters, gross margin headroom, and test a price cut straight against Sentinel.
                </p>
              </motion.div>

              {/* Category Filter & Search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-neutral-300/70">
                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter products by category">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      role="tab"
                      aria-selected={category === cat}
                      onClick={() => setCategory(cat)}
                      className={`relative px-3 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                        category === cat
                          ? 'text-[#F6F3EE]'
                          : 'text-neutral-700 hover:bg-neutral-200/70'
                      }`}
                    >
                      {category === cat && (
                        <motion.span
                          layoutId="storeCategoryPill"
                          className="absolute inset-0 bg-[#111111] rounded-full"
                          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        />
                      )}
                      <span className="relative z-10">{cat}</span>
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-52">
                  <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search SKU or item..."
                    aria-label="Search catalog"
                    className="w-full pl-8 pr-3 py-1.5 rounded-full bg-white border border-neutral-300 text-xs text-[#111111] placeholder:text-neutral-500 focus:outline-none focus:border-[#111111]"
                  />
                </div>
              </div>

              {/* Product Grid */}
              <div
                className={`grid gap-4 ${
                  viewMode === 'storefront'
                    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                <AnimatePresence mode="popLayout">
                  {filteredCatalog.slice(0, viewMode === 'storefront' ? 18 : 6).map((p, idx) => {
                    const isThin = p.margin < POLICIES.margin_floor;
                    const isSlow = p.age_days >= 45;
                    const hasReturns = (p.return_count ?? 0) >= 5;

                    return (
                      <motion.article
                        key={p.sku}
                        layout="position"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{
                          duration: 0.28,
                          delay: Math.min(idx * 0.04, 0.24),
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        whileHover={{ y: -3 }}
                        onClick={() => setSelectedProduct(p)}
                        className="group bg-white rounded-2xl border border-neutral-200 overflow-hidden cursor-pointer shadow-sm hover:shadow-md hover:border-neutral-400 transition-all flex flex-col justify-between"
                      >
                        {/* Swatch header */}
                        <div
                          className="h-24 p-4 relative overflow-hidden flex flex-col justify-between text-white"
                          style={{ backgroundColor: p.accent }}
                        >
                          <div className="flex justify-between items-start font-mono text-[10px] tracking-wider opacity-85">
                            <span>{p.sku}</span>
                            <span className="tabular-nums">{p.age_days}d</span>
                          </div>
                          <div className="flex items-end justify-between">
                            <span className="text-[10px] font-mono uppercase tracking-wider opacity-75">
                              {p.category}
                            </span>
                            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-black/25 backdrop-blur-sm tabular-nums">
                              {(p.margin * 100).toFixed(1)}% GM
                            </span>
                          </div>
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap gap-1.5">
                              {isThin && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                                  <AlertTriangle className="w-3 h-3" /> Thin Margin
                                </span>
                              )}
                              {hasReturns && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                                  Fit Alert ({p.return_count})
                                </span>
                              )}
                              {isSlow && !hasReturns && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                                  Slow Stock
                                </span>
                              )}
                            </div>
                            <h3 className="font-display font-semibold text-base text-[#111111] leading-snug">
                              {p.name}
                            </h3>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
                            <span className="font-mono font-bold text-sm tabular-nums text-[#111111]">
                              ${p.price.toFixed(2)}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-neutral-700 group-hover:text-[#111111]">
                              AI Notes
                              <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                            </span>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </div>
              {filteredCatalog.length === 0 && (
                <div className="text-center py-10 text-sm text-neutral-500 border border-dashed border-neutral-300 rounded-xl">
                  No catalog items match &ldquo;{query}&rdquo;. Clear search to view all SKUs.
                </div>
              )}
            </div>

            <footer className="pt-8 mt-8 border-t border-neutral-300 flex flex-wrap justify-between items-center gap-2 text-[11px] text-neutral-500 font-mono">
              <span>TEAM IRREGULARS // HACKATHON 2026</span>
              <span>SYNTHETIC DATASET — NO LIVE PAYMENTS</span>
            </footer>
          </section>
        )}

        {/* RIGHT: Obsidian Multi-Agent Control Plane */}
        {viewMode !== 'storefront' && (
          <section
            id="control-plane"
            className={`bg-[#07080C] text-white px-5 py-8 sm:p-10 lg:p-12 flex flex-col justify-between scroll-mt-14 ${
              viewMode === 'split' ? 'lg:col-span-6' : 'max-w-7xl mx-auto w-full'
            }`}
          >
            <div className="space-y-6">
              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Pending Queue', value: String(pendingCount), accent: 'text-[#7C9CFF]' },
                  { label: 'Margin Floor', value: `${summary.margin_floor_pct.toFixed(1)}%`, accent: 'text-[#3DDC97]' },
                  { label: 'Dead Stock 45d+', value: String(summary.dead_stock_count), accent: 'text-[#F5B94A]' },
                  { label: 'Risky COD', value: String(summary.risky_cod_count), accent: 'text-[#FF7AB6]' },
                ].map((kpi) => (
                  <Card key={kpi.label} className="p-3.5 rounded-xl">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                      {kpi.label}
                    </div>
                    <div className={`text-2xl font-bold font-mono mt-1 tabular-nums ${kpi.accent}`}>
                      {kpi.value}
                    </div>
                  </Card>
                ))}
              </div>

              {/* Scenario Triggers */}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  magnetic={false}
                  disabled={runningScenario !== null}
                  onClick={() => runScenario('dead-stock-negotiation')}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {runningScenario === 'dead-stock-negotiation'
                    ? 'Negotiating...'
                    : 'Dead-Stock Negotiation'}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  magnetic={false}
                  disabled={runningScenario !== null}
                  onClick={() => runScenario('return-to-catalog')}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  Return-to-Catalog
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  magnetic={false}
                  onClick={() => {
                    setActiveTab('audit');
                    handleEvaluatePrice('SKU-JKT-002', 85, 82, 89);
                  }}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Trigger Profit Guard Block
                </Button>
              </div>

              {/* Animated Tab Bar */}
              <div
                role="tablist"
                aria-label="Control plane panels"
                className="flex flex-wrap gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10"
              >
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex-1 min-w-[78px] px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                      activeTab === tab.id ? 'text-white' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {activeTab === tab.id && (
                      <motion.span
                        layoutId="controlTabPill"
                        className="absolute inset-0 bg-white/12 rounded-lg"
                        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span className="relative z-10 px-1.5 py-0.2 rounded-full bg-[#7C9CFF]/25 text-[#9CB6FF] text-[10px] font-mono tabular-nums">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* Tab Content with Exit Animations */}
              <AnimatePresence mode="wait">
                {activeTab === 'overview' && (
                  <motion.div
                    key="overview"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-5"
                  >
                    {negotiations.length > 0 && (
                      <div className="p-4 rounded-xl bg-[#0B0D14] border border-[#7C9CFF]/30 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] uppercase tracking-wider text-[#9CB6FF]">
                            Active Negotiation Thread — SKU-JKT-005
                          </span>
                          <Badge agent="sentinel" pulse>Live</Badge>
                        </div>
                        <div className="space-y-2">
                          {negotiations.map((msg, i) => (
                            <motion.div
                              key={`${msg.thread_id}-${i}`}
                              initial={{ opacity: 0, x: -8 }}
                              animate={{ opacity: 1, x: 0 }}
                              className="p-2.5 rounded-lg bg-white/[0.04] border border-white/[0.07] text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                                <span className="text-white font-semibold">{msg.agent}</span>
                                <span className="text-neutral-400">{msg.type}</span>
                              </div>
                              <p className="text-neutral-300">{msg.evidence}</p>
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-[#7C9CFF]" />
                          Event Bus Activity Stream
                        </span>
                        <span className="font-mono text-[10px] text-neutral-500 tabular-nums">
                          {activities.length} events
                        </span>
                      </div>
                      <ActivityFeed activities={activities} />
                    </div>

                    <div className="space-y-2.5">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#5EEAD4]" />
                        5 Agents on Shared State
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {AGENT_PROFILES.map((ag) => (
                          <button
                            key={ag.id}
                            onClick={() => {
                              setSelectedAgent(ag.id);
                              setActiveAgent(ag.id);
                              setActiveTab('graph');
                            }}
                            className="text-left p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] hover:border-white/20 transition-colors cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-display font-semibold text-xs text-white flex items-center gap-2">
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: ag.color }}
                                />
                                {ag.name}
                              </span>
                              <ArrowUpRight className="w-3 h-3 text-neutral-500" />
                            </div>
                            <p className="text-[11px] text-neutral-400 line-clamp-2">{ag.role}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'graph' && (
                  <motion.div
                    key="graph"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <AgentGraph
                      activeAgent={activeAgent}
                      selectedAgent={selectedAgent}
                      onSelectAgent={(ag) => {
                        setSelectedAgent(ag);
                        setActiveAgent(ag);
                      }}
                    />
                  </motion.div>
                )}

                {activeTab === 'approvals' && (
                  <motion.div
                    key="approvals"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <ApprovalQueueComponent items={approvals} onDecide={handleDecision} />
                  </motion.div>
                )}

                {activeTab === 'guard' && (
                  <motion.div
                    key="guard"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <ProfitGuardSandbox
                      onEvaluatePrice={handleEvaluatePrice}
                      onEvaluateRefund={handleEvaluateRefund}
                      onEvaluateFraud={handleEvaluateFraud}
                    />
                  </motion.div>
                )}

                {activeTab === 'audit' && (
                  <motion.div
                    key="audit"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-2 max-h-[460px] overflow-y-auto pr-1"
                  >
                    {auditLog.map((entry) => {
                      const tone: BadgeTone =
                        entry.status === 'approved' || entry.status === 'approve'
                          ? 'success'
                          : entry.status === 'block' ||
                            entry.status === 'rejected' ||
                            entry.status === 'rolled_back'
                          ? 'danger'
                          : 'warning';
                      return (
                        <div
                          key={entry.id}
                          className="p-3.5 rounded-xl bg-[#0B0D14] border border-white/[0.08] space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-white font-semibold">
                              {entry.action}
                            </span>
                            <Badge agent={tone} pulse={false}>
                              {entry.status.replace('_', ' ')}
                            </Badge>
                          </div>
                          <p className="text-xs text-neutral-300 leading-relaxed">{entry.details}</p>
                          <div className="font-mono text-[10px] text-neutral-500 flex justify-between">
                            <span>{entry.agent}</span>
                            <span>{new Date(entry.timestamp).toLocaleTimeString()}</span>
                          </div>
                        </div>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <footer className="pt-8 mt-8 border-t border-white/10 flex flex-wrap justify-between items-center gap-2 text-[11px] text-neutral-500 font-mono">
              <span>{apiMode === 'live' ? `API: ${API_BASE}` : 'SIMULATION ENGINE: POLICIES.YAML PARITY'}</span>
              <span>SENTINEL PROFIT GUARD: ACTIVE</span>
            </footer>
          </section>
        )}
      </main>

      {/* Product Fit & AI Drawer */}
      <ProductDrawer
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onTestMarkdown={handleTestMarkdown}
      />

      {/* Toast Stack */}
      <div
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
        aria-live="polite"
      >
        <AnimatePresence mode="sync">
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, x: 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className={`pointer-events-auto p-3.5 rounded-xl border backdrop-blur-md shadow-xl text-xs space-y-1 ${
                t.tone === 'success'
                  ? 'bg-[#0C1713]/95 border-[#3DDC97]/40 text-[#9CF2C9]'
                  : t.tone === 'danger'
                  ? 'bg-[#1A0D10]/95 border-[#FF5C5C]/40 text-[#FFB3B3]'
                  : t.tone === 'warning'
                  ? 'bg-[#19150A]/95 border-amber-400/40 text-amber-200'
                  : 'bg-[#0D111C]/95 border-[#7C9CFF]/40 text-[#C6D5FF]'
              }`}
            >
              <div className="font-semibold text-white">{t.title}</div>
              <div className="text-neutral-300 leading-snug">{t.message}</div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
