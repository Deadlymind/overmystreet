import {echoSpeed,DURATION,REACH,light} from './echo.js'

// Reconstruct visible world positions from inverse depth. The wave sweeps over
// each surface in metres, so a wall partly in range lights up one side first.
export function illuminate(pixels,depth,f,camera) {
  const {w,h,x,y,z,c,s,C,S,focal,theme}=camera
  const ink=theme==='light'?0xff281824:theme==='dark'?0xff251907:0xff180b0a
  const calls=f.calls, t=f.elapsed
  const speeds=calls.map(echoSpeed)
  for(let r=0;r<h;r++){
    const v=(h*.5-r)/focal, vy=v*C-S, forward=C+v*S
    for(let q=0,o=r*w;q<w;q++,o++){
      const material=pixels[o]
      if(!depth[o] && vy>=0)continue
      const distance=depth[o]?1/depth[o]:-y/vy
      // Mist on the horizon. Unlit ground fades smoothly into the night sky.
      const mist=Math.min(1,Math.max(0,-vy*7))
      const dark=depth[o]?ink:((255*mist)|0)<<24|(ink&0xffffff)
      if(!calls.length || distance>190){pixels[o]=dark;continue}
      const u=(q-w*.5)/focal
      const X=x+(c*u+s*forward)*distance, Y=y+vy*distance,Z=z+(s*u-c*forward)*distance
      let echo=0,glow=0
      for(let k=calls.length-1;k>=0;k--){
        const p=calls[k],dx=X-p.x,dy=Y-p.y,dz=Z-p.z
        const d=Math.sqrt(dx*dx+dy*dy+dz*dz)
        const age=t-p.t-d/speeds[k]
        if(d>REACH || age<0 || age>DURATION)continue
        echo=Math.max(echo,(1-age/DURATION)*(1-d/180))
        if(age<.22)glow=Math.max(glow,(1-age/.22)*(1-d/180))
      }
      if(!echo){pixels[o]=dark;continue}
      let red=23,green=16,blue=60
      const wall=material===0x636363||material===0x414141||material===0xe0e0e0
      const home=material>=0xe0e0e0
      const a=(material===0x636363?X:Z)+1000
      const noise=(q*13+r*7+q*r*17)&31
      if(wall){
        const side=material===0x414141
        red=side?40:75
        green=side?29:52
        blue=side?103:176
        const j=a%3.4, l=(Y+2.7)%3.4
        if(j<1.32&&l<1.75&&Y>.6){
          const lit=((Math.floor(a/3.4)*13+Math.floor(Y/3.4)*5)&7)<3
          red=lit?202:25;green=lit?175:20;blue=lit?255:67
          if(j<.12||l<.12){red=182;green=165;blue=254}
        }
      }else if(material===0xdddddd){
        red=213;green=184;blue=255
      }else if(material===0x383838){
        red=62;green=46;blue=119
      }else if(material>=0x161616&&material<=0x16161c){
        const tone=(material-0x161616)*14
        red=34+tone;green=71+tone;blue=115+tone
        if(noise<7){red+=35;green+=28;blue+=35}
      }else if(material){
        const side=material===0x868686
        red=side?80:136;green=side?51:99;blue=side?176:238
        if((X+Z+2000)%.95<.052){red+=32;green+=20;blue+=17}
      }else if(noise<2){
        red=59;green=48;blue=116
      }
      if(theme){
        const luminance=(red+green+blue)/3
        if(theme==='light'){
          red=luminance*1.66
          green=luminance*.86
          blue=53+luminance*.48
        }else{
          red=luminance*.44
          green=luminance*1.43
          blue=28+luminance*1.21
        }
      }
      if(home){red=363;green=220;blue=65}
      // The leading edge has a narrow bright crest, then a dimmer interference band.
      const front=glow>.95?1:glow
      const crest=front*front*205+(front>.37&&front<.42?66:0)
      const gain=echo*1.53
      const R=Math.min(255,10+red*gain+crest)|0
      const G=Math.min(255,11+green*gain+crest)|0
      const B=Math.min(255,24+blue*gain+crest*1.25)|0
      pixels[o]=0xff000000|B<<16|G<<8|R
    }
  }
}

// The envelope of the latest call grows radially from the bat and fades away.
export function wave(g,f,{w,h}){
  const age=f.elapsed-(f.calls.at(-1)?.t??-10)
  if(age>1.5||f.calm)return 0
  const radius=Math.min(h,w)*(.11+.61*age)
  g.save()
  g.translate(w*.5,h*.55)
  g.shadowColor='#997aff'
  g.shadowBlur=8
  g.strokeStyle='#ebe2ff'
  for(let i=0;i<3;i++){
    g.lineWidth=i?1:2
    g.globalAlpha=(1-age/1.5)**.65*(.75-i*.22)
    g.beginPath()
    g.ellipse(0,0,radius*(1-i*.085),radius*(.39-i*.033),0,0,2*Math.PI)
    g.stroke()
  }
  g.restore()
  return 3
}

// Project moving moths into the same camera. Test against the depth at their screen position.
export function wildlife(g,f,camera,depth){
  const {w,h,x,y,z,c,s,C,S,focal}=camera
  let count=0
  for(const m of f.moths){
    if(m.eaten)continue
    const a=m.x-x+Math.sin(f.elapsed*2+m.seed),b=m.y-y+Math.cos(f.elapsed*3+m.seed)*.6,d=m.z-z
    const p=s*a-c*d,t=C*p-S*b
    if(t<2||t>86)continue
    const X=w*.5+(a*c+d*s)*focal/t,Y=h*.5-(b*C+p*S)*focal/t
    if(X<1||X>=w||Y<1||Y>=h||depth[(Y|0)*w+(X|0)]>1/t)continue
    const glow=light(f,m.x,m.y,m.z)
    if(glow<.01)continue
    const radius=Math.max(2,Math.min(12,focal*.36/t))
    g.save()
    g.translate(X,Y)
    g.rotate(Math.sin(m.seed+f.elapsed)*.5)
    g.globalAlpha=Math.min(1,glow*3)
    g.scale(radius,radius)
    g.fillStyle='#ffdd77'
    g.shadowColor='#ff9a20'
    g.shadowBlur=radius*2
    const span=.82+.27*Math.sin(f.elapsed*21+m.seed)
    g.beginPath()
    for(const sign of [-1,1]){
      g.moveTo(0,0)
      g.quadraticCurveTo(sign*span,-1.3,sign*span,-.2)
      g.quadraticCurveTo(sign*.8,.8,0,.16)
    }
    g.fill()
    g.restore()
    if(++count===16)break
  }
  return count
}

export function bat(g,f,{w,h}){
  const flap=f.calm?0:Math.sin(f.elapsed*12)
  const scale=Math.min(w*.0019,h*.0019)
  g.save()
  g.translate(w*.5,h*.56+(f.calm?0:Math.cos(f.elapsed*12)*4))
  g.scale(scale,scale)
  g.rotate(f.bank*(f.calm?.1:.37))
  g.lineJoin='round'
  g.lineWidth=1.4
  g.strokeStyle='#e7daff'
  const fill=g.createLinearGradient(0,-33,0,28)
  fill.addColorStop(0,'#6751a6')
  fill.addColorStop(.6,'#241b57')
  fill.addColorStop(1,'#080a22')
  g.fillStyle=fill
  // Each wing pivots at the shoulder, with a second joint at the wrist.
  for(const side of [-1,1]){
    g.save()
    g.scale(side,1)
    g.rotate(flap*.22)
    const tip=flap*15-29,wrist=flap*4-22
    g.beginPath()
    g.moveTo(4,-5)
    g.bezierCurveTo(15,-14,27,wrist,38,wrist)
    g.quadraticCurveTo(69,tip-8,91,tip)
    g.quadraticCurveTo(67,tip+4,65,2+flap*8)
    g.quadraticCurveTo(47,-7+flap*4,43,13+flap*6)
    g.quadraticCurveTo(29,4,24,19)
    g.quadraticCurveTo(18,13,6,21)
    g.closePath()
    g.fill()
    g.stroke()
    g.beginPath()
    for(const [end,low] of [[65,2+flap*8],[43,13+flap*6],[24,19],[7,20]]){
      g.moveTo(38,wrist)
      g.quadraticCurveTo(end,-10+flap*4,end,low)
    }
    g.lineWidth=.8
    g.strokeStyle='#937cc4'
    g.stroke()
    g.restore()
  }
  g.beginPath()
  g.moveTo(-6,-6)
  g.quadraticCurveTo(-11,-13,-9,-20)
  g.lineTo(-3,-12)
  g.lineTo(3,-12)
  g.lineTo(9,-20)
  g.quadraticCurveTo(11,-13,6,-6)
  g.quadraticCurveTo(14,7,0,26)
  g.quadraticCurveTo(-14,7,-6,-6)
  g.closePath()
  g.fill()
  g.stroke()
  g.restore()
  return 8
}
