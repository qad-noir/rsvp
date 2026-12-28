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

function Location({title,place}){
 return <><small>{title}</small><h2>{place.split(', ')[0].includes('AM')?place.split(', ').slice(1).join(', '):place}</h2>{place.includes('AM, ')&&<p>{place.split(', ')[0]}</p>}<a target="_blank" rel="noreferrer" href={'https://maps.google.com/?q='+encodeURIComponent(place.replace(/^.*?AM, /,''))}>Get directions ↗</a></>
}

function Countdown({date,names,start}){
 const [now,tick]=useState(Date.now)
 React.useEffect(()=>{
  const timer=setInterval(()=>tick(Date.now()),1000)
  return ()=>clearInterval(timer)
 },[])
 const seconds=Math.max(0,Math.floor((new Date(start||date+'T00:00')-now)/1000))
 const values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60]
 return <section id="countdown"><small>Every day brings us closer</small>
 <h2>{seconds?<>Counting down<br/><i>to our wedding</i></>:'Our wedding day has arrived'}</h2>
 <div>{names} · {new Date(date+'T12:00').toLocaleDateString('en-GB',{dateStyle:'long'})}</div>
 {seconds>0&&<div className="clock">{['Days','Hours','Minutes','Seconds'].map((unit,index)=><div key={unit}>{String(values[index]).padStart(2,'0')}<small>{unit}</small></div>)}</div>}
 {start&&<p>10:00 AM · West Africa Time (UTC+1)</p>}<a href="#day">Wedding details ↓</a></section>
}

const portraitTitles={
 '51-46':'A quiet moment in white',
 '52-33':'Side by side in red and gold',
 '52-27':'A portrait in white',
 '52-23':'A kiss in the mirror',
 '51-44':'Hand in hand in traditional dress'
}

function Portrait({url,index,names}){
 const dialog=React.useRef(null)
 const caption=url.startsWith('/sample-wedding/')&&portraitTitles[url.slice(-9,-4)]||names
 const number=String(index+1).padStart(2,'0')
 return <article>
  <button type="button" aria-label={'Enlarge '+caption} onClick={()=>dialog.current.showModal()}>
   <img src={url} alt={names+' · '+caption}/><span>↗</span>
  </button>
  <div className="caption"><span>{caption}</span><small>{number}</small></div>
  <dialog ref={dialog} aria-label={caption} onClick={()=>dialog.current.close()}>
   <img src={url} alt={caption}/><button type="button" aria-label="Close photograph">×</button>
  </dialog>
 </article>
}

function Wedding({first,second,date,story,photo,venue,reception,song,extra,edition:brand,fullNames,families,ceremony,colours,toast,citation,phones,card}){
 React.useEffect(()=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const observer=new IntersectionObserver(entries=>{
   for(const {target,isIntersecting,intersectionRatio} of entries){
    if(!isIntersecting||intersectionRatio<0.15)continue
    target.style.opacity=''
    target.animate([{opacity:0,transform:'translateY(20px)'},{opacity:1,transform:'translateY(0)'}],
     {duration:650,easing:'ease-out',delay:Number(target.dataset.delay||0),fill:'backwards'})
    observer.unobserve(target)
   }
  },{threshold:0.15})
  function reveal(selector,step=0,cycle=1){
   document.querySelectorAll(selector).forEach((node,index)=>{
    node.dataset.delay=(index%cycle)*step
    node.style.opacity='0'
    observer.observe(node)
   })
  }
  reveal('#invite, #story > small, #story .split > div:first-child, #countdown, #gallery .split, #day > h2, #day .palette, #reply > small, #reply .split > *, #closing, #soundtrack > h2')
  reveal('.timeline > div',50,6)
  reveal('.photos > article',60,3)
  reveal('#day .pair > div',100,2)
  reveal('#soundtrack article',80,2)
  return ()=>observer.disconnect()
 },[])
 const names=first+' & '+second
 const day=new Date(date+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})
 const edition=brand||(first+second+date.slice(0,4)).toUpperCase()
 return <>
 <header><div><small>Together with our families</small>
 <small>{edition}　 /　 The wedding invitation</small>
 <h1>{first} <i>&amp;</i> {second}</h1>
 <div className="names">{fullNames?.[0]||first}<br/>&amp; {fullNames?.[1]||second}</div>
 <p>{ceremony||'We invite you to celebrate our wedding.'}</p>
 <div className="date">▦　{new Date(date+'T12:00').toLocaleDateString('en-GB',{weekday:'long'})}, {day}</div>
 <div className="time">{venue.split(',')[0]}{card&&' · West Africa Time (UTC+1)'}</div>
 <div className="actions"><a href={story?'#story':'#invite'}>♡　{story?'Enter Our Love Story':'Open Invitation'}</a><a href="#reply">Celebrate with us　↗</a></div>
 <div className="fine">Your presence would mean the world to us.</div></div>
 <aside><small>The beginning of our forever</small>
 <figure>{photo?<img src={photo} alt="Wedding portrait"/>:<em>{first[0]} &amp; {second[0]}</em>}
 <b>WITH<i>love</i></b></figure>
 <em>{first} &amp; {second} · Our beautiful forever</em></aside></header> <section id="invite"><small>01 / The invitation</small><small>You are warmly invited</small>
 <h2>Together with love<br/><i>and our families</i></h2><i>✧</i>
 <div className="pair"><div><small>The family of</small>{families?.[0]||first}</div><div><small>The family of</small>{families?.[1]||second}</div></div>
 <p>We cordially invite you to the {ceremony||'wedding'} of our beloved children on {day}.</p><h3>{fullNames?.[0]||first}<br/><i>&amp;</i><br/>{fullNames?.[1]||second}</h3>{card&&<details><summary>View the original invitation</summary><img src={card} alt="SAMPLE 2027 invitation"/></details>}<a href="#reply">RSVP</a></section>
 {story&&<section id="story"><small>02 / Our love story</small><div className="split"><div><small>{names}</small><h2>Our Love Story</h2><p>{story.split(/\n\s*\n/)[0]}</p>{photo&&<div className="storyPortrait"><img src={photo} alt={names}/></div> }</div>
 <div className="timeline">{story.split(/\n\s*\n/).slice(1).filter(Boolean).map((chapter,index)=><div key={index}><small>Chapter {index+1}</small><h3>{chapter.split(/[.!?]/)[0]}</h3><p>{chapter.slice(chapter.split(/[.!?]/)[0].length+1).trim()}</p></div>)}<div><small>{day}</small><h3>Our wedding</h3></div></div></div></section>}
 <Countdown start={brand==='SAMPLE 2027'?date+'T10:00:00+01:00':undefined} date={date} names={names}/>
 <section id="gallery"><small>03 / Our memories</small><div className="split"><div><small>Moments from our journey</small><h2>Our love,<br/><i>in photographs</i></h2></div><p>{names} · Select a photograph to see it in full.</p></div>
 <div className="photos">{[photo,...(extra||'').split(/\s+/)].filter(url=>url.startsWith('/sample-wedding/')||/^https:\/\//i.test(url)).map((url,index)=><Portrait key={index} url={url} names={names} index={index}/>)}
 {!photo&&!extra?.trim()&&<div>{names}<br/><small>Photographs coming soon</small></div>}</div></section>
 <section id="day"><small>04 / The wedding day</small><h2>The day we say <i>“I do.”</i></h2><p>▦　{day}</p>
 <h3>Wedding locations</h3><p>Find your way to the church and reception.</p><div className="pair"><div><Location title="Wedding ceremony" place={venue}/></div>
 {reception&&<div><Location title="Reception" place={reception}/></div>}</div>
 {colours&&<><h3>Colours of the day</h3><div className="palette">{colours.map(colour=><span key={colour}>{colour}</span>)}</div></>}
 {toast&&<blockquote><small>Toast</small>{toast}<cite>{citation}</cite></blockquote>}</section>
 <section id="reply"><small>05 / RSVP</small><div className="split"><div><small>{names}</small><h2>Will you<br/><i>join us?</i></h2><p>Please let us know whether you can join us so we can plan for the day.</p><p>Your reply goes directly to our private guest list.</p> {phones&&<div className="contacts"><small>RSVP by phone</small>{phones.map(phone=><a key={phone} href={'tel:'+phone}>{phone}</a>)}</div>}</div> <Form button="Send my RSVP"><label>Full name<input name="name" required/></label><label>Reply<select name="attending"><option>Yes</option><option>No</option></select></label><input type="hidden" name="size" value="1"/><label>Note<textarea name="note"/></label>
 </Form></div></section>
 {/^https:\/\//i.test(song)&&<section id="soundtrack"><small>06 / Our soundtrack</small><h2>Our Wedding Soundtrack</h2><article>♫　{names}<br/><a href={song} target="_blank" rel="noreferrer">Listen ↗</a></article></section>}
 <section id="closing"><small>With love</small><h2>See you on<br/><i>our wedding day</i></h2><p>{names} · {day}</p><div className="endline"><span>{edition}</span><a href="#">Back to top ↑</a></div></section></>
}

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


















