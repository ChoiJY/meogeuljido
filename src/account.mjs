import {createClient} from '@supabase/supabase-js'
export function connectAccount({url, publicKey, button, readLists, displayLists, guestLists, notify}) {
  const client = createClient(url, publicKey, {auth:{flowType:'pkce',storageKey:'meogeuljido-auth'}})
  let owner = null
  let hydrated = false
  let pending = false
  let running = false
  let revision = 0
  let snapshot = ''
  let generation = 0
  let repeat = false
  const empty = () => [{title:'내 맛집',items:[]}]
  const cacheKey = () => 'meogeuljido-draft:' + owner

  function remember(lists) {
    localStorage.setItem(cacheKey(), JSON.stringify({revision,lists}))
  }
  function changed() {
    if (!owner) return false
    if (JSON.stringify(readLists()) !== snapshot) {
      pending = true
      remember(readLists())
      sync()
    }
    return true
  }
  async function sync() {
    if (!owner) return
    if (running) {repeat = true; return}
    const version = generation
    const id = owner
    running = true
    try {
      const table = client.from('saved_lists')
      if (!pending || !hydrated) {
        const {data,error} = await table.select('lists,revision').eq('owner_id',id).maybeSingle()
        if (error) throw error
        if (generation !== version) return
        const draft = JSON.parse(localStorage.getItem(cacheKey()) || 'null')
        revision = data?.revision || 0
        const guest = guestLists()
        const importGuest = !data && !draft && guest.some(list => list.items.length)
          && confirm('이 기기에 저장한 맛집을 내 카카오 계정으로 가져올까요?')
        let lists = data?.lists || (importGuest ? guest : empty())
        snapshot = JSON.stringify(lists)
        if (draft && JSON.stringify(draft.lists) !== snapshot) {
          if (draft.revision === revision) lists = draft.lists
          else {
            // Keep both device versions on a conflicting write.
            const different = draft.lists.filter(list => !lists.some(remote => JSON.stringify(remote) === JSON.stringify(list)))
            lists = [...lists,...different.map(list => ({...list,title:list.title+' (기기 사본)'}))]
            notify('동시에 편집한 목록을 기기 사본으로 보관했어요.')
          }
          pending = true
          remember(lists)
        } else pending = importGuest
        displayLists(lists)
        hydrated = true
      }
      if (!pending) return
      const lists = structuredClone(readLists())
      const next = revision + 1
      const request = revision
        ? table.update({lists,revision:next}).eq('owner_id',id).eq('revision',revision)
        : table.insert({owner_id:id,lists,revision:next})
      const {data,error} = await request.select('revision').maybeSingle()
      if (generation !== version) return
      if (error && error.code !== '23505') throw error
      if (!data) {hydrated = false;repeat = true;return}
      revision = data.revision
      snapshot = JSON.stringify(lists)
      pending = JSON.stringify(readLists()) !== snapshot
      if (pending) {remember(readLists());repeat = true}
      else localStorage.removeItem(cacheKey())
    } catch {
      if (version === generation) notify('동기화 연결을 확인해 주세요. 다시 연결하면 재시도해요.')
    } finally {
      running = false
      if (repeat) {repeat = false;queueMicrotask(sync)}
    }
  }
  async function accountAction() {
    if (!owner) {
      const redirectTo = location.origin + location.pathname
      const {error} = await client.auth.signInWithOAuth({provider:'kakao',options:{redirectTo}})
      if (error) notify('카카오 연결을 시작할 수 없어요.')
      return
    }
    if (confirm('이 기기에서 로그아웃할까요?')) {
      const {error} = await client.auth.signOut({scope:'local'})
      if (error) notify('로그아웃에 실패했어요.')
    }
  }
  button.hidden = false
  button.onclick = accountAction
  client.auth.onAuthStateChange((_event,session) => {
    const id = session?.user.id || null
    if (id === owner) return
    generation++
    owner = id
    pending = false
    hydrated = false
    revision = 0
    button.textContent = owner ? '로그아웃' : '카카오로 시작하기'
    if (!owner) {displayLists(guestLists());return}
    displayLists(empty())
    // A lock is held during the auth callback.
    setTimeout(sync,0)
  })
  window.addEventListener('online',sync)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
  return {changed}
}
