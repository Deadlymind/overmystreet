// The sky, moon, town, echoes and bat are the same layers used for live play.
async function image(path){
  const item=new Image()
  item.src=path
  await item.decode()
  return item
}
export async function frame(world,{title,caption,credit='',social=false,lang=document.documentElement.lang}){
  const {look,theme}=document.documentElement.dataset
  const modern=look==='new'
  const [sky,moon]=await Promise.all([
    image(!modern?'/sky.svg':theme==='dark'?'/twilight.svg':'/dusk.svg'),
    image(modern?'/ember.svg':'/moon.svg')
  ])
  const sheet=document.createElement('canvas')
  const w=sheet.width=social?1200:world.width
  const h=sheet.height=social?630:world.height
  const g=sheet.getContext('2d')
  g.fillStyle='#181634'
  g.fillRect(0,0,w,h)
  g.drawImage(sky,0,0,w,h*.53)
  const diameter=Math.min(w,h)*(modern?.205:.14)
  g.shadowColor='#ffdb987d'
  g.shadowBlur=35
  g.drawImage(moon,w*(modern&&w/h<1.3?.59:.67),h*(modern?.105:.135),diameter,diameter)
  g.shadowBlur=0
  g.drawImage(world,0,0,w,h)
  const shade=g.createLinearGradient(0,h*.55,0,h)
  shade.addColorStop(0,'#08081700')
  shade.addColorStop(.76,'#080817ea')
  shade.addColorStop(1,'#080817')
  g.fillStyle=shade
  g.fillRect(0,0,w,h)
  const base=h-(credit?83:50)
  g.textAlign='center'
  g.fillStyle='#fcf5ff'
  g.font='italic bold '+(social?67:47)+'px Georgia,serif'
  g.fillText(title,w/2,base-52,w*.9)
  const font=({ar:'Tahoma',ur:'Tahoma',hi:'Nirmala UI',bn:'Nirmala UI',ja:'Meiryo',ko:'Malgun Gothic',zh:'Microsoft YaHei'})[lang] || 'Segoe UI'
  g.direction=/^(ar|ur)$/.test(lang)?'rtl':'ltr'
  const line=(value,y,width,size)=>{
    do{
      g.font='500 '+size+'px "'+font+'", system-ui, sans-serif'
      if(g.measureText(value).width<=width)break
    }while(--size>=17)
    g.fillText(value,w/2,y,width)
  }
  g.fillStyle='#ffcf81'
  line(caption,base,w*.92,social?30:26)
  if(credit){
    g.fillStyle='#ded9f4'
    line(credit,h-26,w*.93,19)
  }
  return sheet
}

export function download(blob,name){
  if(!blob)throw Error('blob')
  const link=document.createElement('a')
  link.download=name
  link.href=URL.createObjectURL(blob)
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

export async function savePicture(world,options){
  const sheet=await frame(world,options)
  download(await new Promise(done=>sheet.toBlob(done,'image/png')),'over-my-street.png')
}
