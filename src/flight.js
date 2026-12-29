import {inside, distanceTo} from './map/shape.js'
import {onRoof} from './map/town.js'

export const clamp = (v, min, max) => Math.max(min, Math.min(v,max))
export const wrap = a=> Math.atan2(Math.sin(a), Math.cos(a))
export const dist = (p,q)=>Math.hypot(q.x-p.x,q.z-p.z)
export const bearing = (p,q)=>Math.atan2(q.x-p.x,p.z-q.z)
const above = (b,x,z)=>inside(b.ring,x,z) && !b.holes.some(h=>inside(h,x,z))

// Automatic lift gives an unobstructed path even through a wall of towers.
// The near-field bound is hard. Farther out, blend in the approaching height.
function clearance(town,f) {
  const dx=Math.sin(f.yaw), dz=-Math.cos(f.yaw)
  let minimum=9, desired=11+f.lift
  for (const b of town.grid.near(f.x,f.z,40)) {
    if (b.top+5<=minimum) continue
    const d=above(b,f.x,f.z)?0:distanceTo(b.ring,f.x,f.z)
    if(d<4) minimum=Math.max(minimum,b.top+3)
    if(d>37) continue
    const forward=(b.x-f.x)*dx+(b.z-f.z)*dz
    const side=Math.abs((b.z-f.z)*dx-(b.x-f.x)*dz)
    if(d<6 || forward>0 && side<6+Math.sqrt(b.area)*.65) {
      desired=Math.max(desired,(b.top+5+f.lift)*clamp((37-d)/24,0,1))
    }
  }
  return {minimum,desired}
}

export function start(town,angle=0,trial=false){
  const target=onRoof(town.home)
  const f={
    x:target.x+360*Math.sin(angle), z:target.z+360*Math.cos(angle),
    yaw:-angle+.45, y:12, bank:0, lift:0, speed:13, elapsed:0, 
    status:'flying', target, trial
  }
  const {minimum,desired}=clearance(town,f)
  f.y=Math.max(minimum,desired)
  return f
}

export function advance(town,f,input,dt){
  if(f.status!=='flying')return
  const steering=clamp(input.turn||0,-1,1)
  const steerRate=input.calm?1.01:1.58
  f.bank+=(steering-f.bank)*(1-Math.exp(-dt*8))
  f.yaw=wrap(f.yaw+steerRate*f.bank*dt)
  f.lift=clamp(f.lift+(input.lift||0)*dt*13,-4,31)
  const goal=input.brake ? 5 : input.fast ? 21 : input.calm ? 10 : 13
  f.speed+=(goal-f.speed)*(1-Math.exp(-dt*4))
  f.x+=Math.sin(f.yaw)*f.speed*dt
  f.z-=Math.cos(f.yaw)*f.speed*dt
  const {minimum,desired}=clearance(town,f)
  f.y=Math.max(minimum, f.y+(desired-f.y)*(1-Math.exp(-dt*(desired>f.y?5:1.8))))
  f.elapsed+=dt
  if(!f.trial && above(town.home,f.x,f.z))f.status='home'
  else if(f.elapsed>=60)f.status='dawn'
  else if(!f.trial && dist(f,f.target)>520)f.status='lost'
}
