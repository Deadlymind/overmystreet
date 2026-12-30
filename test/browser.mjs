import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium,firefox,webkit} from 'playwright'
import {regressions} from './repairs.mjs'
import {checkWords} from './words.mjs'
import {extras} from './extras.mjs'
import {coordinateExamples,privacyAndType} from './privacy-and-type.mjs'

await coordinateExamples()
const tile=readFileSync(new URL('./houses.pbf',import.meta.url)).toString('base64')
for(const engine of [chromium,firefox,webkit]){
  const browser=await engine.launch()
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true})
    const page=await ctx.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',line=>{if(line.type()==='error')errors.push(line.text())})
    page.setDefaultTimeout(15000)

    // Synthetic geocoder and vector tile responses. Never send a test request off site.
    await page.addInitScript(tile=>{
      const original=window.fetch.bind(window)
      window.requests=[]
      window.fetch=(resource,...rest)=>{
        const u=new URL(resource.url??resource,location.href)
        if(u.origin===location.origin)return original(resource,...rest)
        window.requests.push(u.href)
        if(u.hostname==='nominatim.openstreetmap.org'){
          return Promise.resolve(Response.json([{lat:-.010986328057677354,lon:.010986328125,display_name:'Harbour Square'}]))
        }
        if(u.href==='https://tiles.openfreemap.org/planet'){
          return Promise.resolve(Response.json({tiles:['https://tiles.openfreemap.org/{z}/{x}/{y}.pbf']}))
        }
        if(u.href==='https://tiles.openfreemap.org/14/8192/8192.pbf'){
          return Promise.resolve(new Response(Uint8Array.from(atob(tile),ch=>ch.charCodeAt(0))))
        }
        return Promise.reject(Error('Unexpected external request'))
      }
    },tile)
    await page.goto('http://127.0.0.1:4403/')
    await page.locator('#launch').waitFor()
    for(const width of [360,1440,390]){
      await page.setViewportSize({width,height:844})
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('canvas').width>0))
    }
    assert.deepEqual(await page.evaluate(()=>window.requests),[])
    await page.locator('#calm').tap()
    await page.locator('#launch').tap()
    await page.keyboard.down('ArrowLeft')
    await page.waitForFunction(()=>document.querySelector('#timer').textContent!=='60 s')
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.press('Space')
    await page.keyboard.press('p')
    await page.getByText('Flight paused',{exact:true}).waitFor()
    const before=await page.locator('#range').innerText()
    await page.reload()
    await page.getByText('Flight paused',{exact:true}).waitFor()
    assert.equal(await page.locator('#range').innerText(),before)
    await page.locator('#change').tap()
    await page.locator('#query').press('Enter')
    await page.getByText('Enter a place first.').waitFor()
    await page.locator('#query').fill('Harbour Square')
    assert.deepEqual(await page.evaluate(()=>window.requests),[])
    await page.locator('#query').press('Enter')
    await page.locator('#results button').tap()
    await page.locator('#town').getByText('Harbour Square').or(page.getByRole('heading',{name:'Harbour Square'})).first().waitFor()
    assert.equal(await page.evaluate(()=>window.requests.length),3)
    await page.locator('#launch').tap()
    await page.locator('#pause').tap()
    await page.waitForFunction(()=>!!navigator.serviceWorker?.controller)
    await ctx.setOffline(true)
    await page.reload()
    await page.getByText('Flight paused',{exact:true}).waitFor()
    assert.equal(await page.locator('#town').innerText(),'Harbour Square')
    assert.deepEqual(await page.evaluate(()=>window.requests),[])
    await page.locator('#launch').tap()
    await page.locator('#call').tap()
    // Set the saved clock just before dawn to exercise the real end-of-flight
    // transition without a minute of waiting in each browser.
    await page.keyboard.press('p')
    await page.addInitScript(()=>{
      const saved=JSON.parse(sessionStorage.getItem('street:flight'))
      if(!saved)return
      saved.flight.elapsed=59.9
      sessionStorage.setItem('street:flight',JSON.stringify(saved))
    })
    await page.reload()
    await page.getByText('Flight paused',{exact:true}).waitFor()
    await page.keyboard.press('p')
    await page.getByText('Morning has come',{exact:true}).waitFor()
    await page.keyboard.press('Space')
    assert.equal(await page.evaluate(()=>document.activeElement.id),'outcome')
    assert.equal(await page.locator('#sky').getAttribute('data-mode'),'dawn')
    if(engine===chromium){
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(()=>document.activeElement.id),'launch')
    }
    await page.locator('#launch').press('Enter')
    assert.equal(await page.locator('#sky').getAttribute('data-mode'),'running')
    assert.deepEqual(errors,[])
    const fixes=await browser.newPage({viewport:{width:320,height:568}})
    fixes.on('pageerror',e=>errors.push(e.message))
    const reload=async()=>{await fixes.goto('http://127.0.0.1:4403/');await fixes.waitForSelector('#sky[data-mode]')}
    await reload()
    await regressions(code=>fixes.evaluate(code),reload,tile)
    for(const [width,height] of [[320,568],[390,844]]){
      const small=await browser.newPage({viewport:{width,height}})
      small.on('pageerror',e=>errors.push(e.message))
      await privacyAndType(code=>small.evaluate(code),async(path,lang)=>{
        await small.goto('http://127.0.0.1:4403'+path)
        await small.waitForFunction(lang=>document.documentElement.lang===lang&&!!document.querySelector('#sky[data-mode]'),lang)
      })
      await small.close()
    }
    const features=await browser.newPage({viewport:{width:1440,height:900}})
    features.on('pageerror',e=>errors.push(e.message))
    const open=async href=>{await features.goto(href);await features.waitForSelector('#sky[data-mode]');await features.waitForTimeout(120)}
    await open('http://127.0.0.1:4403/')
    await extras(code=>features.evaluate(code),open)
    const language=await browser.newPage({viewport:{width:390,height:844}})
    await checkWords(code=>language.evaluate(code),async path=>{
      await language.goto('http://127.0.0.1:4403'+path)
      await language.waitForFunction(()=>document.title.startsWith('⟦'))
    })
    assert.deepEqual(errors,[])
    console.log(engine.name(),'passed flight, controls, pause, saved tile, offline reload')
  }finally{await browser.close()}
}
