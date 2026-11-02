'use client';

import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { generateWhatsAppUrl } from '@/lib/format';

export function WhatsAppFloat() {
  const t = useTranslations('Common');
  const [showTooltip, setShowTooltip] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [stickyBar, setStickyBar] = useState(false);

  useEffect(() => {
    setMounted(true);
    const timer = setTimeout(() => setShowTooltip(true), 2000);
    const hideTimer = setTimeout(() => setShowTooltip(false), 6000);

    // D18: track the product-page sticky bar and lift the float above it.
    const check = () => setStickyBar(document.body.dataset.stickyBar === 'true');
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-sticky-bar'],
    });

    return () => {
      clearTimeout(timer);
      clearTimeout(hideTimer);
      observer.disconnect();
    };
  }, []);

  const handleClick = () => {
    const url = generateWhatsAppUrl('213542849331', t('whatsappFloat'));
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  if (!mounted) return null;

  // When the sticky add-to-cart bar is visible on mobile, lift the float above it.
  const offset = stickyBar ? 'bottom-24 md:bottom-5' : 'bottom-5';

  return (
    <div
      className={`fixed end-5 z-50 flex flex-col items-end gap-2 ${offset}`}
      data-whatsapp-float
    >
      {showTooltip && (
        <div className="animate-fade-in-up hidden max-w-[200px] rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-medium text-card-foreground shadow-lg sm:block">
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