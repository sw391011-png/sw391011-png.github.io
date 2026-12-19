-- RankingKing only. Run once after review in the existing project's SQL editor.
-- Both routines expose aggregate counts, never identifiers for people/devices.
begin;
create table if not exists public.rk_worldcup_counts (
  vote_date date not null,
  item_id text not null check (item_id ~ '^[a-z0-9-]{1,30}:[a-zA-Z0-9._-]{1,96}$'),
  wins bigint not null default 1 check (wins > 0),
  primary key (vote_date, item_id)
);
alter table public.rk_worldcup_counts enable row level security;
revoke all on table public.rk_worldcup_counts from public, anon, authenticated;

create or replace function public.vote_worldcup(p_date date, p_item_id text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_date is distinct from (now() at time zone 'Asia/Seoul')::date
     or p_item_id is null or char_length(p_item_id) > 127
     or p_item_id !~ '^[a-z0-9-]{1,30}:[a-zA-Z0-9._-]{1,96}$' then
    raise exception 'Invalid World Cup vote' using errcode = '22023';
  end if;
  insert into public.rk_worldcup_counts as c (vote_date, item_id)
  values (p_date, p_item_id)
  on conflict (vote_date, item_id) do update set wins = c.wins + 1;
end;
$$;

create or replace function public.get_worldcup_stats(p_date date)
returns table(item_id text, wins bigint)
language sql stable security definer set search_path = ''
as $$
  select c.item_id, c.wins
  from public.rk_worldcup_counts as c
  where c.vote_date = p_date
    and (select coalesce(sum(t.wins), 0) from public.rk_worldcup_counts as t
         where t.vote_date = p_date) >= 30
  order by c.wins desc, c.item_id;
$$;

revoke all on function public.vote_worldcup(date, text) from public, anon, authenticated;
revoke all on function public.get_worldcup_stats(date) from public, anon, authenticated;
grant execute on function public.vote_worldcup(date, text) to anon, authenticated;
grant execute on function public.get_worldcup_stats(date) to anon, authenticated;
commit;
