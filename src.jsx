import Lightbox from 'yet-another-react-lightbox'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import Counter from 'yet-another-react-lightbox/plugins/counter'
import Captions from 'yet-another-react-lightbox/plugins/captions'
import Fullscreen from 'yet-another-react-lightbox/plugins/fullscreen'
import 'yet-another-react-lightbox/styles.css'
import 'yet-another-react-lightbox/plugins/counter.css'
import 'yet-another-react-lightbox/plugins/captions.css'
import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'

const previewing=location.search==='?preview' && window.parent!==window
const parts=location.pathname.split('/')
const id=parts[1]==='w'?parts[2]:parts[1]
const token=parts[1]==='w'?location.hash.slice(1):''
const api='/api/'+(id||'')

function Form({children,button,images,onInput}){
 const [status,set]=useState('')
 const [reply,choose]=useState('')
 const [note,write]=useState('')
 const confirmation=React.useRef(null)
 React.useEffect(()=>{
  if(status==='saved'){
   confirmation.current.focus({preventScroll:true})
   confirmation.current.scrollIntoView({block:'center',behavior:'instant'})
  }
 },[status])
 async function submit(event){
  event.preventDefault()
  if(previewing)return
  const data=id?Object.fromEntries(new FormData(event.target)):invitationData(event.target)
  set('Saving…')
  try{
   let body=JSON.stringify(data)
   if(images){
    body=new FormData()
    body.set('details',JSON.stringify(data))
    for(const [key,items] of Object.entries(images)){
     items.forEach((item,i)=>{
      if(item.file)body.set(key+i,item.file)
     })
    }
   }
   const response=await fetch(api,{method:'POST',headers:images?{}:{'Content-Type':'application/json'},body})
   if(response.status===413)return set('Please choose smaller photos. The total upload limit is 60 MB.')
   if(!response.ok) throw Error()
   const result=await response.json()
   if(id)set('saved')
   else location.assign('/w/'+result.key+'#'+result.token)
  }catch{set('Could not save. Check your details and try again.')}
 }
 if(status==='saved')return <div className="thanks" role="status" tabIndex={-1} ref={confirmation}>
  <svg aria-hidden="true" width="32" height="28" viewBox="0 0 32 28"><path d="M4 14l8 8L29 5" stroke="#89632d" strokeWidth="1.6" fill="none"/></svg>
  <h3>Thank you, with love.</h3>
  <p>Your RSVP has been saved. Thank you for letting us know.</p>
  <span aria-hidden="true">♡</span>
 </div>
 return <form onInput={onInput} onSubmit={submit}>{id||previewing?<>  <div className="hint">Fields marked * are required.</div>
  <label>Guest full name *<input autoComplete="name" name="name" required maxLength="120"/></label>
  <fieldset><legend>Will you be attending? *</legend>
   <div className="options">{['Yes','No'].map(value=><label key={value}>
    <input type="radio" name="attending" value={value} required onChange={()=>choose(value)}/>
    {value==='Yes'?'Joyfully Accepts':'Regretfully Declines'}
   </label>)}</div>
  </fieldset>
  {reply==='Yes'?<label>Number attending *<input name="size" type="number" min="1" max="5" required defaultValue="1"/><span className="hint">From 1 to 5 guests, including yourself.</span></label>:<input type="hidden" name="size" value="1"/>}
  <label>A note for the couple <span>(optional)</span><textarea name="note" value={note} maxLength={500} onChange={event=>write(event.target.value)}/><span className="hint">{note.length} / 500 characters</span></label>
</>:children}<button disabled={previewing||status==='Saving…'}>{button}</button><div role="status">{status}</div></form>
}


function invitationData(form){
 const data=Object.fromEntries(new FormData(form))
 for(const key of ['fullNames','families']){
  const pair=[data[key+'0'].trim(),data[key+'1'].trim()]
  if(pair.some(Boolean))data[key]=pair
  delete data[key+'0']
  delete data[key+'1']
 }
 for(const key of ['phones','colours']){
  const values=[...new Set(data[key].split(/[,\n]/).map(v=>v.trim()).filter(Boolean))]
  if(values.length)data[key]=values
  else delete data[key]
 }
 return data
}

function Preview({item,label,remove}){
 const [src,setSrc]=useState(item.src)
 React.useEffect(()=>{
  if(!item.file)return
  const link=URL.createObjectURL(item.file)
  setSrc(link)
  return ()=>URL.revokeObjectURL(link)
 },[item])
 return <div className="preview">
  <img src={src} alt={label}/>
  <button type="button" aria-label={'Remove '+label} onClick={remove}>Remove</button>
 </div>
}

function ImagePicker({name,label,items,change}){
 const [message,notify]=useState('')
 const multiple=name==='extra'
 function pick(event){
  const selected=Array.from(event.target.files)
  event.target.value=''
  if(!selected.length)return
  const next=multiple?[...items]:[]
  const errors=[]
  for(const file of selected){
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>15*1024*1024||!file.size){
    errors.push(file.name+' must be a JPEG, PNG or WebP up to 15 MB.')
   }else if(next.length>=20)errors.push('Choose up to 20 gallery photos.')
   else next.push({file})
  }
  if(next.length)change(next)
  notify(errors.join(' '))
 }
 return <div className="picker">
  <label>{label}<input type="file" multiple={multiple} accept="image/jpeg,image/png,image/webp" onChange={pick}/></label>
  {message&&<p role="alert">{message}</p>}
  <input type="hidden" name={name} value={items.map(item=>item.src||'upload').join(' ')}/>
  <div className="previews">{items.map((item,index)=><Preview key={index} item={item} label={label+' '+(index+1)} remove={()=>change(items.filter(other=>other!==item))}/>)}</div>
 </div>
}

function LivePreview({draft,images}){
 const frame=React.useRef(null)
 const container=React.useRef(null)
 const [mobile,setMobile]=useState(false)
 const [width,setWidth]=useState(0)
 const [ready,setReady]=useState(false)
 React.useEffect(()=>{
  const observer=new ResizeObserver(([entry])=>setWidth(entry.contentRect.width))
  observer.observe(container.current)
  return ()=>observer.disconnect()
 },[])
 const photos=React.useMemo(()=>{
  const urls=[]
  function source(item){
   if(!item.file)return item.src
   const url=URL.createObjectURL(item.file)
   urls.push(url)
   return url
  }
  return {photo:images.photo.map(source)[0],card:images.card.map(source)[0],extra:images.extra.map(source).join(' '),urls}
 },[images])
 React.useEffect(()=>()=>photos.urls.forEach(url=>URL.revokeObjectURL(url)),[photos])
 React.useEffect(()=>{
  if(!ready)return
  const {photo='',card='',extra}=photos
  const data={...draft,photo,card,extra}
  for(const [key,fallback] of Object.entries({first:'First name',second:'Second name',venue:'Ceremony venue',date:'2027-01-01'})){
   if(!data[key]?.trim())data[key]=fallback
  }
  if(!draft.date){data.undated=true;data.edition||=(data.first+data.second).toUpperCase()}
  frame.current.contentWindow.postMessage({type:'wedding-preview',data},location.origin)
 },[ready,draft,photos])
 const screen=mobile?390:1440
 const scale=Math.min(1,width/screen)
 return <aside className="live">
  <div className="switcher"><small>Live preview</small>
  {[false,true].map(phone=><button key={String(phone)} type="button" aria-pressed={mobile===phone} onClick={()=>setMobile(phone)}>{phone?'Mobile':'Desktop'}</button>)}</div>
  <div className="viewport" ref={container}>
   <iframe title="Invitation preview" ref={frame} src="/?preview" onLoad={()=>setReady(true)}
    style={{width:screen,height:Math.max(844,window.innerHeight*(window.innerWidth<=1040 ? .36 : .72)/(scale||1)),transform:'scale('+scale+')'}}/>
  </div>
  <div className="previewHelp">Scroll inside the invitation to explore it. RSVP is disabled in preview.</div>
 </aside>
}

function Create(){
 const [draft,setDraft]=useState({})
 const [sample,setSample]=useState(null)
 const [images,setImages]=useState({photo:[],extra:[],card:[]})
 function reset(data){
  setDraft(data||{})
  setSample(data)
  setImages({
   photo:data?.photo?[{src:data.photo}]:[],
   extra:(data?.extra||'').split(/\s+/).filter(Boolean).map(src=>({src})),
   card:data?.card?[{src:data.card}]:[]
  })
 }
 const [error,setError]=useState('')
 async function loadSample(){
  try{
   const response=await fetch('/api/c7b37228-799d-4b6c-8890-a8810ec512e8')
   if(!response.ok)throw Error()
   const data=await response.json()
   reset({...data,time:'10:00',venue:data.venue.replace(/^10:00 AM, /,'')})
  }catch{setError('The sample is unavailable. You can still create your own invitation.')}
 }
 const values=sample||{}
 function field(label,name,options={}){
  const {lines,initial=values[name]||'',...props}=options
  return <label>{label}{lines?<textarea name={name} rows={lines} defaultValue={initial} {...props}/>:<input name={name} defaultValue={initial} {...props}/>}</label>
 }
 const url={type:'url',pattern:'https://.*',placeholder:'https://'}
 return <section className="creator">
 <small>RSVP · Wedding invitations</small><h1>Create your <i>invitation</i></h1>
 {!sample&&<button type="button" onClick={loadSample}>Use SAMPLE sample</button>}
 {sample&&<button type="button" onClick={()=>reset(null)}>Start with a blank invitation</button>}
 {error&&<p role="alert">{error}</p>}
 <div className="workspace"><Form onInput={event=>setDraft(invitationData(event.currentTarget))} images={images} key={sample?'sample':'blank'} button="Create wedding">
 <p>Fields marked * are required. Use the short names on the cover and full names on the formal invitation.</p>
 <fieldset><legend>The couple</legend>
 {field('Wedding title','edition',{placeholder:'SAMPLE 2027'})}
 <div className="partners">{['first','second'].map((key,i)=><div key={key}>
 {field('Partner '+(i+1)+' · short name *',key,{required:true,maxLength:60})}
 {field('Full name','fullNames'+i,{initial:values.fullNames?.[i]})}
 {field('Family names and address','families'+i,{lines:4,initial:values.families?.[i]})}
 </div>)}</div></fieldset>
 <fieldset><legend>The wedding day</legend>
 {field('Ceremony title','ceremony',{placeholder:'Holy Matrimony & Traditional Marriage'})}
 <div className="partners">{field('Wedding date *','date',{type:'date',required:true})}{field('Ceremony time (West Africa Time) *','time',{type:'time',required:true})}</div>
 {field('Ceremony venue and address *','venue',{required:true})}
 {field('Reception venue and time','reception')}
 {field('Colours of the day, separated by commas','colours',{initial:values.colours?.join(', ')})}
 {field('Wedding toast','toast',{lines:3})}
 {field('Toast source or verse','citation')}
 {field('RSVP phone numbers, separated by commas','phones',{initial:values.phones?.join(', ')})}
 </fieldset>
 <fieldset><legend>Story and photographs</legend>
 {field('Our story · separate chapters with a blank line','story',{lines:8})}
 <p>Choose JPEG, PNG or WebP images. Up to 15 MB each and 60 MB in total.</p>
 {Object.entries({photo:'Cover photo',extra:'Gallery photos',card:'Invitation card'}).map(([name,label])=>
  <ImagePicker key={name} name={name} label={label} items={images[name]} change={items=>setImages(previous=>({...previous,[name]:items}))}/>
 )}
 {field('Wedding song link','song',url)}
 </fieldset>
 </Form><LivePreview draft={draft} images={images}/></div></section>
}

function GuestList({first,second,guests,slug}){
 const link=location.origin+(slug?'/'+slug:location.pathname)
 return <section><small>Private guest list</small><h2>{first} &amp; {second}</h2>
 <article>Bookmark this private page to return to your guest list.
 <label>Share this invitation<input readOnly value={link} onClick={e=>e.target.select()}/></label>
 <a href={link} target="_blank" rel="noreferrer">Preview invitation</a>
 <a href="/">New wedding</a></article>
 <article>{guests.length} responses · {guests.reduce((sum,g)=>sum+g.size,0)} attending</article>
 {guests.map((g,index)=><article key={index}><strong>{g.name}</strong> · {g.size?g.size+' attending':'Declined'}<br/>{g.note}</article>)}</section>
}

function Location({title,place}){
 const match=place.match(/^(\d{1,2}:\d{2} (?:AM|PM)), (.+)$/i)
 const address=match?match[2]:place
 return <><small>{title}</small><h2>{address}</h2>{match&&<p>{match[1]}</p>}<a target="_blank" rel="noreferrer" href={'https://maps.google.com/?q='+encodeURIComponent(address)}>Get directions ↗</a></>
}

function Countdown({date,names,start,timeLabel}){
 const [now,tick]=useState(Date.now)
 React.useEffect(()=>{
  const timer=setInterval(()=>tick(Date.now()),1000)
  return ()=>clearInterval(timer)
 },[])
 const seconds=Math.max(0,Math.floor((new Date(start||date+'T00:00')-now)/1000))
 const values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60]
 return <section id="countdown"><Sprig position="corner"/><small>Every day brings us closer</small>
 <h2>{seconds?<>Counting down<br/><i>to our wedding</i></>:'Our wedding day has arrived'}</h2>
 <div>{names} · {new Date(date+'T12:00').toLocaleDateString('en-GB',{dateStyle:'long'})}</div>
 {seconds>0&&<div className="clock">{['Days','Hours','Minutes','Seconds'].map((unit,index)=><div key={unit}>{String(values[index]).padStart(2,'0')}<small>{unit}</small></div>)}</div>}
 {start&&<p>{timeLabel}</p>}<a href="#day">Wedding details ↓</a></section>
}

const portraitTitles={
 '51-46':'A quiet moment in white',
 '52-33':'Side by side in red and gold',
 '52-27':'A portrait in white',
 '52-23':'A kiss in the mirror',
 '51-44':'Hand in hand in traditional dress'
}

const viewerPlugins=[Zoom,Counter,Captions,Fullscreen]

function Gallery({photo,extra,names}){
 const [index,setIndex]=useState(-1)
 const slides=React.useMemo(()=>[photo,...(extra||'').split(/\s+/)]
  .filter(url=>(previewing&&url.startsWith('blob:'))||url.startsWith('/media/')||url.startsWith('/sample-wedding/')||/^https:\/\//i.test(url))
  .map(src=>{
   const description=src.startsWith('/sample-wedding/')&&portraitTitles[src.slice(-9,-4)]||names
   return {src,description,alt:description===names?names:names+' · '+description}
  }),[photo,extra,names])
 if(!slides.length)return <div className="photos"><div>{names}<br/><small>Photographs coming soon</small></div></div>
 return <>
  <div className="photos">{slides.map((slide,i)=><article key={i}>
   <button type="button" aria-label={'Enlarge '+slide.description} onClick={()=>setIndex(i)}>
    <img src={slide.src} alt={slide.alt}/><span>↗</span>
   </button>
   <div className="caption"><span>{slide.description}</span><small>{String(i+1).padStart(2,'0')}</small></div>
  </article>)}</div>
  <Lightbox open={index>=0} close={()=>setIndex(-1)} index={Math.max(0,index)}
   slides={slides} plugins={viewerPlugins} controller={{closeOnBackdropClick:true,aria:true}}
   styles={{container:{backgroundColor:'rgba(15,32,25,.97)'}}}
   zoom={{maxZoomPixelRatio:3}}/>
 </>
}

function Sprig({position}){
 const upright=['portrait','replyLeaf','lastLeaf'].includes(position)
 return <svg aria-hidden="true" className={'sprig '+position} viewBox="0 0 120 200" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
  {upright?<g>
   <path d="M94 188 C91 157 48 96 45 35 M53 78 Q59 57 65 39 M64 105 L35 88 M71 132 L90 89 M85 157 L48 143 M87 162 L98 140 M91 175 L82 168"/>
   <path d="M65 39 C55 31 58 17 68 9 C77 20 75 31 65 39Z"/>
   <path d="M35 88 C19 90 8 80 7 63 C26 63 37 73 35 88Z"/>
   <path d="M90 89 C77 79 81 61 96 50 C106 67 101 80 90 89Z"/>
   <path d="M48 143 C30 146 18 135 17 118 C36 116 50 125 48 143Z"/>
   <path d="M98 140 C92 121 103 108 117 101 C120 119 115 132 98 140Z"/>
   <path d="M82 168 C68 172 56 166 51 151 C67 149 79 155 82 168Z"/>
  </g>:<g>
   <path d="M11 188 Q46 122 91 35 M22 167 L13 167 M34 144 L26 91 M44 125 L50 123 M52 110 L81 91 M65 85 L58 46 M78 60 L94 48"/>
   <path d="M13 167 C1 160 0 144 7 130 C20 139 23 154 13 167Z"/>
   <path d="M26 91 C10 84 9 65 18 49 C34 58 38 80 26 91Z"/>
   <path d="M50 123 Q61 99 93 108 Q82 132 50 123Z"/>
   <path d="M81 91 C78 74 94 60 115 61 Q113 88 81 91Z"/>
   <path d="M58 46 Q38 30 54 5 Q75 22 58 46Z"/>
   <path d="M94 48 Q91 26 118 21 Q118 44 94 48Z"/>
  </g>}
 </svg>
}
function Wedding({undated,first,second,date,time,story,photo,venue,reception,song,extra,edition:brand,fullNames,families,ceremony,colours,toast,citation,phones,card}){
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
 const [open,setOpen]=useState(false)
 const menuButton=React.useRef(null)
 React.useEffect(()=>{
  if(!open)return
  function dismiss(event){
   if(event.key==='Escape'){
    setOpen(false)
    menuButton.current?.focus()
   }
  }
  document.addEventListener('keydown',dismiss)
  return ()=>document.removeEventListener('keydown',dismiss)
 },[open])
 const names=first+' & '+second
 const day=undated?'Date to be announced':new Date(date+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})
 const ceremonyTime=time||(brand==='SAMPLE 2027'?'10:00':'')
 const timeLabel=previewing&&!ceremonyTime?'Time to be announced':ceremonyTime?new Date(date+'T'+ceremonyTime).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})+' · West Africa Time (UTC+1)':venue.split(',')[0]
 const edition=brand||(first+second+date.slice(0,4)).toUpperCase()
 return <>
 <nav id="top" className={open?'open':''} onClick={event=>{if(event.target.closest('a'))setOpen(false)}}><strong><span>{first[0]}<b>{second[0]}</b></span>{edition}<small>A celebration of love</small></strong>
 <div id="links"><a href="#">Home</a>{story&&<a href="#story">Our Story</a>}<a href="#gallery">Gallery</a><a href="#day">Wedding Details</a><a href="#reply" className="mobile">RSVP</a></div>
 <a href="#reply">RSVP</a>
 <button ref={menuButton} aria-expanded={open} aria-controls="links" aria-label={open?'Close navigation':'Open navigation'} onClick={()=>setOpen(!open)}><svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none"><path d={open?'M6 6L18 18M18 6L6 18':'M4 5H20M4 12H20M4 19H20'}/></svg></button></nav>
 <header><div><small>Together with our families</small>
 <small>{edition}　 /　 The wedding invitation</small>
 <h1>{first} <i>&amp;</i> {second}</h1>
 <div className="names">{fullNames?.[0]||first}<br/>&amp; {fullNames?.[1]||second}</div>
 <p>{ceremony||'We invite you to celebrate our wedding.'}</p>
 <div className="date">▦　{!undated&&new Date(date+'T12:00').toLocaleDateString('en-GB',{weekday:'long'})}, {day}</div>
 <div className="time">{timeLabel}</div>
 <div className="actions"><a href={story?'#story':'#invite'}>♡　{story?'Enter Our Love Story':'Open Invitation'}</a><a href="#reply">Celebrate with us　↗</a></div>
 <div className="fine">Your presence would mean the world to us.</div></div>
 <aside><small>The beginning of our forever</small>
 <figure><Sprig position="portrait"/>{photo?<img src={photo} alt="Wedding portrait"/>:<em>{first[0]} &amp; {second[0]}</em>}
 <b>WITH<i>love</i></b></figure>
 <em>{first} &amp; {second} · Our beautiful forever</em></aside></header> <section id="invite"><Sprig position="leftLeaf"/><Sprig position="rightLeaf"/><small>01 / The invitation</small><small>You are warmly invited</small>
 <h2>Together with love<br/><i>and our families</i></h2><i>✧</i>
 <div className="pair"><div><small>The family of</small>{families?.[0]||first}</div><div><small>The family of</small>{families?.[1]||second}</div></div>
 <p>We cordially invite you to the {ceremony||'wedding'} of our beloved children{undated?'. Wedding date to be announced.':' on '+day+'.'}</p><h3>{fullNames?.[0]||first}<br/><i>&amp;</i><br/>{fullNames?.[1]||second}</h3>{card&&<details><summary>View the original invitation</summary><img src={card} alt={edition+' invitation'}/></details>}<a href="#reply">RSVP</a></section>
 {story&&<section id="story"><small>02 / Our love story</small><div className="split"><div><small>{names}</small><h2>Our Love Story</h2><p>{story.split(/\n\s*\n/)[0]}</p>{photo&&<div className="storyPortrait"><img src={photo} alt={names}/><Sprig position="storyLeaf"/></div> }</div>
 <div className="timeline">{story.split(/\n\s*\n/).slice(1).filter(Boolean).map((chapter,index)=><div key={index}><small>Chapter {index+1}</small><h3>{chapter.split(/[.!?]/)[0]}</h3><p>{chapter.slice(chapter.split(/[.!?]/)[0].length+1).trim()}</p></div>)}<div><small>{day}</small><h3>Our wedding</h3></div></div></div></section>}
 {!undated&&<Countdown timeLabel={timeLabel} start={ceremonyTime?date+'T'+ceremonyTime+':00+01:00':undefined} date={date} names={names}/>}
 <section id="gallery"><small>03 / Our memories</small><div className="split"><div><small>Moments from our journey</small><h2>Our love,<br/><i>in photographs</i></h2></div><p>{names} · Select a photograph to see it in full.</p></div>
 <Gallery photo={photo} extra={extra} names={names}/></section>
 <section id="day"><small>04 / The wedding day</small><h2>The day we say <i>“I do.”</i></h2><p>▦　{day}</p>
 <h3>Wedding locations</h3><p>Find your way to the church and reception.</p><div className="pair"><div><Location title="Wedding ceremony" place={time?timeLabel.split(' · ')[0]+', '+venue:venue}/></div>
 {reception&&<div><Sprig position="receptionLeaf"/><Location title="Reception" place={reception}/></div>}</div>
 {colours&&<><h3>Colours of the day</h3><div className="palette">{colours.map(colour=><span key={colour}>{colour}</span>)}</div></>}
 {toast&&<blockquote><small>Toast</small>{toast}<cite>{citation}</cite></blockquote>}</section>
 <section id="reply"><small>05 / RSVP</small><div className="split"><div><small>{names}</small><Sprig position="replyLeaf"/><h2>Will you<br/><i>join us?</i></h2><p>Please let us know whether you can join us so we can plan for the day.</p><p>Your reply goes directly to our private guest list.</p> {phones&&<div className="contacts"><small>RSVP by phone</small>{phones.map(phone=><a key={phone} href={'tel:'+phone}>{phone}</a>)}</div>}</div> <Form button="Send my RSVP">
 </Form></div></section>
 {/^https:\/\//i.test(song)&&<section id="soundtrack"><small>06 / Our soundtrack</small><h2>Our Wedding Soundtrack</h2><article><Sprig position="songLeaf"/>♫　{names}<br/><a href={song} target="_blank" rel="noreferrer">Listen ↗</a></article></section>}
 <section id="closing"><Sprig position="lastLeaf"/><small>With love</small><h2>See you on<br/><i>our wedding day</i></h2><p>{names} · {day}</p><div className="endline"><span>{edition}</span><a href="#">Back to top ↑</a></div></section></>
}

const root=createRoot(document.getElementById('root'))
async function start(){
 if(previewing){
  window.addEventListener('message',event=>{
   if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='wedding-preview')return
   root.render(<Wedding {...event.data.data}/>)
  })
  return
 }
 if(!id)return root.render(<Create/>)
 const response=await fetch(api,{headers:{Authorization:token}})
 if(!response.ok)return root.render(<p>Invitation unavailable</p>)
 const wedding=await response.json()
 document.title=wedding.first+' & '+wedding.second
 root.render(token?wedding.guests?<GuestList {...wedding}/>:<p>Invalid private link</p>:<Wedding {...wedding}/>)
}
start().catch(()=>root.render(<p>Unable to load invitation. Please reload.</p>))
