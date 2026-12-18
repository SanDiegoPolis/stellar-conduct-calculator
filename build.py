"""Create a pair of portable HTML files; no runtime fetch, package manager or server."""
import argparse
import base64
import gzip
import hashlib
from pathlib import Path
import json
import re

def read(name):
    return Path(name).read_text(encoding='utf-8')

def script_data(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')

ENGINE_SHA256 = 'f52ac56a836c57641fdfd8211755d6bae4483993ee72eafd31234239ba9a7c7c'
ENGINE_BYTES = 5058194

def offline(runtime_html=None):
    # Local-only client cache, kept out of source control. Never embed a HAR directly.
    runtime=Path('.cache/engine.gz')
    if runtime_html is not None:
        # A previously published complete page supplies the pinned engine;
        # discard its worker and rebuild using the current source.
        page = runtime_html.read_text(encoding='utf-8')
        match = re.search(r'<script id="local-lib" type="application/octet-stream">([A-Za-z0-9+/=]+)</script>', page)
        if match is None:
            raise ValueError('Reference page has no simulation engine')
        payload = gzip.decompress(base64.b64decode(match.group(1), validate=True))
        engine = payload[:ENGINE_BYTES]
        if payload[ENGINE_BYTES:ENGINE_BYTES+2] != b';\n':
            raise ValueError('Unexpected simulation package')
    elif runtime.exists():
        engine = gzip.decompress(runtime.read_bytes())
    else:
        print('Offline runner not available; using the bundled static and simulated records.')
        return ''
    if hashlib.sha256(engine).hexdigest()!=ENGINE_SHA256:
        raise ValueError('Unexpected engine version')
    return base64.b64encode(gzip.compress(engine+b';\n'+Path('worker.js').read_bytes(),mtime=0)).decode('ascii')

def build(runtime_html=None):
    data=json.loads(read('data.json'))
    demo=json.loads(read('demos.json'))
    images=['data:image/webp;base64,'+base64.b64encode(Path('assets',str(i)+'.webp').read_bytes()).decode('ascii') for i in range(12)]
    catalog=json.loads(read('templates.json'))
    baseline=[row for f in ['simulations.json','yae.json','anchors.json'] for row in json.loads(read(f))]
    demoWeapons=json.loads(read('verified.json'))
    version=hashlib.sha256()
    for name in ['worker.js','templates.json','gear.json','planner.js','equipment.js','calibration.json','extended.json']:
        version.update(read(name).encode('utf-8'))
    assets='\n'.join('const '+n+'='+script_data(v)+';' for n,v in [
        ('EXTENDED',json.loads(read('extended.json'))),('CALIBRATION',json.loads(read('calibration.json'))),('AUDIT_VERSION','stellar-dps-'+version.hexdigest()[:16]),('CATALOG',catalog),('GEAR',json.loads(read('gear.json'))),
        ('MEASURED',json.loads(read('measurements.json'))+json.loads(read('refines.json'))),('PRECALC',baseline),('CHECKED',demoWeapons)])
    dest=Path('dist')
    dest.mkdir(exist_ok=True)
    for home in [False,True]:
        values={'TITLE':'星超导配队 | 项目介绍' if home else '星超导配队计算器',
                'CALC':'' if home else 'current','HOME':'current' if home else '',
                'MAIN':read('show.html' if home else 'calc.html'),'CSS':read('styles.css') + (read('show.css') if home else ''),
                'ENGINE':read('solver.js'),'IMAGES':script_data(images),
                'DATA':script_data(demo if home else data),
                'COMMON':read('common.js'),'APP':read('site.js' if home else 'app.js'),
                'EXTRA':'' if home else '\n'.join([read('planner.js'),read('equipment.js'),read('accuracy.js'),assets,read('ranking.js'),read('supplement.js')]),
                'LOCAL_LIB':'' if home else offline(runtime_html)}
        page=read('layout.html')
        for k,v in values.items():page=page.replace('@@'+k+'@@',v)
        assert '@@' not in page
        (dest/('index.html' if home else 'calculator.html')).write_text(page,encoding='utf-8')
if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--runtime-html', type=Path, help='Verified published calculator page containing the pinned engine')
    build(parser.parse_args().runtime_html)
