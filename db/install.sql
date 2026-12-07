begin;
create schema oywcc;
revoke all on schema oywcc from public, anon, authenticated;
create table oywcc.admins(uid uuid primary key references auth.users);
create table oywcc.clients(id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 1 and 120));
create table oywcc.members(id uuid primary key default gen_random_uuid(), client uuid not null references oywcc.clients, email text not null, role text not null check(role in ('client','team')), uid uuid references auth.users, unique(client,email));
create table oywcc.items(id uuid primary key default gen_random_uuid(), client uuid not null references oywcc.clients, project uuid references oywcc.items, kind text not null check(kind in ('project','design','website','content','support','invoice','plan','payment')), title text not null check(length(title) between 1 and 180), notes text not null default '', due date, url text, cents bigint not null default 0 check(cents between 0 and 99999999999), status text not null, progress int not null default 0 check(progress between 0 and 100), assignee uuid references oywcc.members on delete set null, revision text, created_at timestamptz not null default now());
create index on oywcc.items(client,created_at desc);
create table oywcc.files(item uuid primary key references oywcc.items, mime text not null, bytes bytea not null check(octet_length(bytes) between 1 and 3145728));
create table oywcc.events(id bigint generated always as identity primary key, client uuid not null references oywcc.clients, message text not null, actor uuid not null, billing boolean not null default false, created_at timestamptz not null default now());
create index on oywcc.events(client,id desc);
create index on oywcc.members(uid,client);
alter table oywcc.admins enable row level security;
alter table oywcc.clients enable row level security;
alter table oywcc.members enable row level security;
alter table oywcc.items enable row level security;
alter table oywcc.files enable row level security;
alter table oywcc.events enable row level security;
create function public.oywcc_request(op text, p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); c uuid:=(p->>'client')::uuid; itemid uuid:=(p->>'id')::uuid;
 adm boolean; r text; emailaddr text; t text:=trim(p->>'title'); k text:=p->>'kind';
 a oywcc.items; result jsonb; mid uuid; message text; bill boolean:=false; target uuid; payload bytea; mime text;
begin
 if u is null then raise exception 'Sign in first'; end if;
 select exists(select from oywcc.admins where uid=u) into adm;
 if op='home' then
   select lower(email) into emailaddr from auth.users where id=u and email_confirmed_at is not null;
   update oywcc.members set uid=u where email=emailaddr and uid is null;
   return jsonb_build_object('admin',adm,'financials',case when adm then (select jsonb_build_object('received',coalesce(sum(cents) filter(where kind='payment'),0),'outstanding',coalesce(sum(cents) filter(where kind='invoice' and status='Outstanding'),0)) from oywcc.items where kind in ('payment','invoice')) else null end,'clients',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'name',x.name,'role',case when adm then 'admin' else m.role end) order by x.name) from oywcc.clients x left join oywcc.members m on m.client=x.id and m.uid=u where adm or m.uid is not null),'[]'::jsonb));
 end if;
 if op='new_client' and adm then insert into oywcc.clients(name) values(t) returning id into c;return to_jsonb(c); end if;
 if not exists(select from oywcc.clients where id=c) then raise exception 'Workspace unavailable'; end if;
 select role into r from oywcc.members where uid=u and client=c;
 if adm then r:='admin'; end if;
 if r is null then raise exception 'Workspace unavailable'; end if;
 if op='workspace' then
   return jsonb_build_object(
     'items',coalesce((select jsonb_agg(to_jsonb(i)||jsonb_build_object('image',exists(select from oywcc.files f where f.item=i.id)) order by i.created_at desc) from oywcc.items i where i.client=c and (r<>'team' or i.kind not in ('invoice','payment','plan'))),'[]'::jsonb),
     'events',coalesce((select jsonb_agg(to_jsonb(e) order by e.id desc) from (select ev.id,ev.message,ev.created_at from oywcc.events ev where client=c and (r<>'team' or not billing) order by id desc limit 60)e),'[]'::jsonb),
     'members',case when adm then coalesce((select jsonb_agg(jsonb_build_object('id',id,'email',email,'role',role,'active',uid is not null)) from oywcc.members where client=c),'[]'::jsonb) else '[]'::jsonb end);
 end if;
 if op='grant' and adm then
   emailaddr:=lower(trim(p->>'email'));if emailaddr !~ '^[^ @]+@[^ @]+\.[^ @]+$' or length(emailaddr)>254 then raise exception 'Valid email required'; end if;
   insert into oywcc.members(client,email,role) values(c,emailaddr,p->>'role') on conflict(client,email) do update set role=excluded.role;
   message:='Workspace access updated';
 elsif op='revoke' and adm then
   delete from oywcc.members where client=c and id=itemid;if not found then raise exception 'Membership unavailable';end if;message:='Workspace access removed';
 elsif op='create' then
   if k is null or (r='client' and k<>'support') or (r='team' and k not in ('design','website','content','support')) then raise exception 'Action unavailable';end if;
   bill:=k in ('invoice','payment','plan');
   target:=(p->>'project')::uuid;
   if target is not null and not exists(select from oywcc.items where client=c and id=target and kind='project') then raise exception 'Project unavailable';end if;
   if k in ('design','website','content') and target is null then raise exception 'Choose a project first';end if;
   if length(coalesce(p->>'notes',''))>8000 or length(coalesce(p->>'url',''))>2048 or (nullif(p->>'url','') is not null and p->>'url' !~ '^https://[^[:space:]]+$') then raise exception 'Check the notes or HTTPS link';end if;
   if k='website' and nullif(p->>'url','') is null then raise exception 'Preview URL required';end if;
   if k='content' and nullif(p->>'due','') is null then raise exception 'Schedule date required';end if;
   if bill and coalesce((p->>'cents')::bigint,0)<=0 then raise exception 'Positive amount required';end if;
   insert into oywcc.items(client,project,kind,title,notes,url,due,cents,status) values(c,target,k,t,coalesce(p->>'notes',''),nullif(p->>'url',''),nullif(p->>'due','')::date,case when bill then (p->>'cents')::bigint else 0 end,case when k in ('design','content','website') then 'Awaiting approval' when k='invoice' then 'Outstanding' when k='payment' then 'Recorded' when k='plan' then 'Active' else 'Open' end) returning * into a;
   if p ? 'file' then
     if k not in ('design','content','support','website') or length(p->>'file')>4194304 then raise exception 'File not allowed';end if;
     payload:=decode(p->>'file','base64');
     mime:=case when substring(payload from 1 for 8)=decode('89504e470d0a1a0a','hex') then 'image/png' when substring(payload from 1 for 3)=decode('ffd8ff','hex') then 'image/jpeg' end;
     if mime is null then raise exception 'Upload a PNG or JPG';end if;
     insert into oywcc.files values(a.id,mime,payload);
   end if;
   message:=initcap(k)||' added: '||a.title;
 else
   select * into a from oywcc.items where client=c and id=itemid for update;
   if not found then raise exception 'Item unavailable';end if;
   bill:=a.kind in ('invoice','payment','plan');
   if op='file' and (not bill or r<>'team') then select jsonb_build_object('mime',f.mime,'data',encode(bytes,'base64')) into result from oywcc.files f where item=a.id;return result;end if;
   if op='review' and r in ('admin','client') and a.kind in ('content','website','design') and a.status='Awaiting approval' and p->>'decision' in ('Approved','Revision requested') then
     if p->>'decision'='Revision requested' and length(trim(coalesce(p->>'note',''))) not between 1 and 4000 then raise exception 'Provide one consolidated revision note';end if;
     update oywcc.items set status=p->>'decision',revision=left(p->>'note',4000) where id=a.id;message:=(p->>'decision')||': '||a.title;
   elsif op='update' and r in ('admin','team') and a.kind in ('project','support') then
     update oywcc.items set progress=(p->>'progress')::int,status=case when (p->>'progress')::int=100 then 'Complete' else 'In progress' end,due=coalesce(nullif(p->>'due','')::date,due) where id=a.id;message:='Progress updated: '||a.title;
   elsif op='assign' and adm and a.kind='project' then
     mid:=(p->>'member')::uuid;if not exists(select from oywcc.members where id=mid and client=c and role='team') then raise exception 'Select a team member in this workspace';end if;
     update oywcc.items set assignee=mid where id=a.id;message:='Team member assigned: '||a.title;
   elsif op='paid' and adm and a.kind='invoice' and a.status='Outstanding' then
     update oywcc.items set status='Paid' where id=a.id;insert into oywcc.items(client,kind,title,cents,status)values(c,'payment',a.title,a.cents,'Recorded');message:='Payment recorded: '||a.title;
   elsif op='end_plan' and adm and a.kind='plan' and a.status='Active' then
     update oywcc.items set status='Ended' where id=a.id;message:='Plan ended: '||a.title;
   else raise exception 'Action unavailable';end if;
 end if;
 insert into oywcc.events(client,message,actor,billing)values(c,message,u,bill);
 return jsonb_build_object('saved',true);
end $$;
revoke all on function public.oywcc_request(text,jsonb) from public,anon;
grant execute on function public.oywcc_request(text,jsonb) to authenticated;
commit;
