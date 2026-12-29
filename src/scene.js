import earcut from '../vendor/earcut.js'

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

function house(batch,building){
  const {ring,holes,top,base,home}=building
  const rings=[ring,...holes], indices=[], xy=[]
  for(const part of rings){
    if(part!==ring)indices.push(xy.length/2)
    for(let i=0;i<part.length;i+=2) {
      const j=(i+2)%part.length
      const [x,z,X,Z]=[part[i],part[i+1],part[j],part[j+1]]
      xy.push(x,z)
      quad(batch,[x,base,z],[X,base,Z],[X,top,Z],[x,top,z],home?0xe0e0e0:Math.abs(X-x)>Math.abs(Z-z)?0x636363:0x414141)
    }
  }
  const tin=earcut(xy,indices)
  const v=i=>[xy[tin[i]*2],top,xy[tin[i]*2+1]]
  for(let i=0;i<tin.length;i+=3)tri(batch,v(i),v(i+1),v(i+2),home?0xffffff:0x989898)
}

export function scene(town) {
  const mesh=new Mesh()
  for(const b of town.buildings)house(mesh.batch(b.x,b.z),b)
  for(const {line,width} of town.roads) {
    for(let j=0;j+2<line.length;j+=2) {
      const x=line[j], z=line[j+1], dx=line[j+2]-x, dz=line[j+3]-z
      const long=Math.hypot(dx,dz), n=Math.ceil(long/24)
      const nx=dz/long*width*.5,nz=-dx/long*width*.5
      for(let i=0;i<n;i++){
        const p=x+dx*i/n,q=z+dz*i/n
        const point=(step,sign)=>[p+step*dx/n+sign*nx,0,q+step*dz/n+sign*nz]
        quad(mesh.batch(p,q),point(0,-1),point(0,1),point(1,1),point(1,-1),0x383838)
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
