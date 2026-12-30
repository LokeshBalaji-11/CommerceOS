"use client";

import React, { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
  type Node,
  type Edge,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AGENT_PROFILES } from '../src/contracts/mockServer';
import type { AgentKey } from '../src/contracts/types';

interface AgentNodeData extends Record<string, unknown> {
  agentKey: AgentKey;
  label: string;
  color: string;
  subtitle: string;
  isSelected: boolean;
  isActive: boolean;
}

function AgentNode({ data }: NodeProps<Node<AgentNodeData>>) {
  return (
    <div
      className="relative px-3.5 py-2.5 rounded-xl border transition-all duration-200 min-w-[148px] bg-[#0D0F16]/95 cursor-pointer"
      style={{
        borderColor: data.isSelected || data.isActive ? data.color : 'rgba(255,255,255,0.12)',
        boxShadow: data.isActive
          ? `0 0 0 1px ${data.color}55, 0 10px 24px -10px ${data.color}88`
          : '0 8px 20px -12px rgba(0,0,0,0.8)',
      }}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2 !h-2 !border-0 !bg-white/30"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2 !h-2 !border-0 !bg-white/30"
      />
      <Handle
        type="source"
        id="right"
        position={Position.Right}
        className="!w-2 !h-2 !border-0 !bg-white/30"
      />
      <Handle
        type="target"
        id="left"
        position={Position.Left}
        className="!w-2 !h-2 !border-0 !bg-white/30"
      />
      <div className="flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          {data.isActive && (
            <span
              className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full opacity-75"
              style={{ backgroundColor: data.color }}
            />
          )}
          <span
            className="relative inline-flex rounded-full h-2.5 w-2.5"
            style={{ backgroundColor: data.color }}
          />
        </span>
        <div className="leading-tight">
          <div className="text-[11px] font-semibold text-white tracking-tight">
            {data.label}
          </div>
          <div className="text-[9px] font-mono uppercase tracking-wider text-neutral-400">
            {data.subtitle}
          </div>
        </div>
      </div>
    </div>
  );
}

const nodeTypes = { agentNode: AgentNode };

interface AgentGraphProps {
  activeAgent?: AgentKey | null;
  selectedAgent?: AgentKey | null;
  onSelectAgent?: (agent: AgentKey) => void;
}

export function AgentGraph({ activeAgent, selectedAgent, onSelectAgent }: AgentGraphProps) {
  const nodes: Node<AgentNodeData>[] = useMemo(() => {
    const positions: Record<AgentKey, { x: number; y: number; subtitle: string }> = {
      sentinel: { x: 185, y: 12, subtitle: 'Policy Guard' },
      concierge: { x: 12, y: 138, subtitle: 'Discovery / Fit' },
      merchant: { x: 358, y: 138, subtitle: 'Copy / Bundles' },
      ops: { x: 88, y: 262, subtitle: 'Demand / Price' },
      fulfillment: { x: 286, y: 262, subtitle: 'Returns / COD' },
    };

    return AGENT_PROFILES.map((profile) => {
      const pos = positions[profile.id];
      return {
        id: profile.id,
        type: 'agentNode',
        position: { x: pos.x, y: pos.y },
        data: {
          agentKey: profile.id,
          label: profile.name,
          color: profile.color,
          subtitle: pos.subtitle,
          isSelected: selectedAgent === profile.id,
          isActive: activeAgent === profile.id || profile.id === 'sentinel',
        },
      };
    });
  }, [activeAgent, selectedAgent]);

  const edges: Edge[] = useMemo(() => {
    const isLit = (src: AgentKey) => activeAgent === src || selectedAgent === src;
    return [
      {
        id: 'e-concierge-sentinel',
        source: 'concierge',
        target: 'sentinel',
        animated: isLit('concierge') || activeAgent === 'sentinel',
        style: {
          stroke: '#5EEAD4',
          strokeWidth: isLit('concierge') ? 2.4 : 1.4,
          opacity: isLit('concierge') ? 1 : 0.45,
        },
      },
      {
        id: 'e-merchant-sentinel',
        source: 'merchant',
        target: 'sentinel',
        animated: isLit('merchant') || activeAgent === 'sentinel',
        style: {
          stroke: '#F5B94A',
          strokeWidth: isLit('merchant') ? 2.4 : 1.4,
          opacity: isLit('merchant') ? 1 : 0.45,
        },
      },
      {
        id: 'e-ops-sentinel',
        source: 'ops',
        target: 'sentinel',
        animated: isLit('ops') || activeAgent === 'sentinel',
        style: {
          stroke: '#7C9CFF',
          strokeWidth: isLit('ops') ? 2.4 : 1.4,
          opacity: isLit('ops') ? 1 : 0.45,
        },
      },
      {
        id: 'e-fulfillment-sentinel',
        source: 'fulfillment',
        target: 'sentinel',
        animated: isLit('fulfillment') || activeAgent === 'sentinel',
        style: {
          stroke: '#FF7AB6',
          strokeWidth: isLit('fulfillment') ? 2.4 : 1.4,
          opacity: isLit('fulfillment') ? 1 : 0.45,
        },
      },
      {
        id: 'e-ops-merchant',
        source: 'ops',
        sourceHandle: 'right',
        target: 'merchant',
        targetHandle: 'left',
        animated: activeAgent === 'ops' || activeAgent === 'merchant',
        style: {
          stroke: '#94A3B8',
          strokeDasharray: '4 4',
          strokeWidth: 1.2,
          opacity: 0.45,
        },
      },
    ];
  }, [activeAgent, selectedAgent]);

  const focused = AGENT_PROFILES.find((p) => p.id === (selectedAgent ?? activeAgent ?? 'sentinel'));

  return (
    <div className="space-y-3">
      <div className="w-full bg-[#0B0D14] rounded-xl border border-white/10 overflow-hidden">
        <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between gap-2 bg-[#07080C]/70">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3DDC97]" />
            <span className="font-mono text-[10px] text-neutral-300 uppercase tracking-wider">
              Event Bus Topology
            </span>
          </div>
          <span className="font-mono text-[10px] text-neutral-500">
            Click node to inspect
          </span>
        </div>

        <div className="w-full h-[360px] relative">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodeClick={(_evt, node) => {
              if (onSelectAgent) onSelectAgent(node.id as AgentKey);
            }}
            fitView
            fitViewOptions={{ padding: 0.28 }}
            proOptions={{ hideAttribution: false }}
            nodesDraggable={false}
            className="bg-transparent"
          >
            <Background color="rgba(255,255,255,0.06)" gap={20} size={1} />
            <Controls showInteractive={false} className="!bg-[#0D0F16] !border !border-white/10 !rounded-lg overflow-hidden" />
          </ReactFlow>
        </div>
      </div>

      {focused && (
        <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: focused.color }}
              />
              <span className="font-display font-semibold text-sm text-white">
                {focused.name}
              </span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
              Shared-State Contract
            </span>
          </div>
          <p className="text-xs text-neutral-300 leading-relaxed">{focused.role}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-[10px]">
            <div className="p-2 rounded-lg bg-black/35 border border-white/5">
              <span className="text-neutral-500 block mb-1">READS</span>
              <span className="text-neutral-200">{focused.reads.join(', ')}</span>
            </div>
            <div className="p-2 rounded-lg bg-black/35 border border-white/5">
              <span className="text-neutral-500 block mb-1">WRITES</span>
              <span className="text-neutral-200">{focused.writes.join(', ')}</span>
            </div>
          </div>
          <div className="text-[11px] text-amber-300/90 font-mono">
            Guardrail: {focused.guardrail}
          </div>
        </div>
      )}
    </div>
  );
}
