import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sampleTown} from '../src/example.js'
import {night,step} from '../src/echo.js'
import {renderer} from '../src/render.js'

export function physicsAndPage(){
  const checks={}
  const town=sampleTown(1,149),f=night(town,6*1.137+.47)
  let jump=0
  while(f.status==='flying'){
    const {x,y,z,yaw}=f,dx=f.target.x-x,dz=f.target.z-z
    const err=Math.atan2(dx*Math.cos(yaw)+dz*Math.sin(yaw),dx*Math.sin(yaw)-dz*Math.cos(yaw))
    step(town,f,{turn:err*2.25,calm:true},1/30)
    jump=Math.max(jump,Math.abs(f.y-y))
  }
  checks['4 smooth towers']=jump<1 && f.status==='home'
  console.log('Peak vertical step in metres',jump)
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  checks['8 no scripts']=/<h1/.test(html)&&/<img/.test(html)&&html.includes('Call to see in the dark.')
  globalThis.devicePixelRatio=2
  const canvas={clientWidth:390,clientHeight:570,getContext:()=>({
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(){}
  })}
  renderer(canvas)([],{...f,trial:true},true)
  checks['9 moving pixel budget']=canvas.width*canvas.height<155000
  return checks
}

// Shared between hosted engines and the short local check. No real services.
export async function regressions(run,reload,tile){
  const checks=physicsAndPage()
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  const wait=async expression=>{
    for(let i=0;i<100;i++){
      if(await run(expression))return true
      await pause(50)
    }
    return false
  }
  await run('sessionStorage["street:flight"]=JSON.stringify({place:null,flight:{elapsed:20}})')
  await reload()
  checks['1 damaged flight']=await run('sky.dataset.mode==="ready"&&!sky.innerText.includes("undefined")&&document.querySelector("#recovery")?.innerText.length>0')
  await run('sessionStorage.removeItem("street:flight")')
  await reload()
  const small=await run(`Array.from(document.querySelectorAll('button,a')).filter(e=>e.offsetHeight&&(e.offsetHeight<44||e.offsetWidth<44)).map(e=>e.id||e.innerText)`)
  console.log('Small targets',small)
  checks['7 touch targets']=small.length===0
  checks['6 twice the text']=await run(`(()=>{
    const els=Array.from(document.querySelectorAll('body *'))
    const sizes=els.map(e=>parseFloat(getComputedStyle(e).fontSize))
    els.forEach((e,i)=>e.style.fontSize=sizes[i]*2+'px')
    const overlap=[['h1','#calm'],['#where','#change']].some(pair=>{
      const [a,b]=pair.map(s=>document.querySelector(s).getBoundingClientRect())
      return a.right>b.left&&a.bottom>b.top&&b.bottom>a.top
    })
    return document.documentElement.scrollWidth<=innerWidth&&!overlap&&town.scrollWidth<=town.clientWidth
  })()`)
  await reload()
  await run(`(()=>{
    const real=window.fetch
    window.fetch=async(r,...rest)=>{
      const u=new URL(r.url||r,location.href)
      if(u.origin===location.origin)return real(r,...rest)
      if(u.hostname==='nominatim.openstreetmap.org'){
        await new Promise(resolve=>window.answer=resolve)
        return Response.json([{lat:1,lon:2,display_name:'Delayed'}])
      }
      if(u.pathname==='/planet')return Response.json({tiles:['https://tiles.openfreemap.org/{z}/{x}/{y}.pbf']})
      return new Response(Uint8Array.from(atob('${tile}'),c=>c.charCodeAt(0)))
    }
    sound.click()
    change.click()
    query.value='private walk'
    search.requestSubmit()
  })()`)
  assert(await wait('!!window.answer'))
  await run('places.close()')
  await pause(100)
  await run('privacy.click();document.getElementById("clear").click()')
  assert(await wait('!!cleared.innerText'))
  await run('answer()')
  await pause(100)
  checks['2 pending request']=await run('!localStorage.getItem("street:q:private walk")')
  checks['5 clear undo']=await run('!!document.querySelector("#undoClear")?.offsetHeight')
  await run('data.close();change.click();query.value="-0.010986328057677354, 0.010986328125";search.requestSubmit()')
  assert(await wait('!!results.firstChild'))
  await run('results.firstChild.click()')
  assert(await wait('!places.open&&!history.state?.dialog'))
  await run('launch.click()')
  await pause(180)
  await run('document.querySelector("#pause").click(); reset.click()')
  checks['5 reset undo']=await run('document.querySelector("#undo")?.click();sky.dataset.mode==="paused"')
  if(!checks['5 reset undo']) await run('launch.click();document.querySelector("#pause").click()')
  const saved=await run('sessionStorage["street:flight"]')
  await run('caches.delete("street-map")')
  await reload()
  await pause(200)
  checks['3 missing tiles']=await run('sessionStorage["street:flight"]==='+JSON.stringify(saved)+'&&!!document.querySelector("#recover")?.offsetHeight')
  console.table(checks)
  assert.deepEqual(Object.entries(checks).filter(([,pass])=>!pass),[])
}
