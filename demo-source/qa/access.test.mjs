import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blank, empty, renderView, controlAction, revise, canRow } from '../shared/model.ts'
const admin={id:'agency',role:'admin',name:'Owner'}
const team={id:'jordan',role:'team',name:'Jordan'}
const c1={id:'one',role:'client',email:'alex@example.invalid',name:'Alex'}
const c2={id:'two',role:'client',email:'sam@example.invalid',name:'Sam'}
const allTeam=[team]
function fixture(){
 const x=controlAction(empty(),admin,{action:'account-create',title:'Studio A',email:c1.email},'studio_a')
 const y=controlAction(x.control,admin,{action:'account-create',title:'Studio B',email:c2.email},'studio_b')
 const a=x.created,b=y.created
 let s=revise(blank(a.id),a,admin,{action:'project',title:'A site',state:'In progress',progress:35,team:[team.id]},'site_a','2026-12-07',allTeam,[])
 const t=revise(blank(b.id),b,admin,{action:'project',title:'B site',state:'Planning',progress:20,team:[]},'site_b','2026-12-07',allTeam,[])
 s=revise(s,a,team,{action:'deliverable',title:'Shared mark',project:'site_a',state:'For review'},'review','2026-12-07',allTeam,[])
 s=revise(s,a,team,{action:'deliverable',title:'Internal mark',project:'site_a',state:'Draft'},'draft','2026-12-07',allTeam,[])
 s.rows.find(z=>z.id==='review').file={path:'clients/studio_a/review/secret.png',name:'proof.png'}
 s=revise(s,a,admin,{action:'invoice',title:'Invoice A',amount:900,date:'2026-12-20'},'invoice','2026-12-07',allTeam,[])
 return {c:y.control,a,b,s,t}
}
const reject=(fn,status)=>assert.throws(fn,e=>e.status===status)
test('client isolation and unassigned team deny cross-workspace, drafts, invoice and object paths',()=>{
 const {c,a,b,s,t}=fixture()
 const all=[{account:a,state:s},{account:b,state:t}]
 assert.deepEqual(renderView(c1,c,all,b.id).rows.map(r=>r.id).sort(),['invoice','review','site_a'])
 const own=renderView(c1,c,all,b.id)
 assert.equal(own.org.id,a.id)
 assert.equal(own.rows.find(r=>r.id==='review').file.path,'')
 assert.equal(own.org.email,'')
 assert.equal(renderView(c2,c,all,a.id).rows[0].id,'site_b')
 assert.equal(renderView(team,c,all,b.id).org.id,a.id)
 assert(!renderView(team,c,all,a.id).rows.some(r=>r.kind==='invoice'))
 assert(!canRow(c2,a,s,s.rows.find(r=>r.id==='review')))
 reject(()=>revise(t,b,c1,{action:'ticket',title:'No',project:'site_b'},'1','2026-12-07',[],[]),404)
 reject(()=>revise(s,a,team,{action:'payment',id:'invoice',amount:1},'1','2026-12-07',[],[]),403)
 reject(()=>revise(s,a,c1,{action:'approve',id:'draft'},'1','2026-12-07',[],[]),404)
})
test('approval, revisions, notifications, support and plans record real changes',()=>{
 const {c,a,s}=fixture()
 let v=revise(s,a,c1,{action:'request-revision',id:'review',body:'One clear change'},'notice1','2026-12-07',[],[])
 assert.equal(v.rows.find(r=>r.id==='review').feedback,'One clear change')
 assert(v.notices.some(n=>n.title.includes('Revisions requested')))
 reject(()=>revise(v,a,c1,{action:'approve',id:'review'},'2','2026-12-07',[],[]),409)
 v=revise(v,a,team,{action:'deliverable',id:'review',title:'Revised',state:'For review'},'notice2','2026-12-07',[],[])
 v=revise(v,a,c1,{action:'approve',id:'review'},'notice3','2026-12-07',[],[])
 assert.equal(v.rows.find(r=>r.id==='review').state,'Approved')
 v=revise(v,a,c1,{action:'ticket',project:'site_a',title:'Fix hours',body:'Change opening time.',channel:'Website maintenance'},'ticket','2026-12-07',[],[])
 assert.equal(v.rows.find(r=>r.id==='ticket').state,'Open')
 v=revise(v,a,team,{action:'ticket-state',id:'ticket',state:'Resolved'},'notice4','2026-12-07',[],[])
 assert.equal(v.rows.find(r=>r.id==='ticket').state,'Resolved')
 v=revise(v,a,admin,{action:'payment',id:'invoice',amount:200},'notice5','2026-12-07',[],[])
 assert.equal(v.rows.find(r=>r.id==='invoice').state,'Part paid')
 reject(()=>revise(v,a,admin,{action:'payment',id:'invoice',amount:701},'bad','2026-12-07',[],[]),400)
 const b=controlAction(c,admin,{action:'plan',title:'Care',body:'Website care',amount:2900,state:'Active',channel:'Monthly'},'care').control
 v=revise(v,a,admin,{action:'subscription',plan:'care',state:'Active'},'sub','2026-12-07',[],b.plans)
 assert.equal(v.rows.find(r=>r.id==='sub').amount,2900)
 reject(()=>controlAction(c,c1,{action:'brand',title:'No'},'bad'),403)
})
test('suspended client cannot read or write and HTTPS-only preview links',()=>{
 const {c,a,s}=fixture()
 const suspended={...a,active:false}
 assert.equal(renderView(c1,c,[{account:suspended,state:s}],a.id).rows.length,0)
 reject(()=>revise(s,suspended,c1,{action:'ticket',project:'site_a'},'1','2026-12-07',[],[]),404)
 reject(()=>revise(s,a,admin,{action:'project',title:'X',state:'Planning',progress:0,team:[],url:'http://example.com'},'2','2026-12-07',[],[]),400)
})
