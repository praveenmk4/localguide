const form=document.querySelector('form')
const {account,password,code}=form.elements
const el=id=>document.getElementById(id)
let mode='login'
el('switch').onclick=()=>{
 if(mode==='verify'){location.reload();return}
 mode=mode==='login'?'register':'login'
 password.autocomplete=mode==='register'?'new-password':'current-password'
 el('heading').textContent=mode==='register'?'Create account':'Sign in'
 el('switch').textContent=mode==='register'?'Sign in instead':'Create account'
 el('message').textContent=''
}
form.onsubmit=async e=>{
 e.preventDefault()
 el('submit').disabled=el('switch').disabled=true
 el('message').textContent=''
 try{
  const response=await fetch('/auth/'+mode,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(mode==='verify'?{code:code.value}:{account:account.value.trim(),password:password.value})})
  const data=await response.json()
  if(!response.ok){el('message').textContent=data.error||'Sign-in failed. Please try again.';return}
  if(mode==='verify'){location.replace('/');return}
  mode='verify'
  password.value=''
  password.disabled=account.disabled=true
  el('credentials').hidden=true
  el('heading').textContent=data.secret?'Set up verification':'Verify your login'
  el('setup').hidden=!data.secret
  el('secret').textContent=data.secret||''
  el('factor').hidden=false
  code.disabled=false
  el('switch').textContent='Start over'
  el('submit').textContent='Verify and open guide'
  code.focus()
 }catch{el('message').textContent='Could not reach the sign-in service. Please retry.'}
 finally{el('submit').disabled=el('switch').disabled=false}
}
