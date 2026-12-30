import React from 'react';
import { clsx } from 'clsx';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: 'dark' | 'light';
  glow?: boolean;
}

export function Card({
  children,
  variant = 'dark',
  glow = false,
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={clsx(
        'rounded-xl p-5 transition-colors duration-200 relative overflow-hidden',
        variant === 'dark' ? 'glass-panel text-white' : 'glass-panel-light text-[#111]',
        glow && 'border-[#7C9CFF]/35 bg-[#7C9CFF]/[0.05]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
