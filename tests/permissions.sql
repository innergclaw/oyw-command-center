-- Run as migration owner on the deployed database. Everything rolls back.
begin;
do $$
declare ownerid uuid:=gen_random_uuid(); tid uuid:=gen_random_uuid(); cid uuid:=gen_random_uuid();
 workspace uuid; otherws uuid; projectid uuid; proof uuid; inv uuid; memberid uuid; doc jsonb; blocked boolean;
begin
 if has_function_privilege('anon','public.oywcc_request(text,jsonb)','execute') or has_schema_privilege('authenticated','oywcc','usage') then raise exception 'Direct privilege leak';end if;
 insert into auth.users(id,email,email_confirmed_at,created_at) select v,v::text||'@example.invalid',now(),now() from unnest(array[ownerid,tid,cid]) v;
 insert into oywcc.admins values(ownerid);perform set_config('request.jwt.claim.sub',ownerid::text,true);
 workspace:=(public.oywcc_request('new_client','{"title":"QA client A"}')#>>'{}')::uuid;
 otherws:=(public.oywcc_request('new_client','{"title":"QA client B"}')#>>'{}')::uuid;
 perform public.oywcc_request('grant',jsonb_build_object('client',workspace,'email',tid::text||'@example.invalid','role','team'));
 perform public.oywcc_request('grant',jsonb_build_object('client',workspace,'email',cid::text||'@example.invalid','role','client'));
 perform public.oywcc_request('create',jsonb_build_object('client',workspace,'kind','project','title','QA project'));
 perform public.oywcc_request('create',jsonb_build_object('client',workspace,'kind','invoice','title','QA invoice','cents',12345));
 select id into projectid from oywcc.items where client=workspace and kind='project';
 select id into inv from oywcc.items where client=workspace and kind='invoice';
 select id into memberid from oywcc.members where client=workspace and role='team';
 perform public.oywcc_request('assign',jsonb_build_object('client',workspace,'id',projectid,'member',memberid));
 perform public.oywcc_request('paid',jsonb_build_object('client',workspace,'id',inv));
 perform set_config('request.jwt.claim.sub',tid::text,true);perform public.oywcc_request('home');
 doc:=public.oywcc_request('workspace',jsonb_build_object('client',workspace));
 if jsonb_array_length(doc->'items')<>1 then raise exception 'Billing exposed to team';end if;
 perform public.oywcc_request('update',jsonb_build_object('client',workspace,'id',projectid,'progress',65));
 perform public.oywcc_request('create',jsonb_build_object('client',workspace,'kind','design','project',projectid,'title','QA proof','file','iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jC38AAAAASUVORK5CYII='));
 select id into proof from oywcc.items where client=workspace and kind='design';
 perform public.oywcc_request('create',jsonb_build_object('client',workspace,'kind','content','project',projectid,'title','QA post','due','2026-12-12'));
 perform set_config('request.jwt.claim.sub',cid::text,true);perform public.oywcc_request('home');
 perform public.oywcc_request('review',jsonb_build_object('client',workspace,'id',proof,'decision','Revision requested','note','Please use the approved mark.'));
 perform public.oywcc_request('create',jsonb_build_object('client',workspace,'kind','support','title','Update our hours'));
 if public.oywcc_request('file',jsonb_build_object('client',workspace,'id',proof))->>'mime'<>'image/png' then raise exception 'Missing file';end if;
 blocked:=false;begin perform public.oywcc_request('workspace',jsonb_build_object('client',otherws));exception when raise_exception then blocked:=true;end;if not blocked then raise exception 'Cross-client read';end if;
 blocked:=false;begin perform public.oywcc_request('grant',jsonb_build_object('client',workspace,'role','team','email','qa@example.invalid'));exception when raise_exception then blocked:=true;end;if not blocked then raise exception 'Privilege escalation';end if;
 perform set_config('request.jwt.claim.sub',ownerid::text,true);perform public.oywcc_request('revoke',jsonb_build_object('id',memberid,'client',workspace));
 perform set_config('request.jwt.claim.sub',tid::text,true);blocked:=false;
 begin perform public.oywcc_request('file',jsonb_build_object('client',workspace,'id',proof));exception when raise_exception then blocked:=true;end;if not blocked then raise exception 'Revoked user could read file';end if;
end $$;
rollback;
