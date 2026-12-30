// One deliberate question at a time. Resolve the deployment switch on each uncached press.
const keyPrefix='street:'
export function save(key,value,store='localStorage'){
  try{
    if(value===null)window[store].removeItem(keyPrefix+key)
    else window[store].setItem(keyPrefix+key,JSON.stringify(value))
    return true
  }catch{return false}
}
export function read(key,store='localStorage'){
  try{return JSON.parse(window[store].getItem(keyPrefix+key))}catch{return null}
}

export const valid=place=>!!place&&typeof place.title==='string'&&!!place.title.trim()&&place.title.length<=1024&&Number.isFinite(place.lat)&&Math.abs(place.lat)<=80&&Number.isFinite(place.lon)&&Math.abs(place.lon)<=180

async function query(words,signal){
  const key='q:'+words.toLowerCase()
  const saved=read(key)
  signal.throwIfAborted()
  if(Array.isArray(saved)&&saved.every(valid))return saved
  const config=await fetch('/services.json',{cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(5000)])})
  if(!config.ok)throw Error('service')
  const {search}=await config.json()
  if(!search)throw Error('disabled')
  const wait=+read('asked')+1150-Date.now()
  if(wait>0)await new Promise(done=>setTimeout(done,Math.min(1150,wait)))
  signal.throwIfAborted()
  save('asked',Date.now())
  const url=new URL(search)
  url.search=new URLSearchParams({q:words,format:'jsonv2',limit:5})
  const response=await fetch(url,{
    headers:{accept:'application/json'},
    signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),
    referrerPolicy:'strict-origin-when-cross-origin'
  })
  if(!response.ok)throw Error('service')
  const data=await response.json()
  signal.throwIfAborted()
  const list=data.slice(0,5).map(({lat,lon,display_name})=>({
    lat:/^-?\d+(?:\.\d+)?$/.test(lat)?+lat:NaN,
    lon:/^-?\d+(?:\.\d+)?$/.test(lon)?+lon:NaN,
    title:display_name
  }))
  if(!list.every(valid))throw Error('service')
  save(key,list)
  return list
}

export async function search(value,signal=new AbortController().signal){
  const words=value.trim().replace(/\s+/g,' ')
  if(!words)throw Error('empty')
  const pair=words.match(/^(-?\d+(?:\.\d+)?)[,; ]\s*(-?\d+(?:\.\d+)?)$/)
  if(pair){
    const place={lat:+pair[1],lon:+pair[2],title:words}
    if(!valid(place))throw Error('range')
    return [place]
  }
  return navigator.locks ? navigator.locks.request('street-query',()=>query(words,signal)) : query(words,signal)
}

// For a single undo, hold the deleted items in this page's memory only.
// A reload or leaving the page releases them. Never store a second copy.
export async function forget(){
  const saved=[],tiles=[]
  let ok=true
  try{
    for(const name of Object.keys(localStorage)){
      if(!/^street:(q:|best:)/.test(name))continue
      saved.push([name,localStorage.getItem(name)])
      localStorage.removeItem(name)
    }
  }catch{ok=false}
  try{
    if(await caches.has('street-map')){
      const cache=await caches.open('street-map')
      for(const key of await cache.keys()){
        const item=await cache.match(key)
        if(item)tiles.push([key,item])
      }
      await caches.delete('street-map')
    }
  }catch{ok=false}
  return {ok,async undo(){
    try{
      for(const [key,value] of saved)if(localStorage.getItem(key)===null)localStorage.setItem(key,value)
      if(tiles.length){
        const cache=await caches.open('street-map')
        for(const [key,item] of tiles)await cache.put(key,item)
      }
      return true
    }catch{return false}
  }}
}
