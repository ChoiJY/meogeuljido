const validPublicMapId=id=>typeof id==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)
const currentPublicMapId=()=>{
 const id=new URLSearchParams(location.search).get('map')
 return validPublicMapId(id)?id:null
}
const publicMapUrl=id=>'/'+(id?'?map='+encodeURIComponent(id):'')
const publicMapEndpoint=id=>'/api/public-maps/'+encodeURIComponent(id)
let mapOpenVersion=0

function clearPublicMap(){
 mapOpenVersion++
 publicMap=null
 if(currentPublicMapId())history.replaceState(null,'',publicMapUrl())
 $('#folders').disabled=false
 $('#add').hidden=false
 $('#map-like').hidden=true
 $('#unpublish').hidden=true
}

async function readPublicMap(id){
 const response=await fetch(publicMapEndpoint(id),{cache:'no-store'})
 if(!response.ok)throw Object.assign(new Error('지도를 열 수 없어요.'),{status:response.status})
 return response.json()
}

function publicMapActions(){
 const button=$('#map-like')
 button.innerHTML=(publicMap.liked?'♥':'♡')+' '+publicMap.likeCount
 button.setAttribute('aria-pressed',String(publicMap.liked))
 button.setAttribute('aria-label',(publicMap.liked?'지도 좋아요 취소':'지도 좋아요')+' · '+publicMap.likeCount+'개')
 button.hidden=false
 $('#unpublish').hidden=!publicMap.owner
}

async function refreshPublicMap(id){
 try{
  const result=await readPublicMap(id)
  if(publicMap?.id===id){publicMap=result;publicMapActions()}
 }catch{}
}

async function openPublicMap(id){
 const version=++mapOpenVersion
 try{
  const result=await readPublicMap(id)
  if(version!==mapOpenVersion)return
  publicMap=result
  if(currentPublicMapId()!==id)history.replaceState(null,'',publicMapUrl(id))
  dlg.close()
  openMap()
  globalSearch=false
  q.value=''
  sel=null
  expand(false)
  rows.scrollTop=0
  $('#add').hidden=true
  $('#folders').disabled=true
  publicMapActions()
  render(true)
 }catch(error){
  if(version===mapOpenVersion)accountStatus(error.status===404?'공개가 종료됐거나 존재하지 않는 지도예요.':'공개 지도를 불러올 수 없어요.')
 }
}

$('#discover').onclick=async()=>{
 modal('공개 지도','<p>지도를 불러오고 있어요…</p><div id="public-map-results"></div>')
 const results=$('#public-map-results')
 try{
  const response=await fetch('/api/public-maps',{cache:'no-store'})
  if(!response.ok)throw new Error()
  const maps=await response.json()
  if(!results.isConnected)return
  results.previousElementSibling.hidden=true
  results.innerHTML=maps.length?maps.map(m=>'<button class="option" data-public-map="'+esc(m.id)+'">'
   +ic('Map')+esc(m.title)+'<small class="push">'+m.placeCount+'곳 · ♡ '+m.likeCount+'</small></button>').join('')
   :'<p>아직 공개된 지도가 없어요.</p>'
  results.querySelectorAll('button').forEach(button=>button.onclick=()=>openPublicMap(button.dataset.publicMap))
 }catch{if(results.isConnected)results.previousElementSibling.textContent='공개 지도를 불러올 수 없어요.'}
}

const mapLikeIntentKey='mealmap.pendingMapLike'
function readPendingMapLike(){
 try{
  const intent=JSON.parse(sessionStorage.getItem(mapLikeIntentKey))
  return validPublicMapId(intent?.id)&&typeof intent.liked==='boolean'&&intent.expiresAt>Date.now()?intent:null
 }catch{return null}
}

function promptMapLogin(id,liked){
 modal('좋아요를 남기려면 로그인해 주세요','<p>로그인하면 지금 보던 지도로 돌아와요.</p>'
  +'<button class="kakao-login" id="login-kakao" aria-label="카카오 로그인"></button>')
 $('#login-kakao').append(kakaoLoginImage.cloneNode())
 $('#login-kakao').onclick=()=>{
  sessionStorage.setItem(mapLikeIntentKey,JSON.stringify({id,liked,expiresAt:Date.now()+10*60*1000}))
  location.assign('/oauth2/authorization/kakao')
 }
}

$('#map-like').onclick=async()=>{
 if(!publicMap)return
 const {id,liked}=publicMap
 if(!serverAccount)return promptMapLogin(id,true)
 await savePublicMapLike(id,!liked)
}

async function savePublicMapLike(id,liked){
 const button=$('#map-like')
 button.disabled=true
 try{
  const response=await serverAccount.request(publicMapEndpoint(id)+'/like',{method:'PUT',body:JSON.stringify({liked})})
  const result=await response.json()
  if(publicMap?.id===id){publicMap=result;publicMapActions()}
 }catch(error){
  if(error.status===401)promptMapLogin(id,liked)
  else notice('좋아요를 저장하지 못했어요.')
 }finally{button.disabled=false}
}

$('#unpublish').onclick=async()=>{
 if(!serverAccount||!publicMap?.owner||!confirm('이 지도의 공개를 종료할까요? 공유 링크와 좋아요도 삭제돼요.'))return
 try{
  await serverAccount.request(publicMapEndpoint(publicMap.id),{method:'DELETE'})
  showHome()
  accountStatus('지도 공개를 종료했어요.')
 }catch{notice('공개를 종료하지 못했어요.')}
}

async function copyPublicMap(id){
 const url=new URL(publicMapUrl(id),location.origin).href
 modal('공개 지도 링크','<input id="public-link" aria-label="공개 지도 주소" readonly value="'+esc(url)+'"><button class="wide dark" id="copy-public">링크 복사</button>')
 $('#copy-public').onclick=async()=>{
  try{await navigator.clipboard.writeText(url);$('#copy-public').textContent='복사했어요'}
  catch{$('#public-link').select()}
 }
}

async function publishPublicMap(folderIndex){
 const button=$('#publish')
 button.disabled=true
 try{
  const revision=await serverAccount.syncedRevision()
  const response=await serverAccount.request('/api/public-maps',{
   method:'POST',body:JSON.stringify({revision,folderIndex})
  })
  const {id}=await response.json()
  await openPublicMap(id)
  await copyPublicMap(id)
 }catch{
  if(button.isConnected)button.textContent='공개하지 못했어요. 다시 시도'
 }finally{button.disabled=false}
}
