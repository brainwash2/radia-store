'use client';

import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useEffect } from 'react';
import { generateWhatsAppUrl } from '@/lib/format';

export function WhatsAppFloat() {
  const t = useTranslations('Common');
  const [showTooltip, setShowTooltip] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const timer = setTimeout(() => setShowTooltip(true), 2000);
    const hideTimer = setTimeout(() => setShowTooltip(false), 6000);
    return () => {
      clearTimeout(timer);
      clearTimeout(hideTimer);
    };
  }, []);

  const handleClick = () => {
    const url = generateWhatsAppUrl('213555000000', t('whatsappFloat'));
    window.open(url, '_blank');
  };

  if (!mounted) return null;

  return (
    <div className="fixed bottom-5 end-5 z-50 flex flex-col items-end gap-2">
      {showTooltip && (
        <div className="animate-fade-in-up rounded-lg bg-card px-4 py-2.5 text-sm font-medium text-card-foreground shadow-lg border border-border max-w-[200px] hidden sm:block">
          {t('whatsappFloat')}
        </div>
      )}
      <button
        onClick={handleClick}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform hover:scale-110 active:scale-95"
        aria-label="WhatsApp"
      >
        <MessageCircle className="h-7 w-7" fill="white" />
      </button>
    </div>
  );
}
