import type {
  AgentProfile,
  ApprovalQueueItem,
  AuditLogItem,
  CatalogProduct,
  NegotiationMessage,
  SentinelEvaluation,
  StoreSummary,
  SystemEvent,
} from './types';

export const POLICIES = {
  margin_floor: 0.12,
  max_discount_pct: 0.35,
  max_refund_limit: 250.0,
  high_risk_cod_threshold: 0.8,
} as const;

export const AGENT_PROFILES: AgentProfile[] = [
  {
    id: 'concierge',
    name: 'Concierge',
    shortName: 'Concierge',
    color: '#5EEAD4',
    role: 'Product discovery, fit warnings from return history, and margin-safe bundling suggestions.',
    reads: ['products', 'reviews', 'returns'],
    writes: ['storefront.fit_notes', 'events.cart'],
    guardrail: 'Never modifies prices directly; proposes bundles to Merchant Co-Pilot.',
  },
  {
    id: 'merchant',
    name: 'Merchant Co-Pilot',
    shortName: 'Merchant',
    color: '#F5B94A',
    role: 'Listing copy updates, suspicious review triage, and high-ROAS bundle campaigns.',
    reads: ['reviews', 'products', 'campaigns'],
    writes: ['approval_queue.copy', 'approval_queue.bundle'],
    guardrail: 'Flags suspicious reviews for moderation; cannot bypass Sentinel.',
  },
  {
    id: 'ops',
    name: 'Ops & Pricing',
    shortName: 'Ops & Pricing',
    color: '#7C9CFF',
    role: 'Aged inventory detection, demand forecasting, and clearance pricing proposals.',
    reads: ['inventory', 'products', 'price_history'],
    writes: ['approval_queue.price', 'events.inventory_aged'],
    guardrail: 'Every markdown is screened against the 12.0% Profit Guard floor.',
  },
  {
    id: 'fulfillment',
    name: 'Fulfillment & CX',
    shortName: 'Fulfillment',
    color: '#FF7AB6',
    role: 'Return cluster analysis, automated refund routing, and COD RTO risk scoring.',
    reads: ['orders', 'returns', 'customers'],
    writes: ['events.return', 'approval_queue.refund'],
    guardrail: 'Refunds above $250 and COD risk >= 0.80 escalate immediately.',
  },
  {
    id: 'sentinel',
    name: 'Sentinel',
    shortName: 'Sentinel',
    color: '#A78BFA',
    role: 'Hard policy validator enforcing Profit Guard, fraud thresholds, approvals, and rollbacks.',
    reads: ['policies.yaml', 'approval_queue', 'store_state'],
    writes: ['audit_log', 'approval_queue.status'],
    guardrail: 'Hard constraints cannot be overridden by any other agent.',
  },
];

// Mirrors seed/seed.py synthetic dataset for offline/static simulation mode
const nowIso = () => new Date().toISOString();

export const INITIAL_CATALOG: CatalogProduct[] = [
  {
    id: 1, sku: 'SKU-JKT-001', name: 'Aero Wool Overcoat', category: 'Outerwear',
    cost: 120, price: 199, margin: 0.397, stock: 50, age_days: 45,
    fit_note: '8 verified returns cite tight shoulders. Concierge recommends sizing up one full size.',
    return_count: 8, bundle_with: 'SKU-ACC-002', accent: '#334155', created_at: nowIso(),
  },
  {
    id: 2, sku: 'SKU-JKT-002', name: 'Urban Puffer Jacket', category: 'Outerwear',
    cost: 85, price: 89, margin: 0.0449, stock: 50, age_days: 12,
    fit_note: 'Thin 4.5% margin detected. Any discount violates the 12.0% Profit Guard floor.',
    return_count: 2, bundle_with: 'SKU-ACC-005', accent: '#475569', created_at: nowIso(),
  },
  {
    id: 3, sku: 'SKU-JKT-003', name: 'Classic Denim Jacket', category: 'Outerwear',
    cost: 40, price: 110, margin: 0.6364, stock: 50, age_days: 52,
    fit_note: 'Slow velocity (52 days unsold). Eligible for bundle clearance without margin erosion.',
    return_count: 1, bundle_with: 'SKU-APP-002', accent: '#3b4d6b', created_at: nowIso(),
  },
  {
    id: 4, sku: 'SKU-JKT-004', name: 'Tech Waterproof Shell', category: 'Outerwear',
    cost: 90, price: 180, margin: 0.5, stock: 50, age_days: 48,
    fit_note: '48 days in warehouse. Weather demand uptick forecasted next cycle.',
    return_count: 1, bundle_with: 'SKU-FTW-005', accent: '#1e3a4c', created_at: nowIso(),
  },
  {
    id: 5, sku: 'SKU-JKT-005', name: 'Venture Leather Blazer', category: 'Outerwear',
    cost: 150, price: 299, margin: 0.4983, stock: 50, age_days: 60,
    fit_note: 'Oldest SKU in inventory (60 days). Strong candidate for curated outfit bundling.',
    return_count: 0, bundle_with: 'SKU-ACC-001', accent: '#3f2e28', created_at: nowIso(),
  },
  {
    id: 6, sku: 'SKU-APP-001', name: 'Merino Wool Turtleneck', category: 'Apparel',
    cost: 35, price: 85, margin: 0.5882, stock: 50, age_days: 10, accent: '#5c5346', created_at: nowIso(),
  },
  {
    id: 7, sku: 'SKU-APP-002', name: 'Organic Cotton Tee', category: 'Apparel',
    cost: 12, price: 35, margin: 0.6571, stock: 50, age_days: 5, accent: '#78716c', created_at: nowIso(),
  },
  {
    id: 8, sku: 'SKU-APP-003', name: 'Pleated Midi Skirt', category: 'Apparel',
    cost: 25, price: 68, margin: 0.6324, stock: 50, age_days: 15, accent: '#6b5c54', created_at: nowIso(),
  },
  {
    id: 9, sku: 'SKU-APP-004', name: 'Relaxed Linen Trousers', category: 'Apparel',
    cost: 30, price: 75, margin: 0.6, stock: 50, age_days: 20, accent: '#8b7d6b', created_at: nowIso(),
  },
  {
    id: 10, sku: 'SKU-APP-005', name: 'Silk Slip Dress', category: 'Apparel',
    cost: 45, price: 120, margin: 0.625, stock: 50, age_days: 8, accent: '#4a3d42', created_at: nowIso(),
  },
  {
    id: 11, sku: 'SKU-APP-008', name: 'Cashmere Crewneck', category: 'Apparel',
    cost: 60, price: 150, margin: 0.6, stock: 50, age_days: 9, accent: '#57534e', created_at: nowIso(),
  },
  {
    id: 12, sku: 'SKU-FTW-001', name: 'Minimalist Leather Sneaker', category: 'Footwear',
    cost: 40, price: 115, margin: 0.6522, stock: 50, age_days: 18, accent: '#27272a', created_at: nowIso(),
  },
  {
    id: 13, sku: 'SKU-FTW-002', name: 'Suede Chelsea Boots', category: 'Footwear',
    cost: 65, price: 160, margin: 0.5938, stock: 50, age_days: 25, accent: '#5c4033', created_at: nowIso(),
  },
  {
    id: 14, sku: 'SKU-FTW-005', name: 'Waterproof Hiking Boots', category: 'Footwear',
    cost: 70, price: 175, margin: 0.6, stock: 50, age_days: 42, accent: '#36413e', created_at: nowIso(),
  },
  {
    id: 15, sku: 'SKU-ACC-001', name: 'Structured Leather Tote', category: 'Accessories',
    cost: 55, price: 145, margin: 0.6207, stock: 50, age_days: 16, accent: '#292524', created_at: nowIso(),
  },
  {
    id: 16, sku: 'SKU-ACC-002', name: 'Silk Twill Scarf', category: 'Accessories',
    cost: 15, price: 48, margin: 0.6875, stock: 50, age_days: 7, accent: '#6d4c41', created_at: nowIso(),
  },
  {
    id: 17, sku: 'SKU-ACC-003', name: 'Stainless Steel Watch', category: 'Accessories',
    cost: 40, price: 120, margin: 0.6667, stock: 50, age_days: 11, accent: '#334155', created_at: nowIso(),
  },
  {
    id: 18, sku: 'SKU-ACC-005', name: 'Ribbed Cashmere Beanie', category: 'Accessories',
    cost: 14, price: 38, margin: 0.6316, stock: 50, age_days: 13, accent: '#52525b', created_at: nowIso(),
  },
];

export const INITIAL_SUMMARY: StoreSummary = {
  products_count: 28,
  dead_stock_count: 4,
  thin_margin_count: 1,
  risky_cod_count: 15,
  tight_shoulders_returns: 8,
  suspicious_reviews_count: 10,
  pending_approvals_count: 3,
  margin_floor_pct: 12.0,
};

export const INITIAL_APPROVALS: ApprovalQueueItem[] = [
  {
    proposal_id: 'PROP-001',
    agent: 'Ops & Pricing',
    action_type: 'PRICE_UPDATE',
    payload: JSON.stringify({
      sku: 'SKU-JKT-002',
      current_price: 89.0,
      proposed_price: 86.0,
      unit_cost: 85.0,
      resulting_margin: '1.2% (BELOW 12% FLOOR)',
    }),
    status: 'pending',
    created_at: nowIso(),
  },
  {
    proposal_id: 'PROP-002',
    agent: 'Merchant Co-Pilot',
    action_type: 'FIT_WARNING_COPY',
    payload: JSON.stringify({
      sku: 'SKU-JKT-001',
      signal: '8 returns citing tight shoulders',
      proposed_copy: 'Tailored slim shoulder — we recommend sizing up one size.',
    }),
    status: 'pending',
    created_at: nowIso(),
  },
  {
    proposal_id: 'PROP-003',
    agent: 'Merchant Co-Pilot',
    action_type: 'CREATE_BUNDLE',
    payload: JSON.stringify({
      items: ['SKU-JKT-005', 'SKU-ACC-001'],
      bundle_price: 389.0,
      blended_margin: '47.3% (PASSES 12% FLOOR)',
    }),
    status: 'pending',
    created_at: nowIso(),
  },
];

export const INITIAL_AUDIT_LOG: AuditLogItem[] = [
  {
    id: 1,
    action: 'PRICE_CHANGE_FLAGGED',
    agent: 'Sentinel',
    details: 'SKU-JKT-002 markdown to $86.00 yields 1.2% margin, violating 12.0% Profit Guard floor.',
    status: 'block',
    timestamp: nowIso(),
  },
  {
    id: 2,
    action: 'RETURN_CLUSTER_DETECTED',
    agent: 'Fulfillment & CX',
    details: '8 returns on SKU-JKT-001 cite "tight shoulders". Handoff dispatched to Concierge & Merchant Co-Pilot.',
    status: 'logged',
    timestamp: nowIso(),
  },
  {
    id: 3,
    action: 'COD_RISK_SWEEP',
    agent: 'Fulfillment & CX',
    details: '15 Cash-on-Delivery orders scored above 0.75 RTO risk across synthetic order batch.',
    status: 'warning',
    timestamp: nowIso(),
  },
];

export function evaluatePriceLocal(
  cost: number,
  proposedPrice: number,
  originalPrice?: number,
): SentinelEvaluation {
  const margin = proposedPrice > 0 ? (proposedPrice - cost) / proposedPrice : 0;
  const discountPct =
    originalPrice && originalPrice > 0 ? (originalPrice - proposedPrice) / originalPrice : 0;

  if (margin < POLICIES.margin_floor) {
    return {
      decision: 'BLOCK',
      reason: `Margin ${(margin * 100).toFixed(1)}% violates Profit Guard floor of ${(POLICIES.margin_floor * 100).toFixed(1)}%`,
      evidence: {
        cost,
        proposed_price: proposedPrice,
        margin_pct: Number((margin * 100).toFixed(1)),
        floor_pct: POLICIES.margin_floor * 100,
      },
    };
  }

  if (discountPct > POLICIES.max_discount_pct) {
    return {
      decision: 'BLOCK',
      reason: `Discount ${(discountPct * 100).toFixed(1)}% exceeds max allowed discount of ${(POLICIES.max_discount_pct * 100).toFixed(1)}%`,
      evidence: {
        discount_pct: Number((discountPct * 100).toFixed(1)),
        max_discount_pct: POLICIES.max_discount_pct * 100,
      },
    };
  }

  return {
    decision: 'APPROVE',
    reason: `Margin ${(margin * 100).toFixed(1)}% and discount ${(discountPct * 100).toFixed(1)}% comply with Profit Guard rules.`,
    evidence: {
      margin_pct: Number((margin * 100).toFixed(1)),
      discount_pct: Number((discountPct * 100).toFixed(1)),
    },
  };
}

export function evaluateRefundLocal(amount: number): SentinelEvaluation {
  if (amount > POLICIES.max_refund_limit) {
    return {
      decision: 'NEEDS_HUMAN',
      reason: `Refund $${amount.toFixed(2)} exceeds automatic limit of $${POLICIES.max_refund_limit.toFixed(2)}.`,
      evidence: { amount, max_refund_limit: POLICIES.max_refund_limit },
    };
  }
  return {
    decision: 'APPROVE',
    reason: `Refund $${amount.toFixed(2)} is within automatic approval limit.`,
    evidence: { amount, max_refund_limit: POLICIES.max_refund_limit },
  };
}

export function evaluateFraudLocal(rtoRisk: number, isSuspicious: boolean): SentinelEvaluation {
  if (rtoRisk >= POLICIES.high_risk_cod_threshold) {
    return {
      decision: 'BLOCK',
      reason: `Order RTO risk ${rtoRisk.toFixed(2)} exceeds COD threshold of ${POLICIES.high_risk_cod_threshold.toFixed(2)}.`,
      evidence: { rto_risk: rtoRisk, threshold: POLICIES.high_risk_cod_threshold },
    };
  }
  if (isSuspicious) {
    return {
      decision: 'NEEDS_HUMAN',
      reason: 'Review flagged as suspicious and routed to moderation queue.',
      evidence: { is_suspicious_review: true },
    };
  }
  return {
    decision: 'APPROVE',
    reason: 'Fraud metrics are within safe bounds.',
    evidence: { rto_risk: rtoRisk },
  };
}

export interface DemoStep {
  delay_ms: number;
  event: SystemEvent;
  reasoning: string;
  read: string;
  wrote: string;
  handed_off_to?: string;
  negotiation?: NegotiationMessage;
  queue_item?: ApprovalQueueItem;
}

export interface DemoSequence {
  id: string;
  title: string;
  description: string;
  events: DemoStep[];
}

export const DEMO_SEQUENCES: Record<string, DemoSequence> = {
  'dead-stock-negotiation': {
    id: 'dead-stock-negotiation',
    title: 'Dead-Stock Negotiation',
    description: 'Ops proposes a deep markdown; Merchant counters with a bundle; Sentinel verifies 12% margin floor.',
    events: [
      {
        delay_ms: 250,
        event: {
          event_id: 'evt_neg_01',
          event_type: 'NEGOTIATION_STARTED',
          source_agent: 'Ops & Pricing',
          payload: JSON.stringify({ sku: 'SKU-JKT-005', proposed_price: 165.0 }),
          timestamp: nowIso(),
        },
        read: 'inventory.SKU-JKT-005',
        wrote: 'negotiations.thr_ds_1',
        handed_off_to: 'Merchant Co-Pilot',
        reasoning: 'Venture Leather Blazer aged 60 days unsold. Proposing $165 clearance markdown (9.1% margin).',
        negotiation: {
          thread_id: 'thr_ds_1',
          topic: 'Clearance SKU-JKT-005 (60 days unsold)',
          type: 'PROPOSAL',
          agent: 'Ops & Pricing',
          params: { sku: 'SKU-JKT-005', proposed_price: 165.0, margin_pct: 9.1 },
          evidence: 'Inventory aged 60 days; holding cost elevated.',
          timestamp: nowIso(),
        },
      },
      {
        delay_ms: 1400,
        event: {
          event_id: 'evt_neg_02',
          event_type: 'NEGOTIATION_OBJECTION',
          source_agent: 'Merchant Co-Pilot',
          payload: JSON.stringify({ thread_id: 'thr_ds_1', bundle_price: 389.0 }),
          timestamp: nowIso(),
        },
        read: 'products.SKU-JKT-005',
        wrote: 'negotiations.thr_ds_1',
        handed_off_to: 'Sentinel',
        reasoning: 'Objecting to $165 markdown. Counter-proposing leather blazer + tote bundle at $389 (47.3% blended margin).',
        negotiation: {
          thread_id: 'thr_ds_1',
          topic: 'Clearance SKU-JKT-005 (60 days unsold)',
          type: 'COUNTER_PROPOSAL',
          agent: 'Merchant Co-Pilot',
          params: { items: ['SKU-JKT-005', 'SKU-ACC-001'], bundle_price: 389.0, blended_margin_pct: 47.3 },
          evidence: 'Preserves luxury brand positioning and clears dead stock above margin floor.',
          timestamp: nowIso(),
        },
      },
      {
        delay_ms: 2600,
        event: {
          event_id: 'evt_neg_03',
          event_type: 'SENTINEL_VALIDATION',
          source_agent: 'Sentinel',
          payload: JSON.stringify({ decision: 'APPROVE_BUNDLE', margin_floor: 12.0 }),
          timestamp: nowIso(),
        },
        read: 'policies.yaml',
        wrote: 'approval_queue.PROP-BUNDLE-04',
        handed_off_to: 'Human',
        reasoning: 'Blocked 9.1% markdown (< 12.0% floor). Approved bundle counter-proposal for human sign-off.',
        negotiation: {
          thread_id: 'thr_ds_1',
          topic: 'Clearance SKU-JKT-005 (60 days unsold)',
          type: 'VALIDATION',
          agent: 'Sentinel',
          params: { winner: 'Merchant Co-Pilot', blended_margin_pct: 47.3, floor_pct: 12.0 },
          evidence: 'Profit Guard rejects solo markdown; bundle exceeds floor by 35.3 points.',
          timestamp: nowIso(),
        },
        queue_item: {
          proposal_id: `PROP-BNDL-${Math.floor(Math.random() * 90 + 10)}`,
          agent: 'Merchant Co-Pilot',
          action_type: 'CREATE_BUNDLE',
          payload: JSON.stringify({
            items: ['SKU-JKT-005', 'SKU-ACC-001'],
            bundle_price: 389.0,
            blended_margin: '47.3%',
          }),
          status: 'pending',
          created_at: nowIso(),
        },
      },
    ],
  },
  'return-to-catalog': {
    id: 'return-to-catalog',
    title: 'Return-to-Catalog Loop',
    description: 'Fulfillment detects a fit cluster, Concierge updates PDP guidance, and Ops triggers restock review.',
    events: [
      {
        delay_ms: 250,
        event: {
          event_id: 'evt_ret_01',
          event_type: 'RETURN_CLUSTER',
          source_agent: 'Fulfillment & CX',
          payload: JSON.stringify({ sku: 'SKU-JKT-001', reason: 'tight shoulders', count: 8 }),
          timestamp: nowIso(),
        },
        read: 'returns',
        wrote: 'events.return',
        handed_off_to: 'Concierge',
        reasoning: 'Confirmed 8 returns on Aero Wool Overcoat citing tight shoulders.',
      },
      {
        delay_ms: 1350,
        event: {
          event_id: 'evt_ret_02',
          event_type: 'FIT_WARNING_PUBLISHED',
          source_agent: 'Concierge',
          payload: JSON.stringify({ sku: 'SKU-JKT-001', recommendation: 'Size up one size' }),
          timestamp: nowIso(),
        },
        read: 'events.return',
        wrote: 'storefront.fit_notes',
        handed_off_to: 'Sentinel',
        reasoning: 'Drafted sizing advisory badge for SKU-JKT-001 to lower future return rate.',
      },
    ],
  },
};

export type ReplayCallback = (step: DemoStep) => void;

export class MockEventReplayer {
  private timers: ReturnType<typeof setTimeout>[] = [];
  private subscribers: Array<(event: SystemEvent) => void> = [];

  public subscribe(callback: (event: SystemEvent) => void) {
    this.subscribers.push(callback);
    return () => {
      this.subscribers = this.subscribers.filter((subscriber) => subscriber !== callback);
    };
  }

  private emit(event: SystemEvent) {
    this.subscribers.forEach((subscriber) => subscriber(event));
  }

  public clear() {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
  }

  public replaySequence(sequenceId: string, onStep?: ReplayCallback) {
    const seq = DEMO_SEQUENCES[sequenceId];
    if (!seq) return;
    seq.events.forEach((step) => {
      const id = setTimeout(() => {
        this.emit(step.event);
        onStep?.(step);
      }, step.delay_ms);
      this.timers.push(id);
    });
  }
}

export const mockEventReplayer = new MockEventReplayer();
