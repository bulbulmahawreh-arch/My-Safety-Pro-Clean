'use client';

import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface BrandLogoProps {
  subtitle?: string;
  compact?: boolean;
}

export default function BrandLogo({
  subtitle = '\u0645\u0646\u0635\u0629 \u0627\u0644\u0633\u0644\u0627\u0645\u0629 \u0648\u0627\u0644\u0635\u062d\u0629 \u0627\u0644\u0645\u0647\u0646\u064a\u0629',
  compact = false,
}: BrandLogoProps) {
  return (
    <div className="flex min-w-0 items-center gap-3 select-none">
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 text-emerald-400 shadow-sm shrink-0">
        <ShieldCheck className={compact ? 'h-5 w-5' : 'h-7 w-7'} />
      </div>
      <div className="min-w-0 flex-1">
        <div
          className={
            compact
              ? 'truncate whitespace-nowrap text-base font-extrabold text-slate-900'
              : 'whitespace-nowrap text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl'
          }
        >
          My Safety Pro
        </div>
        {!compact && (
          <p className="mt-0.5 truncate text-xs text-slate-600 sm:text-sm">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}