import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
const db=new DatabaseSync(process.env.RSVP_DB || 'weddings.db')
db.exec(`CREATE TABLE IF NOT EXISTS weddings(id TEXT PRIMARY KEY, token TEXT, details TEXT);
CREATE TABLE IF NOT EXISTS guests(wedding TEXT REFERENCES weddings(id), name TEXT, attending TEXT, size INTEGER, note TEXT)`)
const find=id=>db.prepare('SELECT * FROM weddings WHERE id=?').get(id)
createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost')
 const [,route,id]=url.pathname.split('/')
 function send(data,status=200){
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
  res.end(JSON.stringify(data))
 }
 try{
  if(route!=='api'){
   if(/^\/sample-wedding\/photo_2026-12-28_10-(51-44|51-46|52-23|52-27|52-33|52-35)\.jpg$/.test(url.pathname)){
    res.setHeader('Content-Type','image/jpeg')
    return res.end(readFileSync('.'+url.pathname))
   }
   const js=url.pathname==='/app.js'
   res.setHeader('Content-Type',js?'text/javascript':'text/html; charset=utf-8')
   return res.end(readFileSync(js?'app.js':'index.html'))
  }
  const row=id && find(id)
  if(id && !row)return send('Wedding unavailable',404)
  if(req.method==='GET' && row){
   const result=JSON.parse(row.details)
   if(req.headers.authorization===row.token)
    result.guests=db.prepare('SELECT name,attending,size,note FROM guests WHERE wedding=? ORDER BY rowid DESC').all(id)
   return send(result)
  }
  if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send('Invalid request',400)
  let body=''
  for await(const chunk of req.setEncoding('utf8')){
   body+=chunk
   if(body.length>12000)return send('Too long',413)
  }
  const data=JSON.parse(body)
  const valid=key=>typeof data[key]==='string' && data[key].trim()
  if(!id){
   if(!['first','second','date','venue'].every(valid)||!/^\d{4}-\d\d-\d\d$/.test(data.date)||isNaN(Date.parse(data.date)))return send('Check wedding details',400)
   const key=randomUUID(),token=randomUUID()
   db.prepare('INSERT INTO weddings VALUES(?,?,?)').run(key,token,body)
   return send({key,token})
  }
  if(!valid('name')||!['Yes','No'].includes(data.attending)||!['1','2','3','4','5'].includes(data.size))return send('Check your response',400)
  db.prepare('INSERT INTO guests VALUES(?,?,?,?,?)').run(id,data.name.trim(),data.attending,data.attending==='Yes'?Number(data.size):0,String(data.note||''))
  send({saved:true})
 }catch{send('Unable to process request',400)}
}).listen(Number(process.env.PORT||3000))

