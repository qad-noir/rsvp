import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'

const id=location.pathname.split('/')[2]
const token=location.hash.slice(1)
const api='/api/'+(id||'')

function Form({children,button}){
 const [message,setMessage]=useState('')
 async function submit(e){
  e.preventDefault()
  const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(e.target)))})
  if(!response.ok)return setMessage('Please check your details.')
  const result=await response.json()
  if(id)setMessage('Response saved.')
  else location.assign('/w/'+result.key+'#'+result.token)
 }
 return <form onSubmit={submit}>{children}<button>{button}</button><p>{message}</p></form>
}
function Create(){
 return <section><small>With love · Wedding invitations</small><h2>Create your invitation</h2>
 <Form button="Create wedding">
 <label>First partner<input name="first" required maxLength="60"/></label>
 <label>Second partner<input name="second" required maxLength="60"/></label>
 <label>Wedding date<input type="date" name="date" required/></label>
 <label>Ceremony time and venue<input name="venue" required/></label>
 <label>Reception time and venue (optional)<input name="reception"/></label>
 <label>Additional photo URLs, one per line (optional)<textarea name="extra"/></label><label>Wedding song link (optional)<input name="song" type="url" pattern="https://.*"/></label><label>Our story (optional)<textarea name="story"/></label>
 <label>Portrait URL (optional)<input type="url" name="photo" pattern="https://.*"/></label>
 </Form></section>
}

function GuestList({first,second,guests}){
 const link=location.origin+location.pathname
 return <section><small>Private guest list</small><h2>{first} &amp; {second}</h2>
 <article>Bookmark this private page to return to your guest list.
 <label>Share this invitation<input readOnly value={link} onClick={e=>e.target.select()}/></label>
 <a href={link} target="_blank" rel="noreferrer">Preview invitation</a>
 <a href="/">New wedding</a></article>
 <article>{guests.length} responses · {guests.reduce((sum,g)=>sum+g.size,0)} attending</article>
 {guests.map((g,index)=><article key={index}><strong>{g.name}</strong> · {g.size?g.size+' attending':'Declined'}<br/>{g.note}</article>)}</section>
}

function Wedding({first,second}){return <h1>{first} &amp; {second}</h1>}
const root=createRoot(document.getElementById('root'))
async function start(){
 if(!id)return root.render(<Create/>)
 const response=await fetch(api,{headers:{Authorization:token}})
 if(!response.ok)return root.render(<p>Invitation unavailable</p>)
 const wedding=await response.json()
 document.title=wedding.first+' & '+wedding.second
 root.render(token?wedding.guests?<GuestList {...wedding}/>:<p>Invalid private link</p>:<Wedding {...wedding}/>)
}
start().catch(()=>root.render(<p>Unable to load invitation. Please reload.</p>))

















