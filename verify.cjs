const fs=require('fs'),assert=require('assert'),s=fs.readFileSync('src/app.html','utf8'),data=JSON.parse(fs.readFileSync('src/seed'))
let db={lists:[{items:data,title:'서울'},{items:[data[1]],title:'중복'}]}
let rank=eval('(()=>{'+s.slice(s.indexOf('function tokens'),s.indexOf('const home='))+';return rank})()')
for(let [q,n] of [['명동 국수',1],['명동에서 한식 추천해줘',2],['서울 냉면',2],['명동 일식',0],['종로 메밀국수',1],['성수 카페',0]]){
let r=rank([...data,data[1]],q);console.log(q,r.map(a=>a.n));assert.equal(r.length,n)}
for(let [,source] of fs.readFileSync('public/hanip.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(source)

const account = fs.readFileSync('src/server-account.js','utf8')
const merge = new Function(account.slice(0,account.indexOf('// The static demo'))+'return mergeListAdditions')()
const place = n => ({n,x:37.56,y:126.98})
const folder = (...items) => [{title:'내 맛집',items}]
const original = folder(place('우래옥'))
const phone = folder(place('우래옥'),place('명동교자'))
const desktop = folder({...place('우래옥'),l:null},place('필동면옥'))
for (const [local,remote] of [[phone,desktop],[desktop,phone]]) {
  const merged = merge(original,local,remote)
  assert.deepEqual(merged.map(f=>f.title),['내 맛집'])
  assert.deepEqual(merged[0].items.map(p=>p.n).sort(),['명동교자','우래옥','필동면옥'].sort())
}
assert.equal(merge(original,folder(),desktop),null)
assert.equal(merge(original,folder({...place('우래옥'),t:'수정한 메모'}),desktop),null)
assert.equal(merge(original,phone,folder(place('우래옥'),{...place('명동교자'),t:'다른 메모'})),null)
assert.equal(merge(original,phone,phone)[0].items.length,2)
