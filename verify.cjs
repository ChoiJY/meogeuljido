const fs=require('fs'),assert=require('assert'),s=fs.readFileSync('src/app.html','utf8'),data=JSON.parse(fs.readFileSync('src/seed'))
let db={lists:[{items:data,title:'서울'},{items:[data[1]],title:'중복'}]}
let rank=eval('(()=>{'+s.slice(s.indexOf('function tokens'),s.indexOf('const home='))+';return rank})()')
for(let [q,n] of [['명동 국수',1],['명동에서 한식 추천해줘',2],['서울 냉면',2],['명동 일식',0],['종로 메밀국수',1],['성수 카페',0]]){
let r=rank([...data,data[1]],q);console.log(q,r.map(a=>a.n));assert.equal(r.length,n)}
for(let [,source] of fs.readFileSync('public/hanip.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(source)
