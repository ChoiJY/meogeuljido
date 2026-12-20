async function mountPlaceExtras(place) {
  const introduction = dlg.querySelector('p')
  if (base.shared || !/^https?:$/.test(location.protocol)) return
  const query = new URLSearchParams({name:place.n,lat:place.x,lon:place.y})
  let details
  try {
    const response = await fetch('/api/places/resolve?'+query,{cache:'no-store'})
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return
    details = await response.json()
  } catch {return}
  if (!dlg.open || !introduction.isConnected) return
  const identified = {...place,placeId:details.placeId}
  mountPlaceMenu(identified)
  mountPlaceRating(identified)
  if (details.summary && /^https:\/\//.test(details.sourceUrl)) {
    const description = document.createElement('section')
    description.className = 'place-facts'
    const text = document.createElement('p')
    text.textContent = details.summary
    const source = document.createElement('a')
    source.href = details.sourceUrl
    source.textContent = details.sourceLabel
    source.target = '_blank'
    source.rel = 'noopener'
    description.append(text,source)
    introduction.after(description)
  }
}

function mountPlaceMenu(place) {
  const placeId = place.placeId || db.lists.flatMap(folder=>folder.items).find(item=>same(item,place))?.placeId
  if (!placeId || base.shared || !/^https?:$/.test(location.protocol)) return
  const section = document.createElement('section')
  section.hidden = true
  section.className = 'place-facts menu-facts'
  dlg.querySelector('p').after(section)
  const endpoint = '/api/places/'+encodeURIComponent(placeId)+'/menu'
  function renderMenu(items) {
    if (!section.isConnected || !items.length) return
    const heading = document.createElement('h3')
    heading.textContent = '메뉴'
    section.replaceChildren(heading)
    for (const item of items) {
      const row = document.createElement('div')
      row.className = 'menu-row'
      const name = document.createElement('span')
      name.textContent = item.name
      row.append(name)
      if (item.topPick) {
        const badge = document.createElement('span')
        badge.className = 'menu-pick'
        badge.textContent = '먹픽'
        row.append(badge)
      }
      if (item.priceKrw != null) {
        const price = document.createElement('span')
        price.textContent = item.priceKrw.toLocaleString('ko-KR')+'원'
        row.append(price)
      }
      const like = document.createElement(serverAccount ? 'button' : 'span')
      like.className = 'menu-like'
      like.textContent = (item.liked?'♥ ':'♡ ')+item.likeCount
      if (serverAccount) {
        like.setAttribute('aria-label',item.name+' 좋아요 '+item.likeCount+'개')
        like.setAttribute('aria-pressed',String(item.liked))
        like.onclick = async () => {
          section.querySelectorAll('button').forEach(b=>b.disabled=true)
          try {
            const response = await serverAccount.request(endpoint+'/'+item.id+'/like',
              {method:'PUT',body:JSON.stringify({liked:!item.liked})})
            renderMenu(await response.json())
          } catch {notice('메뉴 좋아요를 저장하지 못했어요.')}
          finally {section.querySelectorAll('button').forEach(b=>b.disabled=false)}
        }
      }
      row.append(like)
      section.append(row)
    }
    for (const url of new Set(items.map(item=>item.sourceUrl))) {
      if (!/^https:\/\//.test(url)) continue
      const source = document.createElement('a')
      source.href = url
      source.target = '_blank'
      source.rel = 'noopener'
      source.textContent = '메뉴 출처'
      section.append(source)
    }
    section.hidden = false
  }
  const request = serverAccount ? serverAccount.request(endpoint) : fetch(endpoint,{cache:'no-store'})
  request.then(response=>response.ok && response.headers.get('content-type')?.includes('application/json') ? response.json() : [])
    .then(renderMenu).catch(()=>{})
}
