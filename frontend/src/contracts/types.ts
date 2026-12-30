export type AgentName =
  | 'Concierge'
  | 'Merchant Co-Pilot'
  | 'Ops & Pricing'
  | 'Fulfillment & CX'
  | 'Sentinel';

export type AgentKey = 'concierge' | 'merchant' | 'ops' | 'fulfillment' | 'sentinel';

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  cost: number;
  price: number;
  margin: number;
  stock: number;
  created_at: string;
}

export interface CatalogProduct extends Product {
  age_days: number;
  fit_note?: string;
  return_count?: number;
  bundle_with?: string;
  accent: string;
}

export interface Order {
  id: number;
  order_id: string;
  customer_id: number;
  total_amount: number;
  payment_method: string;
  status: string;
  rto_risk: number;
  created_at: string;
}

export interface ReturnItem {
  id: number;
  return_id: string;
  order_id: number;
  reason_text: string;
  status: string;
  created_at: string;
}

export interface AgentActivity {
  agent: AgentName;
  read: string | string[];
  wrote: string | string[];
  handed_off_to?: string;
  timestamp: string;
  reasoning: string;
  provider: string;
  model?: string;
  latency_ms: number;
}

export type NegotiationMessageType = 'PROPOSAL' | 'OBJECTION' | 'COUNTER_PROPOSAL' | 'VALIDATION';

export type JsonValue = string | number | boolean | null | string[] | number[];

export interface NegotiationMessage {
  thread_id: string;
  topic: string;
  type: NegotiationMessageType;
  agent: AgentName;
  params: Record<string, JsonValue>;
  evidence: string;
  timestamp: string;
}

export interface NegotiationResolution {
  thread_id: string;
  winner: AgentName;
  score_breakdown: Record<string, JsonValue>;
}

export interface ApprovalQueueItem {
  proposal_id: string;
  agent: AgentName;
  action_type: string;
  payload: string;
  status: 'pending' | 'approved' | 'rejected' | 'rolled_back';
  created_at: string;
}

export interface AuditLogItem {
  id: number;
  action: string;
  agent: AgentName | string;
  details: string;
  status: string;
  timestamp: string;
}

export interface SystemEvent {
  event_id: string;
  event_type: string;
  source_agent: AgentName;
  payload: string;
  timestamp: string;
}

export interface StoreSummary {
  products_count: number;
  dead_stock_count: number;
  thin_margin_count: number;
  risky_cod_count: number;
  tight_shoulders_returns: number;
  suspicious_reviews_count: number;
  pending_approvals_count: number;
  margin_floor_pct: number;
}

export interface SentinelEvaluation {
  decision: 'APPROVE' | 'BLOCK' | 'NEEDS_HUMAN';
  reason: string;
  evidence: Record<string, number | string | boolean>;
}

export interface AgentProfile {
  id: AgentKey;
  name: AgentName;
  shortName: string;
  color: string;
  role: string;
  reads: string[];
  writes: string[];
  guardrail: string;
}

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  tone: 'info' | 'success' | 'danger' | 'warning';
}
