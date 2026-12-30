import {inside, distanceTo} from './map/shape.js'
import {onRoof} from './map/town.js'

export const clamp = (v, min, max) => Math.max(min, Math.min(v,max))
export const wrap = a=> Math.atan2(Math.sin(a), Math.cos(a))
export const dist = (p,q)=>Math.hypot(q.x-p.x,q.z-p.z)
export const bearing = (p,q)=>Math.atan2(q.x-p.x,p.z-q.z)
const above = (b,x,z)=>inside(b.ring,x,z) && !b.holes.some(h=>inside(h,x,z))

// Distance to a roof changes by at most the distance flown. Bound the slope of
// the clearance surface in every direction, including when turning suddenly.
// Tall buildings need more lead distance. Low buildings stay close enough to see.
function clearance(town,f) {
  const slope=1.45
  let floor=9
  for(const b of town.grid.near(f.x,f.z,town.lookAhead)){
    if(b.top+3<=floor)continue
    const distance=above(b,f.x,f.z)?0:distanceTo(b.ring,f.x,f.z)
    floor=Math.max(floor,b.top+3-slope*Math.max(0,distance-4))
  }
  return {minimum:floor,desired:Math.max(11,floor+2)+f.lift}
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
  const rise=(desired-f.y)*(1-Math.exp(-dt*(desired>f.y?5:1.8)))
  f.y=Math.max(minimum, f.y+clamp(rise,-17*dt,25*dt))
  f.elapsed+=dt
  if(!f.trial && above(town.home,f.x,f.z))f.status='home'
  else if(f.elapsed>=(f.duration??60))f.status='dawn'
  else if(!f.trial && dist(f,f.target)>520)f.status='lost'
}
