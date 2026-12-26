"""把畫面上會出現的字做成小字型。字型檔取自 google/fonts（SIL OFL）。用法：python3 tools/fonts.py huninn.ttf serif.ttf"""
import re, sys, glob, subprocess, os
root = os.path.join(os.path.dirname(__file__), '..')
text = ''.join(open(f, encoding='utf8').read() for f in glob.glob(root + '/src/*.js') + [root + '/index.html'])
code = ''.join(sorted(set(re.sub(r'[^\u2e80-\u9fff\uff00-\uffef\u3000-\u303f]', '', text)))) + ''.join(chr(c) for c in range(32, 127)) + '×−…·，。：！？「」　'
os.makedirs(root + '/src/fonts', exist_ok=True)
for src, out, wght in ((sys.argv[1], 'huninn', None), (sys.argv[2], 'serif', 900)):
    if wght:
        subprocess.run(['fonttools', 'varLib.instancer', src, f'wght={wght}', '-o', '/tmp/inst.ttf', '-q'], check=True); src = '/tmp/inst.ttf'
    subprocess.run(['pyftsubset', src, '--text=' + code, '--flavor=woff2', f'--output-file={root}/src/fonts/{out}.woff2', '--layout-features=*'], check=True)
    print(out, os.path.getsize(f'{root}/src/fonts/{out}.woff2') // 1024, 'KB')
