import {createElement,Music2,Volume2,VolumeX} from 'lucide'
import {binary} from './assets.js'

const key='velvet-music-v1'
const track='./audio/afternoon-window.mp3'
const defaultLevel=32

// Music lives outside the protected game state. Storage being unavailable
// must not stop the studio, nor can changing volume touch a character save.
export function studioMusic(notice){
  const button=document.getElementById('music')
  const panel=document.getElementById('musicPanel')
  const slider=panel.querySelector('input')
  const level=panel.querySelector('output')
  const toggle=panel.querySelector('button')
  let volume=defaultLevel,muted=false
  try{
    const saved=JSON.parse(localStorage.getItem(key))
    if(Number.isInteger(saved?.volume)&&saved.volume>=0&&saved.volume<=100)volume=saved.volume
    muted=saved?.muted===true
  }catch{}
  let studio=false,minimized=false,playing=null,position=0,release=0,failed=false
  const audible=()=>volume>0&&!muted
  const wanted=()=>studio&&audible()&&!minimized&&!document.hidden
  function refresh(){
    const enabled=audible()
    button.replaceChildren(createElement(enabled?Music2:VolumeX))
    button.title=button.ariaLabel='试衣间音乐 · '+(enabled?volume+'%':'已静音')
    toggle.replaceChildren(createElement(enabled?Volume2:VolumeX))
    toggle.title=toggle.ariaLabel=enabled?'静音':'恢复声音'
    level.value=muted?'静音':volume+'%'
    slider.value=volume
    slider.style.setProperty('--level',volume+'%')
  }
  function close(){
    button.setAttribute('aria-expanded','false')
    panel.hidden=true
  }
  function dispose(){
    clearTimeout(release)
    if(!playing)return
    const {context,source,start}=playing
    playing=null
    if(source){
      position=(position+Math.max(0,context.currentTime-start))%source.buffer.duration
      source.stop()
    }
    context.close().catch(()=>{})
  }
  function failure(session){
    if(playing!==session)return
    dispose()
    failed=true
    if(wanted())notice('暂时无法播放音乐，可在音乐面板重试')
  }
  async function loop(session){
    const {context,gain}=session
    try{
      const bytes=await binary(track)
      if(session!==playing)return
      const buffer=await context.decodeAudioData(bytes)
      if(session!==playing)return
      const source=context.createBufferSource()
      source.buffer=buffer
      source.loop=true
      source.connect(gain)
      session.source=source
      session.start=context.currentTime
      source.start(0,position%buffer.duration)
      gain.gain.setTargetAtTime(wanted()?volume/100:0,session.start,.19)
    }catch{failure(session)}
  }
  function sync(){
    clearTimeout(release)
    if(!wanted()){
      if(playing){
        const {context,gain}=playing
        gain.gain.setTargetAtTime(0,context.currentTime,.025)
        // Allow the fade to finish, then free the decoded stereo buffer.
        release=setTimeout(dispose,170)
      }
      return
    }
    if(!playing){
      if(failed)return
      try{
        const context=new AudioContext({latencyHint:'playback'})
        const gain=context.createGain()
        gain.gain.value=0
        gain.connect(context.destination)
        playing={context,gain}
        loop(playing)
      }catch{failure(playing);return}
    }
    const session=playing,{context,gain,source}=session
    if(source)gain.gain.setTargetAtTime(volume/100,context.currentTime,.04)
    if(context.state!=='running')context.resume().catch(()=>failure(session))
  }
  function change(){
    try{localStorage.setItem(key,JSON.stringify({volume,muted}))}catch{}
    failed=false
    refresh()
    sync()
  }
  slider.oninput=()=>{
    volume=slider.valueAsNumber
    muted=false
    change()
  }
  toggle.onclick=()=>{
    muted=audible()
    if(!volume)volume=defaultLevel
    change()
  }
  button.onclick=()=>{
    if(!panel.hidden)return close()
    panel.hidden=false
    button.setAttribute('aria-expanded','true')
    if(failed){failed=false;sync()}
  }
  function activate(e){
    if(!panel.hidden&&!button.contains(e.target)&&!panel.contains(e.target))close()
    if(wanted()&&playing?.context.state==='suspended')sync()
  }
  document.addEventListener('pointerdown',activate,true)
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!panel.hidden){
      e.preventDefault()
      e.stopPropagation()
      close()
      button.focus()
    }else activate(e)
  })
  document.addEventListener('visibilitychange',sync)
  window.addEventListener('pagehide',dispose)
  window.addEventListener('pageshow',sync)
  refresh()
  return {
    setStudio(on){studio=on;if(!on)close();sync()},
    setMinimized(value){minimized=value;sync()}
  }
}
