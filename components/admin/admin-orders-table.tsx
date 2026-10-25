'use client';

import { useMemo } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import { Link } from '@/i18n/routing';
import { AdminDataTable } from '@/components/admin/data-table';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/status-badge';
import { formatDateTime, formatPhone } from '@/lib/admin/format';
import { formatPrice } from '@/lib/format';
import { PAYMENT_METHOD_LABELS_FR } from '@/lib/orders/transitions';
import type { AdminOrderListRow } from '@/lib/admin/types';

type Props = { rows: AdminOrderListRow[]; page: number; pageCount: number };

function PaymentCell({ row }: { row: AdminOrderListRow }) {
  if (row.paymentMethod === null || row.paymentStatus === null) {
    return <span className="text-muted-foreground">—</span>;
  }
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{PAYMENT_METHOD_LABELS_FR[row.paymentMethod]}</p>
      <PaymentStatusBadge status={row.paymentStatus} />
    </div>
  );
}

export function AdminOrdersTable({ rows, page, pageCount }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const goToPage = (next: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', String(next));
    router.push(`${pathname}?${params.toString()}`);
  };

  const columns = useMemo<ColumnDef<AdminOrderListRow>[]>(
    () => [
      { id: 'publicId', header: 'Commande', accessorKey: 'publicId', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue() as string}</span> },
      { id: 'createdAt', header: 'Date', accessorKey: 'createdAt', cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground">{formatDateTime(getValue() as string)}</span> },
      {
        id: 'customer',
        header: 'Client',
        accessorKey: 'customerName',
        cell: ({ row }) => (
          <>
            <p className="font-medium">{row.original.customerName}</p>
            <p className="text-xs text-muted-foreground">{formatPhone(row.original.phone)}</p>
          </>
        ),
      },
      { id: 'wilaya', header: 'Wilaya', accessorKey: 'wilayaName' },
      { id: 'payment', header: 'Paiement', enableSorting: false, cell: ({ row }) => <PaymentCell row={row.original} /> },
      { id: 'total', header: 'Total', accessorKey: 'total', cell: ({ getValue }) => <span className="whitespace-nowrap font-medium tabular-nums">{formatPrice(getValue() as number)}</span> },
      { id: 'status', header: 'Statut', accessorKey: 'status', cell: ({ getValue }) => <OrderStatusBadge status={getValue() as AdminOrderListRow['status']} /> },
      {
        id: 'view',
        header: () => <span className="sr-only">Actions</span>,
        enableSorting: false,
        cell: ({ row }) => (
          <Link href={`/admin/orders/${row.original.publicId}`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
            Voir
          </Link>
        ),
      },
    ],
    [],
  );

  return (
    <div className="hidden md:block">
      <AdminDataTable
        columns={columns}
        data={rows}
        page={page}
        pageCount={pageCount}
        onPageChange={goToPage}
        getRowId={(row) => row.id}
        emptyMessage="Aucune commande ne correspond à ces critères."
      />
    </div>
  );
}
