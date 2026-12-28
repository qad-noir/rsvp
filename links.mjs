export function invitationSlug(data){
 const title=String(data.edition||'').trim() || data.first+'-'+data.second
 const slug=title.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,'-').slice(0,48).replace(/^-|-$/g,'')
 const reserved=['api','w','media','sample-wedding','admin','preview','create','assets','functions']
 return !slug || reserved.includes(slug) || /^[a-f0-9-]{36}$/.test(slug)?'wedding':slug
}
