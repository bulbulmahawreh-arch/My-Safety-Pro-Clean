'use client';

import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface BrandLogoProps {
  subtitle?: string;
  compact?: boolean;
}

export default function BrandLogo({
  subtitle = 'نظام إدارة السلامة المهنية والوقاية المتكامل',
  compact = false,
}: BrandLogoProps) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="p-2.5 rounded-xl bg-slate-900 text-emerald-400 border border-slate-800 shadow-sm shrink-0">
        <ShieldCheck className={compact ? 'w-5 h-5' : 'w-7 h-7'} />
      </div>
      <div>
        <div className={compact ? 'text-base font-extrabold text-slate-900' : 'text-2xl font-extrabold text-slate-900 tracking-tight'}>
          My Safety Pro
        </div>
        {!compact && <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}
