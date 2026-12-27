// Use browser speech synthesis so new history can be read as it arrives.
const narration=(()=>{
 const native=window.GuideVoice
 let ticket=0, playing
 window.guideSpeechResult=(id,ok)=>{
  if(id!==ticket||!playing)return
  const part=playing
  playing=null
  if(ok)part.onend()
  else part.onerror()
 }
 const synth=native?{
  speak(part){playing=part;native.speak(part.text,++ticket)},
  cancel(){ticket++;playing=null;native.cancel()}
 }:window.speechSynthesis
 const supported=!!native||!!synth&&!!window.SpeechSynthesisUtterance
 const panels=document.querySelectorAll('.voice')
 let enabled=false,current=null,timer,utterance,version=0
 const heard=new Set()
 function render(message){
  for(const panel of panels){
   const [toggle,replay]=panel.querySelectorAll('button')
   toggle.textContent=enabled?'Stop voice guide':'Start voice guide'
   toggle.setAttribute('aria-pressed',String(enabled))
   replay.hidden=!enabled||!current
   panel.querySelector('span').textContent=message
  }
 }
 function cancel(){
  version++
  clearTimeout(timer)
  if(utterance)synth.cancel()
  utterance=null
 }
 function stop(){
  cancel()
  enabled=false
  current=null
  heard.clear()
  render(supported?'':'Speech is unavailable in this browser.')
 }
 function speak(text,key){
  cancel()
  const id=version
  // Short utterances avoid long passages being cut off by mobile browsers.
  const parts=text.replace(/\s+/g,' ').match(/.{1,165}(?:[.!?](?=\s|$)|\s|$)|.{1,165}/g)||[]
  function next(){
   if(id!==version)return
   if(!parts.length){
    utterance=null
    if(key)heard.add(key)
    render(key?'Finished · '+key:'Listening for nearby places…')
    return
   }
   const textPart=parts.shift().trim()
   utterance=native?{text:textPart}:new SpeechSynthesisUtterance(textPart)
   utterance.lang='en-US'
   utterance.rate=0.97
   utterance.onend=next
   utterance.onerror=()=>{
    if(id!==version)return
    utterance=null
    render(key?'Speech interrupted. Tap Replay to try again.':'Check your device’s speech settings.')
   }
   render(key?'Reading · '+key:'Starting voice guide…')
   synth.speak(utterance)
  }
  next()
 }
 function read(){
  if(!enabled||!current)return
  const {name,i,story}=current
  speak(name+'. '+(i==null?story:stops[i][7]),name)
 }
 function follow(place,immediate=false){
  if(!enabled||(!immediate&&current?.name===place?.name))return
  cancel()
  current=place
  if(!place||heard.has(place.name)){
   render('Waiting for a new place…')
   return
  }
  if(immediate)read()
  else{
   render('Up next · '+place.name)
   timer=setTimeout(read,1800)
  }
 }
 function start(){
  if(enabled)return stop()
  enabled=true
  if(position&&active)follow(active,true)
  else speak('Voice guide on.')
  if(watch===null)gps.click()
 }
 for(const panel of panels){
  panel.innerHTML='<button type="button"></button><button type="button">Replay</button><span role="status"></span>'
  const [toggle,replay]=panel.querySelectorAll('button')
  toggle.disabled=!supported
  toggle.onclick=start
  replay.onclick=read
 }
 stop()
 window.addEventListener('pagehide',stop)
 return {follow,stop}
})()
