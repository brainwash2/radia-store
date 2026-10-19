'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { formatPrice } from '@/lib/format';
import type { AdminProductRow, CategoryOption } from '@/lib/products/queries';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ProductFormDialog } from '@/components/admin/product-form-dialog';
import { deleteProductAction } from '@/lib/actions/admin-products';

type Props = {
  products: AdminProductRow[];
  categories: CategoryOption[];
};

export function AdminProductsTable({ products, categories }: Props) {
  const t = useTranslations('Admin');
  const [deleteTarget, setDeleteTarget] = useState<AdminProductRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const result = await deleteProductAction(deleteTarget.id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(t('deleteSuccess'));
        setDeleteTarget(null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="mb-4 flex justify-end">
        <ProductFormDialog categories={categories}>
          <Button>
            <Plus className="me-2 h-4 w-4" />
            {t('newProduct')}
          </Button>
        </ProductFormDialog>
      </div>

      {products.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t('noProducts')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <th className="p-3">{t('nameFr')}</th>
                <th className="p-3">{t('slug')}</th>
                <th className="p-3">{t('price')}</th>
                <th className="p-3">{t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b border-border last:border-0">
                  <td className="p-3 font-medium">{p.name_fr}</td>
                  <td className="p-3 text-muted-foreground">{p.slug}</td>
                  <td className="p-3">{formatPrice(p.sale_price ?? p.price)}</td>
                  <td className="p-3">
                    <div className="flex gap-2">
                      <ProductFormDialog categories={categories} product={p}>
                        <Button variant="outline" size="sm">
                          <Pencil className="me-1 h-3.5 w-3.5" />
                          {t('editProduct')}
                        </Button>
                      </ProductFormDialog>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteTarget(p)}
                      >
                        <Trash2 className="me-1 h-3.5 w-3.5" />
                        {t('deleteProduct')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('deleteConfirmTitle')}</DialogTitle>
            <DialogDescription>
              {t('deleteConfirmDesc', { name: deleteTarget?.name_fr ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              {t('cancel')}
            </Button>
            <Button onClick={confirmDelete} disabled={deleting}>
              {deleting ? t('deleting') : t('delete')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}