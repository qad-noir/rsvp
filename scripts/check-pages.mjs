import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const base='http://127.0.0.1:3061'
const sample='/api/c7b37228-799d-4b6c-8890-a8810ec512e8'
const read=async(path,headers={})=>{
 const response=await fetch(base+path,{headers})
 assert.equal(response.status,200,path)
 return response.json()
}
const data=await read(sample)
assert.equal(data.edition,'SAMPLE 2027')
assert(!data.guests && !data.token)
const paths=[data.photo,...data.extra.split(' '),data.card]
assert.equal(paths.length,6)
for(const path of paths){
 const res=await fetch(base+path)
 assert.deepEqual(Buffer.from(await res.arrayBuffer()),readFileSync('.'+path))
}
const form=new FormData()
form.set('details',JSON.stringify({first:'Test',second:'Sample',date:'2028-02-01',venue:'Venue',photo:'upload',card:'upload',extra:'upload'}))
for(const field of ['photo0','card0','extra0'])form.set(field,new Blob([readFileSync('.'+data.photo)],{type:'image/jpeg'}),'image.jpg')
const result=await fetch(base+'/api/',{method:'POST',body:form})
assert.equal(result.status,200,await result.clone().text().then(t=>result.ok?'ok':t))
const {key,token}=await result.json()
const api='/api/'+key
const copy=await read(api)
for(const image of [copy.photo,copy.card,copy.extra]){
 assert(image.startsWith('/media/'))
 assert.deepEqual(Buffer.from(await (await fetch(base+image)).arrayBuffer()),readFileSync('.'+data.photo))
}
for(const attending of ['Yes','No']){
 const response=await fetch(base+api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test',attending,size:'3',note:'Hello'})})
 assert.equal(response.status,200)
}
assert.equal((await read(api)).guests,undefined)
assert.equal((await read(api,{Authorization:'wrong'})).guests,undefined)
assert.deepEqual((await read(api,{Authorization:token})).guests.map(item=>item.size),[0,3])
assert((await (await fetch(base+'/w/'+key)).text()).includes('id="root"'))
console.log('Sample and all assets verified. Upload, RSVP, guest privacy and direct links passed.')

