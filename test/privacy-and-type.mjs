import assert from 'node:assert/strict'
import {installPilot} from './pilot.mjs'
import {search} from '../src/map/search.js'

export async function coordinateExamples(){
  const examples=['48.12,11.55','48.12; 11.55','48,12; 11,55','48,12 11,55','٤٨٫١٢، ١١٫٥٥','৪৮.১২ ১১.৫৫']
  for(const title of examples)assert.deepEqual(await search(title),[{lat:48.12,lon:11.55,title}])
  const title='−47,65; -45,67'
  assert.deepEqual(await search(title),[{lat:-47.65,lon:-45.67,title}])
  for(const input of ['99,12; 200,55','48,12,11,55','48,12; 11,55.2','48°7′ N 11°33′ E']){
    await assert.rejects(search(input),{message:'range'})
  }
}

export async function privacyAndType(run,open,shot=async()=>{}){
  const checks={}
  async function wait(expr){
    for(let i=0;i<90;i++){
      if(await run(expr))return
      await new Promise(done=>setTimeout(done,50))
    }
    throw Error('Waiting for '+expr)
  }
  const close=async()=>{
    await run('document.querySelector("dialog[open]").close()')
    await wait('!history.state?.dialog')
  }
  for(const look of ['classic','new']){
    await open('/?look='+look+'&lang=de','de')
    await run(`(()=>{
      localStorage.clear()
      const real=window.fetch.bind(window)
      window.lookups=[]
      window.fetch=(request,...args)=>{
        const url=new URL(request.url||request,location.href)
        if(url.origin===location.origin)return real(request,...args)
        lookups.push(url.searchParams.get('q'))
        return Promise.resolve(Response.json([{lat:'47.1',lon:'8.55',display_name:'Public Bench'}]))
      }
      change.click()
    })()`)
    const ask=async value=>{
      await run('query.value='+JSON.stringify(value)+';search.requestSubmit()')
      await wait('!query.disabled')
    }
    await ask('48,12; 11,55')
    checks[look+' decimal commas stay on device']=await run('results.textContent===query.value && !lookups.length')
    await run('localStorage.removeItem("street:asked")')
    await ask('48,12; 11,55.2')
    checks[look+' invalid pair stays on device']=await run('!results.children.length&&!!document.querySelector("#status").textContent&&!lookups.length')
    await run('localStorage.removeItem("street:asked")')
    await close()
    await run('privacy.click();document.querySelector("#clear").click()')
    await wait('!undoClear.hidden')
    await close()
    await run('change.click()')
    await ask('private bench')
    assert(await run('!!localStorage.getItem("street:q:private bench")&&results.textContent==="Public Bench"'))
    await close()
    await run('privacy.click();document.querySelector("#clear").scrollIntoView()')
    await shot(look+'-clear')
    checks[look+' clear re-enabled']=await run('!document.querySelector("#clear").disabled&&!cleared.textContent')
    await run('document.querySelector("#clear").click()')
    checks[look+' repeat clear removes new query']=await run('!localStorage.getItem("street:q:private bench")')
    await close()
    await run('sessionStorage.clear();localStorage.clear()')

    await open('/?look='+look+'&lang=en','en')
    await run('('+installPilot.toString()+')()')
    await run(`document.fonts.ready.then(()=>{
      const sizes=Array.from(document.querySelectorAll('body,body *'),el=>[el,parseFloat(getComputedStyle(el).fontSize)])
      for(const [el,size] of sizes)el.style.setProperty('font-size',size*2+'px','important')
      sound.click()
      launch.click()
      fly(2)
    })`)
    await wait('message.textContent==="Moth caught"')
    await shot(look+'-flight')
    checks[look+' feedback clears controls']=await run(`Array.from(document.querySelectorAll('#pilot button')).every(el=>
      message.getBoundingClientRect().bottom<=el.getBoundingClientRect().top)`)
    checks[look+' one row of controls']=await run(`(()=>{
      const rects=Array.from(document.querySelectorAll('#pilot button'),b=>b.getBoundingClientRect())
      return rects.length===4&&rects.every(r=>r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth)
        &&Math.max(...rects.map(r=>r.top))<Math.min(...rects.map(r=>r.bottom))
    })()`)
    await run('document.querySelector("#pause").click();launch.scrollIntoView({block:"center"})')
    await shot(look+'-paused')
    checks[look+' Resume in one piece']=await run(`(()=>{
      const range=document.createRange()
      range.selectNodeContents(document.querySelector('#launch span'))
      return range.getClientRects().length===1&&document.documentElement.scrollWidth<=innerWidth
    })()`)
    await run('sessionStorage.clear();localStorage.clear()')
  }
  console.table(checks)
  assert.deepEqual(Object.entries(checks).filter(([,ok])=>!ok),[])
}
