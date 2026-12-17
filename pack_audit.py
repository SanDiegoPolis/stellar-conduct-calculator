"""Verify exact-key coverage and build reproducible correction and validation data."""
import sys,json,statistics as stats
from pathlib import Path
from collections import Counter

def save(path,data):
    Path(path).write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n',encoding='utf-8')
def loadfile(path): return json.loads(path.read_bytes())
def read_results(root,*names):
    out={}
    for name in names:
        for l in (root/name).read_text(encoding='utf-8').splitlines():
            if not l.endswith(']'): raise ValueError('Partial log line')
            k,d,a=json.loads(l)
            assert k not in out and type(d)==int and d>0 and a in ('L','S',''),k
            out[k]=[d,a]
    return out
def stats_for(e):
    if not e:return None
    a=sorted(abs(x) for x in e)
    return dict(n=len(e),high=sum(x>0 for x in e),low=sum(x<0 for x in e),equal=e.count(0),
                bias=stats.mean(e),mae=stats.mean(a),median=stats.median(a),p95=a[int(.95*len(a))],worst=max(a))
def pack(root,partial):
    cohort=loadfile(root/'audit-list.json')
    new=read_results(root,'audit-real.ndjson','audit-control.ndjson')
    assert len(cohort)==38604==len({r[0].split('@')[0] for r in cohort})
    assert len(new)==len(cohort) or partial
    table=[]
    measurements={}
    errors=[]
    for key,raw,g,lead,stock,prev in cohort:
        if key not in new and partial: continue
        actual,axis=new[key]
        if prev:assert prev==new[key],key
        assert (lead==4)==bool(axis) and raw>0
        measurements[key.partition('@')[0]]=actual/raw
        table.append([key,raw,actual,axis])
        errors.append((raw/actual-1,lead,g,stock,key))
    checks=loadfile(root/'audit-holdout.json')
    extra=read_results(root,'audit-validate.ndjson')
    assert len(extra)==len(checks)==3581
    test=[]
    for key,raw,g,lead,ti,kind,prior in checks:
        actual,axis=extra[key]
        p=key.partition('@')[0]
        assert key not in new
        if kind=='new':
            assert p not in measurements
            adjusted=raw
        elif p not in measurements and partial:continue
        else:adjusted=int(raw*measurements[p]+.5)
        test.append([key,raw,adjusted,actual,axis,kind])
    metrics=dict(overall=stats_for([r[0] for r in errors]),
                 carry={str(i):stats_for([r[0] for r in errors if r[1]==i]) for i in (0,1,4)},
                 stock=stats_for([r[0] for r in errors if r[3]]),
                 gold={str(i):stats_for([r[0] for r in errors if r[2]==i]) for i in range(1,36)},
                 crosscheck={})
    for name in ('ref','exclude','new','changed','all'):
        batch=[x for x in test if x[-1]==name or name=='all' or (name=='changed' and x[-1]!='new')]
        metrics['crosscheck'][name]=[stats_for([x[j]/x[3]-1 for x in batch]) for j in (1,2)]
    print('Paired runs',len(table),'Independent checks',len(test),'partial',partial)
    print(metrics['overall'])
    if not partial:
        assert len(test)==3581
        # Further verification for previous quick leaderboard winners and for independent checks.
        leaders=loadfile(root/'audit-highest.json')
        leader_scores=read_results(root,'audit-leaders.ndjson')
        assert len(leaders)==len(leader_scores)
        extra_table=[[key,v,*leader_scores[key]] for key,v,g,lead in leaders]
        assert not set(leader_scores)&set(new)
        assert not set(extra)&set(new)
        top=loadfile(root/'audit-tops.json')
        assert len(top)==35
        full={**new,**leader_scores}
        metrics['leaders']=stats_for([f/full[k][0]-1 for g,k,f,*_ in top])
        metrics['added_leaders']=len(extra_table)
        metrics['leader_rows']=[[g,k,f,*full[k]] for g,k,f,*_ in top]
        for key,raw,_,actual,axis,_ in test:
            if key not in leader_scores:extra_table.append([key,raw,actual,axis])
            else:assert leader_scores[key]==[actual,axis]
        save('extended.json',extra_table)
        print('previous leaders',metrics['leaders'],'extra rows',len(extra_table))
        save('validation.json',test)
        save('audit-stats.json',metrics)
    save('calibration.json',table)
if __name__=='__main__':pack(Path(sys.argv[1]),'--partial' in sys.argv)
