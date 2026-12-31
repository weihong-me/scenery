"""Build the static Pages tree. Run from the repository root, using esbuild 0.25.12."""
from pathlib import Path
import re, shutil, sys, subprocess, hashlib, json
out=Path('dist')
if out.is_symlink() or out.resolve().parent!=Path.cwd().resolve():
    raise SystemExit('Invalid build directory')
manifest=json.loads(Path('tools/assets.json').read_text(encoding='utf-8'))
for item,digest in manifest.items():
    path=Path(item)
    if not path.resolve().is_relative_to(Path('assets').resolve()) or hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
        raise SystemExit('Unverified runtime asset: '+item)
if out.exists() and any(p.is_symlink() for p in out.rglob('*')):
    raise SystemExit('Unexpected link in dist')
exe = sys.argv[1] if len(sys.argv)>1 else (shutil.which('esbuild') or str(Path('node_modules/.bin/esbuild').resolve()))
files = ['app.js','style.css','index.html','.nojekyll','meshopt-license.md']
out.mkdir(exist_ok=True)
subprocess.run([exe,'app=js/main.js','--splitting','--define:__YU7_STATIC__=true','--chunk-names=parts/[name]','--bundle','--minify','--format=esm','--charset=utf8','--legal-comments=inline',
    '--tsconfig=tools/paths.json',f'--outdir={out}'],check=True)
# esbuild preserves comments and indentation inside GLSL literals. Include
# shared shader chunks and interpolated materials. Keep directives on their
# own lines and leave anything containing nontrivial JS expressions alone.
def trim_glsl(match):
    shader=match[1]
    if '\\' in shader or '\n' not in shader or '://' in shader:
        return match[0]
    static=re.sub(r'\$\{(?:[\w$]+|[0-9.*]+)\}', '', shader)
    main='void main(' in shader
    if '$' in static or not main and not re.match(r'\s*(?:uniform |varying |attribute |precision |#include |vec[234] |float )',static):
        return match[0]
    lines=(line.split('//',1)[0].strip() for line in shader.splitlines())
    lead='\n' if not main and shader.startswith('\n') else ''
    return '`'+lead+'\n'.join(line for line in lines)+'\n`'

# Standalone worker for the high-detail valley. Both module URLs are relative.
subprocess.run([exe,'js/valley-prep.js','--bundle','--format=esm','--minify',f'--outfile={out}/parts/valley-prep.js'],check=True)
files.append('parts/valley-prep.js')

for bundle in [out/'app.js',out/'parts/chunk.js',out/'parts/waterfront.js']:
    if bundle.parent!=out: files.append(bundle.relative_to(out))
    source=bundle.read_text(encoding='utf8')
    # Limit vendor processing to explicit shader properties.
    prefix=r'(?<=Shader:)' if bundle.name=='chunk.js' else ''
    source=re.sub(prefix+r'`([^`]+)`',trim_glsl,source)
    bundle.write_bytes(source.encode('utf8'))
subprocess.run([exe,'css/style.css','--minify',f'--outfile={out}/style.css'],check=True)
# Live scenes only. No decoder, pre-recorded clips or separate film score.
html = re.sub(r'<script type="importmap">.*?</script>','',Path('index.html').read_text(encoding='utf8'),flags=re.S)
# A single revision across the entry module, its dynamic imports, the
# vendor preload and the stylesheet avoids mixing cached deployments.
modules=[out/f for f in files if str(f).endswith(('.js','.css'))]
rev=hashlib.sha256(b''.join(p.read_bytes() for p in modules)).hexdigest()[:12]
suffix='?r='+rev
for path in modules:
    if path.suffix=='.js':
        content=path.read_text(encoding='utf8')
        for folder in ('./parts/','./'):
            for name in ('chunk','waterfront','valley-prep'):
                key=folder+name+'.js"'
                content=content.replace(key,key[:-1]+suffix+'"')
        path.write_bytes(content.encode('utf8'))
html=html.replace('</head>',f'<link rel="modulepreload" href="./parts/chunk.js{suffix}" /></head>')
html=html.replace('./js/main.js','./app.js'+suffix).replace('./css/style.css','./style.css'+suffix)
(out/'index.html').write_text(html,encoding='utf8')
(out/'.nojekyll').touch()

for src,dst in [('tools/sw.js','sw.js'),('vendor/three/LICENSE','three-license.txt'),
                ('vendor/meshopt/LICENSE.md','meshopt-license.md'),('LICENSE','code-license.txt'),
                ('NOTICE.md','NOTICE.md'),('tools/legacy-entry.html','scenery/index.html'),
                ('tools/not-found.html','404.html')]+[(n,n) for n in manifest]:
    (out/dst).parent.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(src,out/dst)
    files.append(dst)
notice=out/'NOTICE.md'
content=notice.read_text(encoding='utf-8')
for source,published in [('LICENSE','code-license.txt'),('vendor/three/LICENSE','three-license.txt'),
                         ('vendor/meshopt/LICENSE.md','meshopt-license.md')]:
    content=content.replace(']('+source+')',']('+published+')')
notice.write_text(content,encoding='utf-8')
for ref in re.findall(r'\]\(([^)]+)\)',content):
    if not ref.startswith('https://') and not (out/ref).is_file():
        raise SystemExit('Broken license notice: '+ref)
generated={Path(f).as_posix() for f in files}
actual={p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file()}
if generated!=actual:
    raise SystemExit('Unexpected files in dist. Build in a clean checkout: '+str(actual^generated))
print(len(actual),'files,',sum((out/f).stat().st_size for f in actual),'bytes')
