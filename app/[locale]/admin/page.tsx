'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { formatPrice } from '@/lib/format';
import type { OrderStatus } from '@/lib/types';

const orders = [
  { id: 'RS-428901', customer: 'Nadia B.', phone: '0555123456', wilaya: 'Alger', total: 7600, status: 'new' as OrderStatus, date: '16 oct. 2026' },
  { id: 'RS-428876', customer: 'Yacine M.', phone: '0666789012', wilaya: 'Oran', total: 4900, status: 'confirmed' as OrderStatus, date: '15 oct. 2026' },
  { id: 'RS-428844', customer: 'Sarah K.', phone: '0777234567', wilaya: 'Blida', total: 11200, status: 'shipped' as OrderStatus, date: '14 oct. 2026' },
  { id: 'RS-428810', customer: 'Amine R.', phone: '0555987654', wilaya: 'Sétif', total: 3200, status: 'delivered' as OrderStatus, date: '13 oct. 2026' },
  { id: 'RS-428790', customer: 'Lina T.', phone: '0666123456', wilaya: 'Constantine', total: 5800, status: 'returned' as OrderStatus, date: '12 oct. 2026' },
];

const statusLabels: Record<OrderStatus, 'statusNew' | 'statusConfirmed' | 'statusShipped' | 'statusDelivered' | 'statusReturned'> = {
  new: 'statusNew',
  confirmed: 'statusConfirmed',
  shipped: 'statusShipped',
  delivered: 'statusDelivered',
  returned: 'statusReturned',
};

export default function AdminPage() {
  const t = useTranslations('Admin');
  const [status, setStatus] = useState('');
  const visible = status ? orders.filter((order) => order.status === status) : orders;
  const statusLabel = (value: OrderStatus) => t(statusLabels[value]);
  return <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16"><div className="mb-8"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">RadiaStore</p><h1 className="font-serif text-4xl">{t('title')}</h1><p className="mt-2 text-muted-foreground">{t('subtitle')}</p></div><div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4"><Metric label={t('totalOrders')} value="128" /><Metric label={t('totalRevenue')} value="684 500 DA" /><Metric label={t('pendingOrders')} value="12" /><Metric label={t('deliveredOrders')} value="96" /></div><section className="rounded-md bg-card p-4 shadow-sm md:p-6"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="font-serif text-2xl">{t('orders')}</h2><select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">{t('allStatuses')}</option>{(['new','confirmed','shipped','delivered','returned'] as OrderStatus[]).map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}</select></div><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead><tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground"><th className="p-3">{t('orderId')}</th><th className="p-3">{t('customer')}</th><th className="p-3">{t('phone')}</th><th className="p-3">{t('wilaya')}</th><th className="p-3">{t('total')}</th><th className="p-3">{t('status')}</th><th className="p-3">{t('date')}</th></tr></thead><tbody>{visible.map((order) => <tr key={order.id} className="border-b border-border last:border-0"><td className="p-3 font-medium">{order.id}</td><td className="p-3">{order.customer}</td><td className="p-3 text-muted-foreground">{order.phone}</td><td className="p-3">{order.wilaya}</td><td className="p-3 font-medium">{formatPrice(order.total)}</td><td className="p-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${order.status === 'delivered' ? 'bg-[#e0f3e5] text-[#278044]' : order.status === 'returned' ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'}`}>{statusLabel(order.status)}</span></td><td className="p-3 text-muted-foreground">{order.date}</td></tr>)}</tbody></table></div></section></div>;
}
function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-md bg-card p-4 shadow-sm"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 font-serif text-2xl">{value}</p></div>; }
