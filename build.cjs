const fs=require('fs'),luc=require('lucide'),read=p=>fs.readFileSync(p.startsWith('node_modules/')?p:'src/'+p,'utf8')
let icons={}
for(let n of 'Soup Landmark ArrowUp Search Plus X Bookmark Check MapPin Share2 ChevronDown List Map Pencil Trash2 Crosshair Minus ArrowUpRight Copy Download FolderPlus LocateFixed ChevronLeft Utensils CalendarCheck'.split(' '))icons[n]=luc[n].map(([tag,a])=>'<'+tag+' '+Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
let html=read('app.html')
for(let [k,v] of Object.entries({decoder:require('esbuild').buildSync({entryPoints:['src/vector.mjs'],bundle:true,minify:true,write:false}).outputFiles[0].text,map:read('map.js'),extra:read('extra.css'),icons:JSON.stringify(icons),css:read('leaflet.css'),js:read('leaflet.js').split('//# sourceMappingURL')[0],license:read('license')+read('node_modules/@mapbox/point-geometry/LICENSE')+read('node_modules/@mapbox/vector-tile/LICENSE.txt')+read('node_modules/pbf/LICENSE')+read('node_modules/lucide/LICENSE'),seed:read('seed')}))html=html.replace('@@'+k,()=>v)
const url = process.env.SUPABASE_URL
const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY
if (Boolean(url) !== Boolean(publicKey)) throw Error('Set both Supabase public configuration variables')
if (url && (!url.startsWith('https://') || !publicKey.startsWith('sb_publishable_'))) throw Error('Expected HTTPS URL and publishable key')
const sdk = url ? require('esbuild').buildSync({entryPoints:['src/account.mjs'],bundle:true,minify:true,format:'iife',globalName:'MealAccounts',write:false}).outputFiles[0].text : ''
html = html.replace('@@accountSDK',()=>sdk).replace('@@accountConfig',()=>JSON.stringify(url ? {url,publicKey} : null))
fs.mkdirSync('public',{recursive:true})
fs.writeFileSync('public/index.html',html)
fs.writeFileSync('public/hanip.html',html)
fs.writeFileSync('public/preview.html',html.replace('if(location.hash==="#preview"||base.shared)', 'if(location.pathname.endsWith("preview.html")||base.shared)'))
