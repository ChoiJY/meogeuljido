const attribution='<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
const source=fetch('https://tiles.openfreemap.org/planet',{signal:AbortSignal.timeout(6000)}).then(r=>r.json()).then(meta=>meta.tiles[0]).catch(()=>null)
const labels=L.DomUtil.create('div','neighborhood',map.getPane('mapPane'))
const anchors=new Map()
function extractLandmarks(layer,x,y){
 const result=[]
 if(!layer)return result
 for(let i=0;i<layer.length;i++){
 const f=layer.feature(i),p=f.properties,s=p.subclass,n=p['name:ko']||p.name
 if(!n||n.length>18||f.type!==1||/별관|주차장|분점|출입구/.test(n))continue
 const major=['townhall','department_store','mall','castle','stadium','arts_centre','bus_station'].includes(s)||s==='christian'&&/대성당$/.test(n)||s==='attraction'&&/궁$|종묘$|타워$|한옥마을$/.test(n)
 if(!major&&!['hospital','university','museum','theatre','library','marketplace','cinema','courthouse','convention_centre'].includes(s))continue
 const [lon,lat]=f.toGeoJSON(x,y,14).geometry.coordinates
 result.push([lat,lon,n==='서울특별시청'?'서울시청':n,major?-2:-1])
 }
 return result
}
function remember(x,y,l){
 anchors.set(x+'/'+y,extractLandmarks(l,x,y))
 if(anchors.size>24)anchors.delete(anchors.keys().next().value)
}
let loadingKey=''
async function nearby(){
 const z=map.getZoom()
 if(z<13||z>=14.5||$('#start')&&!$('#start').hidden)return
 const center=map.project(map.getCenter(),14).divideBy(256).floor(),key=center.x+'/'+center.y
 if(anchors.has(key)||loadingKey===key)return
 loadingKey=key
 try{
 const url=await source
 if(!url)return
 const r=await fetch(L.Util.template(url,{x:center.x,y:center.y,z:14}),{signal:AbortSignal.timeout(8500)})
 if(r.ok){remember(center.x,center.y,readMapTile(await r.arrayBuffer()).poi);queueNames()}
 }catch{}finally{if(loadingKey===key)loadingKey=''}
}
map.on('moveend',nearby)
function drawTile(canvas,buf,z,coords){
 const g=canvas.getContext('2d'),layers=readMapTile(buf)
 if(z===14)remember(coords.x,coords.y,layers.poi)
 g.scale(canvas.width/512,canvas.width/512);g.lineCap=g.lineJoin='round'
 g.fillStyle='#f2f3f5';g.fillRect(0,0,512,512)
 function each(id,cb){
 const l=layers[id];if(!l)return
 const scale=512/l.extent
 for(let i=0;i<l.length;i++){const f=l.feature(i);cb(f,f.properties.class,scale,f.properties)}
 }
 function path(f,s){
 g.beginPath()
 for(let ring of f.loadGeometry()){ring.forEach((p,i)=>i?g.lineTo(p.x*s,p.y*s):g.moveTo(p.x*s,p.y*s))}
 }
 function area(id,color){each(id,(f,c,s)=>{const fill=color(c);if(!fill||f.type!==3)return;path(f,s);g.fillStyle=fill;g.fill('evenodd')})}
 area('landuse',c=>({park:'#d9eed7',cemetery:'#ddeed8',university:'#eeeae2',school:'#f4eee2',pitch:'#d5ebd2',playground:'#d5ebd2',hospital:'#f3e8e7'})[c])
 area('park',()=> '#d9edd6')
 area('landcover',c=>c==='wood'?'#cbe8cd':'#d5edd2')
 area('water',()=> '#b8def9')
 each('waterway',(f,c,s)=>{if(c!=='river'&&c!=='stream')return;path(f,s);g.lineWidth=c==='river'?5:3;g.strokeStyle='#b8def9';g.stroke()})
 if(z>=14)area('building',()=> '#e7e9ed')
 const roads=[]
 each('transportation',(f,c,s,p)=>{
 if(f.type!==2||p.brunnel==='tunnel')return
 const w=({motorway:9,trunk:8,primary:7,secondary:5.5,tertiary:4,minor:2.5,service:z>=14?1.4:0,path:z>=14?1:0})[c]
 if(w)roads.push([f,s,w*(z<12?.55:1)])
 })
 for(const edge of [true,false])for(const [f,s,w] of roads){
 if(edge&&w<4)continue
 path(f,s);g.strokeStyle=edge?'#dee2e7':'#ffffff';g.lineWidth=w+(edge?1.7:0);g.stroke()
 }
 canvas.words=[]
 function word(f,s,name,rank){
 if(!name)return
 const line=f.loadGeometry()[0],p=line[Math.floor(line.length/2)]
 if(p&&p.x*s>=0&&p.x*s<512&&p.y*s>=0&&p.y*s<512)canvas.words.push([p.x*s,p.y*s,name,rank])
 }
 each('place',(f,c,s,p)=>{if((z<12&&['city','town','state','country'].includes(c))||(z>=12&&['suburb','quarter','neighbourhood','borough'].includes(c)))word(f,s,p['name:ko']||p.name,1)})
 if(z>=11)each('poi',(f,c,s,p)=>{if(c==='railway'&&p.name&&['subway','station','halt'].includes(p.subclass)){let n=p['name:ko']||p.name;word(f,s,/[가-힣]$/.test(n)&&!n.endsWith('역')?n+'역':n,0)}})
 if(z>=12)each('transportation_name',(f,c,s,p)=>{if(['primary','secondary','trunk'].includes(c))word(f,s,p['name:ko']||p.name,2)})
}
let pending=0
function queueNames(){cancelAnimationFrame(pending);pending=requestAnimationFrame(names)}
function names(){
 const rect=$('#map').getBoundingClientRect(),items=[],taken=[],seen=new Set()
 labels.replaceChildren()
 labels.style.width=rect.width+'px';labels.style.height=rect.height+'px'
 L.DomUtil.setPosition(labels,map.containerPointToLayerPoint([0,0]))
 if(!rect.width)return
 for(let e of document.querySelectorAll('.leaflet-marker-icon .place,.leaflet-marker-icon .tiny')){let b=e.getBoundingClientRect();taken.push([b.left-rect.left-10,b.top-rect.top-10,b.right-rect.left+10,b.bottom-rect.top+10])}
 for(let c of document.querySelectorAll('canvas.road')){
 if(!c.words)continue
 const b=c.getBoundingClientRect()
 for(let [x,y,n,r] of c.words)items.push([b.left-rect.left+x*b.width/512,b.top-rect.top+y*b.height/512,n,r])
 }
 const z=map.getZoom(),limit=Math.max(3,Math.round(rect.width*rect.height/(z>=16?30000:56000)))
 let count=0
 if(z>=13&&!fallback)for(const group of anchors.values())for(const [lat,lon,name,rank] of group){
 const {x,y}=map.latLngToContainerPoint([lat,lon])
 if(x>0&&y>0&&x<rect.width&&y<rect.height)items.push([x,y,name,rank])
 }
 for(let [x,y,n,r] of items.sort((a,b)=>a[3]-b[3])){
 if((r<0&&count>=limit)||n.length>10||seen.size>=Math.max(8,Math.round(rect.width*rect.height/21500)))continue
 if(x>rect.width-68&&y>rect.height-128)continue;if(rect.width<=740&&y<84)continue;const w=7*n.length+(r<0?12:6)
 if(x<w||y<16||x>rect.width-w||y>rect.height-18||seen.has(n)||taken.some(([a,b,c,d])=>x+w>a&&x-w<c&&y+10>b&&y-10<d))continue
 let tag=document.createElement('span');tag.className='word w'+r;tag.textContent=n;tag.style.left=x+'px';tag.style.top=y+'px'
 if(r<0){tag.className='word landmark';tag.insertAdjacentHTML('afterbegin',ic('Landmark'));count++}
 labels.append(tag);seen.add(n);taken.push([x-w-29,y-35,x+w+29,y+35])
 }
}
const Streets=L.GridLayer.extend({createTile(coords,done){
 const canvas=document.createElement('canvas')
 canvas.className='road';canvas.width=canvas.height=coords.z===15?1536:1024
 source.then(async url=>{
 if(!url)throw Error()
 const res=await fetch(L.Util.template(url,{x:coords.x,y:coords.y,z:coords.z-1}),{signal:AbortSignal.timeout(9500)})
 if(!res.ok)throw Error()
 drawTile(canvas,await res.arrayBuffer(),coords.z-1,coords)
 done(null,canvas);queueNames()
 }).catch(()=>{done(Error('map'),canvas)})
 return canvas
}})
const tiles=new Streets({tileSize:512,minZoom:1,maxZoom:19,maxNativeZoom:15,keepBuffer:1,attribution}).addTo(map)
map.setMinZoom(2)
let fallback=false
tiles.on('tileerror',()=>{
 if(fallback)return
 fallback=true
 setTimeout(()=>{map.removeLayer(tiles);labels.replaceChildren()
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map)
 },0)
})
map.on('move zoomend resize',queueNames)
