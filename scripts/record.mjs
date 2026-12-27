// Capture the actual one-click tour without changing the app clock.
import {chromium} from 'playwright'
import {mkdir,copyFile,stat} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const url='http://127.0.0.1:4173/'
const dir=resolve('.local/tour')
await mkdir(dir,{recursive:true})
await mkdir('releases',{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const size={width:1536,height:864}
const errors=[]
try{
 const ctx=await browser.newContext({viewport:size,recordVideo:{dir,size}})
 const p=await ctx.newPage()
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',x=>{if(x.type()==='error')errors.push(x.text())})
 await p.goto(url)
 const btn=p.getByRole('button',{name:'Start showcase'})
 await btn.waitFor()
 await p.waitForTimeout(700)
 await btn.click()
 await p.mouse.move(0,0)
 const start=Date.now()
 for(let i=1;i<10;i++){
  await p.locator('.guide small').filter({hasText:'0'+i}).waitFor({timeout:17000})
  await p.waitForTimeout(2800)
  console.log('Stage '+i,await p.locator('.guide').innerText())
  await p.screenshot({path:dir+'/stage'+i+'.jpg',quality:90})
  if(i===4)assert.equal(await p.locator('dialog h2').innerText(),'Experiment Lab')
  if(i===5)assert.match(await p.locator('.chart').innerText(),/4.96%/)
  if(i===6)assert.match(await p.locator('.cards').first().innerText(),/Noor Keller/)
  if(i===7)assert.match(await p.locator('.graph').innerText(),/Atlas Works/)
  if(i===8)assert.equal(await p.locator('dialog h2').innerText(),'Research report')
 }
 await p.locator('.guide').waitFor({state:'detached',timeout:11000})
 await p.waitForTimeout(1200)
 const sec=(Date.now()-start)/1000
 assert(sec>=70&&sec<120)
 assert.deepEqual(errors,[])
 const video=p.video()
 await ctx.close()
 const src=await video.path()
 const dest=resolve('releases/JANUS-showcase.webm')
 await copyFile(src,dest)
 const check=await browser.newPage()
 await check.goto('file:///'+dest.replaceAll('\\','/'))
 await check.waitForFunction(()=>document.querySelector('video')?.readyState>=2)
 const playback=await check.evaluate(async()=>{
  const v=document.querySelector('video')
  v.muted=true;await v.play()
  await new Promise(r=>setTimeout(r,1100))
  return {position:v.currentTime,width:v.videoWidth,height:v.videoHeight,duration:v.duration}
 })
 assert(playback.position>0&&playback.width===size.width)
 console.log({sec,bytes:(await stat(dest)).size,playback})
}finally{await browser.close()}
