// Inspect layout after web fonts load. Text inputs and selects scroll internally.
export async function inspectLayout(){
  await document.fonts.ready
  const root=document.documentElement
  const problems=[]
  if(root.scrollWidth>innerWidth+1)problems.push('page '+root.scrollWidth)
  const boxes=[...document.querySelectorAll('button,a:not(.skip),dialog[open],h1,h2,p,#stats span,#timer,#range,#pilot,#preview,#actions,#tray,footer,header')].filter(el=>el.offsetWidth)
  for(const el of boxes){
    const name=el.id||el.dataset.text||el.localName
    if(el.clientWidth>0&&el.scrollWidth>el.clientWidth+3)problems.push(name+' text '+el.scrollWidth+'/'+el.clientWidth)
    const box=el.getBoundingClientRect()
    if(box.left < -2||box.right > innerWidth+2)problems.push(name+' out of bounds')
  }
  for(const selector of ['#stats','#pilot','#actions','header','#preview','#tray','#search>div','nav','.frame']){
    const children=[...document.querySelectorAll(selector+'>*')].filter(el=>el.offsetWidth>2)
    for(const [i,child] of children.entries()){
      const a=child.getBoundingClientRect()
      for(const other of children.slice(i+1)){
        const b=other.getBoundingClientRect()
        if(Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>3)
          problems.push(selector+' overlap '+(child.id||child.localName)+' '+(other.id||other.localName))
      }
    }
  }
  const dialog=document.querySelector('dialog[open]')
  if(dialog){
    const a=dialog.querySelector('h2').getBoundingClientRect()
    const b=dialog.querySelector('[data-close]').getBoundingClientRect()
    if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2)problems.push(dialog.id+' close button overlap')
  }
  return {problems,lang:root.lang,dir:root.dir}
}

// Text can spill past its flex item without the adjacent boxes overlapping.
export async function townLabelGap(){
  await document.fonts.ready
  const sizes=Array.from(document.querySelectorAll('#tray,#tray *'),el=>[el,parseFloat(getComputedStyle(el).fontSize)])
  for(const [el,size] of sizes)el.style.fontSize=size*2+'px'
  try{
    const range=document.createRange()
    range.selectNodeContents(document.querySelector('#source'))
    const button=document.querySelector('#change').getBoundingClientRect()
    return Math.min(...Array.from(range.getClientRects(),line=>Math.max(
      button.left-line.right,line.left-button.right,button.top-line.bottom,line.top-button.bottom
    )))
  }finally{
    for(const [el] of sizes)el.style.removeProperty('font-size')
  }
}
