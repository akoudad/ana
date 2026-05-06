import React from 'react';
import { STATUSES, labelOf, colorOf } from '../lib/constants.js';

export default function StatusBadge({ value, className = '' }) {
  const color = colorOf(STATUSES, value);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide bg-bg-3 border border-line-2 ${className}`}
      style={{ color }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
      {labelOf(STATUSES, value)}
    </span>
  );
}
