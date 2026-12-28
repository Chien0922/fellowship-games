import test from 'node:test'
import assert from 'node:assert/strict'

// Specification check only. Enumerate final team counts independently of pick order.
function feasible(n,teams,men,maleCaptains){
  const quotas=count=>[...new Set([Math.floor(count/teams),Math.ceil(count/teams)])]
  const sizes=quotas(n)
  const finals=quotas(men).flatMap(m=>quotas(n-men).map(f=>[m,f]))
    .filter(([m,f])=>sizes.includes(m+f))
  // One captain per team. Teams with the same captain gender are interchangeable.
  let totals=new Set([0])
  const radix=n+1
  for(let i=0;i<teams;i++){
    const next=new Set()
    for(const [m,f] of finals){
      if((i<maleCaptains?m:f)===0)continue
      for(const key of totals){
        const existingMen=Math.floor(key/radix), existingWomen=key%radix
        if(existingMen+m<=men&&existingWomen+f<=n-men)next.add(key+m*radix+f)
      }
    }
    totals=next
  }
  return totals.has(men*radix+n-men)
}
test('選秀規格：8–40 人的 12,027 種隊數、性別與隊長起始組合均可完成分隊',()=>{
  let cases=0
  for(let n=8;n<=40;n++){
    for(let k=Math.ceil(n/6);k<=Math.floor(n/4);k++){
      for(let m=0;m<=n;m++){
        for(let c=Math.max(0,k-(n-m));c<=Math.min(k,m);c++){
          assert(feasible(n,k,m,c),JSON.stringify({n,k,m,c}))
          cases++
        }
      }
    }
  }
  assert.equal(cases,12027)
  assert.equal(feasible(10,2,1,2),false)
})
