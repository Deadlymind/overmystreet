// One deliberate question at a time. Resolve the deployment switch on each uncached press.
const keyPrefix='street:'
export function save(key,value,store='localStorage'){
  try{
    if(value===null)window[store].removeItem(keyPrefix+key)
    else window[store].setItem(keyPrefix+key,JSON.stringify(value))
  }catch{}
}
export function read(key,store='localStorage'){
  try{return JSON.parse(window[store].getItem(keyPrefix+key))}catch{return null}
}

const valid=place=>Number.isFinite(place.lat)&&Math.abs(place.lat)<=80&&Number.isFinite(place.lon)&&Math.abs(place.lon)<=180

async function query(words){
  const key='q:'+words.toLowerCase()
  const saved=read(key)
  if(saved)return saved
  const config=await fetch('/services.json',{cache:'no-store',signal:AbortSignal.timeout(5000)})
  if(!config.ok)throw Error('service')
  const {search}=await config.json()
  if(!search)throw Error('disabled')
  const wait=+read('asked')+1150-Date.now()
  if(wait>0)await new Promise(done=>setTimeout(done,Math.min(1150,wait)))
  save('asked',Date.now())
  const url=new URL(search)
  url.search=new URLSearchParams({q:words,format:'jsonv2',limit:5})
  const response=await fetch(url,{
    headers:{accept:'application/json'},
    signal:AbortSignal.timeout(12000),
    referrerPolicy:'strict-origin-when-cross-origin'
  })
  if(!response.ok)throw Error('service')
  const list=(await response.json()).map(({lat,lon,display_name})=>({
    lat:+lat,lon:+lon,title:String(display_name)
  })).filter(valid)
  save(key,list)
  return list
}

export async function search(value){
  const words=value.trim().replace(/\s+/g,' ')
  if(!words)throw Error('empty')
  const pair=words.match(/^(-?\d+(?:\.\d+)?)[,; ]\s*(-?\d+(?:\.\d+)?)$/)
  if(pair){
    const place={lat:+pair[1],lon:+pair[2],title:words}
    if(!valid(place))throw Error('range')
    return [place]
  }
  return navigator.locks ? navigator.locks.request('street-query',()=>query(words)) : query(words)
}

export async function forget(){
  try{
    for(const name of Object.keys(localStorage))if(name.startsWith(keyPrefix)&&name!=='street:asked')localStorage.removeItem(name)
    await caches.delete('street-map')
  }catch{}
}
