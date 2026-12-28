import {invitationSlug} from './links.mjs'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {readFileSync,existsSync} from 'node:fs'
const db=new DatabaseSync(process.env.RSVP_DB || 'weddings.db')
db.exec(`CREATE TABLE IF NOT EXISTS weddings(id TEXT PRIMARY KEY, token TEXT, details TEXT);
CREATE TABLE IF NOT EXISTS guests(wedding TEXT REFERENCES weddings(id), name TEXT, attending TEXT, size INTEGER, note TEXT)`)
db.exec('CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY, wedding TEXT REFERENCES weddings(id), mime TEXT, content BLOB)')
db.exec(readFileSync('migrations/0002_links.sql','utf8'))
const limit=60*1024*1024

function imageType(bytes){
 if(bytes.length>=4&&bytes.readUInt16BE(0)===0xffd8&&bytes.readUInt16BE(bytes.length-2)===0xffd9)return 'image/jpeg'
 if(bytes.length>=24&&bytes.readBigUInt64BE(0)===0x89504e470d0a1a0an&&bytes.toString('ascii',12,16)==='IHDR')return 'image/png'
 if(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')return 'image/webp'
 throw Error('Invalid image')
}

async function collectImages(data,form){
 const images=[]
 let total=0
 for(const field of ['photo','extra','card']){
  const paths=(data[field]||'').split(/\s+/).filter(Boolean)
  if(paths.length>(field==='extra'?20:1))throw Error('Too many images')
  for(const [index,path] of paths.entries()){
   if(path!=='upload')continue
   const file=form.get(field+index)
   if(!file?.size||file.size>15*1024*1024)throw Error('Invalid upload')
   total+=file.size
   if(total>limit)throw Error('Upload too large')
   const bytes=Buffer.from(await file.arrayBuffer())
   const asset=randomUUID()
   images.push([asset,imageType(bytes),bytes])
   paths[index]='/media/'+asset
  }
  data[field]=paths.join(' ')
 }
 return images
}

const find=id=>db.prepare('SELECT * FROM weddings WHERE id=?').get(id)
createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost')
 const [,route,pathId]=url.pathname.split('/')
 function send(data,status=200){
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
  res.end(JSON.stringify(data))
 }
 try{
  if(route==='media'){
   const image=db.prepare('SELECT mime,content FROM images WHERE id=?').get(id)
   if(!image)return send('Image unavailable',404)
   res.writeHead(200,{'Content-Type':image.mime,'X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=86400'})
   return res.end(image.content)
  }
  if(route!=='api'){
   const portrait=/^\/[a-z0-9-]+\/photo_[\d_-]+\.jpg$/.test(url.pathname)
   const template=/^\/template\/[a-z]+\.jpg$/.test(url.pathname)
   if(portrait||template){
    const file='.'+url.pathname
    if(!existsSync(file))return send('Image unavailable',404)
    res.setHeader('Content-Type','image/jpeg')
    return res.end(readFileSync(file))
   }
   if(url.pathname==='/app.css'){
    res.setHeader('Content-Type','text/css')
    return res.end(readFileSync('app.css'))
   }
   const js=url.pathname==='/app.js'
   res.setHeader('Content-Type',js?'text/javascript':'text/html; charset=utf-8')
   return res.end(readFileSync(js?'app.js':'index.html'))
  }
  const id=pathId && (db.prepare('SELECT wedding FROM invitation_links WHERE slug=?').get(pathId)?.wedding||pathId)
  const row=id && find(id)
  if(id && !row)return send('Wedding unavailable',404)
  if(req.method==='GET' && row){
   const result=JSON.parse(row.details)
   if(req.headers.authorization===row.token)
    result.guests=db.prepare('SELECT name,attending,size,note FROM guests WHERE wedding=? ORDER BY rowid DESC').all(id)
   if(result.guests)result.slug=db.prepare('SELECT slug FROM invitation_links WHERE wedding=?').get(id)?.slug
   return send(result)
  }
  const type=req.headers['content-type']||''
  const multipart=!id&&type.startsWith('multipart/form-data;')
  if(req.method!=='POST'||(!multipart&&type!=='application/json'))return send('Invalid request',400)
  const max=multipart?limit+65536:12000
  if(Number(req.headers['content-length'])>max)return send('Too long',413)
  const chunks=[]
  let length=0
  for await(const chunk of req){
   length+=chunk.length
   if(length>max)return send('Too long',413)
   chunks.push(chunk)
  }
  const body=Buffer.concat(chunks)
  const form=multipart?await new Response(body,{headers:{'Content-Type':type}}).formData():null
  const details=form?form.get('details'):body.toString('utf8')
  if(typeof details!=='string'||details.length>12000)return send('Too long',413)
  const data=JSON.parse(details)
  const valid=key=>typeof data[key]==='string' && data[key].trim()
  if(!id){
   if(!['first','second','date','venue'].every(valid)||!/^\d{4}-\d\d-\d\d$/.test(data.date)||isNaN(Date.parse(data.date)))return send('Check wedding details',400)
   const key=randomUUID(),token=randomUUID()
   const images=form?await collectImages(data,form):[]
   let slug=invitationSlug(data)
   db.exec('BEGIN')
   try{
    db.prepare('INSERT INTO weddings VALUES(?,?,?)').run(key,token,JSON.stringify(data))
    const add=db.prepare('INSERT INTO invitation_links(slug,wedding) VALUES(?,?) ON CONFLICT DO NOTHING')
    if(!add.run(slug,key).changes){
     slug+='-'+key.slice(0,8)
     if(!add.run(slug,key).changes)slug=null
    }
    const save=db.prepare('INSERT INTO images VALUES(?,?,?,?)')
    for(const [asset,mime,bytes] of images)save.run(asset,key,mime,bytes)
    db.exec('COMMIT')
   }catch(error){
    db.exec('ROLLBACK')
    throw error
   }
   return send({key,token,slug})
  }
  if(!valid('name')||!['Yes','No'].includes(data.attending)||!['1','2','3','4','5'].includes(data.size))return send('Check your response',400)
  db.prepare('INSERT INTO guests VALUES(?,?,?,?,?)').run(id,data.name.trim(),data.attending,data.attending==='Yes'?Number(data.size):0,String(data.note||''))
  send({saved:true})
 }catch{send('Unable to process request',400)}
}).listen(Number(process.env.PORT||3000))
