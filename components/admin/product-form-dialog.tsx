'use client';

import { useActionState, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Plus, X } from 'lucide-react';
import type { AdminProductRow, CategoryOption } from '@/lib/products/queries';
import { createProductAction, updateProductAction, type ProductFormState } from '@/lib/actions/admin-products';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

type Props = { categories: CategoryOption[]; product?: AdminProductRow; children: React.ReactNode; };

export function ProductFormDialog({ categories, product, children }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{product ? 'Edit Product' : 'New Product'}</DialogTitle></DialogHeader>
        {open && <ProductFormInner categories={categories} product={product} onSuccess={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ProductFormInner({ categories, product, onSuccess }: { categories: CategoryOption[]; product?: AdminProductRow; onSuccess: () => void }) {
  const t = useTranslations('Admin');
  const action = product ? updateProductAction : createProductAction;
  const [state, formAction, pending] = useActionState<ProductFormState, FormData>(action, {});

  const [sizes, setSizes] = useState<string[]>(['S', 'M', 'L']);
  const [newSize, setNewSize] = useState('');
  const [colors, setColors] = useState<{name_fr: string, name_ar: string, hex: string}[]>([{ name_fr: 'Noir', name_ar: 'أسود', hex: '#000000' }]);
  const [newColor, setNewColor] = useState({ name_fr: '', name_ar: '', hex: '#000000' });

  useEffect(() => {
    if (state.success) { toast.success(t('saveSuccess')); onSuccess(); }
    if (state.error) toast.error(state.error);
  }, [state, onSuccess, t]);

  return (
    <form action={formAction} className="space-y-4">
      {product && <input type="hidden" name="id" value={product.id} />}
      <input type="hidden" name="sizes" value={JSON.stringify(sizes)} />
      <input type="hidden" name="colors" value={JSON.stringify(colors)} />

      <div className="grid grid-cols-2 gap-4">
        <Field label={t('nameFr')}><Input name="name_fr" defaultValue={product?.name_fr} required /></Field>
        <Field label={t('nameAr')}><Input name="name_ar" defaultValue={product?.name_ar} required dir="rtl" /></Field>
      </div>
      
      <Field label={t('slug')}><Input name="slug" defaultValue={product?.slug} required /></Field>
      
      <div className="grid grid-cols-2 gap-4">
        <Field label={t('descriptionFr')}><textarea name="description_fr" defaultValue={product?.description_fr} required className="min-h-20 w-full rounded-md border p-2 text-sm" /></Field>
        <Field label={t('descriptionAr')}><textarea name="description_ar" defaultValue={product?.description_ar} required dir="rtl" className="min-h-20 w-full rounded-md border p-2 text-sm" /></Field>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Field label={t('price')}><Input name="price" type="number" defaultValue={product?.price} required /></Field>
        <Field label={t('salePrice')}><Input name="sale_price" type="number" defaultValue={product?.sale_price ?? ''} /></Field>
        <Field label={t('category')}>
          <select name="category_id" defaultValue={product?.category_id ?? categories[0]?.id} required className="h-10 w-full rounded-md border px-3 text-sm">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name.fr}</option>)}
          </select>
        </Field>
      </div>

      {/* Dynamic Sizes */}
      <div>
        <label className="mb-2 block text-sm font-medium">{t('sizes')}</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {sizes.map(s => (
            <span key={s} className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1 text-sm">
              {s} <button type="button" onClick={() => setSizes(sizes.filter(x => x !== s))}><X className="h-3 w-3" /></button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <Input value={newSize} onChange={e => setNewSize(e.target.value)} placeholder="e.g. XL" className="w-24" />
          <Button type="button" variant="outline" onClick={() => { if(newSize && !sizes.includes(newSize)) { setSizes([...sizes, newSize]); setNewSize(''); } }}>Add Size</Button>
        </div>
      </div>

      {/* Dynamic Colors */}
      <div>
        <label className="mb-2 block text-sm font-medium">{t('colors')}</label>
        <div className="space-y-2 mb-2">
          {colors.map((c, i) => (
            <div key={i} className="flex items-center gap-2 text-sm bg-secondary p-2 rounded-md">
              <div className="h-6 w-6 rounded-full border" style={{ backgroundColor: c.hex }} />
              <span>{c.name_fr} / {c.name_ar} ({c.hex})</span>
              <button type="button" onClick={() => setColors(colors.filter((_, idx) => idx !== i))} className="ms-auto text-destructive"><X className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <div className="flex gap-2 items-center">
          <Input placeholder="FR Name" value={newColor.name_fr} onChange={e => setNewColor({...newColor, name_fr: e.target.value})} className="w-28" />
          <Input placeholder="AR Name" value={newColor.name_ar} onChange={e => setNewColor({...newColor, name_ar: e.target.value})} className="w-28" dir="rtl" />
          <input type="color" value={newColor.hex} onChange={e => setNewColor({...newColor, hex: e.target.value})} className="h-9 w-12 p-1 rounded border" />
          <Button type="button" variant="outline" onClick={() => { if(newColor.name_fr && newColor.name_ar) { setColors([...colors, newColor]); setNewColor({name_fr:'', name_ar:'', hex:'#000000'}); } }}>Add Color</Button>
        </div>
      </div>

      <div className="flex gap-4">
        <label className="flex items-center gap-2"><input type="checkbox" name="is_new" defaultChecked={product?.is_new} /> {t('fieldIsNew')}</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="is_best_seller" defaultChecked={product?.is_best_seller} /> {t('fieldIsBestSeller')}</label>
      </div>

      <Field label={t('image')}><input type="file" name="image" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm" /></Field>

      <Button type="submit" disabled={pending} className="w-full">{pending ? 'Saving...' : 'Save Product'}</Button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1.5"><span className="text-sm font-medium">{label}</span>{children}</label>;
}
