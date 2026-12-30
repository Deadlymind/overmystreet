// Drive the real game loop with a standard controller. Browser animation,
// focus changes and Playwright's polling still use the browser clock.
export function installPilot(){
  const pad={mapping:'standard',axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
  Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
  pad.buttons[1].pressed=true
  let tick,time=0
  const raf=requestAnimationFrame.bind(window),cancel=cancelAnimationFrame.bind(window)
  window.requestAnimationFrame=fn=>fn.name==='loop'?(tick=fn,-7):raf(fn)
  window.cancelAnimationFrame=id=>{if(id===-7)tick=null;else cancel(id)}
  window.fly=count=>{
    time=Math.max(performance.now(),time)
    for(let i=0;i<count&&tick;i++){
      const needle=document.querySelector('#needle')
      if(needle)pad.axes[0]=Math.max(-1,Math.min(1,parseFloat(needle.style.transform.slice(7))*2.2))
      const frame=tick
      tick=null
      frame(time+=240)
    }
  }
  const text=CanvasRenderingContext2D.prototype.fillText
  window.painted=[]
  CanvasRenderingContext2D.prototype.fillText=function(...args){
    if(!this.canvas.isConnected)painted.push(args[0])
    return text.apply(this,args)
  }
}
