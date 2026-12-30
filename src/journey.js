import {valid} from './map/search.js'

export const durations={easy:90,normal:60,hard:40}
export const placeKey=place=>place?[place.lat,place.lon].join(','):'sample'
export const bestKey=(place,level)=>'best:'+level+':'+placeKey(place)

// A short check for mistyped or truncated links. The location is deliberately
// readable. No query, address, flight record or personal best travels with it.
function check(text){
  let sum=1
  for(const ch of text)sum=(sum*31+ch.charCodeAt(0))%65521
  return sum.toString(36)
}
export function streetHash(place,level){
  const text=placeKey(place)+'/'+level
  return '#street='+text+'/'+check(text)
}
export function decodeStreet(hash){
  if(!hash.startsWith('#street=')||hash.length>120)return
  const [id,level]=hash.slice(8).split('/')
  if(!Object.hasOwn(durations,level))return
  const [lat,lon]=id.split(',').map(Number)
  const place=id==='sample'?null:{lat,lon,title:id}
  if(place&&!valid(place)||streetHash(place,level)!==hash)return
  return {place,level}
}

export function controller(){
  let pad
  try{pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard')}catch{}
  if(!pad)return {}
  const stick=i=>Math.abs(pad.axes[i])>.16?pad.axes[i]:0
  const down=i=>!!pad.buttons[i]?.pressed
  return {turn:(down(15)-down(14))||stick(0),lift:(down(12)-down(13))||-stick(1),
    echo:down(0),fast:down(1),pause:down(9)}
}
