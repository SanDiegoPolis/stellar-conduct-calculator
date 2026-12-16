"""Create a pair of portable HTML files; no runtime fetch, package manager or server."""
import base64
from pathlib import Path
import json

def read(name):
    return Path(name).read_text(encoding='utf-8')

def script_data(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')

def build():
    data=json.loads(read('data.json'))
    demo={'count':{},'kits':data['kits'],'rows':[]}
    for gold in [5,9,14,21,35]:
        group=[r for r in data['rows'] if r[0]==gold]
        demo['count'][gold]=len(group)
        demo['rows'].append(max(group,key=lambda x:x[1]))
    images=['data:image/webp;base64,'+base64.b64encode(Path('assets',str(i)+'.webp').read_bytes()).decode('ascii') for i in range(11)]
    dest=Path('dist')
    dest.mkdir(exist_ok=True)
    for home in [False,True]:
        values={'TITLE':'星超导配队 | 项目介绍' if home else '星超导配队计算器',
                'CALC':'' if home else 'current','HOME':'current' if home else '',
                'MAIN':read('show.html' if home else 'calc.html'),'CSS':read('styles.css'),
                'ENGINE':read('solver.js'),'IMAGES':script_data(images),
                'DATA':script_data(demo if home else data),
                'COMMON':read('common.js'),'APP':read('site.js' if home else 'app.js')}
        page=read('layout.html')
        for k,v in values.items():page=page.replace('@@'+k+'@@',v)
        assert '@@' not in page
        (dest/('index.html' if home else 'calculator.html')).write_text(page,encoding='utf-8')
if __name__=='__main__':build()
