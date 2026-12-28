import { DatabaseSync } from 'node:sqlite'
import { execFileSync } from 'node:child_process'
import { mkdtempSync,writeFileSync,rmSync,statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const id='c7b37228-799d-4b6c-8890-a8810ec512e8'
const db=new DatabaseSync(process.env.RSVP_DB || 'weddings.db',{readOnly:true})
const wedding=db.prepare('SELECT id,token,details FROM weddings WHERE id=?').get(id)
db.close()
if(!wedding || JSON.parse(wedding.details).edition!=='SAMPLE 2027')throw Error('Sample missing')
const {photo,extra,card}=JSON.parse(wedding.details)
const paths=[photo,...extra.split(/\s+/),card]
if(paths.length!==6 || paths.some(path=>!/^\/sample-wedding\/photo_[\d_-]+\.jpg$/.test(path)||!statSync('.'+path).size))throw Error('Check all six sample assets')
const target=process.argv.includes('--remote')?'--remote':'--local'
function wrangler(...args){
 execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args,target],{stdio:'inherit'})
}
const temp=mkdtempSync(join(tmpdir(),'sample-wedding-'))
try{
 const sql=join(temp,'sample.sql')
 const quote=value=>"'"+value.replaceAll("'","''")+"'"
 // Only the sample record is copied. Preserve the host link and any existing cloud RSVPs.
 writeFileSync(sql,'INSERT INTO weddings(id,token,details) VALUES('+[id,wedding.token,wedding.details].map(quote).join(',')+') ON CONFLICT(id) DO UPDATE SET details=excluded.details;')
 if(!process.argv.includes('--details-only'))for(const path of paths){
  wrangler('r2','object','put','rsvp-photos'+path,'--file','.'+path,'--content-type','image/jpeg')
 }
 wrangler('d1','execute','rsvp-weddings','--file',sql,'--yes')
}finally{
 rmSync(temp,{recursive:true,force:true})
}

