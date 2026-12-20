// Three-way merge only when both devices kept the original folders and places intact.
function mergeListAdditions(previous, local, remote) {
  if (!Array.isArray(previous) || local.length !== previous.length || remote.length !== previous.length) return null
  const titles = previous.map(folder => folder.title)
  if (new Set(titles).size !== titles.length) return null
  const identity = place => JSON.stringify([place.n, place.x, place.y])
  const metadata = place => JSON.stringify([place.l ?? null, place.t ?? null, place.city ?? null])
  const index = items => new Map(items.map(place => [identity(place), place]))
  const preserves = (original, changed) =>
    [...original].every(([id, place]) => changed.has(id) && metadata(changed.get(id)) === metadata(place))

  const merged = []
  for (const [i, folder] of previous.entries()) {
    const left = local[i], right = remote[i]
    if (folder.title !== left.title || folder.title !== right.title) return null
    const original = index(folder.items), addedLocally = index(left.items), onServer = index(right.items)
    if (original.size !== folder.items.length || addedLocally.size !== left.items.length || onServer.size !== right.items.length) return null
    if (!preserves(original, addedLocally) || !preserves(original, onServer)) return null
    for (const [id, place] of addedLocally) {
      if (onServer.has(id) && metadata(onServer.get(id)) !== metadata(place)) return null
      if (!onServer.has(id)) onServer.set(id, place)
    }
    merged.push({...right, items:[...onServer.values()]})
  }
  return merged
}

// The static demo runs without an API. The server serves the same app and API on one origin.
const kakaoLoginImage = $('#account img')
let serverAccount = null
async function connectServerAccount() {
  if (base.shared || !/^https?:$/.test(location.protocol)) return
  const response = await fetch('/api/session', {headers:{Accept:'application/json'},cache:'no-store'})
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return
  const session = await response.json()
  if (typeof session.authenticated !== 'boolean') return
  const publicMapId = currentPublicMapId()
  const loginFailed = new URLSearchParams(location.search).get('login') === 'failed'
  const pending = readPendingMapLike()
  if (loginFailed) sessionStorage.removeItem(mapLikeIntentKey)
  if (session.authenticated && !publicMapId && pending && !loginFailed) {
    location.replace(publicMapUrl(pending.id))
    return
  }
  $('#discover').hidden = false
  const openingMap = publicMapId ? openPublicMap(publicMapId) : Promise.resolve()
  const button = $('#account')
  button.hidden = false
  if (!session.authenticated) {
    button.onclick = () => location.assign('/oauth2/authorization/kakao')
    if (loginFailed) accountStatus('카카오 로그인을 완료하지 못했어요.')
    return
  }
  const request = async (url, options={}) => {
    const result = await fetch(url,{cache:'no-store',...options,headers:{'X-CSRF-TOKEN':session.csrf,'Content-Type':'application/json'}})
    if (!result.ok) throw Object.assign(new Error('목록 요청 실패'),{status:result.status})
    return result
  }
  const load = async () => (await request('/api/lists')).json()
  const remote = await load()
  const draftKey = 'mealmap.account.'+remote.member+'.draft'
  let revision = remote.revision
  let confirmed = JSON.stringify(remote.lists)
  let busy = false
  function display(lists) {
    db={lists,tab:1}
    globalSearch=true
    sel=null
    render(true)
  }
  function restore(cloud,draft) {
    if (!draft || JSON.stringify(cloud.lists)===JSON.stringify(draft.lists)) return cloud.lists
    if (draft.revision===cloud.revision) return draft.lists
    const merged = mergeListAdditions(draft.previous, draft.lists, cloud.lists)
    if (merged) {
      accountStatus('두 기기에서 추가한 맛집을 같은 목록에 합쳤어요.')
      return merged
    }
    const localCopies=draft.lists.filter(f=>!cloud.lists.some(g=>JSON.stringify(f)===JSON.stringify(g)))
    accountStatus('다른 기기의 변경을 받았어요. 이 기기에서 바꾼 목록은 사본으로 보관했어요.')
    return cloud.lists.concat(localCopies.map(f=>({...f,title:f.title.slice(0,90)+' (기기 사본)'})))
  }
  async function save() {
    if (busy) return
    busy=true
    try {
      while (JSON.stringify(db.lists)!==confirmed) {
        const lists=structuredClone(db.lists)
        localStorage.setItem(draftKey,JSON.stringify({revision,previous:JSON.parse(confirmed),lists}))
        try {
          const result=await request('/api/lists',{method:'PUT',body:JSON.stringify({member:remote.member,revision,lists})})
          const saved=await result.json()
          revision=saved.revision
          const unchanged=JSON.stringify(db.lists)===JSON.stringify(lists)
          if (saved.lists) saved.lists.forEach((folder,i)=>folder.items.forEach((place,j)=>{
            if (!place.placeId) return
            lists[i].items[j].placeId=place.placeId
            if (unchanged) db.lists[i].items[j].placeId=place.placeId
          }))
          confirmed=JSON.stringify(lists)
        } catch(error) {
          if(error.status!==409)throw error
          const cloud=await load()
          if(cloud.member!==remote.member){location.reload();return}
          const merged=restore(cloud,{revision,previous:JSON.parse(confirmed),lists:db.lists})
          revision=cloud.revision
          confirmed=JSON.stringify(cloud.lists)
          display(merged)
        }
      }
      localStorage.removeItem(draftKey)
    } catch(error) {
      accountStatus(error.status===401?'세션이 만료됐어요. 다시 로그인해 주세요.':'서버에 저장하지 못했어요. 기기 사본을 보관했어요.')
    } finally {busy=false}
  }
  const draft=JSON.parse(localStorage.getItem(draftKey)||'null')
  const guest=db.lists
  const importGuest=!draft&&revision===0&&guest.some(f=>f.items.length)&&confirm('이 기기에 저장한 맛집을 내 계정에 가져올까요?')
  serverAccount={request,async syncedRevision(){
    await save()
    if(busy||JSON.stringify(db.lists)!==confirmed)throw new Error('목록 저장 중')
    return revision
  },persist(){
    if(JSON.stringify(db.lists)!==confirmed)localStorage.setItem(draftKey,JSON.stringify({revision,previous:JSON.parse(confirmed),lists:db.lists}))
    void save()
  }}
  if (publicMapId) db={lists:restore(remote,draft),tab:1}
  else display(importGuest?guest:restore(remote,draft))
  await save()
  await openingMap
  if (pending?.id === publicMapId && !loginFailed) {
    sessionStorage.removeItem(mapLikeIntentKey)
    if (publicMap?.id === publicMapId) await savePublicMapLike(publicMapId, pending.liked)
  } else if (publicMap) void refreshPublicMap(publicMap.id)
  button.classList.remove('kakao-login')
  button.removeAttribute('aria-label')
  button.textContent='내 계정'
  button.onclick=async()=>{
    let login=''
    try{
      const response=await fetch('/api/session',{cache:'no-store'})
      login=(await response.json()).lastLogin
    }catch{}
    const timestamp=login?new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'short'}).format(new Date(login.at)):''
    modal('내 계정',(login?'<p>마지막 로그인 · '+esc(login.device)+' · '+esc(timestamp)+'</p>':'')
      +'<button class="wide" id="logout">로그아웃</button>')
    $('#logout').onclick=async()=>{
      try {await request('/api/logout',{method:'POST'}); location.replace('/')}
      catch {dlg.close();accountStatus('로그아웃에 실패했어요. 연결을 확인해 주세요.')}
    }
  }
  async function refresh(){
    if(busy)return
    if(JSON.stringify(db.lists)!==confirmed){await save();return}
    try {
      const cloud=await load()
      if(cloud.member!==remote.member){location.reload();return}
      if(!busy&&JSON.stringify(db.lists)===confirmed&&cloud.revision>revision){
        revision=cloud.revision
        confirmed=JSON.stringify(cloud.lists)
        display(cloud.lists)
      }
    } catch {accountStatus('목록을 새로 불러올 수 없어요.')}
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh()})
  window.addEventListener('online',refresh)
}
function accountStatus(message){
  notice(message)
  const status=$('#msg')
  status.textContent=message
  status.hidden=false
}
connectServerAccount().catch(()=>accountStatus('계정 서버에 연결할 수 없어요.'))
