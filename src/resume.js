import {valid} from './map/search.js'
import {durations} from './journey.js'

const finite=(object,...keys)=>keys.every(k=>Number.isFinite(object?.[k]))
const sanePoint=p=>finite(p,'x','y','z')&&Math.abs(p.x)<1600&&Math.abs(p.z)<1600&&p.y>0&&p.y<1150

export function usable(record){
  const f=record?.flight
  const level=record?.level??'normal', mode=record?.mode??'paused'
  return !!record&&(record.place===null||valid(record.place))&&Object.hasOwn(durations,level)&&
    ['paused','ready','home','lost','dawn'].includes(mode)&&
    f?.status===(['paused','ready'].includes(mode)?'flying':mode)&&!f.trial&&sanePoint(f)&&finite(f.target,'x','z')&&
    finite(f,'bank','yaw','elapsed','speed','lift','energy','caught')&&
    f.elapsed>=0&&f.elapsed<=durations[level]+.04&&f.energy>=0&&f.energy<=100&&
    f.speed>=0&&f.speed<=21&&Math.abs(f.bank)<=1&&f.lift>=-4&&f.lift<=31&&
    Array.isArray(f.calls)&&f.calls.length<=12&&f.calls.every(p=>sanePoint(p)&&finite(p,'t')&&p.t<=f.elapsed)&&
    Array.isArray(f.moths)&&f.moths.length===173&&f.moths.every(p=>sanePoint(p)&&finite(p,'seed'))&&
    f.caught===f.moths.filter(m=>m.eaten).length
}

