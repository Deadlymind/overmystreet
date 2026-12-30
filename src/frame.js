// This import will also be used by the second design.
export function shareURL(hash) {
  const url=new URL('/',location.origin)
  if(document.documentElement.dataset.look==='new')url.searchParams.set('look','new')
  url.hash=hash
  return url.href
}

export function mountFrame(words,{pending}){
  try{
    if(!('serviceWorker' in navigator))return
    const worker=navigator.serviceWorker
    const tell=()=>worker.controller?.postMessage({type:'page',look:'classic',lang:document.documentElement.lang})
    let controlled=!!worker.controller
    worker.addEventListener('controllerchange',()=>{
      if(controlled&&!pending())location.reload()
      else{controlled=true;tell()}
    })
    worker.register('/sw.js',{updateViaCache:'none'}).then(()=>worker.ready).then(tell).catch(()=>{})
  }catch{}
}
