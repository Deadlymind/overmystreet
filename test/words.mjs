import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {en} from '../src/en.js'

// Keep the first paint, previews and installed name in step with the catalogue.
export function staticWords(){
  const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8')
  let count=0
  for(const path of ['index.html','404.html','trial.html','_new/index.html','_new/404.html']){
    const html=read(path)
    for(const [,id,value] of html.matchAll(/data-text="(\w+)"[^>]*>([^<]*)</g)){
      assert.equal(value,en[id],path+' '+id)
      count++
    }
  }
  const manifest=JSON.parse(read('app.webmanifest'))
  assert.equal(manifest.name,en.title)
  assert.equal(manifest.description,en.description)
  assert(count>=50)
  console.log(count,'static labels match the English table')
}

export async function checkWords(run,open){
  staticWords()
  await open('/?lang=qps')
  assert.equal(await run('document.title'),'⟦Over My Street⟧')
  const scan=async()=>{
    const missed=await run(`(()=>{
      const missed=[]
      const nodes=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
      const check=(text,tag)=>{
        text=text.trim()
        if(/[a-z]/i.test(text)&&!text.startsWith('⟦'))missed.push([tag,text])
      }
      for(let node;node=nodes.nextNode();){
        const p=node.parentElement
        if(!['SCRIPT','STYLE','NOSCRIPT'].includes(p.tagName)&&!p.closest('[translate=no]'))check(node.nodeValue,p.id||p.tagName)
      }
      for(const el of document.querySelectorAll('[aria-label],[title],[alt],[placeholder]')){
        for(const k of ['aria-label','title','alt','placeholder'])check(el.getAttribute(k)||'',el.id||el.tagName)
      }
      return missed
    })()`)
    assert.deepEqual(missed,[])
  }
  await scan()
  for(const trigger of ['help','change','share','file','privacy']){
    await run("document.getElementById('"+trigger+"').click()")
    if(trigger==='change')await run('search.requestSubmit()')
    await scan()
    await run("document.querySelector('dialog[open]').close()")
    await new Promise(done=>setTimeout(done,100))
  }
  await run('sound.click();launch.click();document.querySelector("#pause").click()')
  await scan()
  for(const result of ['home','lost','dawn']){
    await run(`(()=>{
      const record=JSON.parse(sessionStorage['street:flight'])
      record.mode=record.flight.status='${result}'
      sessionStorage['street:flight']=JSON.stringify(record)
    })()`)
  await open('/?lang=qps')
    assert(await run("sky.dataset.mode==='"+result+"'"))
    await scan()
  }
  await open('/?lang=qps&look=new')
  await scan()
  await run('document.querySelector("[data-theme-toggle]").click()')
  await scan()
  for(const path of ['/trial.html','/404.html']){
    await open(path+'?lang=qps')
    assert(await run('document.title.startsWith("⟦")'))
    await scan()
  }
  console.log('Bracket checks passed for menus, play, results, trial and 404')
}
