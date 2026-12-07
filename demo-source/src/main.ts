import './styles.css'
import { api, auth } from './live'
import { renderView, revise, controlAction, blank, canRow, defaultBrand } from '../shared/model'
import type { Action, Kind, Row, View } from '../shared/model'
import { demoActors, demoTeam, loadDemo, saveDemo, resetDemo } from './demo'

const app=document.querySelector<HTMLDivElement>('#app')!
const glyph:Record<string,string>={
 grid:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
 folder:'<path d="M3 7V5h7l2 2h9v12H3z"/>', image:'<rect x="3" y="3" width="18" height="18"/><circle cx="9" cy="8" r="1.5"/><path d="m4 17 5-5 4 4 3-3 4 4"/>',
 calendar:'<rect x="3" y="5" width="18" height="16"/><path d="M7 3v4m10-4v4M3 10h18m-14 5h2m3 0h2m3 0h2"/>',
 support:'<path d="M21 11a9 9 0 0 1-9 9H4l1.5-4A9 9 0 1 1 21 11Z"/><path d="M8 11h8"/>',
 money:'<rect x="3" y="5" width="18" height="14"/><path d="M3 10h18m-13 5h4"/>',
 bell:'<path d="M5 16h14l-2-3V9a5 5 0 0 0-10 0v4zm5 3a2 2 0 0 0 4 0"/>',
 people:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3m2-15a3 3 0 0 1 0 6m1 3a4 4 0 0 1 3 4v2"/>',
 settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
 arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>', plus:'<path d="M12 5v14M5 12h14"/>',
 link:'<path d="M7 17 17 7M7 7h10v10"/>', menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>', check:'<path d="m4 12 5 5L20 6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
}
const icon=(name:string)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+(glyph[name]||glyph.folder)+'</svg>'
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const safe=(v:string)=>{try{const u=new URL(v);return u.protocol==='https:'&& !u.username&&!u.password ? esc(u.href):''}catch{return ''}}
const ext=(url:string,label:string)=>safe(url)?'<a class="outline button" target="_blank" rel="noopener noreferrer" href="'+safe(url)+'">'+esc(label)+' '+icon('link')+'</a>':''
const badge=(s:string)=>'<span class="badge '+({'Complete':'green','Approved':'green','Paid':'green','Active':'green','For review':'gold','In review':'gold','Outstanding':'gold','Revisions requested':'rust','Draft':'quiet'}[s]||'quiet')+'">'+esc(s)+'</span>'
const dollars=(n:number|undefined)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format((n||0)/100)
const dateLabel=(d?:string)=>d?new Date(d.slice(0,10)+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}):'Not scheduled'
const stamp=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'}).format(new Date())
const btn=(action:string,caption:string,id='',klass='outline',i='')=>'<button type="button" class="button '+klass+'" data-action="'+esc(action)+'" data-id="'+esc(id)+'">'+(i?icon(i):'')+esc(caption)+'</button>'
const options=(list:([string,string])[],value='')=>list.map(([v,l])=>'<option value="'+esc(v)+'"'+(v===value?' selected':'')+'>'+esc(l)+'</option>').join('')
const roleName={admin:'Administrator',team:'Team Member',client:'Client'}
const pages=[
 ['Overview','grid','The workspace at a glance.'],['Projects','folder','Manage progress, owners and milestones.'],
 ['Deliverables','image','Preview designs and keep feedback in one place.'],['Calendar','calendar','Plan and approve social content.'],
 ['Support','support','Keep maintenance and support requests on record.'],['Billing','money','Invoices, service packages and payment history.'],
 ['Notifications','bell','See what changed and what needs your attention.'],['Clients & Team','people','Control client access and team membership.'],
 ['Brand settings','settings','Set the workspace identity.']
]
let page='Overview',org='',scenario='admin',demo=false,openNav=false, busy=false
let view:View|null=null, month=new Date(), alert='', currentForm='', dialogFocus:HTMLElement|null=null
let authOpen=false
const base=()=>'<span class="logo">'+esc(view?.brand.mark||'OYW')+'</span><span class="wordmark">OWN YOUR WEB<small>AGENCY OPERATIONS</small></span>'
const type=(k:Kind)=>view?.rows.filter(r=>r.kind===k)||[]
const admin=()=>view?.actor?.role==='admin'
const staff=()=>view?.actor?.role!=='client'
const find=(id:string)=>view?.rows.find(r=>r.id===id)
const projectLabel=(id?:string)=>view?.rows.find(r=>r.id===id)?.title||'Workspace'
function demoView(){
 const d=loadDemo()
 view=renderView(demoActors[scenario],d.control,d.control.accounts.map(account=>({account,state:d.orgs[account.id]||blank(account.id)})),org,demoTeam)
}
async function refresh(){
 if(demo)demoView()
 else view=(await api.get('/api/workspace',{params:{org}})).data as View
 org=view?.org?.id||''
}
function toast(t:string,fail=false){
 const n=document.querySelector<HTMLElement>('#toast')
 if(!n)return
 n.textContent=t;n.className='toast show'+(fail?' fail':'')
 n.setAttribute('role',fail?'alert':'status')
 window.setTimeout(()=>{if(n.textContent===t)n.classList.remove('show')},6000)
}
function portalLogin(){
 return '<form id="login-form" class="login-form"><label>Email<input type="email" name="email" autocomplete="email" required></label><label>Password<input name="password" type="password" autocomplete="current-password" minlength="8"></label><div class="actions"><button class="button primary" type="submit" value="signin">Continue with password</button><button class="button outline" type="submit" value="link">Email a sign-in link</button><button class="button outline" type="submit" value="signup">Create account</button></div></form>'
}
function landing(msg=''){
 app.innerHTML='<main class="landing"><div class="land-lock"><div class="brand">'+base()+'</div><p class="eyebrow">OWNYOURWEB SYSTEMS / PRIVATE OPERATIONS</p><h1>Good work.<br><em>Under control.</em></h1><p class="lede">OYW Command Center brings projects, feedback, and client operations into one private workspace.</p><div class="actions">'+btn('signin','Sign in','','primary','arrow')+btn('demo','Explore demo')+'</div>'+(authOpen?portalLogin():'')+'<p class="land-note">Demo uses fictional, browser-only data. Sign in to access your live workspace.</p>'+(msg?'<p class="error" role="alert">'+esc(msg)+'</p>':'')+'</div><aside class="land-art"><div class="art-grid"></div><div class="art-box"><small>OYW / SYSTEMS</small><span>01</span><p>THE WORKSPACE<br>BEHIND THE WORK.</p></div></aside></main>'
}
function nav(){
 const unread=view?.notices.filter(x=>!x.read).length||0
 return '<nav aria-label="Workspace"><p class="nav-caption">WORKSPACE</p>'+pages.filter(([p])=>(admin()||!['Clients & Team','Brand settings'].includes(p))&&(view?.actor?.role!=='team'||p!=='Billing')).map(([p,i])=>'<button type="button" class="nav-button '+(page===p?'current':'')+'" data-action="nav" data-id="'+esc(p)+'"'+(page===p?' aria-current="page"':'')+'>'+icon(i)+'<span>'+esc(p)+'</span>'+(p==='Notifications'&&unread?'<b>'+unread+'</b>':'')+'</button>').join('')+'</nav>'
}
function render(){
 if(!view?.actor){landing(alert);return}
 const v=view, actor=v.actor!
 if(admin()===false && ['Clients & Team','Brand settings'].includes(page) || actor.role==='team'&&page==='Billing')page='Overview'
 document.documentElement.style.setProperty('--tenant',/^#[0-9a-f]{6}$/i.test(v.brand.accent)?v.brand.accent:defaultBrand.accent)
 const sidebar='<aside id="workspace-nav" class="sidebar '+(openNav?'opened':'')+'"><div class="brand">'+base()+'</div>'+nav()+'<div class="who"><span class="avatar">'+esc(actor.name.slice(0,1).toUpperCase())+'</span><div><strong>'+esc(actor.name)+'</strong><small>'+roleName[actor.role]+'</small></div><button class="icon-button exit" data-action="exit" type="button" aria-label="'+(demo?'Exit demo':'Sign out')+'">'+icon('link')+'</button></div></aside>'
 const selector=v.accounts.length?'<label class="workspace-label"><span>Client workspace</span><select id="org" aria-label="Client workspace">'+options(v.accounts.map(o=>[o.id,o.name+(o.active?'':' (suspended)')]),org)+'</select></label>':'<span class="muted">No workspace assigned</span>'
 const banner=demo?'<div class="demo"><strong>DEMONSTRATION</strong><span>Fictional data · saved only in this browser</span><label>View as <select id="scenario" aria-label="Demo role">'+options([['admin','Administrator'],['team','Team Member'],['client','Client · Fieldwork'],['other','Client · Northline']],scenario)+'</select></label>'+btn('reset','Reset demo','','small')+'</div>':''
 const head='<header class="top"><button type="button" class="icon-button mob-menu" data-action="menu" aria-label="Toggle navigation" aria-expanded="'+openNav+'" aria-controls="workspace-nav">'+icon('menu')+'</button><div class="topname">'+esc(v.brand.name)+'</div>'+selector+'</header>'
 const desc=pages.find(p=>p[0]===page)?.[2]||''
 app.innerHTML=sidebar+'<div class="frame">'+head+banner+'<main id="workspace" tabindex="-1"><div class="page-title"><div><p class="eyebrow">01 / '+esc(page.toUpperCase())+'</p><h1>'+esc(page==='Overview'?'Workspace overview':page)+'</h1><p>'+esc(desc)+'</p></div><time>'+esc(stamp)+'</time></div>'+(alert?'<p class="error" role="alert">'+esc(alert)+'</p>':'')+screen()+'</main><footer>OWNYOURWEB SYSTEMS <span>/</span> PRIVATE CLIENT OPERATIONS</footer></div><div id="toast" class="toast" role="status"></div><dialog id="editor" aria-labelledby="editor-title"></dialog>'
}
function emptyState(label:string,c=''){return '<div class="empty"><p>'+esc(label)+'</p>'+c+'</div>'}
function pane(label:string,sub:string,body:string,action=''){return '<section class="panel"><header><div><h2>'+esc(label)+'</h2>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>'+action+'</header>'+body+'</section>'}
function card(r:Row){
 return '<article class="project-card"><div class="tag">PROJECT / '+esc(r.title.slice(0,2).toUpperCase())+'</div><h3>'+esc(r.title)+'</h3><p>'+esc(r.body||'No project brief yet.')+'</p><div class="project-state">'+badge(r.state)+'<strong>'+Math.max(0,Math.min(100,r.progress||0))+'%</strong></div><progress max="100" value="'+Math.max(0,Math.min(100,r.progress||0))+'">'+esc(r.progress)+'%</progress><div class="meta">Target: '+esc(dateLabel(r.date))+'</div><div class="actions">'+(r.url?ext(r.url,'Preview website'):'')+(staff()?btn('project','Edit project',r.id):'')+'</div></article>'
}
function overview(){
 const reviews=[...type('deliverable'),...type('social')].filter(r=>r.state==='For review')
 const projects=type('project')
 const v=view!
 if(!v.org&&!admin())return pane('Access not assigned','Your account is signed in.',emptyState('Ask the agency administrator to assign your verified email to a client workspace or invite you to the team.'))
 const metrics=[['Active projects',projects.filter(p=>p.state!=='Complete').length,'folder'],['Awaiting review',reviews.length,'clock'],['Open requests',type('ticket').filter(t=>t.state!=='Resolved').length,'support'],admin()?['Recorded revenue',dollars(v.overview.paid),'money']:['Unread updates',v.notices.filter(n=>!n.read).length,'bell']]
 return '<div class="hero"><div><p class="eyebrow">THE OPERATIONS DESK</p><h2>Make good work<br><em>move.</em></h2><p>'+esc(v.org?'Project progress, decisions and next steps for '+v.org.name+'.':'Create a client workspace to start managing work.')+'</p>'+btn(admin()&&!v.org?'account-create':'nav',admin()&&!v.org?'Add your first client':'See projects',v.org?'Projects':'','hero-button','arrow')+'</div><div class="hero-note"><span>01 / DELIVERY</span><strong>OWN<br>YOUR<br>WEB.</strong></div></div><div class="metrics">'+metrics.map(([l,n,i])=>'<article><span>'+icon(String(i))+esc(l)+'</span><strong>'+esc(n)+'</strong></article>').join('')+'</div><div class="overview-grid">'+pane('Projects in motion','Progress across the selected client workspace.',projects.length?'<div class="project-grid">'+projects.slice(0,3).map(card).join('')+'</div>':emptyState('No projects yet.'),admin()&&v.org?btn('project','New project','','outline','plus'):'')+pane('Review queue','Items waiting on a client decision.',reviews.length?reviews.slice(0,7).map(r=>'<div class="line"><div><strong>'+esc(r.title)+'</strong><small>'+esc(projectLabel(r.project))+'</small></div>'+btn('nav','Open',r.kind==='social'?'Calendar':'Deliverables','small')+'</div>').join(''):emptyState('No reviews waiting.'))+'</div>'
}
function decision(r:Row){
 return !staff()&&r.state==='For review'?'<div class="actions">'+btn('approve','Approve',r.id,'primary','check')+btn('request-revision','Request revisions',r.id)+'</div>':''
}
function deliverables(){
 const rows=type('deliverable')
 return pane('Design gallery','Review the latest client-visible work.',rows.length?'<div class="gallery">'+rows.map((r,i)=>'<article><div class="art art'+(i%3)+'"><span>'+esc(r.title.slice(0,2).toUpperCase())+'</span><small>DESIGN REVIEW / '+String(i+1).padStart(2,'0')+'</small></div><div class="card-body"><div class="project-state"><span class="meta">'+esc(projectLabel(r.project))+'</span>'+badge(r.state)+'</div><h3>'+esc(r.title)+'</h3><p>'+esc(r.body||'')+'</p>'+(r.feedback?'<p class="note"><strong>Revision notes:</strong> '+esc(r.feedback)+'</p>':'')+'<div class="actions">'+(r.url?ext(r.url,'Open preview'):'')+(r.file?btn('open-file',r.file.name,r.id,'outline','link'):'')+(staff()?btn('deliverable','Edit',r.id)+btn('upload','Attach file',r.id):'')+'</div>'+decision(r)+'</div></article>').join('')+'</div>':emptyState('No designs to review.'),staff()&&type('project').length?btn('deliverable','New deliverable','','primary','plus'):'')
}
function calendar(){
 const y=month.getFullYear(), m=month.getMonth(), prefix=y+'-'+String(m+1).padStart(2,'0'),start=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate()
 const inMonth=type('social').filter(r=>r.date?.startsWith(prefix)).sort((a,b)=>(a.date||'').localeCompare(b.date||''))
 const cells=Array.from({length:start+days},(_,i)=>{
   if(i<start)return '<div class="day blank" aria-hidden="true"></div>'
   const d=i-start+1,p=prefix+'-'+String(d).padStart(2,'0'), hits=inMonth.filter(r=>r.date===p)
   return '<div class="day"><span>'+d+'</span>'+hits.map(r=>'<a href="#social-'+esc(r.id)+'" title="'+esc(r.title)+'">'+esc(r.title)+'</a>').join('')+'</div>'
 }).join('')
 return pane('Content calendar','Schedule for approval, not automatic posting.','<div class="month-bar">'+btn('prev','Previous month','','small')+'<h3>'+esc(month.toLocaleDateString('en-US',{month:'long',year:'numeric'}))+'</h3>'+btn('next','Next month','','small')+'</div><div class="calendar">'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(x=>'<div class="weekday">'+x+'</div>').join('')+cells+'</div><div class="agenda"><h3>Scheduled content</h3>'+(inMonth.length?inMonth.map(r=>'<article id="social-'+esc(r.id)+'" class="record"><div><span class="meta">'+esc(dateLabel(r.date))+' · '+esc(r.channel)+'</span><h3>'+esc(r.title)+'</h3><p>'+esc(r.body||'')+'</p>'+(r.feedback?'<p class="note">Revision notes: '+esc(r.feedback)+'</p>':'')+'<div class="actions">'+(r.url?ext(r.url,'Open content preview'):'')+(staff()?btn('social','Edit post',r.id):'')+'</div>'+decision(r)+'</div>'+badge(r.state)+'</article>').join(''):emptyState('No posts scheduled this month.'))+'</div>',staff()&&type('project').length?btn('social','Schedule post','','primary','plus'):'')
}
function support(){
 return pane('Support requests','Report an issue or request maintenance.',type('ticket').length?type('ticket').map(r=>'<article class="record"><div><span class="meta">'+esc(r.channel)+' · '+esc(projectLabel(r.project))+'</span><h3>'+esc(r.title)+'</h3><p>'+esc(r.body)+'</p>'+(staff()?btn('ticket-state','Update status',r.id):'')+'</div>'+badge(r.state)+'</article>').join(''):emptyState('No support requests yet.'),type('project').length?btn('ticket','New request','','primary','plus'):'')
}
function billing(){
 const v=view!
 return '<div class="metrics bill-metrics"><article><span>Recorded payments</span><strong>'+dollars(v.overview.paid)+'</strong></article><article><span>Outstanding balance</span><strong>'+dollars(v.overview.due)+'</strong></article></div>'+
 pane('Invoices & payments',admin()?'Totals cover all client workspaces. Below is the selected workspace.':'Recorded invoice and payment details.',type('invoice').length?type('invoice').map(r=>'<article class="record"><div><span class="meta">Due '+esc(dateLabel(r.date))+'</span><h3>'+esc(r.title)+'</h3><p>'+dollars(r.amount)+' total · '+dollars(r.paid)+' received</p>'+(r.payments?.length?'<ul class="payment-list">'+r.payments.map(p=>'<li>'+esc(dateLabel(p.at))+' · '+dollars(p.amount)+'</li>').join('')+'</ul>':'')+'<div class="actions">'+(r.url&&r.state!=='Paid'&&!demo?ext(r.url,'Open Stripe payment'):'')+(admin()?btn('invoice','Edit invoice',r.id)+(r.state==='Paid'?'':btn('payment','Record payment',r.id)):'')+'</div></div>'+badge(r.state)+'</article>').join(''):emptyState('No invoices yet.'),admin()&&v.org?btn('invoice','New invoice','','primary','plus'):'')+
 pane('Service plans','Recurring service records. No charges are initiated here.',type('subscription').length?type('subscription').map(r=>'<article class="record"><div><h3>'+esc(r.title)+'</h3><p>'+dollars(r.amount)+' · '+esc(r.channel)+' · Next review '+esc(dateLabel(r.date))+'</p>'+(admin()?btn('subscription','Edit subscription',r.id):'')+'</div>'+badge(r.state)+'</article>').join(''):emptyState('No plans assigned yet.'),admin()&&v.org?btn('subscription','Assign subscription','','outline','plus'):'')+
 (admin()?pane('Service packages','Set scope and billing cadence.',type('plan').length?type('plan').map(r=>'<article class="record"><div><h3>'+esc(r.title)+'</h3><p>'+esc(r.body)+' · '+dollars(r.amount)+' '+esc(r.channel)+'</p>'+btn('plan','Edit package',r.id)+'</div>'+badge(r.state)+'</article>').join(''):emptyState('No packages yet.'),btn('plan','New package','','outline','plus')):'')
}
function notifications(){
 const n=view!.notices
 return pane('Project activity','Updates for the selected workspace.',n.length?n.map(x=>'<div class="line"><div><strong>'+esc(x.title)+'</strong><small>'+esc(dateLabel(x.at))+(x.read?' · Read':' · Unread')+'</small></div>'+(x.read?'':btn('read','Mark read',x.id,'small'))+'</div>').join(''):emptyState('No updates yet.'),n.some(x=>!x.read)?btn('read','Mark all read'):'')
}
function clients(){
 const v=view!
 return '<div class="metrics bill-metrics"><article><span>Active client accounts</span><strong>'+v.overview.clients+'</strong></article><article><span>Recent activity entries</span><strong>'+v.overview.activity+'</strong></article></div>'+
  pane('Client directory','An account is accessible only by its authorized sign-in email.',v.accounts.length?v.accounts.map(o=>'<div class="line"><div><strong>'+esc(o.name)+'</strong><small>'+esc(o.email)+'</small></div><div class="actions">'+badge(o.active?'Active':'Suspended')+btn('account-update','Manage',o.id)+'</div></div>').join(''):emptyState('No client accounts yet.'),btn('account-create','Add client','','primary','plus'))+
  pane('Team members','Assign staff to individual projects to grant access.',v.team.length?v.team.map(t=>'<div class="line"><div><strong>'+esc(t.name)+'</strong><small>'+esc(t.email||'')+'</small></div>'+badge('Team Member')+'</div>').join(''):emptyState('No team members yet.'),btn('invite','Add team access','','outline','plus'))
}
function brand(){
 const b=view!.brand
 return pane('Workspace identity','Shared branding is separate from client records.','<div class="brand-preview"><span class="logo">'+esc(b.mark)+'</span><h3>'+esc(b.name)+'</h3><span class="swatch" aria-label="Current accent"></span></div>',btn('brand','Edit branding','','primary'))
}
function screen(){
 switch(page){
  case 'Projects':return pane('Project portfolio','Progress, deadlines and previews.',type('project').length?'<div class="project-grid wide">'+type('project').map(card).join('')+'</div>':emptyState('No projects in this workspace.'),admin()&&view?.org?btn('project','New project','','primary','plus'):'')
  case 'Deliverables':return deliverables()
  case 'Calendar':return calendar()
  case 'Support':return support()
  case 'Billing':return billing()
  case 'Notifications':return notifications()
  case 'Clients & Team':return clients()
  case 'Brand settings':return brand()
  default:return overview()
 }
}

const field=(n:string,l:string,v:unknown='',t='text',required=true,attrs='')=>'<label>'+esc(l)+'<input name="'+esc(n)+'" type="'+t+'" value="'+esc(v)+'" '+(required?'required ':'')+attrs+'></label>'
const area=(n:string,l:string,v:unknown='',required=true)=>'<label>'+esc(l)+'<textarea name="'+esc(n)+'" rows="4" maxlength="1200" '+(required?'required':'')+'>'+esc(v)+'</textarea></label>'
const select=(n:string,l:string,choices:([string,string])[],v='',attrs='')=>'<label>'+esc(l)+'<select required name="'+esc(n)+'" '+attrs+'>'+options(choices,v)+'</select></label>'
const choices=(xs:string[]):[string,string][]=>xs.map(x=>[x,x])
const titleField=(r?:Row,l='Title')=>field('title',l,r?.title||'','text',true,'maxlength="100"')
const projectField=(r?:Row)=>select('project','Project',type('project').map(x=>[x.id,x.title]),r?.project)
const statusField=(xs:string[],r?:Row)=>select('state','Status',choices(xs),r?.state)
const moneyField=(label:string,n?:number,min='0.01')=>field('dollars',label,n===undefined?'':(n/100).toFixed(2),'number',true,'step="0.01" min="'+min+'" max="1000000"')
const linkField=(label:string,r?:Row)=>field('url',label,r?.url,'url',false,'maxlength="700" placeholder="https://"')
function modal(action:string,id:string){
 const r=find(id),v=view!,o=v.accounts.find(x=>x.id===id)
 let title='',fields='',submit='Save changes'
 switch(action){
  case 'project':title=r?'Edit project':'New project'; fields=titleField(r,'Project name')+area('body','Project brief',r?.body,false)+statusField(['Planning','In progress','In review','Complete'],r)+field('progress','Progress (%)',r?.progress||0,'number',true,'min="0" max="100"')+field('date','Target date',r?.date,'date',false)+linkField('Website preview URL',r)+(admin()?'<fieldset><legend>Assigned team members</legend>'+(v.team.length?v.team.map(t=>'<label class="checkbox"><input name="team" type="checkbox" value="'+esc(t.id)+'" '+(r?.team?.includes(t.id)?'checked':'')+'>'+esc(t.name)+'</label>').join(''):'<p class="meta">Invite team members first if you want to assign this project.</p>')+'</fieldset>':'');break
  case 'deliverable':
  case 'social':
   title=r?'Edit '+(action==='social'?'post':'deliverable'):action==='social'?'Schedule post':'New deliverable'
   fields=titleField(r)+(!r?projectField(r):'')+area('body',action==='social'?'Caption or content notes':'Design notes',r?.body,false)+statusField(['Draft','For review'],r)+field('date',action==='social'?'Publish date':'Review by',r?.date,'date',action==='social')+linkField('Preview URL',r)
   if(action==='social')fields+=select('channel','Platform',choices(['Instagram','TikTok','YouTube','LinkedIn','Facebook']),r?.channel)
   break
  case 'approve':title='Approve deliverable';fields='<p>Approve '+esc(r?.title)+'? The agency will see your decision.</p>';submit='Confirm approval';break
  case 'request-revision':title='Request revisions';fields=area('body','Consolidated revision notes');submit='Send revision request';break
  case 'ticket':title='New support request';fields=titleField(undefined,'Request subject')+projectField()+select('channel','Request type',choices(['Website maintenance','General support']))+area('body','Request details');submit='Submit request';break
  case 'ticket-state':title='Update request';fields=statusField(['Open','In progress','Resolved'],r);break
  case 'invoice':title=r?'Edit invoice':'New invoice';fields=titleField(r,'Invoice title')+moneyField('Invoice amount (USD)',r?.amount)+field('date','Due date',r?.date,'date')+linkField('Optional Stripe payment link',r);break
  case 'payment':title='Record payment';fields='<p>This records a payment received elsewhere. It does not charge the client.</p>'+moneyField('Amount received (USD)');submit='Record payment';break
  case 'plan':title=r?'Edit service package':'New service package';fields=titleField(r,'Package name')+area('body','Service scope',r?.body)+moneyField('Price (USD)',r?.amount,'0')+select('channel','Billing cadence',choices(['Monthly','Annual','One-time']),r?.channel)+statusField(['Active','Retired'],r);break
  case 'subscription':title=r?'Edit subscription':'Assign subscription';fields=select('plan','Service package',type('plan').filter(p=>p.state==='Active'||p.id===r?.plan).map(p=>[p.id,p.title]),r?.plan)+statusField(['Active','Paused','Ended'],r)+field('date','Next review or renewal',r?.date,'date',false);if(!type('plan').length)fields+='<p>Create a service package first.</p>';break
  case 'account-create':title='Add client';fields=field('title','Client workspace name')+field('email','Authorized sign-in email','','email')+'<p>The client signs in using this email. Creating a workspace does not send email.</p>';submit='Create client workspace';break
  case 'account-update':title='Manage client';fields=field('title','Client workspace name',o?.name)+select('state','Access',choices(['Active','Suspended']),o?.active?'Active':'Suspended')+'<p>Suspending access keeps records but blocks the client and assigned staff.</p>';break
  case 'brand':title='Edit branding';fields=field('title','Workspace name',v.brand.name,'text',true,'maxlength="48"')+field('mark','Brand initials',v.brand.mark,'text',true,'maxlength="4"')+field('accent','Accent color',v.brand.accent,'color');break
  case 'invite':title='Add team access';fields=field('email','Team email','','email')+select('role','Permission level',[['staff','Team Member'],['admin','Administrator']])+'<p>This authorizes the email for team sign-in. It does not send an invitation.</p>';submit='Grant access';break
  case 'upload':title='Attach private preview';fields=field('file','PNG, JPG or PDF (up to 2 MB)','','file',true,'accept=".png,.jpg,.jpeg,.pdf"')+'<p>The attachment is visible only to people who can see this deliverable.</p>';submit='Upload file';break
  default:return
 }
 currentForm=action
 dialogFocus=document.activeElement as HTMLElement
 const d=document.querySelector<HTMLDialogElement>('#editor')!
 d.innerHTML='<form id="edit-form"><header><h2 id="editor-title">'+esc(title)+'</h2><button type="button" class="icon-button" aria-label="Close dialog" data-action="close">'+icon('close')+'</button></header><div class="form-fields">'+fields+'</div><p class="form-error error" role="alert" hidden></p><div class="form-actions">'+btn('close','Cancel')+'<button class="button primary" type="submit">'+esc(submit)+'</button></div><input type="hidden" name="id" value="'+esc(id)+'"></form>'
 d.showModal();d.querySelector<HTMLElement>('input:not([type=hidden]),textarea,select,button[type=submit]')?.focus()
}
const controls=['account-create','account-update','brand','plan']
async function mutate(x:Action){
 if(!view?.actor)throw new Error('Sign in to continue.')
 if(demo){
  const d=loadDemo(),a=demoActors[scenario],id=crypto.randomUUID()
  if(controls.includes(x.action)){
   const res=controlAction(d.control,a,x,id);d.control=res.control
   if(res.created){d.orgs[res.created.id]=blank(res.created.id);org=res.created.id}
  }else if(x.action==='invite'){
   if(!admin())throw new Error('Administrator access required.')
   return 'Demo only. No team access or email was sent.'
  }else{
   const o=d.control.accounts.find(o=>o.id===org),s=d.orgs[org]
   if(!o||!s)throw new Error('Select a client workspace.')
   if(x.action==='upload'){
    const r=s.rows.find(y=>y.id===x.id&&y.kind==='deliverable')
    if(!r||!staff()||!canRow(a,o,s,r))throw new Error('File access denied.')
    r.file={path:'',name:String(x.name)};d.files[o.id+':'+r.id]='data:'+x.mime+';base64,'+x.content
   }else d.orgs[org]=revise(s,o,a,x,id,new Date().toISOString(),demoTeam,d.control.plans)
  }
  saveDemo(d);await refresh();return 'Saved in this demo browser.'
 }
 const path=x.action==='invite'?'/api/team/invite':x.action==='upload'?'/api/files':controls.includes(x.action)?'/api/manage':'/api/action'
 const {data}=await api.post(path,{...x,org})
 if(data.id)org=data.id
 await refresh()
 if(x.action==='invite')return 'Team access granted. Share the portal link privately.'
 return 'Changes saved.'
}
function closeModal(){
 const d=document.querySelector<HTMLDialogElement>('#editor')
 if(d?.open)d.close()
 dialogFocus?.focus();dialogFocus=null
}
function message(e:unknown){
 const err=e as {response?:{data?:{message?:string;error?:string}},message?:string}
 return err?.response?.data?.message||err?.response?.data?.error||err?.message||'Try again.'
}
const fileData=(f:File)=>new Promise<string>((ok,no)=>{
 const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(f)
})
function cleanUrl(u:string){try{const x=new URL(u);return x.protocol==='https:'?x.href:''}catch{return ''}}
document.addEventListener('submit',async ev=>{
 const f=ev.target as HTMLFormElement
 if(f.getAttribute('id')==='login-form'){
  ev.preventDefault()
  if(busy)return
  const fd=new FormData(f), email=String(fd.get('email')||''), password=String(fd.get('password')||'')
  const action=(ev as SubmitEvent).submitter as HTMLButtonElement|null
  const mode=action?.value||'signin'
  if(mode!=='link'&&password.length<8){landing('Enter a password of at least eight characters.');return}
  busy=true
  if(action)action.disabled=true
  try{
   if(mode==='link'){await auth.sendLink(email);landing('Check your inbox for the secure sign-in link.');return}
   if(mode==='signup'&&!(await auth.signup(email,password))){landing('Check your email to verify the account, then return here and sign in.');return}
   if(mode==='signin')await auth.signIn(email,password)
   demo=false;await refresh();render()
  }catch(e){landing(message(e))}
  finally{busy=false;if(action)action.disabled=false}
  return
 }
 if(f.getAttribute('id')!=='edit-form')return
 ev.preventDefault()
 if(busy)return
 const go=f.querySelector<HTMLButtonElement>('button[type=submit]')!
 const status=f.querySelector<HTMLElement>('.form-error')!
 go.disabled=true;busy=true;status.hidden=true
 try{
  const fd=new FormData(f)
  const x:Action={...Object.fromEntries(fd),action:currentForm}
  if('dollars' in x)x.amount=Math.round(Number(x.dollars)*100)
  if(currentForm==='project'){x.progress=Number(x.progress);x.team=fd.getAll('team')}
  if(currentForm==='upload'){
   const file=fd.get('file')
   if(!(file instanceof File)||file.size===0||file.size>2e6||!['image/png','image/jpeg','application/pdf'].includes(file.type))throw new Error('Use a PNG, JPG or PDF up to 2 MB.')
   x.name=file.name;x.mime=file.type;x.content=await fileData(file);delete x.file
  }
  const notice=await mutate(x);closeModal();render();toast(notice)
 }catch(e){status.textContent=message(e);status.hidden=false}
 finally{busy=false;go.disabled=false}
})
document.addEventListener('change',async ev=>{
 const t=ev.target as HTMLSelectElement
 try{
  if(t.id==='org'){org=t.value;await refresh();render()}
  if(t.id==='scenario'){scenario=t.value;org='';page='Overview';await refresh();render()}
 }catch(e){toast(message(e),true)}
})
document.addEventListener('click',async ev=>{
 const b=(ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]')
 if(!b||busy)return
 const a=b.dataset.action||'',id=b.dataset.id||''
 try{
  if(a==='signin'){authOpen=!authOpen;landing();if(authOpen)document.querySelector<HTMLInputElement>('#login-form input')?.focus();return}
  if(a==='demo'){demo=true;scenario='admin';org='';page='Overview';alert='';await refresh();render();return}
  if(a==='exit'){window.location.assign('..');return}
  if(a==='reset'){if(confirm('Reset only this browser’s demonstration data?')){resetDemo();org='';await refresh();render();toast('Demo reset.')}return}
  if(a==='nav'){page=id;openNav=false;render();window.scrollTo(0,0);document.querySelector<HTMLElement>('#workspace')?.focus();return}
  if(a==='menu'){openNav=!openNav;render();document.querySelector<HTMLElement>('.mob-menu')?.focus();return}
  if(a==='close'){closeModal();return}
  if(a==='prev'||a==='next'){month=new Date(month.getFullYear(),month.getMonth()+(a==='prev'?-1:1),1);render();return}
  if(a==='read'){const n=await mutate({action:'read',id});render();toast(n);return}
  if(a==='open-file'){
   if(demo){
    const data=loadDemo().files[org+':'+id]
    if(!data||!/^data:(image\/(png|jpeg)|application\/pdf);base64,/.test(data))throw new Error('Demo file is not available in this browser.')
    const split=data.indexOf(','), mime=data.slice(5,data.indexOf(';')),bytes=Uint8Array.from(atob(data.slice(split+1)),x=>x.charCodeAt(0))
    const u=URL.createObjectURL(new Blob([bytes],{type:mime}))
    const link=document.createElement('a');link.href=u;link.download=find(id)?.file?.name||'preview';link.click()
    setTimeout(()=>URL.revokeObjectURL(u),30000);return
   }
   const w=window.open('about:blank','_blank')
   if(!w)throw new Error('Allow pop-ups to open the private preview.')
   w.opener=null
   try{
    const {data}=await api.get('/api/files/'+encodeURIComponent(id),{params:{org}})
    const u=cleanUrl(data.url);if(!u)throw new Error('The preview link is unavailable.')
    w.location.replace(u)
   }catch(e){w.close();throw e}
   return
  }
  modal(a,id)
 }catch(e){
  if(a==='signin')landing(message(e))
  else toast(message(e),true)
 }
})
async function start(){
 demo=true; scenario='admin'; org=''; page='Overview'; await refresh(); render()
}
void start()
