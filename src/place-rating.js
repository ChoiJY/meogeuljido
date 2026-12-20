function mountPlaceRating(place) {
  const placeId = place.placeId || db.lists.flatMap(folder=>folder.items).find(item=>same(item,place))?.placeId
  if (!placeId || base.shared || !/^https?:$/.test(location.protocol)) return
  const section = document.createElement('section')
  section.hidden = true
  section.className = 'place-facts'
  dlg.querySelector('p').after(section)
  const endpoint = '/api/places/'+encodeURIComponent(placeId)+'/rating'
  async function update(score) {
    let response
    try {
      response = serverAccount ? await serverAccount.request(endpoint, score === undefined ? {} :
        {method:'PUT',body:JSON.stringify({score})}) : await fetch(endpoint,{cache:'no-store'})
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return
      const result = await response.json()
      if (!section.isConnected) return
      const summary = document.createElement('h3')
      summary.textContent = serverAccount ? '내 별점' : '아직 평가가 없어요'
      if (result.count) {
        const title = dlg.querySelector('h2')
        let badge = title.querySelector('.place-rating-label')
        if (!badge) {
          badge = document.createElement('small')
          badge.className = 'place-rating-label'
          title.append(badge)
        }
        badge.textContent = '★ '+Number(result.average).toFixed(1)+' ('+result.count+')'
        badge.setAttribute('aria-label','평균 '+result.average+'점, 평가 '+result.count+'개')
      }
      const controls = document.createElement('div')
      controls.className = 'rating-stars'
      controls.setAttribute('role','group')
      controls.setAttribute('aria-label','내 별점')
      if (serverAccount) for (let i=1;i<=5;i++) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = i<=result.myScore ? '★' : '☆'
        button.setAttribute('aria-label',i+'점')
        button.setAttribute('aria-pressed',String(i===result.myScore))
        button.onclick = async () => {
          controls.querySelectorAll('button').forEach(control=>control.disabled=true)
          try {await update(i)}
          finally {controls.querySelectorAll('button').forEach(control=>control.disabled=false)}
        }
        controls.append(button)
      }
      section.replaceChildren(summary,controls)
      section.hidden = !serverAccount && Boolean(result.count)
    } catch {if (score !== undefined) notice('별점을 저장하지 못했어요. 다시 시도해 주세요.')}
  }
  void update()
}
