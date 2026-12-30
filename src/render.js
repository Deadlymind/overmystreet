import {submit} from './scene.js'
import {illuminate,wildlife,bat,wave} from './night.js'

// Software z-buffer also works in browsers without WebGL. Project triangle vertices into
// a single frame buffer. Interpolating inverse depth keeps intersecting surfaces correct.
export function renderer(canvas,art=null,exportSize=null){
  const ctx=canvas.getContext('2d')
  let image,pixels,depth
  const X=[0,0,0],Y=[0,0,0],D=[0,0,0]
  let budget=145000
  return (batches,f,moving=false)=>{
    const begun=performance.now()
    const maxRatio=moving ? Math.sqrt(budget/(canvas.clientWidth*canvas.clientHeight)) : 2
    const ratio=Math.min(devicePixelRatio,maxRatio,1130/Math.max(canvas.clientWidth,canvas.clientHeight))
    const w=exportSize?.width??Math.round(canvas.clientWidth*ratio),h=exportSize?.height??Math.round(canvas.clientHeight*ratio)
    if(!w||!h)return
    if(!image||image.width!==w||image.height!==h){
      canvas.width=w;canvas.height=h
      image=ctx.createImageData(w,h)
      pixels=new Uint32Array(image.data.buffer)
      depth=new Float32Array(w*h)
    }
    // At the height of a tower the street is far below the usual field of view.
    const pitch=.22+Math.max(0,Math.min(.46,(f.y-35)/300))
    const s=Math.sin(f.yaw),c=Math.cos(f.yaw),C=Math.cos(pitch),S=Math.sin(pitch)
    const x=f.x-s*6,y=f.y+3,z=f.z+c*6
    const focal=Math.min(w*.91,h*.9)
    pixels.fill(0)
    depth.fill(0)
    const stats=submit(batches,f,v=>{
      next: for(let i=0;i<v.length;i+=10){
        for(let k=0;k<3;k++){
          const j=i+3*k, a=v[j]-x, b=v[j+1]-y, d=v[j+2]-z
          const p=s*a-c*d, t=C*p-S*b
          if(t<.5)continue next
          D[k]=1/t
          X[k]=w*.5+(a*c+d*s)*focal/t
          Y[k]=h*.5-(b*C+p*S)*focal/t
        }
        const left=Math.max(0,Math.ceil(Math.min(X[0],X[1],X[2]))),right=Math.min(w-1,Math.max(X[0],X[1],X[2]))
        const top=Math.max(0,Math.ceil(Math.min(Y[0],Y[1],Y[2]))),bottom=Math.min(h-1,Math.max(Y[0],Y[1],Y[2]))
        if(left>right||top>bottom)continue
        const dx=X[1]-X[0],dy=Y[1]-Y[0],ex=X[2]-X[0],ey=Y[2]-Y[0],det=dx*ey-ex*dy
        if(!det)continue
        const color=v[i+9]
        const rgba=f.trial?0xff000000|((color&255)<<16)|(color&65280)|(color>>16):color
        for(let r=top;r<=bottom;r++){
          let u=((left-X[0])*ey-(r-Y[0])*ex)/det,m=((r-Y[0])*dx-(left-X[0])*dy)/det
          let o=r*w+left
          for(let q=left;q<=right;q++,o++,u+=ey/det,m-=dy/det){
            if(u<0||m<0||u+m>1)continue
            const test=D[0]+(D[1]-D[0])*u+(D[2]-D[0])*m
            if(test>depth[o]){pixels[o]=rgba;depth[o]=test}
          }
        }
      }
    })
    const theme=art?document.documentElement.dataset.theme||'light':null
    const camera={x,y,z,c,s,C,S,w,h,focal,theme}
    if(!f.trial)illuminate(pixels,depth,f,camera)
    ctx.putImageData(image,0,0)
    stats.calls++
    if(!f.trial){
      stats.calls+=(art?.wave??wave)(ctx,f,camera)
      stats.calls+=wildlife(ctx,f,camera,depth)
      stats.calls+=(art?.bat??bat)(ctx,f,camera)
    }
    // Preserve full resolution in stills. Reduce work when raster time is high.
    if(moving&&performance.now()-begun>33&&budget>61000)budget=Math.max(61000,budget*.75)
    return stats
  }
}
