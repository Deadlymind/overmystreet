import {dice} from './map/shape.js'
import {metresAt, ZOOM} from './map/tiles.js'
import {buildTown} from './map/town.js'

// Program-made tile. Pass through the very same clipping, height and roof selection as a downloaded map.
export function sampleTile(kind, variant = 0) {
  const size = 2 ** ZOOM
  const place = {lat: -Math.atan(Math.sinh(Math.PI/size))*180/Math.PI, lon: 180/size}
  const extent = 65536, k = extent*size/metresAt(place.lat)
  const rand = dice(0.7 + kind/19 + variant/31)
  const a = variant ? .71+kind*.13 : 0, c = Math.cos(a), s = Math.sin(a)
  const layers = {}
  function add(name, points, props = {}, type = 3) {
    const ring = []
    for (let j=0; j<points.length; j+=2) {
      const [x,z] = [points[j],points[j+1]]
      ring.push(Math.round(extent/2 + k*(c*x-s*z)),Math.round(extent/2 + k*(s*x+c*z)))
    }
    const layer = layers[name] ??= {extent,features:[]}
    layer.features.push({type,props,parts:[ring]})
  }
  const rect=(x,z,w,d)=>[x-w,z-d,x+w,z-d,x+w,z+d,x-w,z+d]
  const pitch = [35,52,51,76,42][kind]
  const extentM = 475
  const coast = kind===4
  const wave = z => kind===0 ? Math.sin(z/90)*12 : coast ? Math.sin(z/123)*8 : 0
  const shore = coast ? pitch*2 : extentM
  if (coast) add('water',rect(shore+205,0,195,500),{class:'lake'})
  add('building',rect(0,0,9,8),{render_height:kind===1?105:12})
  for(let x=-Math.floor(extentM/pitch)*pitch; x<=shore; x+=pitch) {
    const road = []
    for(let z=-extentM;z<=extentM;z+=25) road.push(x+wave(z),z)
    add('transportation',road,{class:'minor'},2)
    for(let j=-Math.ceil(extentM/pitch);j<extentM/pitch;j++) {
      const z = pitch*(j+.5)
      if (x===0) add('transportation',[-extentM,z-pitch*.5,shore,z-pitch*.5],{class:'minor'},2)
      if (x===shore || kind===3 && rand()>.31 || rand()<.045) {
        if (x!==shore) add('park',rect(x+pitch*.5,z,pitch*.36,pitch*.36))
        continue
      }
      const n=[2,1,2,2,2][kind], slot=(pitch-11)/n
      for(let u=0;u<n;u++) for(let v=0;v<n;v++) {
        if(kind!==0 && rand()<.13) continue
        let bx=x+5.5+(u+.5)*slot+wave(z), bz=z+slot*(v-(n-1)/2)
        if(Math.abs(bx)<17 && Math.abs(bz)<17) continue
        const h=[7+rand()*16,32+rand()*190,5+rand()*6,3+rand()*6,6+rand()*13][kind]
        const r=[.48,.28+rand()*.16,.29+rand()*.13,.16+rand()*.14,.3+rand()*.15][kind]
        const ring=rect(bx,bz,slot*r,slot*r*.97)
        if(kind===0) ring[0]-=rand()*2
        add('building',ring,{render_height:h})
      }
    }
  }
  return {tiles:[{tile:{left:size/2,y:size/2},layers}],place}
}

export function sampleTown(kind=2,variant=0){
  const {tiles,place}=sampleTile(kind,variant)
  return buildTown(tiles,place)
}

