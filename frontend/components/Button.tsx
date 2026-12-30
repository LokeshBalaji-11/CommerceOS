"use client";

import React, { useRef, useState } from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion';
import { clsx } from 'clsx';

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'dark' | 'outline-light';
  size?: 'sm' | 'md' | 'lg';
  magnetic?: boolean;
  children: React.ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  magnetic = true,
  className,
  children,
  onMouseMove,
  onMouseLeave,
  ...props
}: ButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const prefersReduced = useReducedMotion();

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (magnetic && !prefersReduced && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const x = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
      const y = (e.clientY - (rect.top + rect.height / 2)) * 0.16;
      setPosition({ x, y });
    }
    onMouseMove?.(e);
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (magnetic) setPosition({ x: 0, y: 0 });
    onMouseLeave?.(e);
  };

  const baseStyles =
    'relative font-medium transition-colors duration-200 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed select-none whitespace-nowrap';

  const variants = {
    primary: 'bg-white text-[#07080C] hover:bg-neutral-200 shadow-sm',
    secondary: 'bg-white/[0.08] text-white hover:bg-white/[0.14] border border-white/12',
    danger: 'bg-[#FF5C5C]/15 text-[#FF8A8A] hover:bg-[#FF5C5C]/25 border border-[#FF5C5C]/30',
    ghost: 'bg-transparent text-neutral-300 hover:text-white hover:bg-white/[0.07]',
    dark: 'bg-[#111111] text-[#F6F3EE] hover:bg-neutral-800 shadow-sm',
    'outline-light': 'bg-white text-[#111111] hover:bg-[#ECE7DF] border border-neutral-300',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs min-h-[32px]',
    md: 'px-4 py-2 text-sm min-h-[38px]',
    lg: 'px-6 py-3 text-base min-h-[44px]',
  };

  return (
    <motion.button
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={prefersReduced ? undefined : { x: position.x, y: position.y }}
      whileTap={prefersReduced ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 280, damping: 20, mass: 0.15 }}
      className={clsx(baseStyles, variants[variant], sizes[size], className)}
      {...props}
    >
      {children}
    </motion.button>
  );
}
