-- Install in a dedicated Supabase project before enabling cloud-config.js.
-- Only the owner token can read or delete a board. No secret key belongs in the web app.
begin;
create table if not exists public.fv_boards (
 id uuid primary key,
 owner_hash bytea not null,
 created_at timestamptz not null default now()
);
create table if not exists public.fv_replies (
 board_id uuid not null references public.fv_boards(id) on delete cascade,
 reply_id uuid not null,
 answers smallint[] not null check (cardinality(answers)=5 and array_position(answers,null) is null and 0 <= all(answers) and 3 >= all(answers)),
 current_impression smallint check(current_impression between 0 and 3),
 created_at timestamptz not null default now(),
 primary key(board_id,reply_id)
);
alter table public.fv_boards enable row level security;
alter table public.fv_replies enable row level security;
revoke all on public.fv_boards,public.fv_replies from public,anon,authenticated;

create or replace function public.fv_create(p_id uuid,p_token text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_id is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'invalid'; end if;
 insert into public.fv_boards(id,owner_hash) values(p_id,pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8'))) on conflict(id) do nothing;
 return exists(select 1 from public.fv_boards b where b.id=p_id and b.owner_hash=pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8')));
end;$$;
create or replace function public.fv_submit(p_id uuid,p_reply uuid,p_answers smallint[],p_current smallint default null) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_reply is null or p_answers is null or cardinality(p_answers)<>5 or array_position(p_answers,null) is not null or not (0 <= all(p_answers) and 3 >= all(p_answers)) or (p_current is not null and p_current not between 0 and 3) then raise exception 'invalid'; end if;
 perform 1 from public.fv_boards where id=p_id for update;
 if not found then raise exception 'board unavailable'; end if;
 if exists(select 1 from public.fv_replies where board_id=p_id and reply_id=p_reply) then return true; end if;
 if (select count(*) from public.fv_replies where board_id=p_id)>=500 then raise exception 'board full'; end if;
 insert into public.fv_replies(board_id,reply_id,answers,current_impression) values(p_id,p_reply,p_answers,p_current);
 return true;
end;$$;
create or replace function public.fv_results(p_id uuid,p_token text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' or not exists(select 1 from public.fv_boards b where b.id=p_id and b.owner_hash=pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8'))) then raise exception 'not authorized'; end if;
 return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('r',replace(reply_id::text,'-',''),'a',answers,'c',current_impression)) order by created_at,reply_id) from public.fv_replies where board_id=p_id),'[]'::jsonb);
end;$$;
create or replace function public.fv_delete(p_id uuid,p_token text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'invalid'; end if;
 delete from public.fv_boards where id=p_id and owner_hash=pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8'));
 return found;
end;$$;
revoke all on function public.fv_create(uuid,text),public.fv_submit(uuid,uuid,smallint[],smallint),public.fv_results(uuid,text),public.fv_delete(uuid,text) from public,anon,authenticated;
grant execute on function public.fv_create(uuid,text),public.fv_submit(uuid,uuid,smallint[],smallint),public.fv_results(uuid,text),public.fv_delete(uuid,text) to anon;
commit;
-- Before public release: test two browsers, invalid ownership, duplicate retries,
-- deletion, capacity and abusive request rate limiting at the gateway.
