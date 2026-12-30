import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

export async function extras(run,open){
  const checks={}
  const picture=async name=>{
    try{
      const png=readFileSync(new URL('../'+name,import.meta.url))
      return [png.readUInt32BE(16),png.readUInt32BE(20)].join('×')
    }catch{return ''}
  }
  checks.metadata=await picture('share.png')==='1200×630'&&await picture('icon-180.png')==='180×180'&&
    await picture('icon-192.png')==='192×192'&&await picture('icon-512.png')==='512×512'
  await run(`(()=>{
    const proto=HTMLAnchorElement.prototype
    proto.click=function(){window.outputURL=this.href}
    window.pad={mapping:'standard',axes:[-.9,-.25],buttons:Array.from({length:16},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
    let time=0
    window.requestAnimationFrame=f=>(window.nextFrame=f,1)
    window.cancelAnimationFrame=()=>{window.nextFrame=null}
    window.fly=(n,steer=true)=>{
      time||=performance.now()
      for(let i=0;i<n&&nextFrame;i++){
        if(steer)pad.axes[0]=Math.max(-1,Math.min(1,parseFloat(needle.style.transform.slice(7))*2.2))
        const fn=nextFrame
        window.nextFrame=null
        fn(time+=240)
      }
    }
    sound.click()
    launch.click()
    fly(4,false)
    pad.buttons[0].pressed=true
    fly(2,false)
    pad.buttons[0].pressed=false
    document.querySelector('#pause').click()
  })()`)
  checks.gamepad=await run(`(()=>{const f=JSON.parse(sessionStorage['street:flight']).flight;return f.yaw<0&&f.lift>0&&f.calls.length>=3})()`)
  checks.levels=await run(`document.querySelectorAll('#level option').length===3`)
  checks.picture=await run(`(async()=>{
    document.querySelector('#photo')?.click()
    for(let i=0;i<100&&!window.outputURL;i++)await new Promise(r=>setTimeout(r,30))
    if(!window.outputURL)return false
    const response=await fetch(outputURL)
    const img=await createImageBitmap(await response.blob())
    return img.width>=700&&img.height>=450
  })()`)
  checks.backup=await run(`(async()=>{
    if(!document.querySelector('#file'))return false
    document.querySelector('#file').click()
    saveFlight.click()
    const blob=await (await fetch(outputURL)).blob()
    const old=JSON.parse(await blob.text())
    if(old.record.mode!=='paused')return false
    backup.close()
    await new Promise(done=>setTimeout(done,90))
    reset.click()
    document.querySelector('#file').click()
    const bag=new DataTransfer()
    bag.items.add(new File([blob],'flight.json',{type:'application/json'}))
    loadFlight.files=bag.files
    loadFlight.dispatchEvent(new Event('change'))
    for(let i=0;i<35&&!receive.open;i++)await new Promise(done=>setTimeout(done,40))
    if(!receive.open)return false
    accept.click()
    await new Promise(done=>setTimeout(done,90))
    return sky.dataset.mode==='paused'&&JSON.parse(sessionStorage['street:flight']).flight.elapsed===old.record.flight.elapsed
  })()`)
  await run('launch.click();fly(300)')
  checks.best=await run(`sky.dataset.mode==='home'&&!!document.querySelector('#best')?.innerText&&Object.keys(localStorage).some(k=>k.startsWith('street:best:'))`)
  checks.link=await run(`(()=>{
    document.querySelector('#share')?.click()
    return !!document.querySelector('#link')?.value&&document.querySelector('#send')?.innerText.includes('link')
  })()`)
  console.table(checks)
  assert.deepEqual(Object.entries(checks).filter(([,ok])=>!ok),[])
  const href=await run('document.querySelector("#link").value')
  assert(!href.includes('lang='))
  await open(href)
  assert(await run(`!!document.querySelector('#best')?.innerText`))
  await open(href.slice(0,-1))
  assert(await run(`recovery.innerText.includes('link')`))
  await open(href.replace('sample','999,1'))
  assert(await run(`recovery.innerText.includes('link')`))
  for(const [value,duration] of [['easy',90],['hard',40],['normal',60]]){
    assert.equal(await run(`level.value='${value}';level.dispatchEvent(new Event('change'));timer.innerText`),duration+' s')
  }
}
