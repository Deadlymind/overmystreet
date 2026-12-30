import {languages,loadPack} from './packs.mjs'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

// Runs in the packaging browser on the hosted runner. Requests are disabled.
export function localPage({html,lang,words,languages,modern,name,origin}){
  const doc=new DOMParser().parseFromString(html,'text/html')
  const root=doc.documentElement
  root.lang=lang
  root.dir=['ar','ur'].includes(lang)?'rtl':'ltr'
  const urlFor=(code,file='')=>{
    const url=new URL(file,origin)
    if(modern)url.searchParams.set('look','new')
    if(code!=='en')url.searchParams.set('lang',code)
    return url.href
  }
  for(const [tag,attr] of Object.entries({text:null,label:'aria-label',title:'title',placeholder:'placeholder',alt:'alt',content:'content'})){
    for(const el of doc.querySelectorAll('[data-'+tag+']')){
      const key=el.dataset[tag]
      if(typeof words[key]!=='string')throw Error('Missing '+key)
      if(attr)el.setAttribute(attr,words[key])
      else el.textContent=words[key]
    }
  }
  const language=doc.querySelector('[data-language]')
  language.setAttribute('aria-label',words.language)
  language.title=words.language
  const switcher=doc.querySelector('[data-switch]')
  if(switcher){
    const dest=new URL(urlFor(lang))
    dest.searchParams.set('look',modern?'classic':'new-kept')
    switcher.setAttribute('href',dest.href.slice(origin.length-1))
    switcher.setAttribute('aria-label',modern?words.classicDesign:words.newDesign)
  }
  const trial=name==='trial.html'
  const path=name==='index.html'?'':name
  for(const el of doc.head.querySelectorAll('link[rel="canonical"],link[hreflang]'))el.remove()
  function add(rel,href,hreflang){
    const el=doc.createElement('link')
    el.rel=rel
    el.href=href
    if(hreflang)el.hreflang=hreflang
    doc.head.append(el)
  }
  add('canonical',urlFor(lang,path))
  for(const code of languages)add('alternate',urlFor(code,path),code)
  add('alternate',urlFor('en',path),'x-default')
  if(name==='404.html'){
    doc.querySelector('[data-text=back]').setAttribute('href',urlFor(lang))
  }else if(!trial){
    doc.querySelector('meta[property="og:url"]').content=urlFor(lang)
    const picture=origin+(lang==='en'?'share.png':'social/'+lang+'.jpg')
    for(const el of doc.querySelectorAll('meta[property="og:image"],meta[name="twitter:image"]'))el.content=picture
    doc.querySelector('[data-text=trialLink]').setAttribute('href',urlFor(lang,'trial.html').slice(origin.length-1))
    const manifest=doc.querySelector('[rel="manifest"]')
    if(lang!=='en')manifest.setAttribute('href','/locales/'+lang+'.webmanifest')
  }
  return '<!doctype html>\n'+root.outerHTML+'\n'
}

export async function pack(site='site'){
  const {chromium}=await import('playwright')
  const browser=await chromium.launch()
  try{
    const page=await browser.newPage()
    await page.route('**/*',route=>route.abort())
    const manifest=JSON.parse(await readFile('app.webmanifest','utf8'))
    const packs=await Promise.all(languages.map(loadPack))
    for(const {lang,words} of packs)if(lang!=='en'){
      const local={...manifest,lang,dir:['ar','ur'].includes(lang)?'rtl':'ltr',description:words.description,start_url:'/?lang='+lang}
      await writeFile(join(site,'locales',lang+'.webmanifest'),JSON.stringify(local))
    }
    for(const base of ['','_new']){
      for(const name of base?['index.html','404.html']:['index.html','404.html','trial.html']){
        const html=await readFile(join(base,name),'utf8')
        for(const {lang,words} of packs){
          const translated=await page.evaluate(localPage,{html,lang,words,languages,modern:!!base,name,origin:'https://overmystreet.deadlymind.com/'})
          const dir=join(site,base,lang==='en'?'':'_localized/'+lang)
          await mkdir(dir,{recursive:true})
          await writeFile(join(dir,name),translated)
        }
      }
    }
  }finally{await browser.close()}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)await pack()
