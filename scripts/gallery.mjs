// Run against the built site on loopback. Capture only live app output.
import {chromium,expect} from '@playwright/test'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {performance} from 'node:perf_hooks'
const url='http://127.0.0.1:4173/'
for(const dir of ['screenshots','releases/example'])await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const errors=[],startup=[]
const page=await browser.newPage({viewport:{width:1600,height:960},deviceScaleFactor:1})
const button=name=>page.getByRole('button',{name,exact:true}).first()
const click=name=>button(name).click()
const capture=async name=>{
 await page.mouse.move(0,0)
 await page.waitForTimeout(650)
 await page.screenshot({path:join('screenshots',name+'.jpg'),quality:93})
 const overflow=await page.evaluate(()=>[...document.querySelectorAll('main,dialog,.body,.inspector')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.className))
 if(overflow.length)errors.push(name+': overflow '+overflow)
}
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
page.on('pageerror',e=>errors.push(e.message))
page.on('dialog',d=>d.accept())
await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
try{
 for(let i=0;i<3;i++){
   const t=performance.now()
   await page.goto(url)
   await page.locator('canvas').waitFor()
   await button('Meridian Spire').waitFor()
   await page.evaluate(async()=>{await document.fonts.ready;await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))})
   startup.push(Math.round(performance.now()-t))
 }
 await capture('port-aurora')
 await click('Play')
 const frames=await page.evaluate(()=>new Promise(resolve=>{
   let previous=performance.now(),n=0,worst=0
   const renderer=[]
   let sample=0
   const start=previous
   function frame(t){
     n++;worst=Math.max(worst,t-previous);previous=t
     if(t-start>=sample+1000){
      const m=document.querySelector('main').dataset
      renderer.push({fps:Number(m.fps),calls:Number(m.draws)})
      sample+=1000
    }
    if(t-start<5000)requestAnimationFrame(frame)
     else resolve({renderer,animationCallbacksPerSec:Number((1000*n/(t-start)).toFixed(2)),longestCallbackIntervalMs:Number(worst.toFixed(1)),elapsedMs:Math.round(t-start),endDay:Number(document.querySelector('main').dataset.day)})
   }
   requestAnimationFrame(frame)
 }))
 await click('Pause')
 await click('Citizens')
 await page.getByRole('searchbox').fill('4041')
 await page.locator('dialog .entry').first().click()
 await click('Follow citizen')
 await capture('citizen')
 await click('Close details')
 await click('Reset camera')
 await click('City view')
 await click('Traffic')
 await click('Top-down view')
 await page.waitForTimeout(700)
 await capture('traffic')
 await click('Traffic')
 await click('City view')
 await click('Reset camera')
 await click('Experiment Lab')
 await capture('lab')
 const t=performance.now()
 await click('Run experiment')
 await expect(page.locator('.chart')).toContainText('4.96%')
 const experimentMs=Math.round(performance.now()-t)
 await capture('multiverse')
 await page.locator('.cards').first().evaluate(e=>e.scrollIntoView({block:'center'}))
 await capture('lives')
 for(const name of ['CSV','Report','World DNA']){
  const [dl]=await Promise.all([page.waitForEvent('download'),click(name)])
  await dl.saveAs(join('releases/example',dl.suggestedFilename()))
 }
 const example=JSON.parse(await readFile('releases/example/JANUS-world.json','utf8'))
 expect(example.branches.length).toBe(3)
 expect(example.study.rows[0].metrics.revenue).toBe(612099.97)
 await click('Select Fuel shock')
 await expect(page.locator('.arm.chosen')).toContainText('Fuel shock')
 await click('Close')
 await click('Butterfly effect')
 await page.getByPlaceholder('Search the event log').fill('Atlas Works')
 await page.locator('.eventList button').last().click()
 await expect(page.locator('.graph')).toContainText('Job loss')
 await capture('butterfly')
 await click('Close')
 await click('Analytics')
 await capture('analytics')
 await click('Close')
 await page.setViewportSize({width:1366,height:768})
 await click('Toggle night')
 await capture('night')
 await click('Toggle night')
 await page.setViewportSize({width:390,height:844})
 await capture('phone')
 await click('City view')
 await click('Traffic')
 await capture('phone-traffic')
 const result={browser:browser.version(),viewport:'1600x960, DPR 1, High, full Chromium headless',startupMs:startup,frames,experimentMs,errors}
 console.log(result)
 expect(errors).toEqual([])
 await writeFile('benchmarks/browser-windows.json',JSON.stringify(result,null,2)+'\n')
}finally{await browser.close()}
