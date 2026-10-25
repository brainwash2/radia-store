'use client';

import { useMemo, useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { type ColumnDef } from '@tanstack/react-table';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { formatPrice } from '@/lib/format';
import type { AdminProductRow, CategoryOption } from '@/lib/products/queries';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AdminDataTable } from '@/components/admin/data-table';
import { ProductFormDialog } from '@/components/admin/product-form-dialog';
import { deleteProductAction } from '@/lib/actions/admin-products';

type Props = { products: AdminProductRow[]; categories: CategoryOption[]; page: number; pageCount: number };

export function AdminProductsTable({ products, categories, page, pageCount }: Props) {
  const t = useTranslations('Admin');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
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

  const goToPage = (next: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', String(next));
    router.push(`${pathname}?${params.toString()}`);
  };

  const columns = useMemo<ColumnDef<AdminProductRow>[]>(
    () => [
      { id: 'name', header: t('nameFr'), accessorKey: 'name_fr' },
      { id: 'slug', header: t('slug'), accessorKey: 'slug', cell: ({ getValue }) => <span className="text-muted-foreground">{getValue() as string}</span> },
      {
        id: 'price',
        header: t('price'),
        accessorFn: (row) => row.sale_price ?? row.price,
        cell: ({ row }) => formatPrice(row.original.sale_price ?? row.original.price),
      },
      {
        id: 'actions',
        header: t('actions'),
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex gap-2">
            <ProductFormDialog categories={categories} product={row.original}>
              <Button variant="outline" size="sm">
                <Pencil className="me-1 h-3.5 w-3.5" />
                {t('editProduct')}
              </Button>
            </ProductFormDialog>
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(row.original)}>
              <Trash2 className="me-1 h-3.5 w-3.5" />
              {t('deleteProduct')}
            </Button>
          </div>
        ),
      },
    ],
    [categories, t],
  );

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

      <AdminDataTable
        columns={columns}
        data={products}
        page={page}
        pageCount={pageCount}
        onPageChange={goToPage}
        getRowId={(row) => row.id}
        emptyMessage={t('noProducts')}
      />

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('deleteConfirmTitle')}</DialogTitle>
            <DialogDescription>{t('deleteConfirmDesc', { name: deleteTarget?.name_fr ?? '' })}</DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>{t('cancel')}</Button>
            <Button onClick={confirmDelete} disabled={deleting}>{deleting ? t('deleting') : t('delete')}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
