import {bearing,clamp,dist,advance,start,wrap} from './flight.js'
import {dice} from './map/shape.js'

export const SPEED=62
export const DURATION=2.05
export const REACH=145
export const COST=12
// Above a tower, spread each pulse faster so there is time to see the street
// below. Both the lights on the buildings and the moths use the same front.
export const echoSpeed=p=>SPEED+clamp(p.y-40,0,120)

export function pulse(f,when=f.elapsed){
  f.calls.push({x:f.x,y:f.y,z:f.z,t:when})
}

export function call(f){
  if(f.energy<COST || f.elapsed-(f.calls.at(-1)?.t??-10)<.62)return false
  f.energy-=COST
  pulse(f)
  return true
}

export function light(f,x,y,z){
  let power=0
  for(const p of f.calls){
    const d=Math.sqrt((p.x-x)**2+(p.y-y)**2+(p.z-z)**2)
    const age=f.elapsed-p.t-d/echoSpeed(p)
    if(d>REACH||age<0||age>DURATION)continue
    power=Math.max(power,(1-age/DURATION)**.76*(1-d/195)*(age<.1?1.6:1))
  }
  return power
}

export function night(town,angle=0){
  const f=start(town,angle),random=dice(.61)
  f.calls=[]
  f.energy=100
  f.caught=0
  f.moths=[]
  // Spread moths by distance from the roost. Some drift along the shortest route.
  for(let i=0;i<170;i++){
    const a=i<26 ? (random()-.5)*.024 : (random()-.5)*2.1
    const r=i<26 ? 355-i*13 : 35+random()*395
    const x=f.target.x+r*Math.sin(a),z=f.target.z+r*Math.cos(a)
    const y=Math.max(10,town.houseAt(x,z)?.top+4||10)+random()*4
    f.moths.push({x,y,z,seed:random()*6})
  }
  for(const d of [14,24,35]){
    const a=f.yaw+random()*.57-.28
    f.moths.push({x:f.x+Math.sin(a)*d,y:f.y+random()*5,z:f.z-Math.cos(a)*d,seed:random()*6})
  }
  pulse(f,-1.04)
  return f
}

export function step(town,f,input,dt){
  let turn=input.turn
  const near=dist(f,f.target)
  const error=wrap(bearing(f,f.target)-f.yaw)
  // Gentle landing assist in the last stretch after the player has lined up.
  if(!turn && near<48 && Math.abs(error)<.28)turn=clamp(error*3,-1,1)
  advance(town,f,{...input,turn},dt)
  f.calls=f.calls.filter(p=>f.elapsed-p.t<REACH/SPEED+DURATION)
  f.energy=Math.min(100,f.energy+dt*1.6)
  for(const m of f.moths){
    if(m.eaten||Math.abs(m.x-f.x)>6||dist(m,f)>5.5||Math.abs(f.y-m.y)>8)continue
    m.eaten=true
    f.caught++
    f.energy=Math.min(100,f.energy+23)
    f.lastCatch=f.elapsed
  }
}


