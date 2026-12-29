import assert from 'node:assert/strict'
import {sampleTown} from '../src/example.js'
import {bearing,wrap,dist} from '../src/flight.js'
import {night,step,call,light} from '../src/echo.js'
import {scene,submit} from '../src/scene.js'
import {renderer} from '../src/render.js'
import {inside} from '../src/map/shape.js'

// Synthetic decoded tiles with urban density, rotated streets and heights up to 222 m.
// The test pilot has access to the same relative heading as the player's compass.
// It can only turn, vary speed and climb via normal inputs.
const kinds=['old town','high-rises','suburb','village','coast']
let peakCalls=0,peakTriangles=0,frames=0,rasterized=0,paintedCalls=0
globalThis.devicePixelRatio=1
const draw=renderer({
  clientWidth:180,clientHeight:120,
  getContext:()=>({
    save(){},restore(){},beginPath(){},closePath(){},quadraticCurveTo(){},bezierCurveTo(){},ellipse(){},
    lineTo(){},moveTo(){},rotate(){},translate(){},scale(){},
    createLinearGradient(){return {addColorStop(){}}},
    fill(){paintedCalls++},stroke(){paintedCalls++},
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData(image){
      paintedCalls++
      assert(image.data.some((x,j)=>j%4===0 && x>12),'empty software render')
      rasterized++
    }
  })
})
for(let i=0;i<10;i++){
  const kind=i%5,variant=+(i>=5)
  const town=sampleTown(kind,variant)
  assert(town.buildings.length>40 && town.roads.length)
  assert(town.houseAt(0,0)===town.home)
  if(kind===1)assert(town.buildings.some(b=>b.top>=205))
  if(kind===4)assert(town.waterAt(210,0)||town.waterAt(60,205))
  const f=night(town,i*.81), batches=scene(town)
  assert(dist(f,f.target)>350)
  const dt=1/30
  let n=0,maxAltitude=0,overflown=new Set()
  while(f.status==='flying' && n<1850) {
    const x=f.x,z=f.z
    const error=wrap(bearing(f,f.target)-f.yaw)
    // Begin with a short detour so steering back is necessary.
    const turn=n<28 ? .6 : Math.max(-1,Math.min(1,error*3))
    if(n%125===0)assert(call(f))
    step(town,f,{turn,calm:!!variant},dt)
    const displacement=Math.hypot(f.x-x,f.z-z)
    assert(displacement>=9.99*dt && displacement<=13.01*dt,'stopped or teleported')
    assert(Number.isFinite(f.y))
    maxAltitude=Math.max(maxAltitude,f.y)
    for(const b of town.grid.near(f.x,f.z)) {
      if(!inside(b.ring,f.x,f.z) || b.holes.some(h=>inside(h,f.x,f.z)))continue
      assert(f.y>=b.top,'entered a building')
      overflown.add(b.id)
    }
    let calls=1,triangles=0
    submit(batches,f,vertices=>{
      assert.equal(vertices.length%10,0)
      triangles+=vertices.length/10
      calls++
    })
    // Reserve 16 visible moths, 3 ripples and 8 bat fills/strokes even on dark frames.
    assert(calls>1 && calls+27<=200 && triangles>0 && triangles<=400000)
    peakCalls=Math.max(peakCalls,calls+27)
    peakTriangles=Math.max(peakTriangles,triangles)
    if(n%125===25){
      paintedCalls=0
      const painted=draw(batches,f)
      assert.equal(painted.triangles,triangles)
      assert.equal(painted.calls,calls-1+paintedCalls)
      assert(painted.calls<=calls+27)
    }
    n++
    frames++
  }
  assert.equal(f.status,'home')
  assert(f.elapsed<60 && inside(town.home.ring,f.x,f.z),'wrong roof or too late')
  assert.equal(town.houseAt(f.x,f.z),town.home)
  console.log(kinds[kind],variant+1,town.buildings.length,'buildings, over',overflown.size,'roofs, max altitude',Math.round(maxAltitude),'m. Home in',f.elapsed.toFixed(1),'s')
}
const echo={calls:[{x:0,y:10,z:0,t:0}],elapsed:.5}
assert.equal(light(echo,62,10,0),0)
echo.elapsed=1.05
assert(light(echo,62,10,0)>0)
echo.elapsed=3.1
assert.equal(light(echo,62,10,0),0)
console.log({towns:10,frames,rasterized,peakCalls,peakTriangles})
