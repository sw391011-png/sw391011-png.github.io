-- Install only after approval in RankingKing's existing Supabase project.
begin;
create table if not exists public.rk_home_votes (
  vote_day date not null,
  product text not null check (product ~ '^daiso:[A-Za-z0-9_-]{1,80}$'),
  account uuid not null references auth.users(id) on delete cascade,
  would_buy boolean not null,
  note text check (note is null or char_length(note) between 1 and 80),
  note_public boolean not null default false check (not note_public or note is not null),
  updated_at timestamptz not null default now(),
  primary key (vote_day, product, account)
);
alter table public.rk_home_votes enable row level security;
revoke all on table public.rk_home_votes from public, anon, authenticated;

create or replace function public.rk_home_vote_state(p_day date, p_product text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when p_day = (now() at time zone 'Asia/Seoul')::date
    and p_product ~ '^daiso:[A-Za-z0-9_-]{1,80}$' then jsonb_build_object(
    'yes', count(*) filter (where v.would_buy),
    'no', count(*) filter (where not v.would_buy),
    'mine', (select t.would_buy from public.rk_home_votes t
       where (t.vote_day,t.product,t.account) = (p_day,p_product,auth.uid())),
    'hasNote', exists (select 1 from public.rk_home_votes t
       where (t.vote_day,t.product,t.account) = (p_day,p_product,auth.uid()) and t.note is not null),
    'notes', coalesce((select jsonb_agg(n.note order by n.updated_at desc)
       from (select t.note,t.updated_at from public.rk_home_votes t
             where (t.vote_day,t.product) = (p_day,p_product) and t.note_public
             order by t.updated_at desc limit 3) n),'[]'::jsonb)) else null end
  from public.rk_home_votes v where (v.vote_day,v.product) = (p_day,p_product)
    and p_day = (now() at time zone 'Asia/Seoul')::date;
$$;

create or replace function public.rk_home_vote_submit(
  p_day date, p_product text, p_choice boolean, p_action text, p_note text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); reason text := nullif(btrim(p_note), '');
begin
  if me is null then raise exception 'Login required' using errcode='42501'; end if;
  if p_day is distinct from (now() at time zone 'Asia/Seoul')::date
     or p_product is null or char_length(p_product)>86 or p_product !~ '^daiso:[A-Za-z0-9_-]{1,80}$' then
    raise exception 'Invalid daily product' using errcode='22023';
  end if;
  case p_action
    when 'vote' then
      if p_choice is null then raise exception 'Choice required' using errcode='22023'; end if;
      insert into public.rk_home_votes(vote_day,product,account,would_buy)
      values(p_day,p_product,me,p_choice)
      on conflict (vote_day,product,account) do update set would_buy=excluded.would_buy;
    when 'note' then
      if reason is null or char_length(reason)>80 or reason ~ '[[:cntrl:]@]'
         or reason ~* '(https?://|www\.|[0-9][0-9 .()+-]{6,}[0-9])' then
        raise exception 'Invalid note' using errcode='22023';
      end if;
      update public.rk_home_votes set note=reason,note_public=false,updated_at=now()
      where (vote_day,product,account) = (p_day,p_product,me);
      if not found then raise exception 'Vote first' using errcode='22023'; end if;
    when 'remove_note' then
      update public.rk_home_votes set note=null,note_public=false,updated_at=now()
      where (vote_day,product,account) = (p_day,p_product,me);
    else raise exception 'Invalid action' using errcode='22023';
  end case;
  return public.rk_home_vote_state(p_day,p_product);
end;
$$;
revoke all on function public.rk_home_vote_state(date,text) from public,anon,authenticated;
grant execute on function public.rk_home_vote_state(date,text) to anon,authenticated;
revoke all on function public.rk_home_vote_submit(date,text,boolean,text,text) from public,anon,authenticated;
grant execute on function public.rk_home_vote_submit(date,text,boolean,text,text) to authenticated;
commit;
