export type Role = 'admin' | 'team' | 'client'
export type Actor = { id: string; role: Role; name: string; email?: string }
export type Kind = 'project' | 'deliverable' | 'social' | 'ticket' | 'invoice' | 'plan' | 'subscription'
export type Row = { id: string; kind: Kind; title: string; project?: string; state: string; body?: string; date?: string; url?: string; amount?: number; progress?: number; team?: string[]; channel?: string; plan?: string; file?: { path: string; name: string }; feedback?: string; paid?: number; payments?: { amount: number; at: string }[] }
export type Notice = { id: string; title: string; at: string; project?: string; audience: 'agency' | 'client' | 'all' }
export type Account = { id: string; name: string; email: string; active: boolean }
export type Org = { id: string; revision: number; rows: Row[]; notices: Notice[]; seen: Record<string,string[]> }
export type Team = { id: string; name: string; email?: string }
export type Brand = { name: string; mark: string; accent: string }
export type Control = { id: string; revision: number; accounts: Account[]; brand: Brand; plans: Row[] }
export type View = { actor: Actor | null; brand: Brand; accounts: Account[]; org?: Account; rows: Row[]; notices: (Notice&{read:boolean})[]; team: Team[]; overview: {paid:number;due:number;clients:number;activity:number} }
export type Action = Record<string, unknown> & { action: string }
export const defaultBrand = { name: 'OYW Command Center', mark: 'OYW', accent: '#787150' }
export class Stop extends Error {
  constructor(message: string, public status = 400) { super(message) }
}
export function check(ok: unknown, message: string, status = 400): asserts ok {
  if (!ok) throw new Stop(message,status)
}
export function text(x: unknown, name: string, max = 100, required = true) {
  if (!required && (x === undefined || x === '')) return ''
  check(typeof x === 'string' && x.trim().length <= max && (!required || x.trim()), 'Check ' + name + ' (maximum ' + max + ' characters).')
  return x.trim()
}
export function memberEmail(v: unknown) {
  const value = text(v,'email',254).toLowerCase()
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),'Enter a valid email address.')
  return value
}
export function pick<T extends string>(v: unknown, values: readonly T[], name: string): T {
  check(typeof v === 'string' && (values as readonly string[]).includes(v),'Choose a valid ' + name + '.')
  return v as T
}
function number(v: unknown, min: number, max: number) {
  check(typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max,'Enter a valid number.')
  return v
}
function date(v: unknown, required = false) {
  const t = text(v,'date',10,required)
  if (!t) return ''
  check(/^\d{4}-\d{2}-\d{2}$/.test(t) && Number.isFinite(Date.parse(t)) && new Date(t).toISOString().slice(0,10) === t,'Enter a valid calendar date.')
  return t
}
function url(v: unknown, stripe = false) {
  const t = text(v,'link',700,false)
  if (!t) return ''
  try {
    const u = new URL(t)
    check(u.protocol === 'https:' && !u.username && !u.password && (!stripe || ['buy.stripe.com','invoice.stripe.com'].includes(u.hostname)), 'Enter an HTTPS ' + (stripe ? 'Stripe payment' : 'preview') + ' link.')
    return u.toString()
  } catch { throw new Stop('Enter an HTTPS ' + (stripe ? 'Stripe payment' : 'preview') + ' link.') }
}
export const blank = (id: string): Org => ({ id, revision:0, rows:[], notices:[], seen:{} })
export const empty = (): Control => ({id:'agency',revision:0, accounts:[],brand:{...defaultBrand},plans:[]})
export function owns(a: Actor, o: Account) {
  return o.active && a.role === 'client' && o.email === a.email
}
export function rowFor(s: Org, id: unknown, kind?: Kind) {
  return s.rows.find(r=>r.id===id && (!kind || r.kind===kind))
}
export function canProject(a: Actor, o: Account, p?: Row) {
  if (!p || p.kind !== 'project') return false
  return a.role === 'admin' || owns(a,o) || (o.active && a.role === 'team' && !!p.team?.includes(a.id))
}
export function canRow(a: Actor,o: Account,s: Org,r: Row) {
  if (a.role === 'admin') return true
  if (r.kind === 'project') return canProject(a,o,r)
  if (r.kind === 'invoice' || r.kind === 'subscription') return owns(a,o)
  if (!canProject(a,o,rowFor(s,r.project,'project'))) return false
  return a.role !== 'client' || !(['deliverable','social'].includes(r.kind) && r.state === 'Draft')
}
function visibleNotice(a: Actor,o: Account,s: Org,n: Notice) {
  return (n.audience === 'all' || n.audience === (a.role==='client'?'client':'agency')) &&
    (n.project ? canProject(a,o,rowFor(s,n.project,'project')) : a.role==='admin' || owns(a,o))
}
export function renderView(a: Actor | null,c: Control, all: {account:Account;state:Org}[], selected:string, team:Team[] = []):View {
  const allowed = !a ? [] : all.filter(({account,state}) => a.role === 'admin' || owns(a,account) || (a.role==='team' && state.rows.some(p=>canProject(a,account,p))))
  const chosen = allowed.find(x=>x.account.id===selected) || allowed[0]
  const list = (chosen && a) ? chosen.state.rows.filter(r=>canRow(a,chosen.account,chosen.state,r)).map(r=>{
    const {file,team, ...rest}=r
    return {...rest,...(a.role==='admin'&&team?{team}:{}),...(file?{file:{path:'',name:file.name}}:{})}
  }) : []
  if (a?.role === 'admin' || a?.role === 'client') list.push(...c.plans.filter(p=>a.role==='admin'||p.state==='Active'||list.some(r=>r.kind==='subscription'&&r.plan===p.id)))
  const notices = chosen&&a ? chosen.state.notices.filter(n=>visibleNotice(a,chosen.account,chosen.state,n)).map(n=>({...n,read:(chosen.state.seen[a.id]||[]).includes(n.id)})) : []
  const allInvoices = (a?.role==='admin'?allowed.flatMap(y=>y.state.rows):list).filter(r=>r.kind==='invoice')
  const summarize = (o:Account):Account => a?.role==='admin' ? o : {...o,email:''}
  return { actor:a,brand:c.brand,accounts:allowed.map(y=>summarize(y.account)),org:chosen?summarize(chosen.account):undefined,rows:list,notices,team:a?.role==='admin'?team:[],overview:{
    paid:allInvoices.reduce((x,y)=>x+(y.paid||0),0),due:allInvoices.reduce((x,y)=>x+((y.amount||0)-(y.paid||0)),0),clients:allowed.filter(y=>y.account.active).length,
    activity:a?.role==='admin'?allowed.reduce((x,y)=>x+y.state.notices.length,0):notices.length
  }}
}
const projectStates = ['Planning','In progress','In review','Complete'] as const
const ticketStates = ['Open','In progress','Resolved'] as const
const modes = ['Draft','For review'] as const
export function controlAction(c: Control,a:Actor,x:Action,id:string): {control:Control; created?:Account} {
  check(a.role==='admin','Administrator access required.',403)
  const out = JSON.parse(JSON.stringify(c)) as Control
  out.revision++
  if (x.action === 'account-create') {
    const email = memberEmail(x.email)
    check(!out.accounts.some(o=>o.email===email),'That email already has a client workspace.',409)
    check(out.accounts.length<40,'Workspace limit reached (40 client accounts).')
    const created={id,name:text(x.title,'client name'),email,active:true}
    out.accounts.push(created);return {control:out,created}
  }
  if (x.action === 'account-update') {
    const o=out.accounts.find(o=>o.id===x.id)
    check(o,'Client workspace not found.',404)
    o.name=text(x.title,'client name')
    o.active=pick(x.state,['Active','Suspended'],'account status')==='Active'
  } else if (x.action === 'brand') {
    const accent=text(x.accent,'accent color',7)
    check(/^#[0-9a-f]{6}$/i.test(accent),'Choose a valid accent color.')
    out.brand={name:text(x.title,'workspace name',48),mark:text(x.mark,'brand initials',4),accent}
  } else if (x.action === 'plan') {
    const old = x.id ? out.plans.find(r=>r.id===x.id) : undefined
    check(!x.id || old,'Package not found.',404)
    check(old || out.plans.length<30,'Package limit reached.')
    const record:Row={id:old?.id||id,kind:'plan',title:text(x.title,'package name'),body:text(x.body,'package details',1200,true),amount:number(x.amount,0,100000000),state:pick(x.state,['Active','Retired'],'package status'),channel:pick(x.channel,['Monthly','Annual','One-time'],'billing cadence')}
    out.plans=old?out.plans.map(r=>r.id===old.id?record:r):[record,...out.plans]
  } else throw new Stop('Unsupported administration action.')
  return {control:out}
}
export function revise(s: Org,o:Account,a:Actor,x:Action,newId:string,now:string,team:Team[],plans:Row[]):Org {
  check(a.role==='admin'||owns(a,o)||(a.role==='team'&&o.active),'Workspace not found.',404)
  const out = JSON.parse(JSON.stringify(s)) as Org
  out.revision++
  const old = x.id ? rowFor(out,x.id) : undefined
  const write=(r:Row)=>{
    check(old || out.rows.length<220,'Workspace capacity reached.')
    if (old) out.rows=out.rows.map(y=>y.id===old.id?r:y)
    else out.rows.unshift(r)
  }
  const addNotice=(title:string,audience:Notice['audience'],project?:string)=>{
    out.notices=[{id:newId,title,at:now,audience,...(project?{project}:{})},...out.notices].slice(0,75)
  }
  const checkOld=(kind:Kind)=>check(!x.id||(old?.kind===kind&&canRow(a,o,s,old)),'Item not found.',404)
  const project = (pid:unknown) => {
    const p=rowFor(out,pid,'project');check(p&&canProject(a,o,p),'Project not found.',404);return p
  }
  const operator=()=>check(a.role!=='client','Only agency staff can make that change.',403)
  switch(x.action){
    case 'project': {
      operator();checkOld('project')
      if (old) project(old.id)
      else check(a.role==='admin','An administrator creates projects.',403)
      let assigned=old?.team||[]
      if(a.role==='admin'){
        check(Array.isArray(x.team)&&x.team.length<=15,'Select valid team members.')
        const ids=x.team as unknown[]
        check(ids.every(i=>typeof i==='string'&&team.some(t=>t.id===i)),'Select valid team members.')
        assigned=[...new Set(ids as string[])]
      }
      const r:Row={id:old?.id||newId,kind:'project',title:text(x.title,'project name'),state:pick(x.state,projectStates,'project status'),progress:number(x.progress,0,100),body:text(x.body,'project brief',1200,false),date:date(x.date),url:url(x.url),team:assigned}
      if(r.state==='Complete')r.progress=100
      write(r);addNotice('Project updated: '+r.title,'all',r.id);break
    }
    case 'deliverable':
    case 'social': {
      operator();checkOld(x.action)
      const p=project(old?.project||x.project)
      const r:Row={id:old?.id||newId,kind:x.action,title:text(x.title,'title'),state:pick(x.state,modes,'review status'),project:p.id,body:text(x.body,'details',1200,false),date:date(x.date,x.action==='social'),url:url(x.url),...(x.action==='social'?{channel:pick(x.channel,['Instagram','TikTok','YouTube','LinkedIn','Facebook'],'platform')}:{}),...(old?.file?{file:old.file}:{})}
      write(r)
      if(r.state==='For review') addNotice('Ready for review: '+r.title,'client',p.id)
      break
    }
    case 'approve':
    case 'request-revision': {
      check(a.role==='client','Only a client may approve or request revisions.',403)
      check(old&&(old.kind==='deliverable'||old.kind==='social')&&canRow(a,o,s,old),'Review item not found.',404)
      check(old.state==='For review','This item is not awaiting a decision.',409)
      const feedback=x.action==='request-revision'?text(x.body,'consolidated revision notes',1200):''
      write({...old,state:feedback?'Revisions requested':'Approved',feedback})
      addNotice((feedback?'Revisions requested: ':'Approved: ')+old.title,'agency',old.project)
      break
    }
    case 'ticket': {
      check(!x.id,'Use the ticket status action to update a request.')
      const p=project(x.project), title=text(x.title,'request subject')
      write({id:newId,kind:'ticket',title,state:'Open',project:p.id,body:text(x.body,'request details',1200),channel:pick(x.channel,['Website maintenance','General support'],'request type'),date:now.slice(0,10)})
      addNotice('Support request: '+title,'agency',p.id);break
    }
    case 'ticket-state': {
      operator();checkOld('ticket');check(old,'Request not found.',404)
      project(old.project)
      write({...old,state:pick(x.state,ticketStates,'request status')});addNotice('Support updated: '+old.title,'client',old.project);break
    }
    case 'invoice': {
      check(a.role==='admin','Administrator access required.',403)
      checkOld('invoice')
      const title=text(x.title,'invoice title'), amount=number(x.amount,1,100000000),paid=old?.paid||0
      check(amount>=paid,'Invoice amount cannot be below payments already recorded.')
      write({id:old?.id||newId,kind:'invoice',title,amount,paid,payments:old?.payments||[],state:paid===amount?'Paid':paid?'Part paid':'Outstanding',date:date(x.date,true),url:url(x.url,true)})
      addNotice('Invoice updated: '+title,'client');break
    }
    case 'payment': {
      check(a.role==='admin','Administrator access required.',403);checkOld('invoice');check(old,'Invoice not found.',404)
      const prior=old.payments||[], paid=(old.paid||0)+number(x.amount,1,(old.amount||0)-(old.paid||0))
      check(prior.length<30,'Payment-entry limit reached for this invoice.')
      write({...old,paid,payments:[...prior,{amount:Number(x.amount),at:now}],state:paid===old.amount?'Paid':'Part paid'})
      addNotice('Payment recorded: '+old.title,'client');break
    }
    case 'subscription': {
      check(a.role==='admin','Administrator access required.',403);checkOld('subscription')
      const p=plans.find(r=>r.id===x.plan&&(r.state==='Active'||r.id===old?.plan));check(p,'Select an active package.')
      write({id:old?.id||newId,kind:'subscription',title:p.title,amount:p.amount,channel:p.channel,plan:p.id,state:pick(x.state,['Active','Paused','Ended'],'subscription status'),date:date(x.date)})
      addNotice('Service plan updated: '+p.title,'client');break
    }
    case 'read': {
      const visible=out.notices.filter(n=>visibleNotice(a,o,s,n)).map(n=>n.id)
      if(x.id) check(visible.includes(String(x.id)),'Notification not found.',404)
      const known=(out.seen[a.id]||[]).filter(i=>visible.includes(i))
      out.seen[a.id]=[...new Set([...known,...(x.id?[String(x.id)]:visible)])];break
    }
    default:throw new Stop('Unsupported workspace action.')
  }
  return out
}
