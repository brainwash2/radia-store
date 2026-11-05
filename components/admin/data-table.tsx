'use client';

import { useState } from 'react';
import {
  type ColumnDef,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Props<T> = {
  columns: ColumnDef<T>[];
  data: T[];
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  getRowId?: (originalRow: T, index: number) => string;
  emptyMessage?: string;
};

export function AdminDataTable<T>({
  columns,
  data,
  page,
  pageCount,
  onPageChange,
  getRowId,
  emptyMessage = 'Aucun résultat.',
}: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId,
  });

  return (
    <div className="space-y-3">
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto rounded-md border border-border bg-card shadow-sm">
        <table className="w-full min-w-[720px] text-left text-sm" suppressHydrationWarning>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                {headerGroup.headers.map((header) => {
                  const sortable = header.column.getCanSort();
                  return (
                    <th key={header.id} scope="col" className="p-3">
                      {header.isPlaceholder ? null : sortable ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <ArrowUpDown className="h-3 w-3" />
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="p-10 text-center text-sm text-muted-foreground">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0 hover:bg-secondary/40">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="p-3 align-middle" suppressHydrationWarning>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {table.getRowModel().rows.length === 0 ? (
          <p className="rounded-md border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            {emptyMessage}
          </p>
        ) : (
          table.getRowModel().rows.map((row) => (
            <div key={row.id} className="rounded-md border border-border bg-card p-4 shadow-sm space-y-3">
              {row.getVisibleCells().map((cell) => {
                const header = cell.column.columnDef.header;
                // Skip rendering empty headers or actions in a vertical stack if they take too much space
                return (
                  <div key={cell.id} className="flex flex-col gap-1 text-sm">
                    {typeof header === 'string' && header !== 'Actions' && (
                      <span className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                        {header}
                      </span>
                    )}
                    <div>{flexRender(cell.column.columnDef.cell, cell.getContext())}</div>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>

      {pageCount > 1 ? (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn('min-h-11', page <= 1 && 'invisible')}
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
          >
            <ChevronLeft className="me-1 h-4 w-4" />
            Précédent
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} / {pageCount}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn('min-h-11', page >= pageCount && 'invisible')}
            onClick={() => onPageChange(page + 1)}
            disabled={page >= pageCount}
          >
            Suivant
            <ChevronRight className="ms-1 h-4 w-4" />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
