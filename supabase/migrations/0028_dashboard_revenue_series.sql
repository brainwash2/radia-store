-- supabase/migrations/0028_dashboard_revenue_series.sql
-- Step 9: adds `revenue_by_day` (last 30 Algiers calendar days, booked revenue —
-- non-cancelled orders by creation day) to admin_dashboard_metrics(), for the
-- admin dashboard's 30-day revenue line chart. Same signature as 0019, so the
-- existing grants still apply.

create or replace function public.admin_dashboard_metrics(
  p_tz text default 'Africa/Algiers',
  p_low_stock int default 3
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_day_start timestamptz := date_trunc('day', now() at time zone p_tz) at time zone p_tz;
  v_30d_start timestamptz;
begin
  v_30d_start := v_day_start - interval '29 days';

  return jsonb_build_object(
    'generated_at', now(),
    'day_start', v_day_start,
    'low_stock_threshold', p_low_stock,

    'orders_today', (select count(*) from public.orders where created_at >= v_day_start),
    'booked_today', (select coalesce(sum(total), 0) from public.orders
                      where created_at >= v_day_start and status <> 'cancelled'),
    'realized_today', (select coalesce(sum(total), 0) from public.orders
                        where status = 'delivered' and delivered_at >= v_day_start),

    'orders_30d', (select count(*) from public.orders where created_at >= v_30d_start),
    'booked_30d', (select coalesce(sum(total), 0) from public.orders
                    where created_at >= v_30d_start and status <> 'cancelled'),
    'realized_30d', (select coalesce(sum(total), 0) from public.orders
                      where status = 'delivered' and delivered_at >= v_30d_start),

    'pending_confirmations', (select count(*) from public.orders where status = 'new'),
    'proofs_to_verify', (select count(*) from public.payments
                          where method = 'manual_baridimob'
                            and status = 'awaiting_verification'
                            and proof_path is not null),
    'awaiting_proof', (select count(*) from public.payments
                        where method = 'manual_baridimob'
                          and status = 'awaiting_verification'
                          and proof_path is null),

    'orders_by_status', (
      select coalesce(jsonb_object_agg(s.status::text, s.c), '{}'::jsonb)
      from (select status, count(*) as c from public.orders group by status) s
    ),

    'revenue_by_day', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object('day', to_char(d.day at time zone p_tz, 'YYYY-MM-DD'), 'revenue', coalesce(o.booked, 0))
          order by d.day
        ),
        '[]'::jsonb
      )
      from generate_series(v_30d_start, v_day_start, interval '1 day') as d(day)
      left join (
        select (date_trunc('day', created_at at time zone p_tz) at time zone p_tz) as day,
               sum(total) as booked
        from public.orders
        where created_at >= v_30d_start and status <> 'cancelled'
        group by 1
      ) o on o.day = d.day
    ),

    'low_stock_count', (
      select count(*)
      from public.product_variants pv
      join public.products p on p.id = pv.product_id
      where p.is_active and pv.stock <= p_low_stock
    ),
    'low_stock_items', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'variant_id', x.id,
            'sku', x.sku,
            'product_name', x.name_fr,
            'size', x.size,
            'color', x.color_name_fr,
            'stock', x.stock
          )
          order by x.stock, x.name_fr, x.size
        ),
        '[]'::jsonb
      )
      from (
        select pv.id, pv.sku, p.name_fr, pv.size, pv.color_name_fr, pv.stock
        from public.product_variants pv
        join public.products p on p.id = pv.product_id
        where p.is_active and pv.stock <= p_low_stock
        order by pv.stock asc, p.name_fr, pv.size
        limit 10
      ) x
    )
  );
end;
$$;

-- Signature unchanged from 0019: grants already in place, nothing to redo.
