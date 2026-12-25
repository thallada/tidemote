// tidemote.com itself (main's worker), a browser started again before each visit: how long until the page is given
import pw from '/home/user/tidemote/node_modules/playwright-core/index.js'; import fs from 'fs'; import os from 'os';
const url=process.argv[2], dir=fs.mkdtempSync(os.tmpdir()+'/lc-');
const open=(off)=>pw.chromium.launchPersistentContext(dir,{headless:true,executablePath:'/opt/pw-browsers/chromium',proxy:{server:process.env.HTTPS_PROXY},args:off?['--disable-features=ServiceWorkerAutoPreload']:[]});
let x=await open(); let p=await x.newPage(); await p.route('**/manifest.webmanifest',r=>r.fulfill({status:200,contentType:'text/html',body:'<p>x'})); await p.goto(url+'manifest.webmanifest'); await p.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;}); await p.waitForTimeout(2500); await x.close();
for(const off of [false,true,false,true,false,true]){ x=await open(off); p=await x.newPage(); const t=Date.now(); const r=await p.goto(url,{waitUntil:'commit',timeout:30000}); console.log(off?'preload off':'as shipped','page given after',Date.now()-t,'ms fromSW',r.fromServiceWorker()); await x.close(); }
