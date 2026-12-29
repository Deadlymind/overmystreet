import earcut from '../vendor/earcut.js'
import {dice} from './map/shape.js'

const CELL=64
export class Mesh {
  constructor(){this.cells=new Map()}
  batch(x,z){
    const a=Math.floor(x/CELL), b=Math.floor(z/CELL), id=a*8192+b
    if(!this.cells.has(id))this.cells.set(id,{x:(a+.5)*CELL,z:(b+.5)*CELL,vertices:[]})
    return this.cells.get(id).vertices
  }
  finish(){
    const batches=[...this.cells.values()]
    for(const b of batches)b.vertices=new Float32Array(b.vertices)
    return batches
  }
}

export function tri(batch,a,b,c,color){batch.push(...a,...b,...c,color)}
export function quad(batch,a,b,c,d,color){
  tri(batch,a,b,c,color)
  tri(batch,a,c,d,color)
}

function house(batch,building,trial){
  const {ring,holes,top,base,home}=building
  const pitched=!trial && building.roof!=='flat' && building.box.area<1.1*building.area
  const cap=pitched?building.eaves:top
  const rings=[ring,...holes], indices=[], xy=[]
  for(const part of rings){
    if(part!==ring)indices.push(xy.length/2)
    for(let i=0;i<part.length;i+=2) {
      const j=(i+2)%part.length
      const [x,z,X,Z]=[part[i],part[i+1],part[j],part[j+1]]
      xy.push(x,z)
      const wall=home?0xe0e0e0:Math.abs(X-x)>Math.abs(Z-z)?0x636363:0x414141
      quad(batch,[x,base,z],[X,base,Z],[X,cap,Z],[x,cap,z],wall)
      if(!trial){
        quad(batch,[x,cap-.14,z],[X,cap-.14,Z],[X,cap,Z],[x,cap,z],home?0xffffff:0xdddddd)
      }
    }
  }
  if(pitched){
    const {x,z,hl,hw,ux,uz}=building.box
    const pt=(a,b)=>[x+ux*a*hl-uz*b*hw,b?cap:top,z+uz*a*hl+ux*b*hw]
    for(const sign of [-1,1]){
      tri(batch,pt(sign,-1),pt(sign,1),pt(sign,0),home?0xffffff:0x636363)
      quad(batch,pt(-1,sign),pt(1,sign),pt(1,0),pt(-1,0),home?0xffffff:sign===1?0x999999:0x868686)
    }
    return
  }
  const tin=earcut(xy,indices)
  const v=i=>[xy[tin[i]*2],top,xy[tin[i]*2+1]]
  for(let i=0;i<tin.length;i+=3)tri(batch,v(i),v(i+1),v(i+2),home?0xffffff:0x989898)
}

function trees(mesh,town){
  const rand=dice(.21)
  function tree(x,z){
    if(town.houseAt(x,z)||town.pavedAt(x,z)||town.waterAt(x,z))return
    const batch=mesh.batch(x,z),h=6+rand()*5
    const p=(i,y,r)=>[x+Math.cos(i*1.0472)*r,y,z+Math.sin(i*1.0472)*r]
    for(let i=0;i<6;i++){
      const a=p(i,h*.57,1.55),b=p(i+1,h*.57,1.55)
      tri(batch,a,b,[x,h,z],0x161616+i)
      tri(batch,b,a,[x,h*.31,z],0x161616)
    }
    for(const [u,v] of [[.175,0],[0,.175]]){
      quad(batch,[x-u,0,z-v],[x+u,0,z+v],[x+u,h/2,z+v],[x-u,h/2,z-v],0x161616)
    }
  }
  for(let x=-535;x<535;x+=9)for(let z=-535;z<535;z+=9){
    const a=x+rand()*8,b=z+rand()*8
    if(rand()<.20||town.greenAt(a,b))tree(a,b)
  }
}

export function scene(town,trial=false) {
  const mesh=new Mesh()
  for(const b of town.buildings)house(mesh.batch(b.x,b.z),b,trial)
  if(!trial)trees(mesh,town)
  for(const {line,width} of town.roads) {
    for(let j=0;j+2<line.length;j+=2) {
      const x=line[j], z=line[j+1], dx=line[j+2]-x, dz=line[j+3]-z
      const long=Math.hypot(dx,dz), n=Math.ceil(long/24)
      const nx=dz/long*width*.5,nz=-dx/long*width*.5
      for(let i=0;i<n;i++){
        const p=x+dx*i/n,q=z+dz*i/n
        const point=(step,sign)=>[p+step*dx/n+sign*nx,0,q+step*dz/n+sign*nz]
        quad(mesh.batch(p,q),point(0,-1),point(0,1),point(1,1),point(1,-1),0x383838)
        if(!trial)for(const sign of [-1,1]){
          const edge=(step,r)=>{const p=point(step,sign*r);p[1]=.04;return p}
          quad(mesh.batch(p,q),edge(0,1),edge(0,.945),edge(1,.945),edge(1,1),0xdddddd)
        }
      }
    }
  }
  return mesh.finish()
}

// Same submission path for the game, flight trial and proof. Draw nearer tiles first.
export function submit(batches,f,draw){
  let triangles=0,calls=0
  const candidates=[]
  for(const batch of batches) {
    const dx=batch.x-f.x,dz=batch.z-f.z,d=Math.hypot(dx,dz)
    if(d>205 || Math.sin(f.yaw)*dx-Math.cos(f.yaw)*dz < -64)continue
    candidates.push({batch,d})
  }
  candidates.sort((a,b)=>a.d-b.d)
  for(const {batch} of candidates){
    const count=batch.vertices.length/10
    if(calls>=135 || triangles+count>350000)continue
    draw(batch.vertices)
    calls++
    triangles+=count
  }
  return {triangles,calls}
}

