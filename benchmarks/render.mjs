// Measure the isolated renderer against a real, paused day-30 model snapshot.
// Run from the repository root. This does not start or modify the main app.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { cpus,release,platform } from 'node:os'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const temp=resolve('.local/tmp')
await mkdir(temp,{recursive:true})
process.env.TEMP=process.env.TMP=process.env.TMPDIR=temp
process.env.PLAYWRIGHT_BROWSERS_PATH ??=resolve('.local/browsers')
const viewport={width:1920,height:1080}
const server=await createServer({
  configFile:false, cacheDir:'.local/render-cache', publicDir:false,
  server:{host:'127.0.0.1',port:5497,watch:null,hmr:false,
    fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.local/**']}}
})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chromium',headless:true})
  const page=await browser.newPage({viewport,deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const url=server.resolvedUrls.local[0]+'render-benchmark.html'
  await page.route(url,route=>route.fulfill({
    contentType:'text/html',
    body:'<!doctype html><link rel="icon" href="data:,"><body style="margin:0;height:100vh">'
  }))
  await page.goto(url)
  const report=await page.evaluate(async()=>{
    const {createCity}=await import('/src/city/index.ts')
    const {createWorld,step}=await import('/src/sim/index.ts')
    const config={name:'Port Aurora',seed:2049,population:5000,preset:'delta'}
    const world=createWorld(config)
    step(world,30)
    const samples=[]
    const quality='High'
    const begin=performance.now()
    const city=createCity(document.body,{
      onSelect(){},onProject(){},
      onStats({fps,calls,renderer}){
        samples.push({fps,calls,renderer,elapsedMs:Math.round(performance.now()-begin)})
      }
    })
    city.update({buildings:world.buildings,seed:config.seed,layer:'city',selected:null,
      motion:true,quality,night:false})
    const gl=document.querySelector('canvas').getContext('webgl2')
    if(!gl)throw Error('WebGL 2 is required for this benchmark')
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    const adapter=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'Unavailable'
    const wait=async count=>{
      const limit=performance.now()+15000
      while(samples.length<count){
        if(performance.now()>limit)throw Error('Frame sampling timed out')
        await new Promise(resolve=>setTimeout(resolve,25))
      }
    }
    await wait(7)
    city.camera('orbit')
    await wait(13)
    city.dispose()
    return {
      config,day:world.day,quality,adapter,
      firstSubmission:samples[0], stationary:samples.slice(2,7),orbit:samples.slice(8,13)
    }
  })
  if(errors.length)throw Error(errors.join('\n'))
  const result={os:platform()+' '+release(),cpu:cpus()[0].model,chromium:browser.version(),viewport,...report}
  const json=JSON.stringify(result,null,2)+'\n'
  process.stdout.write(json)
  if(process.argv.includes('--save'))await writeFile(resolve('benchmarks/render-windows.json'),json)
} finally {
  await browser?.close()
  await server.close()
}
