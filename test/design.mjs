import assert from 'node:assert/strict';
import {chromium,firefox,webkit} from 'playwright';


const home='https://overmystreet.deadlymind.com/';
const other='https://another-app.deadlymind.com/';
for(const engine of [chromium,firefox,webkit]){
  // The short-lived Caddy container issues a local certificate on the runner.
  const browser=await engine.launch(engine===chromium?{args:['--host-resolver-rules=MAP *.deadlymind.com 127.0.0.1:443','--ignore-certificate-errors']}:{});
  try {
    for(const [width,height] of [[390,844],[1440,900]]) {
      const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height},hasTouch:width===390});
      try {
        const page=await ctx.newPage();
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        // A failed worker installation may leave an empty cache and no registration.
        // Listen on the context to include the worker's own shell requests.
        ctx.on('requestfailed',r=>console.log(engine.name(),r.url(),r.failure()?.errorText));
        if(engine===chromium)ctx.on('response',response=>{
          if(response.status()>=400&&response.url()!==home+'missing?look=new'&&response.request().serviceWorker())console.log('Worker HTTP error',response.status(),response.url());
        });
        page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,250));});
        await page.addInitScript(()=>{
          const original=navigator.serviceWorker.register.bind(navigator.serviceWorker);
          navigator.serviceWorker.register=(...args)=>original(...args).then(registration=>{
            const worker=registration.installing;
            worker?.addEventListener('statechange',()=>{
              if(worker.state==='redundant')console.error('Worker became redundant during setup',worker.scriptURL);
            });
            return registration;
          }).catch(error=>{console.error(String(error));throw error;});
        });
        page.on('request',r=>{if(r.url().startsWith('https:')&&![home,other].some(s=>r.url().startsWith(s)))errors.push(r.url());});
        await page.clock.setFixedTime(new Date('2026-12-29T22:12:14Z'));
        page.setDefaultTimeout(18000);
        async function ready(mode){
          await page.waitForFunction(mode=>(document.documentElement.dataset.look||'classic')===mode && !!document.querySelector('#sky[data-mode]') && !!navigator.serviceWorker.controller,mode);
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        }
        await page.goto(home);
        await ready('classic');
        if(width===390){
          const sibling=await ctx.newPage();
          await sibling.goto(home);
          await sibling.locator('#sky[data-mode]').waitFor();
          await sibling.evaluate(()=>localStorage.setItem('street:best:normal:sample','30.68'));
          await page.bringToFront();
          await page.waitForFunction(()=>document.querySelector('#best').textContent.includes('30.68'));
          await sibling.bringToFront();
          await sibling.locator('#privacy').click();
          await sibling.locator('#clear').click();
          await page.bringToFront();
          await page.waitForFunction(()=>!document.querySelector('#best').textContent);
          assert.equal(await page.evaluate(()=>localStorage.getItem('street:best:normal:sample')),null);
          await sibling.close();
        }
        await page.locator('#sound').click()
        await page.locator('#level').selectOption('easy')
        await page.locator('#launch').click()
        await page.keyboard.press('p')
        const state=()=>page.evaluate(()=>sessionStorage.getItem('street:flight'))
        const original=await state()
        assert.equal(JSON.parse(original).mode,'paused')
        const check=async()=>assert.equal(await state(),original)
        const switchTo=async mode=>{
          await page.locator('[data-switch]').click();
          await ready(mode);
          await check();
        };
        await switchTo('new');
        const chosen=(await ctx.cookies(other)).find(c=>c.name==='loadout-look');
        assert.equal(chosen.value,'new');
        assert(chosen.expires>Date.now()/1000+360*86400);
        assert.equal((await page.request.get(other)).status(),200);
        assert.match(await (await page.request.get(other)).text(),/data-look="new"/);
        const theme=()=>page.locator('html').getAttribute('data-theme');
        const before=await theme();
        await page.locator('[data-theme-toggle]').click();
        assert.notEqual(await theme(),before);
        await page.locator('#share').click()
        const link=await page.locator('#link').inputValue()
        const hash=new URL(link).hash
        assert.equal(link,home+'?look=new'+hash)
        assert.match(hash,/^#street=sample\/easy\//)
        await page.keyboard.press('Escape')
        await page.waitForFunction(()=>!history.state?.dialog)
        const picture=page.waitForEvent('download')
        await page.locator('#photo').click()
        assert.equal((await picture).suggestedFilename(),'over-my-street.png')
        const caches=await page.evaluate(async()=>{
          const pages=await Promise.all(['/','/?look=new'].map(async path=>(await window.caches.match(path)).text()));
          return pages.map(page=>page.includes('data-look="new"'));
        });
        assert.deepEqual(caches,[false,true]);
        await ctx.setOffline(true);
        await page.reload();await ready('new');await check();
        await switchTo('classic');await switchTo('new');
        await ctx.setOffline(false);
        await switchTo('classic');
        assert(!(await ctx.cookies(other)).some(c=>c.name==='loadout-look'));
        await page.goto(link);await ready('new');await check();
        await page.locator('#accept').click()
        await page.waitForFunction(()=>document.querySelector('#sky').dataset.mode==='ready')
        assert.equal(await page.locator('#level').inputValue(),'easy')
        assert(!(await ctx.cookies(other)).some(c=>c.name==='loadout-look'));
        const missing=await page.goto(home+'missing?look=new');
        assert.equal(missing.status(),404);
        assert.equal(await page.locator('html').getAttribute('data-look'),'new');
        assert.deepEqual(errors,[]);
        console.log(engine.name(),width,'classic, flight, theme, link, picture, cookie, offline, switch, 404 passed');
      } catch (error) {
        console.log(engine.name(),width,await ctx.pages()[0]?.evaluate(async()=>({
          url:location.href,body:document.body.innerText.slice(0,260),cookie:document.cookie,
          sw:(await navigator.serviceWorker.getRegistrations()).map(r=>r.active?.state||r.installing?.state),keys:await caches.keys()
        })).catch(()=>null));
        throw error;
      } finally {await ctx.close();}
    }
  } finally {await browser.close();}
}
