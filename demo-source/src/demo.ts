import { blank, empty, defaultBrand } from '../shared/model'
import type { Account, Actor, Control, Org, Team } from '../shared/model'

const day=(offset:number)=>{
  const d=new Date();d.setDate(d.getDate()+offset)
  return d.toISOString().slice(0,10)
}
export const demoActors:Record<string,Actor>={
  admin:{id:'demo-admin',role:'admin',name:'Nas',email:'agency@example.invalid'},
  team:{id:'demo-team',role:'team',name:'Jordan Lee',email:'team@example.invalid'},
  client:{id:'demo-client',role:'client',name:'Avery',email:'fieldwork@example.invalid'},
  other:{id:'demo-other',role:'client',name:'Morgan',email:'northline@example.invalid'}
}
export const demoTeam:Team[]=[{id:'demo-team',name:'Jordan Lee',email:'team@example.invalid'}]
type Demo={control:Control; orgs:Record<string,Org>; files:Record<string,string>}
const key='oyw-isolated-sandbox-v1'
function seed():Demo{
 const accounts:Account[]=[
  {id:'fieldwork',name:'Fieldwork Studio',email:'fieldwork@example.invalid',active:true},
  {id:'northline',name:'Northline Coffee',email:'northline@example.invalid',active:true}
 ]
 const control={...empty(),brand:{...defaultBrand},accounts,plans:[
  {id:'care',kind:'plan' as const,title:'Website Care',state:'Active',amount:14900,channel:'Monthly',body:'Site updates, fixes and maintenance.'},
  {id:'social',kind:'plan' as const,title:'Editorial Studio',state:'Active',amount:55000,channel:'Monthly',body:'Monthly editorial planning and creative production.'}
 ]}
 const field=blank('fieldwork'),north=blank('northline')
 field.rows=[
  {id:'site',kind:'project',title:'Fieldwork website',state:'In progress',date:day(14),progress:72,team:['demo-team'],body:'A quieter, sharper site for an independent interiors studio.'},
  {id:'brand',kind:'project',title:'Identity refresh',state:'In review',date:day(6),progress:86,team:[],body:'An editorial identity system for print and digital.'},
  {id:'home-concept',kind:'deliverable',title:'Homepage direction',state:'For review',project:'site',body:'Review the hierarchy, typography, and first impression. Consolidate changes into one response.',date:day(3)},
  {id:'brandmarks',kind:'deliverable',title:'Primary mark studies',state:'Draft',project:'brand',body:'Internal exploration. Not visible to the client until sent for review.'},
  {id:'post1',kind:'social',title:'Behind the brand',state:'For review',project:'site',date:day(5),channel:'Instagram',body:'A short introduction to Fieldwork’s creative process.'},
  {id:'post2',kind:'social',title:'Material notes',state:'Approved',project:'brand',date:day(9),channel:'LinkedIn',body:'A look at the material decisions behind the new identity.'},
  {id:'help1',kind:'ticket',title:'Update press contact',state:'Open',project:'site',date:day(-1),channel:'Website maintenance',body:'Please update the email address on our press page.'},
  {id:'bill1',kind:'invoice',title:'Website design deposit',state:'Paid',date:day(-12),amount:125000,paid:125000,payments:[{amount:125000,at:day(-12)}]},
  {id:'bill2',kind:'invoice',title:'Creative production',state:'Outstanding',date:day(10),amount:84000,paid:0,payments:[]},
  {id:'sub1',kind:'subscription',title:'Website Care',state:'Active',plan:'care',date:day(24),amount:14900,channel:'Monthly'}
 ]
 field.notices=[{id:'ready',title:'Ready for review: Homepage direction',project:'site',at:day(0),audience:'client'},{id:'update',title:'Project updated: Fieldwork website',project:'site',at:day(-1),audience:'all'}]
 north.rows=[
  {id:'north-site',kind:'project',title:'Northline storefront',state:'Planning',progress:25,team:[],date:day(28),body:'A simple online destination for a neighborhood coffee roaster.'},
  {id:'north-proof',kind:'deliverable',title:'Storefront portrait',state:'For review',project:'north-site',date:day(11),body:'First photography and layout selection.'}
 ]
 return {control,orgs:{fieldwork:field,northline:north},files:{}}
}
export function loadDemo():Demo {
 try{const saved=localStorage.getItem(key);if(saved)return JSON.parse(saved) as Demo}
 catch{}
 return seed()
}
export function saveDemo(d:Demo){localStorage.setItem(key,JSON.stringify(d))}
export function resetDemo(){localStorage.removeItem(key)}
