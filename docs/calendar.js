export function monthView(items,offset,escape){
 const today=new Date(), first=new Date(today.getFullYear(),today.getMonth()+offset,1);
 const prefix=first.getFullYear()+'-'+String(first.getMonth()+1).padStart(2,'0')+'-';
 const month=first.toLocaleDateString(undefined,{month:'long',year:'numeric'});
 const days=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
 let cells='<div aria-hidden="true"></div>'.repeat((first.getDay()+6)%7);
 for(let d=1;d<=days;d++){const date=prefix+String(d).padStart(2,'0'),posts=items.filter(i=>i.due===date);
 cells+='<div class="day"><time datetime="'+date+'">'+d+'</time>'+posts.map(p=>'<a href="#item-'+escape(p.id)+'" title="'+escape(p.title)+'">'+escape(p.title)+'</a>').join('')+'</div>';}
 return {html:'<section aria-label="Monthly calendar"><div class="actions"><button data-action="prev" aria-label="Previous month">Previous</button><strong>'+month+'</strong><button data-action="next" aria-label="Next month">Next</button></div><div class="month">'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(s=>'<b>'+s+'</b>').join('')+cells+'</div></section>',items:items.filter(i=>i.due?.startsWith(prefix))};
}
