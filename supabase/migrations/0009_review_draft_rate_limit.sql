begin;

create table public.review_draft_rate_limits (
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null default 1 check (request_count between 1 and 4),
  primary key (visitor_hash, window_started_at)
);

create index review_draft_rate_limits_by_window
  on public.review_draft_rate_limits(window_started_at);

alter table public.review_draft_rate_limits enable row level security;
revoke all on public.review_draft_rate_limits from public, anon, authenticated;

create function public.consume_review_draft_rate_limit(p_visitor_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_window timestamptz;
  current_count integer;
begin
  if p_visitor_hash is null or p_visitor_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  current_window := pg_catalog.to_timestamp(
    pg_catalog.floor(extract(epoch from pg_catalog.now()) / 600) * 600
  );

  delete from public.review_draft_rate_limits
  where window_started_at < pg_catalog.now() - interval '24 hours';

  insert into public.review_draft_rate_limits(visitor_hash, window_started_at)
  values (p_visitor_hash, current_window)
  on conflict (visitor_hash, window_started_at)
  do update set request_count = least(
    public.review_draft_rate_limits.request_count + 1,
    4
  )
  returning request_count into current_count;

  return current_count <= 3;
end;
$$;

revoke all on function public.consume_review_draft_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_review_draft_rate_limit(text) to service_role;

commit;
