import {brand} from './brand.js';
import {monthView} from './calendar.js';
let monthOffset=0;
import {sample} from './sample.js';
const $=s=>document.querySelector(s), app=$('#app'), notice=$('#notice');
$('#mark').textContent=brand.mark;$('#brand').textContent=brand.name;$('footer span').textContent=brand.agency;document.title=brand.mark+' '+brand.name;
const db=window.supabase.createClient('https://zkyhhoxcrjkhywblzehr.supabase.co','sb_publishable_bdi3BexAKWDBaUIh40hJ_A_8CNVdnM_',{auth:{persistSession:false,detectSessionInUrl:false}});
let home,client,data,tab='Overview',demo=false,busy=false,timer;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const opt=(id,label)=>'<option value="'+esc(id)+'">'+esc(label)+'</option>';
const field=(label,name,type='text',extra='')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" '+extra+'></label>';
const form=(op,body,btn='Save',id='')=>'<form data-op="'+op+'" data-id="'+esc(id)+'">'+body+'<button class="primary">'+btn+'</button></form>';
const details=(title,body)=>'<details><summary>'+title+'</summary>'+body+'</details>';
const btn=(action,label,id='')=>'<button data-action="'+action+'" data-id="'+esc(id)+'">'+label+'</button>';
const select=(label,name,choices)=>'<label>'+label+'<select name="'+name+'" required>'+choices+'</select></label>';
const msg=t=>{notice.textContent=t;};
const billing=['invoice','plan','payment'], reviews=['design','website','content'];
const tabs=['Overview','Projects','Reviews','Calendar','Support','Billing','Activity','Access'];
const label={project:'Project',design:'Design proof',website:'Website preview',content:'Scheduled post',support:'Support request',invoice:'Invoice',plan:'Monthly service plan',payment:'Payment'};
async function rpc(op,p={}){const {data,error}=await db.rpc('oywcc_request',{op,p});if(error)throw new Error(error.message);return data;}
function landing(){clearInterval(timer);$('#exit').hidden=true;app.innerHTML='<section class="landing"><div><h1>Your agency workspace.</h1><p>Review the latest proof, approve next week’s posts and see what your project needs next.</p>'+'<a class="button" href="./demo/">Try the interactive demo</a>'+'</div><div class="panel"><h2>Sign in</h2>'+form('login',field('Email','email','email','autocomplete="username" required')+field('Password','password','password','autocomplete="current-password" required'),'Open workspace')+'<p class="meta">Use your verified OwnYourWeb account. <a href="https://ownyourweb.marketing/portal/" target="_blank" rel="noopener">Create or recover an account</a>. Your agency must also grant workspace access.</p></div></section>';}
async function start(){home=await rpc('home');client=home.clients.find(x=>x.id===client?.id)||(home.admin?null:home.clients[0]);await refresh();clearInterval(timer);timer=setInterval(()=>{if(!document.hidden&&!busy&&!app.querySelector('details[open],form :focus')&&tab==='Activity')refresh().catch(()=>msg('Could not refresh activity. Try Refresh.'));},30000);}
async function refresh(){if(!demo)data=client?await rpc('workspace',{client:client.id}):{items:[],events:[],members:[]};render();}
function creation(k){
 const projectOpts=data.items.filter(i=>i.kind==='project').map(i=>opt(i.id,i.title)).join('');
 if(reviews.includes(k)&&!projectOpts)return '<p>Create a project before adding a deliverable.</p>';
 return form('create', '<input type="hidden" name="kind" value="'+k+'">'+field('Title','title','text','required maxlength="180"')+(reviews.includes(k)?select('Project','project',projectOpts):'')+'<label>Details<textarea name="notes" maxlength="8000"></textarea></label>'+
 (['project','invoice','content','support','website','design'].includes(k)?field(k==='content'?'Publication date':'Due date','due','date',k==='content'?'required':''):'')+
 (reviews.includes(k)?field('Preview URL (HTTPS)','url','url',k==='website'?'required':''):'')+
 (['design','content','support','website'].includes(k)?field('Reference image (PNG or JPG, up to 3 MB)','image','file','accept="image/png,image/jpeg"'):'')+
 (billing.includes(k)?field(k==='plan'?'Monthly fee (USD)':'Amount (USD)','amount','number','min="0.01" max="999999999.99" step=".01" required'):''));
}
function card(i){
 const r=client.role, parent=data.items.find(x=>x.id===i.project), assigned=data.members.find(m=>m.id===i.assignee);
 let html='<article class="entry" id="item-'+esc(i.id)+'"><p class="meta">'+esc(label[i.kind])+' · '+esc(i.status)+(i.due?' · '+esc(i.due):'')+'</p><h3>'+esc(i.title)+'</h3>'+(parent?'<p class="meta">'+esc(parent.title)+'</p>':'')+(i.notes?'<p>'+esc(i.notes)+'</p>':'')+(i.kind==='project'&&i.status==='Imported'?'<p class="meta">Existing project · progress not recorded</p>':i.kind==='project'?'<progress aria-label="Project completion" max="100" value="'+Number(i.progress)+'"></progress> '+Number(i.progress)+'%'+(assigned?' · '+esc(assigned.email):''):'')+
 (i.cents?'<p>'+fmt(i.cents)+(i.kind==='plan'?' / month':'')+'</p>':'')+(i.url&&/^https:\/\//i.test(i.url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(i.url)+'">Open preview</a>':'')+(i.revision?'<p>Revision note: '+esc(i.revision)+'</p>':'')+(i.image?btn('image','View private image',i.id):'');
 if(!demo){
 if(r!=='team'&&reviews.includes(i.kind)&&i.status==='Awaiting approval')html+=details('Review this item',form('review',select('Decision','decision',opt('Approved','Approve')+opt('Revision requested','Request revisions'))+'<label>Consolidated revision note<textarea name="note" maxlength="4000"></textarea></label>','Submit decision',i.id));
 if(i.kind==='project'){const files=data.items.filter(v=>v.project===i.id&&v.kind!=='project');if(files.length)html+=details('Project work ('+files.length+')',files.map(card).join(''));}
 if(r!=='client'&&['project','support'].includes(i.kind))html+=details('Update progress',form('update',field('Completion (%)','progress','number','required min="0" max="100" value="'+Number(i.progress||0)+'"')+field('Due date','due','date','value="'+esc(i.due)+'"'),'Update',i.id));
 if(r==='admin'&&i.kind==='project'&&data.members.some(m=>m.role==='team'))html+=details('Assign team member',form('assign',select('Member','member',data.members.filter(m=>m.role==='team').map(m=>opt(m.id,m.email)).join('')),'Assign',i.id));
 if(r==='admin'&&i.kind==='invoice'&&i.status==='Outstanding')html+=btn('paid','Record payment',i.id);
 if(r==='admin'&&i.kind==='plan'&&i.status==='Active')html+=btn('end_plan','End plan',i.id);
 }return html+'</article>';
}
function render(){const admin=home.admin,role=client?.role;$('#exit').hidden=false;$('#exit').textContent=demo?'Exit demo':'Sign out';
 const intro=demo?'<p class="demo">Demonstration data · Fictional client · Read-only preview</p>':'';
 let html=intro+'<h1>'+esc(client?.name||'Client work')+'</h1>';
 if(!demo&&admin&&client)html+=btn('roster','All client work');
 if(!demo&&admin&&!client)html+=details('Create client workspace',form('new_client',field('Client or business name','title','text','required maxlength="120"'),'Create workspace'));
 if(!client){app.innerHTML=html+(admin?'<div class="stats"><div><b>'+fmt(home.financials.received)+'</b>Payments recorded</div><div><b>'+fmt(home.financials.outstanding)+'</b>Outstanding invoices</div></div><h2>Current clients</h2>'+home.clients.map(c=>'<article class="entry"><h3>'+esc(c.name)+'</h3>'+btn('open','Open client work',c.id)+'</article>').join(''):'<p>No workspace is assigned to this account. Ask your agency administrator for access.</p>');return;}
 html+='<div class="actions"><span>'+esc({admin:'Administrator',client:'Client portal',team:'Team member'}[role])+'</span>'+(!demo&&home.clients.length>1?'<label>Workspace<select id="workspace">'+home.clients.map(c=>opt(c.id,c.name)).join('')+'</select></label>':'')+(!demo?btn('refresh','Refresh'):'')+'</div>';
 const allowed=tabs.filter(t=>(t!=='Access'||admin)&&(t!=='Billing'||role!=='team'));
 if(!allowed.includes(tab))tab='Overview';
 html+='<nav aria-label="Workspace">'+allowed.map(t=>'<button aria-current="'+(t===tab)+'" data-tab="'+t+'">'+t+'</button>').join('')+'</nav>';
 const rows=data.items;let list=[],kinds=[];
 if(tab==='Overview'){
 const projects=rows.filter(i=>i.kind==='project'&&i.status!=='Complete'),waiting=rows.filter(i=>i.status==='Awaiting approval');
 html+='<div class="stats"><div><b>'+projects.length+'</b>Active projects</div><div><b>'+waiting.length+'</b>Awaiting approval</div></div><h2>Current work</h2>';list=[...projects,...waiting].slice(0,12);
 }else if(tab==='Activity'){html+='<h2>Project notifications</h2>'+data.events.map(e=>'<article class="entry"><small>'+esc(new Date(e.created_at).toLocaleString())+'</small><p>'+esc(e.message)+'</p></article>').join('');if(!data.events.length)html+='<p>No activity yet.</p>';
 }else if(tab==='Access'){html+='<h2>Workspace access</h2><p>Grant access by email. Share the app link directly. The recipient signs in with a verified OwnYourWeb account.</p>'+form('grant',field('Account email','email','email','required')+select('Role','role',opt('client','Client')+opt('team','Team member')),'Grant access')+data.members.map(m=>'<article class="entry">'+esc(m.email)+' · '+esc(m.role)+' · '+(m.active?'Active':'Pending sign-in')+' '+btn('revoke','Remove access',m.id)+'</article>').join('');
 }else{
 const groups={Projects:['project'],Reviews:['design','website'],Calendar:['content'],Support:['support'],Billing:billing};
 kinds=groups[tab];list=rows.filter(i=>kinds.includes(i.kind));html+='<h2>'+esc(tab==='Calendar'?'Content schedule':tab)+'</h2>';
 if(tab==='Calendar'){const month=monthView(list,monthOffset,esc);html+=month.html;list=month.items.sort((a,b)=>a.due.localeCompare(b.due));}
 if(tab==='Billing'){const sum=f=>fmt(list.filter(f).reduce((n,i)=>n+Number(i.cents),0));html+='<div class="stats"><div><b>'+sum(i=>i.kind==='payment')+'</b>Recorded payments</div><div><b>'+sum(i=>i.kind==='invoice'&&i.status==='Outstanding')+'</b>Outstanding</div></div><p class="meta">Manual ledger. No card charges or automatic renewals.</p>';}
 }
 if(!demo)for(const k of kinds.filter(k=>k!=='payment'&&(admin||k==='support'||(role==='team'&&reviews.includes(k)))))html+=details('Add '+label[k].toLowerCase(),creation(k));
 if(tab!=='Activity'&&tab!=='Access')html+=list.length?list.map(card).join(''):'<p class="entry">Nothing here yet.</p>';
 app.innerHTML=html;if($('#workspace'))$('#workspace').value=client.id;
}
async function run(fn){if(busy)return;busy=true;msg('');try{await fn()}catch(e){msg(e.message||'Request failed. Try again.')}finally{busy=false}}
app.onchange=e=>{if(e.target.id==='workspace')run(async()=>{client=home.clients.find(x=>x.id===e.target.value);await refresh()})};
app.onclick=e=>{const b=e.target.closest('button');if(!b||busy)return;if(b.dataset.tab){tab=b.dataset.tab;msg('');render();return}const op=b.dataset.action;if(!op)return;run(async()=>{
 if(op==='prev'||op==='next'){monthOffset+=op==='prev'?-1:1;render();return}
 if(op==='demo'){monthOffset=0;demo=true;home={admin:false,clients:[]};client={name:'Juniper Kitchen',role:'client'};data=sample;tab='Overview';render();return}
 if(op==='roster'){client=null;tab='Overview';await start();return}
 if(op==='open'){client=home.clients.find(c=>c.id===b.dataset.id);tab='Projects';await refresh();return}
 if(op==='refresh'){await refresh();return}
 if(op==='image'){const file=await rpc('file',{client:client.id,id:b.dataset.id});const img=document.createElement('img');img.alt='Private project reference';img.className='preview';img.src='data:'+file.mime+';base64,'+file.data.replace(/\s/g,'');b.replaceWith(img);return}
 if(!confirm(op==='paid'?'Record this invoice as paid? No charge will be made.':op==='revoke'?'Remove this account from this workspace?':'End this service plan?'))return;
 await rpc(op,{client:client.id,id:b.dataset.id});await refresh();msg('Saved.');
 })};
app.onsubmit=e=>{e.preventDefault();const f=e.target,op=f.dataset.op;run(async()=>{const p=Object.fromEntries(new FormData(f));
 if(op==='login'){const {error}=await db.auth.signInWithPassword({email:p.email,password:p.password});if(error)throw error;await start();return}
 if(demo)throw Error('Demo is read-only.');
 if(p.decision==='Revision requested'&&!p.note.trim())throw Error('Add your consolidated revision note.');
 if(p.image instanceof File){const file=p.image;delete p.image;if(file.size){if(file.size>3145728)throw Error('Choose a file under 3 MB.');p.file=await new Promise((res,rej)=>{const reader=new FileReader();reader.onload=()=>res(reader.result.split(',')[1]);reader.onerror=rej;reader.readAsDataURL(file)});}}
 if(p.amount){p.cents=Math.round(Number(p.amount)*100);delete p.amount}
 const id=await rpc(op,{...p,client:client?.id,id:f.dataset.id||undefined});if(op==='new_client'){client={id};await start()}else await refresh();msg('Saved.');
 })};
$('#exit').onclick=()=>run(async()=>{if(!demo){const {error}=await db.auth.signOut({scope:'local'});if(error)throw error}demo=false;client=data=home=null;tab='Overview';landing();msg('')});landing();
