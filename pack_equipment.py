from pathlib import Path
import json,sys

def lines(p):
    return [json.loads(x) for x in p.read_text(encoding='utf8').splitlines() if x.strip()]
def save(name,v):
    Path(name).write_bytes((json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n').encode('utf8'))
def pack(folder,complete=True):
    samples=lines(folder/'trial5.ndjson')
    yae=lines(folder/'yae5.ndjson')
    for rows in [samples,yae]:
        assert len(rows)==len({r[0] for r in rows})
        for key,d,axis,parts in rows:
            assert d>0 and len(parts)==4 and min(parts)>=0 and sum(parts)<=d+5
    assert len(samples)==8095
    if complete:
        assert len(yae)==12096
        assert len(set(x[0].split('/')[0] for x in yae))==32
    anchors=lines(folder/'extra5.ndjson')
    proof=lines(folder/'equip5.ndjson')
    assert len(anchors)==2974 and len(proof)==3672
    for rows in (anchors,proof):
        assert len(rows)==len({r[0] for r in rows})
        assert all(r[1]>0 and r[2] in ('','S','L') for r in rows)
    save('anchors.json',sorted(anchors))
    save('verified.json',sorted([[k,[d,a]] for k,d,a,parts in proof]))
    save('gear.json',json.loads((folder/'gear.json').read_bytes()))
    save('measurements.json',sorted(samples))
    save('yae.json',sorted(yae))
    print('measurements',len(samples),'Yae',len(yae))

if __name__=='__main__':pack(Path(sys.argv[1]),'--partial' not in sys.argv)
