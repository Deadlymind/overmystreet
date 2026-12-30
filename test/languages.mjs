// Chromium and Caddy run on the hosted runner. All requests stay on loopback.
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {languages,loadPack} from '../tools/packs.mjs'
import {installPilot} from './pilot.mjs'
import {inspectLayout,townLabelGap} from './layout.mjs'

const host='https://overmystreet.deadlymind.com/'
const journeys=new Set(['ar','ja','ru','de','hi'])
const browser=await chromium.launch({args:['--host-resolver-rules=MAP *.deadlymind.com 127.0.0.1:443','--ignore-certificate-errors']})
try{
  for(const modern of [false,true])await design(modern)
}finally{await browser.close()}

async function design(modern){
  const ctx=await browser.newContext({ignoreHTTPSErrors:true,reducedMotion:'reduce',colorScheme:'light'})
  const look=modern?'new':'classic'
  try{
    await ctx.addInitScript(installPilot)
    const p=await ctx.newPage()
    p.setDefaultTimeout(15000)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(host))errors.push(r.url())})
    const wait=lang=>p.waitForFunction(lang=>document.documentElement.lang===lang&&
      document.querySelector('[data-language]')?.value===lang&&!document.documentElement.hasAttribute('data-arriving')&&
      !!navigator.serviceWorker.controller,lang)
    async function change(lang){
      await p.locator('[data-language]').selectOption(lang)
      await p.waitForURL(url=>url.searchParams.get('lang')===lang)
      await wait(lang)
    }
    const state=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('street:flight')))
    const mode=()=>p.locator('#sky').getAttribute('data-mode')
    const click=id=>p.locator('#'+id).click()
    const closed=()=>p.waitForFunction(()=>!history.state?.dialog&&!document.querySelector('dialog[open]'))
    async function dismiss(){
      await p.keyboard.press('Escape')
      await closed()
    }
    async function picture(lang,name){
      const path='checks/'+look+'/'+lang+'-'+p.viewportSize().width+'-'+name+'.png'
      const stats=await p.evaluate(inspectLayout)
      await p.screenshot({path,fullPage:!await p.locator('dialog[open]').count()})
      assert.deepEqual(stats.problems,[],path+' '+stats.problems)
      assert.equal(stats.lang,lang)
      assert.equal(stats.dir,['ar','ur'].includes(lang)?'rtl':'ltr')
    }
    async function download(id,filename){
      const [file]=await Promise.all([p.waitForEvent('download'),click(id)])
      assert.equal(file.suggestedFilename(),filename)
      return readFile(await file.path())
    }
    async function verifyPhoto(words){
      const png=await download('photo','over-my-street.png')
      const width=png.readUInt32BE(16),height=png.readUInt32BE(20)
      assert(width>=800&&height>=480)
      const restored=await p.evaluate(async data=>{
        const image=new Image()
        image.src='data:image/png;base64,'+data
        await image.decode()
        return {size:[image.width,image.height],words:window.painted.slice(-2)}
      },png.toString('base64'))
      assert.deepEqual(restored.size,[width,height])
      assert.deepEqual(restored.words,[words.title,await p.locator('#goal').textContent()])
    }

    for(const lang of languages){
      const query='?look='+(modern?'new-kept':'classic')+'&lang='+lang
      const canonical=new URL(host)
      if(modern)canonical.searchParams.set('look','new')
      if(lang!=='en')canonical.searchParams.set('lang',lang)
      const {words}=await loadPack(lang)
      const head=await ctx.request.get(host+query)
      assert.equal(head.status(),200)
      const source=await head.text()
      assert(source.includes('lang="'+lang+'"'))
      assert.equal((source.match(/hreflang=/g)||[]).length,21)
      assert(source.includes(lang==='en'?'/share.png':'/social/'+lang+'.jpg'))
      assert(source.includes(words.start),lang+' static start')
      const readText=selector=>p.locator(selector).textContent()
      for(const [width,height] of [[320,568],[390,844],[1440,900]]){
        const detailed=width===390&&journeys.has(lang)
        await p.setViewportSize({width,height})
        await p.goto(host+query)
        await wait(lang)
        await p.locator('#sky[data-mode="ready"]').waitFor()
        assert.equal(await p.title(),words.title)
        assert.equal(await p.locator('[data-language] option').count(),20)
        assert.equal(await p.locator('html').getAttribute('data-look')==='new',modern)
        assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),canonical.href)
        assert.equal(await p.locator('meta[name=description]').getAttribute('content'),words.description)
        assert.equal(await p.locator('#left').getAttribute('aria-label'),words.left)
        assert.equal(await readText('#launch span'),words.start)
        assert.equal(await readText('#level option[value=normal]'),words.normal)
        assert.deepEqual(await p.locator('a[data-text=creditOSM]').allTextContents(),[words.creditOSM,words.creditOSM])
        await picture(lang,'start')
        if(width===390){
          const gap=await p.evaluate(townLabelGap)
          assert(gap>=2,look+' '+lang+' town label gap at 200%: '+gap)
        }
        for(const [button,id] of [['help','guide'],['privacy','data'],['change','places']]){
          await click(button)
          if(id==='places'){
            await p.locator('#query').press('Enter')
            assert.equal(await readText('#status'),words.empty)
          }
          await picture(lang,id)
          if(id==='data'&&width===390&&['ru','uk'].includes(lang)){
            for(const extra of [389,393,412,430,480,821]){
              await p.setViewportSize({width:extra,height})
              await picture(lang,id)
            }
            await p.setViewportSize({width,height})
          }
          await dismiss()
        }
        if(await p.locator('#sound').getAttribute('aria-pressed')==='true')await click('sound')
        await p.locator('#level').selectOption('hard')
        await click('launch')
        await p.evaluate(()=>window.fly(6))
        await click('call')
        await p.evaluate(()=>window.fly(2))
        assert.equal(await mode(),'running')
        assert(await p.evaluate(()=>document.querySelector('#left').getBoundingClientRect().x<document.querySelector('#right').getBoundingClientRect().x))
        await picture(lang,'flight')
        if(detailed){
          const range=await readText('#range')
          await change('en')
          const before=await state()
          assert.equal(before.mode,'paused')
          assert(before.flight.elapsed>0)
          assert.equal(before.level,'hard')
          await p.waitForFunction(async lang=>!!await caches.match('/locales/'+lang+'.json',{ignoreVary:true}),lang)
          await ctx.setOffline(true)
          await change(lang)
          await p.reload()
          await wait(lang)
          await ctx.setOffline(false)
          assert.equal(await readText('#range'),range)
          assert.deepEqual(await state(),before)
          assert.equal(await p.locator('html').getAttribute('data-look')==='new',modern)
        }else await click('pause')
        assert.equal(await readText('#outcome'),words.paused)
        await picture(lang,'paused')
        if(width===320){
          const fits=await p.locator('#outcome').evaluate(el=>{
            el.style.fontSize=parseFloat(getComputedStyle(el).fontSize)*2+'px'
            const visible=el.scrollWidth<=el.clientWidth+2&&document.documentElement.scrollWidth<=innerWidth
            el.style.removeProperty('font-size')
            return visible
          })
          assert(fits,look+' '+lang+' pause heading at 200%')
        }
        const paused=await state()
        await click('share')
        const url=new URL(await p.locator('#link').inputValue())
        assert.equal(url.search,modern?'?look=new':'')
        assert.match(url.hash,/^#street=sample\/hard\//)
        await picture(lang,'send')
        await dismiss()
        await click('file')
        await picture(lang,'backup')
        const bytes=await download('saveFlight','over-my-street.json')
        const saved=JSON.parse(bytes.toString('utf8'))
        assert.deepEqual(saved.record,paused)
        await dismiss()
        await click('reset')
        assert.equal(await mode(),'ready')
        await click('file')
        const restore=buffer=>p.locator('#loadFlight').setInputFiles({name:'flight.json',mimeType:'application/json',buffer})
        if(lang==='uk'&&width===390){
          // Pad a real save with legal JSON whitespace to isolate the size limit.
          const padded=Buffer.alloc(100000,32)
          bytes.copy(padded)
          await restore(padded)
          assert.equal(await readText('#backupStatus'),words.fileError)
          await restore(padded.subarray(0,99999))
        }else await restore(bytes)
        await p.locator('#receive').waitFor()
        await picture(lang,'receive')
        await click('accept')
        await closed()
        assert.deepEqual(await state(),paused)
        await click('launch')
        await p.evaluate(()=>window.fly(240))
        assert.equal(await mode(),'home')
        assert.equal(await readText('#outcome'),words.home)
        assert.equal(await readText('#launch span'),words.restart)
        assert(await readText('#best'))
        await picture(lang,'home')
        if(detailed)await verifyPhoto(words)
        await p.evaluate(()=>{
          sessionStorage.removeItem('street:flight')
          localStorage.removeItem('street:best:hard:sample')
        })
      }
      await p.setViewportSize({width:390,height:844})
      await p.goto(host+'trial.html'+query)
      await wait(lang)
      assert.equal(await readText('header'),words.trialCopy)
      await click('launch')
      await p.evaluate(()=>window.fly(3))
      assert(await readText('output'))
      await picture(lang,'trial')
      const missing=await p.goto(host+'missing'+query)
      assert.equal(missing.status(),404)
      await wait(lang)
      assert.equal(await p.title(),words.missing)
      assert.equal(await readText('#missing a'),words.back)
      await picture(lang,'404')
      assert.deepEqual(errors,[])
      console.log(look,lang,'three widths, dialogs, flight, reopened save, landing, trial and 404 passed')
    }
  }finally{await ctx.close()}
}
