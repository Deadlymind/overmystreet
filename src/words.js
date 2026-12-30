const pseudo = new URL(location.href).searchParams.get('lang') === 'qps'
const english = async () => ({lang:'en', words:(await import('./en.js')).en})
const root = document.documentElement
let numbers, times, percent, plural, forms
export const w = {}
export let locale

// A pack contains the words for one language plus any additional plural forms.
function install(pack) {
  locale = pack.lang
  forms = pack.forms || {}
  const words = pseudo ? Object.fromEntries(Object.entries(pack.words).map(([key,value])=>[key,'⟦'+value+'⟧'])) : pack.words
  Object.assign(w, words)
  numbers = new Intl.NumberFormat(locale)
  times = new Intl.NumberFormat(locale,{minimumFractionDigits:2,maximumFractionDigits:2})
  percent = new Intl.NumberFormat(locale,{style:'percent'})
  plural = new Intl.PluralRules(locale)
  root.lang = locale
  root.dir = /^(ar|ur)$/.test(locale) ? 'rtl' : 'ltr'
  for(const [tag,attr] of Object.entries({text:null,label:'aria-label',title:'title',placeholder:'placeholder',alt:'alt',content:'content'})){
    for(const el of document.querySelectorAll('[data-'+tag+']')){
      const value=w[el.dataset[tag]]
      if(attr)el.setAttribute(attr,value)
      else el.textContent=value
    }
  }
  for(const a of document.querySelectorAll('[data-text="trialLink"],a[data-text="back"]')){
    const url=new URL(a.href)
    if(locale!=='en')url.searchParams.set('lang',locale)
    else url.searchParams.delete('lang')
    a.href=url.href
  }
  const image=locale==='en'?'share.png':'social/'+locale+'.jpg'
  for(const el of document.querySelectorAll('meta[property="og:image"],meta[name="twitter:image"]')){
    el.content=new URL('/'+image,el.content).href
  }
  const canonical=document.querySelector('link[rel="canonical"]')
  if(canonical){
    const url=new URL(canonical.href)
    if(root.dataset.look==='new')url.searchParams.set('look','new')
    if(locale==='en')url.searchParams.delete('lang')
    else url.searchParams.set('lang',locale)
    canonical.href=url.href
    const preview=document.querySelector('meta[property="og:url"]')
    if(preview)preview.content=url.href
  }
  window.loadoutShow?.()
}

install(await globalThis.loadoutWords || await english())

export async function changeLanguage(code) {
  let pack
  if(code!=='en'){
    try {
      const response=await fetch('/locales/'+code+'.json',{credentials:'omit',signal:AbortSignal.timeout(800)})
      const data=await response.json()
      if(response.ok&&data.lang===code&&data.words?.start)pack=data
    }catch{ /* An uncached language is unavailable offline. */ }
  }
  install(pack || await english())
  return locale
}

function fill(template,fields){
  return template.replace(/{(\w+)}/g,(_,name)=>{
    const v=fields[name]
    return root.dir==='rtl'?'\u2066'+v+'\u2069':v
  })
}
const text=(id,fields)=>fill(w[id],fields)
export const seconds=n=>text('seconds',{n:numbers.format(n)})
export const metres=n=>text('metres',{n:numbers.format(n)})
export const bestTime=n=>text('bestTime',{seconds:times.format(n)})
export const loading=(done,total)=>text('loading',{done:numbers.format(done),total:numbers.format(total)})
export const energyValue=n=>text('energyValue',{percent:percent.format(n/100)})
export function recap(flight){
  const kind=plural.select(flight.caught)
  const pattern=forms.recapOther?.[kind] ?? (kind==='one'?w.recapOne:w.recapOther)
  return fill(pattern,{seconds:times.format(flight.elapsed),count:numbers.format(flight.caught)})
}
