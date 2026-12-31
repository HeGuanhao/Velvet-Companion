// Preview-only switch. No wardrobe, camera or saved profile fields are changed.
export function lightingSwitch(light,draw){
  const panel=document.createElement('section')
  panel.id='lightCompare'
  panel.setAttribute('aria-label','试衣间渲染对照')
  const options=['原光照','窗光','窗光＋AO']
  const tips=['0.4.7 原版光照','窗光、环境反射和色调映射','增加衣领、袖口和五官的接触阴影']
  const buttons=options.map((text,i)=>{
    const b=document.createElement('button')
    b.type='button'
    b.textContent=text
    b.title=tips[i]
    b.dataset.light=String(i)
    b.onclick=()=>{
      original=null
      light.setMode(i)
      draw()
      update()
    }
    panel.append(b)
    return b
  })
  const compact=document.createElement('select')
  compact.setAttribute('aria-label','试衣间光影')
  options.forEach((label,index)=>compact.add(new Option(label,index)))
  compact.onchange=()=>buttons[Number(compact.value)].click()
  panel.append(compact)
  let original=null
  function update(){
    for(const [i,b] of buttons.entries()){
      b.setAttribute('aria-pressed',String(i===light.mode))
    }
    compact.value=String(light.mode)
    compact.options[2].disabled=!light.supported
    buttons[2].hidden=!light.supported
    if(!light.supported)buttons[1].title='当前显卡启用轻量窗光'
  }
  const canvas=document.querySelector('#stage')
  document.querySelector('main').append(panel)
  function release(){
    if(original===null)return
    light.setMode(original)
    original=null
    draw()
    update()
  }
  window.addEventListener('keydown',e=>{
    if(e.code!=='KeyL'||e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.isComposing||
        e.target.closest?.('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]')||
        document.body.classList.contains('pet')||original!==null)return
    original=light.mode
    light.setMode(original?0:light.supported?2:1)
    draw()
    update()
  })
  window.addEventListener('keyup',e=>{if(e.code==='KeyL')release()})
  window.addEventListener('blur',release)
  canvas.addEventListener('webglcontextrestored',()=>{original=null;update()})
  update()
  return update
}
