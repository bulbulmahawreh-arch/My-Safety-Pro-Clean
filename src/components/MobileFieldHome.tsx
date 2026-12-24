'use client';

import { useLanguage } from '@/i18n/LanguageContext';
import { AlertTriangle } from 'lucide-react';

export interface MobileFieldHomeProps {
  activePermitsCount?: number;
  openCount?: number;
  permitsCount?: number;
  onSelectTab?: (tab: string) => void;
  onQuickHazard?: () => void;
  onQuickEmergency?: () => void;
}

export function MobileFieldHome({activePermitsCount }: MobileFieldHomeProps) {
  const { dict } = useLanguage();
  return (
<div
  className="overflow-visible rounded-3xl p-4 pb-5 text-white shadow-md"
  style={{ background: 'linear-gradient(135deg, #b45309 0%, #9a3412 55%, #7c2d12 100%)' }}
>
  <div className="flex items-start justify-between gap-3">
    <div>
      <p className="text-xs font-medium text-amber-100/90">{dict.mobileHome.bannerTitle}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-3xl font-extrabold leading-normal">{activePermitsCount}</span>
        <span className="text-sm font-semibold text-white/95">{dict.mobileHome.bannerSubtitle}</span>
      </div>
    </div>
    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15">
      <AlertTriangle className="h-5 w-5 text-amber-200" />
    </div>
  </div>
  ...
</div>
  );
}

export default MobileFieldHome;
