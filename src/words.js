import {en} from './en.js'

const pseudo=new URL(location.href).searchParams.get('lang')==='qps'
const locale=document.documentElement.lang
const numbers=new Intl.NumberFormat(locale)
const times=new Intl.NumberFormat(locale,{minimumFractionDigits:2,maximumFractionDigits:2})
const percent=new Intl.NumberFormat(locale,{style:'percent'})
const plural=new Intl.PluralRules(locale)

export const w=pseudo?Object.fromEntries(Object.entries(en).map(([id,text])=>[id,'⟦'+text+'⟧'])):en
export const text=(id,fields={})=>w[id].replace(/{(\w+)}/g,(_,name)=>fields[name])
export const seconds=n=>text('seconds',{n:numbers.format(n)})
export const metres=n=>text('metres',{n:numbers.format(n)})
export const bestTime=n=>text('bestTime',{seconds:times.format(n)})
export const loading=(done,total)=>text('loading',{done:numbers.format(done),total:numbers.format(total)})
export const energyValue=n=>text('energyValue',{percent:percent.format(n/100)})
export function recap(flight){
  const kind=plural.select(flight.caught)
  const key='recap'+kind[0].toUpperCase()+kind.slice(1)
  return text(w[key]?key:'recapOther',{seconds:times.format(flight.elapsed),count:numbers.format(flight.caught)})
}

for(const [tag,attr] of Object.entries({text:null,label:'aria-label',title:'title',placeholder:'placeholder',alt:'alt',content:'content'})){
  for(const el of document.querySelectorAll('[data-'+tag+']')){
    const value=w[el.dataset[tag]]
    if(attr)el.setAttribute(attr,value)
    else el.textContent=value
  }
}
