import {invitationSlug} from '../links.mjs'
const MiB = 1024 * 1024

function json(value, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function imageType(file) {
  const head = new DataView(await file.slice(0, 24).arrayBuffer())
  if (head.getUint16(0) === 0xffd8 &&
      new DataView(await file.slice(-2).arrayBuffer()).getUint16(0) === 0xffd9) return 'image/jpeg'
  if (head.getBigUint64(0) === 0x89504e470d0a1a0an && head.getUint32(12) === 0x49484452) return 'image/png'
  if (head.getUint32(0) === 0x52494646 && head.getUint32(8) === 0x57454250) return 'image/webp'
  throw Error('Invalid image')
}

async function uploads(data, form) {
  const items = []
  let total = 0
  for (const field of ['photo','extra','card']) {
    const paths = (data[field] || '').split(/\s+/).filter(Boolean)
    if (paths.length > (field === 'extra' ? 20 : 1)) throw Error('Too many photos')
    for (const [index,path] of paths.entries()) {
      if (path !== 'upload') continue
      const file = form.get(field + index)
      if (!file?.size || file.size > 15 * MiB) throw Error('Invalid file')
      total += file.size
      if (total > 60 * MiB) throw Error('Too large')
      const key = 'media/' + crypto.randomUUID()
      items.push({key, file, mime: await imageType(file)})
      paths[index] = '/' + key
    }
    data[field] = paths.join(' ')
  }
  return items
}

async function saveWedding(env, data, files) {
  const key = crypto.randomUUID()
  const token = crypto.randomUUID()
  const stored = []
  try {
    for (const {key: asset,file,mime} of files) {
      await env.MEDIA.put(asset, file.stream(), {httpMetadata:{contentType:mime}})
      stored.push(asset)
    }
    const slug=invitationSlug(data)
    const link=env.DB.prepare('INSERT INTO invitation_links(slug,wedding) VALUES(?,?) ON CONFLICT DO NOTHING')
    const results=await env.DB.batch([
      env.DB.prepare('INSERT INTO weddings(id,token,details) VALUES(?,?,?)').bind(key,token,JSON.stringify(data)),
      link.bind(slug,key),
      link.bind(slug+'-'+key.slice(0,8),key),
      env.DB.prepare('SELECT slug FROM invitation_links WHERE wedding=?').bind(key)
    ])
    return json({key,token,slug:results[3].results[0]?.slug})
  } catch (error) {
    if (stored.length) await env.MEDIA.delete(stored)
    throw error
  }
}

async function api(request,env,id) {
  if (id && id.length !== 36) {
    const alias=await env.DB.prepare('SELECT wedding FROM invitation_links WHERE slug=?').bind(id).first()
    if(!alias)return json('Wedding unavailable',404)
    id=alias.wedding
  }
  const row = id && await env.DB.prepare('SELECT token,details FROM weddings WHERE id=?').bind(id).first()
  if (id && !row) return json('Wedding unavailable',404)
  if (request.method === 'GET' && row) {
    const details = JSON.parse(row.details)
    delete details.guests
    if (row.token && request.headers.get('Authorization') === row.token) {
      const guests = await env.DB.prepare('SELECT name,attending,size,note FROM guests WHERE wedding=? ORDER BY rowid DESC').bind(id).all()
      details.guests = guests.results
      details.slug = (await env.DB.prepare('SELECT slug FROM invitation_links WHERE wedding=?').bind(id).first())?.slug
    }
    return json(details)
  }
  const type = request.headers.get('content-type') || ''
  const multipart = !id && type.startsWith('multipart/form-data;')
  if (request.method !== 'POST' || (!multipart && type !== 'application/json')) return json('Invalid request',400)
  const length = request.headers.get('content-length')
  if (!length || Number(length) > (multipart ? 60 * MiB + 65536 : 12000)) return json('Too long',413)
  let data,files
  try {
    const form = multipart ? await request.formData() : null
    const details = form ? form.get('details') : await request.text()
    if (typeof details !== 'string' || details.length > 12000) return json('Too long',413)
    data = JSON.parse(details)
    if (!data || typeof data !== 'object' || Array.isArray(data)) return json('Invalid request',400)
    if (form) files = await uploads(data,form)
  } catch {
    return json('Invalid invitation or image',400)
  }
  const valid = field => typeof data[field] === 'string' && data[field].trim()
  if (!id) {
    if (!['first','second','date','venue'].every(valid) || !/^\d{4}-\d\d-\d\d$/.test(data.date) || isNaN(Date.parse(data.date))) return json('Check wedding details',400)
    delete data.guests
    return saveWedding(env,data,files || [])
  }
  if (!valid('name') || !['Yes','No'].includes(data.attending) || !['1','2','3','4','5'].includes(data.size)) return json('Check your response',400)
  await env.DB.prepare('INSERT INTO guests(wedding,name,attending,size,note) VALUES(?,?,?,?,?)')
    .bind(id,data.name.trim(),data.attending,data.attending === 'Yes' ? Number(data.size) : 0,String(data.note || '')).run()
  return json({saved:true})
}

export async function onRequest({request,env,next}) {
  const path = new URL(request.url).pathname
  const match = path.match(/^\/api\/([^/]*)$/)
  if (match) return api(request,env,match[1])
  if (path.startsWith('/media/') || /^\/[a-z0-9-]+\/photo_[\d_-]+\.jpg$/.test(path)) {
    const image = await env.MEDIA.get(path.slice(1))
    if (!image) return json('Image unavailable',404)
    return new Response(image.body,{headers:{
      'Content-Type':image.httpMetadata?.contentType || 'image/jpeg',
      'X-Content-Type-Options':'nosniff',
      'Cache-Control':'private, max-age=86400'
    }})
  }
  return next()
}
