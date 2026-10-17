'use client';

import { useTranslations } from 'next-intl';
import { BadgeDollarSign, Heart, Sparkles, Truck } from 'lucide-react';

export default function AboutPage() {
  const t = useTranslations('About');
  return <div><section className="bg-[#e8ddd1] px-4 py-20 text-center md:py-28"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">RadiaStore</p><h1 className="mt-4 font-serif text-5xl md:text-6xl">{t('title')}</h1><p className="mx-auto mt-5 max-w-xl text-muted-foreground">{t('subtitle')}</p></section><div className="mx-auto max-w-5xl px-4 py-16 md:px-8 md:py-24"><div className="grid gap-12 md:grid-cols-2 md:items-center"><img src="https://images.pexels.com/photos/18747597/pexels-photo-18747597.jpeg?auto=compress&cs=tinysrgb&h=650&w=940" alt="RadiaStore style" className="aspect-[4/5] w-full object-cover" /><div className="space-y-8"><Story title={t('story')} text={t('storyText')} /><Story title={t('mission')} text={t('missionText')} /><Story title={t('values')} text={t('valuesText')} /></div></div><section className="mt-20 border-t border-border pt-12"><h2 className="text-center font-serif text-3xl">{t('stats')}</h2><div className="mt-8 grid grid-cols-2 gap-8 text-center md:grid-cols-4"><Stat icon={<Sparkles />} value="16+" label={t('statsProducts')} /><Stat icon={<Heart />} value="2K+" label={t('statsCustomers')} /><Stat icon={<Truck />} value="58" label={t('statsWilayas')} /><Stat icon={<BadgeDollarSign />} value="7/7" label={t('statsSupport')} /></div></section></div></div>;
}
function Story({ title, text }: { title: string; text: string }) { return <div><h2 className="font-serif text-2xl text-primary">{title}</h2><p className="mt-3 leading-relaxed text-muted-foreground">{text}</p></div>; }
function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) { return <div><div className="mx-auto flex h-10 w-10 items-center justify-center text-primary">{icon}</div><p className="mt-3 font-serif text-3xl">{value}</p><p className="mt-1 text-sm text-muted-foreground">{label}</p></div>; }
