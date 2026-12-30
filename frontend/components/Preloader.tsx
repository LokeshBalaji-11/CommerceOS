"use client";

import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

const AGENTS = [
  { name: 'Concierge', color: '#5EEAD4' },
  { name: 'Merchant', color: '#F5B94A' },
  { name: 'Ops', color: '#7C9CFF' },
  { name: 'Fulfillment', color: '#FF7AB6' },
  { name: 'Sentinel', color: '#A78BFA' },
];

export function Preloader({ onComplete }: { onComplete: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const lineRef = useRef<SVGLineElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const doneRef = useRef(false);
  const [statusText, setStatusText] = useState('booting shared state...');

  useEffect(() => {
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      sessionStorage.setItem('commerceos_preloader_played', 'true');
      onComplete();
    };

    if (sessionStorage.getItem('commerceos_preloader_played')) {
      finish();
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }

    const ctx = gsap.context(() => {
      const counterObj = { val: 0 };
      const tl = gsap.timeline({ onComplete: finish });
      timelineRef.current = tl;

      tl.fromTo(
        '.preloader-wordmark',
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out' }
      )
        .call(() => setStatusText('connecting event bus...'), [], 0.25)
        .fromTo(
          lineRef.current,
          { attr: { x2: '0%' } },
          { attr: { x2: '100%' }, duration: 0.65, ease: 'power2.inOut' },
          0.15
        )
        .to(
          '.agent-node',
          {
            scale: 1.15,
            opacity: 1,
            stagger: 0.08,
            duration: 0.28,
            ease: 'back.out(1.8)',
          },
          0.25
        )
        .to(
          counterObj,
          {
            val: 100,
            duration: 0.95,
            ease: 'power2.out',
            onUpdate: () => {
              if (counterRef.current) {
                counterRef.current.textContent = Math.floor(counterObj.val).toString().padStart(3, '0');
              }
            },
          },
          0.15
        )
        .call(() => setStatusText('sentinel guardrails armed'), [], 0.72)
        .to(
          containerRef.current,
          {
            clipPath: 'polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)',
            duration: 0.55,
            ease: 'power4.inOut',
          },
          '+=0.12'
        );
    }, containerRef);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        timelineRef.current?.progress(1);
        finish();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      ctx.revert();
    };
  }, [onComplete]);

  const handleSkip = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    sessionStorage.setItem('commerceos_preloader_played', 'true');
    timelineRef.current?.kill();
    onComplete();
  };

  return (
    <div
      ref={containerRef}
      onClick={handleSkip}
      role="status"
      aria-live="polite"
      aria-label="Loading CommerceOS control plane"
      className="fixed inset-0 z-50 bg-[#07080C] text-white flex flex-col items-center justify-center cursor-pointer select-none"
      style={{ clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)' }}
    >
      <div className="absolute top-6 left-6 right-6 flex justify-between font-mono text-[11px] tracking-widest text-neutral-500">
        <span>COMMERCEOS // TEAM IRREGULARS</span>
        <span>CLICK OR ESC TO SKIP</span>
      </div>

      <div className="text-center space-y-7 max-w-lg px-6">
        <div className="font-mono text-xs text-[#7C9CFF] h-5 tracking-wide">
          {statusText}
        </div>

        <h1 className="preloader-wordmark text-5xl sm:text-6xl font-bold tracking-tight font-display">
          Commerce<span className="text-[#7C9CFF]">OS</span>
        </h1>

        <div className="relative py-5 w-64 sm:w-72 mx-auto">
          <svg
            className="absolute top-1/2 left-0 w-full h-1 -translate-y-1/2 overflow-visible"
            aria-hidden="true"
          >
            <line
              x1="0%"
              y1="2"
              x2="100%"
              y2="2"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="2"
            />
            <line
              ref={lineRef}
              x1="0%"
              y1="2"
              x2="0%"
              y2="2"
              stroke="rgba(124,156,255,0.85)"
              strokeWidth="2"
            />
          </svg>
          <div className="flex justify-between relative z-10">
            {AGENTS.map((agent) => (
              <div
                key={agent.name}
                className="agent-node w-4 h-4 rounded-full opacity-25 scale-75"
                style={{ backgroundColor: agent.color }}
                title={agent.name}
              />
            ))}
          </div>
        </div>

        <div className="font-mono text-4xl sm:text-5xl font-semibold text-neutral-200 tracking-widest tabular-nums">
          <span ref={counterRef}>000</span>
          <span className="text-neutral-500 text-2xl ml-1">%</span>
        </div>
      </div>
    </div>
  );
}
