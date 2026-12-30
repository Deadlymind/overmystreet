// A folded silhouette seen from above. Fold lines hinge at the two wrists.
export function bat(g,f,{w,h}){
  const beat=f.calm?0:Math.sin(f.elapsed*11)
  const scale=Math.min(w*.00225,h*.0026)
  const wrist=-23+beat*3,tip=-33+beat*22
  const shape=(colour,...points)=>{
    g.fillStyle=colour
    g.beginPath()
    g.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
    g.closePath()
    g.fill()
  }
  g.save()
  g.translate(w*.5,h*.555)
  g.rotate(f.bank*(f.calm?.05:.36))
  g.scale(scale,scale)
  for(const side of [-1,1]){
    g.save()
    g.scale(side,1)
    shape('#fff5d9',3,-4,30,wrist,96,tip,67,0,51,-3,41,13,27,8,19,19,0,20)
    shape('#ff593b',4,-1,30,wrist+2,88,tip+2,53,-8,40,11,28,6,19,17,0,18)
    shape('#982b37',4,-1,30,wrist+2,19,17,0,18,41,9,30,wrist+2,51,-5)
    g.restore()
  }
  shape('#171926',0,28,-8,6,-9,-17,-3,-10,3,-10,9,-17,8,6)
  g.lineWidth=1.25
  g.strokeStyle='#fff5d9'
  g.stroke()
  g.restore()
  return 8
}

export function wave(g,f,{w,h}){
  const age=f.elapsed-(f.calls.at(-1)?.t??-10)
  if(f.calm||age>1.7)return 0
  const radius=Math.min(w,h)*(.19+age*.45)
  g.save()
  g.translate(w*.5,h*.555)
  g.strokeStyle='#fff5d9'
  for(let i=0;i<3;i++){
    g.globalAlpha=(1-age/1.7)**.55*(1-i*.23)
    g.lineWidth=i===0?1.8:1
    const r=radius*(1-i*.105)
    g.beginPath()
    g.ellipse(0,0,r,r*.42,0,0,Math.PI*2)
    g.stroke()
  }
  g.restore()
  return 3
}
