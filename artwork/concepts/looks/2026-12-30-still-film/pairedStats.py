import json,sys,statistics as st
data=[json.loads(r) for r in open(sys.argv[1],encoding="utf-8-sig") if r.strip().startswith("{") and r.strip().endswith("}")]
for id in dict.fromkeys(r['id'] for r in data):
 sub=[r for r in data if r['id']==id]
 cases=list(dict.fromkeys(r['variant'] for r in sub));A=[r for r in sub if r['variant']=='base']
 print(id,'base',round(st.median(r['total'] for r in A),2),'ms','F,D',int(st.median(r['n'] for r in A)),int(st.median(r['dryN'] for r in A)))
 for v in cases:
  if v=='base':continue
  rows=[(p,q) for p in A for q in sub if p['rep']==q['rep'] and q['variant']==v]
  if rows:print(' ',v,' '.join('%s %+4.1f%%'%(k,100*st.median(q[k]/p[k]-1 for p,q in rows)) for k in ('total','median','p90','ratio') if all(p[k]>0 for p,q in rows)),sum(q['total']<p['total'] for p,q in rows),'/',len(rows))
