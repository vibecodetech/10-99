"""File: tests/browser/pocket_database_smoke.py — native IndexedDB browser regression.
Owns isolated temporary localhost fixture, not deployed game or GPU validation.
Depends on Python stdlib, Playwright Chromium, tsc, src/pocket/pocketDatabase.ts,
pocketStore.ts and pocketModel.ts. Consumer: manual engineering smoke invocation.
Local metres, no Earth state, external network, or persistent test data. Failures raise.
Knowledge: artifacts/r251-pocket-audit.md. Status: R251 uncommitted.
Run from repository root: python tests/browser/pocket_database_smoke.py
Optional CHROMIUM_EXECUTABLE and TSC environment variables select local executables.
"""
import functools
import http.server
import os
import pathlib
import subprocess
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]


def main():
    # Compile actual source modules, not an independent mock storage implementation.
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run([os.environ.get('TSC', 'tsc'), '--strict', '--target', 'es2022',
                        '--module', 'es2022', '--moduleResolution', 'bundler',
                        '--rewriteRelativeImportExtensions', '--outDir', folder,
                        'src/pocket/pocketDatabase.ts', 'src/pocket/pocketModel.ts',
                        'src/pocket/pocketStore.ts'], cwd=ROOT, check=True)
        pathlib.Path(folder, 'index.html').write_text('<!doctype html><title>Isolated database smoke</title>')
        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=folder))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as p:
                options = {'headless': True}
                if os.environ.get('CHROMIUM_EXECUTABLE'):
                    options['executable_path'] = os.environ['CHROMIUM_EXECUTABLE']
                browser = p.chromium.launch(**options)
                context = browser.new_context()
                url = f'http://127.0.0.1:{server.server_port}/'
                page = context.new_page(); page.goto(url)
                result = page.evaluate('''async () => {
                  const {PocketDatabase}=await import('/pocketDatabase.js');
                  const {newWorkspace,newObject}=await import('/pocketModel.js');
                  const check=(condition,label)=>{if(!condition)throw Error(label);};
                  const legacy={...newWorkspace('Legacy','asset'),revision:1,objects:[newObject('box')]};
                  const raw=JSON.stringify({schema:1,workspaces:[legacy],assets:[]});
                  localStorage.setItem('10-99.pocket.v1',raw);
                  const [a,b]=await Promise.all([PocketDatabase.open(),PocketDatabase.open()]);
                  check((await a.read()).workspaces.length===1,'migration');
                  const [one,two]=await Promise.all([a.save(newWorkspace('One','asset')),b.save(newWorkspace('Two','environment'))]);
                  check((await b.read()).workspaces.length===3,'concurrent unrelated saves');
                  const race=await Promise.allSettled([a.save({...one,name:'A'}),b.save({...one,name:'B'})]);
                  check(race.filter(x=>x.status==='fulfilled').length===1,'stale revision must lose');
                  const latest=(await a.read()).workspaces.find(w=>w.id===one.id);
                  check(latest.revision===2,'single revision advance');
                  const [v1,v2]=await Promise.all([a.publish(legacy),b.publish(legacy)]);
                  check(new Set([v1.version,v2.version]).size===2,'atomic version allocation');
                  const before=JSON.stringify(await a.read());
                  await a.publish(two).then(()=>{throw Error('empty accepted');},()=>{});
                  check(JSON.stringify(await b.read())===before,'aborted publish changed bytes');
                  await b.remove(legacy.id,legacy.revision);
                  check((await a.read()).assets.length===2,'snapshot deletion isolation');
                  check(localStorage.getItem('10-99.pocket.v1')===raw,'legacy bytes preserved');
                  a.close();b.close();
                  const c=await PocketDatabase.open();
                  check((await c.read()).workspaces.length===2,'no remigration');c.close();
                  return 'migration, concurrent saves, stale revision, version allocation, abort, snapshot retention, reopen';
                }''')
                page.reload()
                assert page.evaluate("async()=>{const {PocketDatabase}=await import('/pocketDatabase.js');const d=await PocketDatabase.open();const n=(await d.read()).workspaces.length;d.close();return n;}") == 2
                # A separate browser context has no migrated record; invalid legacy must not be overwritten.
                invalid = browser.new_context(); other = invalid.new_page(); other.goto(url)
                assert other.evaluate('''async()=>{localStorage.setItem('10-99.pocket.v1','{');const {PocketDatabase}=await import('/pocketDatabase.js');let failed=false;try{await PocketDatabase.open();}catch{failed=true;}return failed&&localStorage.getItem('10-99.pocket.v1')==='{';}''')
                invalid.close(); context.close(); browser.close()
                print('Pocket native IndexedDB PASS:', result, ', reload, corrupt legacy rejection')
        finally:
            server.shutdown(); server.server_close(); thread.join()


if __name__ == '__main__':
    main()
