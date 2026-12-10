"""File: tests/browser/title_changelog_ui.py — isolated real Chromium notes UI.
Frontend test, owns browser fixture only; depends on tsc, Playwright, Chromium,
production-proposed titleChangelogView.ts, titleChangelog.css, releaseNotes.json.
Tests modal keyboard ownership, history, text escaping, close and disposal;
no world/renderer/HUD integration claim. CSS pixels, exact versions. Temporary
compiled files removed; failures propagate. Docs r146-title-changelog-contract.md, r147-release-notes-audit.md.
Status: isolated DOM fixture, not full game acceptance.
"""
import json
import re
import os
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[2]
# Real game identity, not a version frozen into the fixture. Prefer locked compiler.
version_match = re.search(r"^export const GAME_VERSION = '([^']+)';$", (root/'src/releaseVersion.ts').read_text(), re.M)
assert version_match, 'Missing canonical baked release version'
version = version_match.group(1)
compiler = root/'node_modules/.bin/tsc'
if not compiler.is_file():
    compiler = os.environ.get('TEN99_SCOPED_TSC')
    if not compiler:
        raise RuntimeError('Locked TypeScript compiler missing; scoped compiler override must be explicit')
with tempfile.TemporaryDirectory() as directory:
    # Compile the actual dependency-free TS component, not a reimplementation.
    # Explicit isolated project avoids CLI behavior changes when the root tsconfig exists.
    config = {'compilerOptions': {'strict':True,'target':'es2022','module':'es2022','lib':['ES2023','DOM'],'rootDir':str(root/'src/ui'),'outDir':directory,'types':[]}, 'files':[str(root/'src/ui/titleChangelogView.ts')]}
    config_path = Path(directory)/'tsconfig.json'
    config_path.write_text(json.dumps(config))
    subprocess.run([str(compiler), '--project', str(config_path)], check=True)
    source = (Path(directory)/'titleChangelogView.js').read_text()
notes = json.loads((root/'src/releaseNotes.json').read_text())['releases']
# Add hostile markup only in the test fixture; actual production notes are unchanged.
assert notes[0]['version'] == version and len(notes) >= 2
notes[0]['backend'].append('<img src=x onerror="window.injected=true">')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('TEN99_CHROMIUM'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    try:
        page=browser.new_page(viewport={'width':390,'height':650})
        page.set_content('<main id="title"><button id="enter">Enter World</button></main>')
        page.add_style_tag(content=(root/'src/ui/titleChangelog.css').read_text())
        page.add_script_tag(type='module',content=source+'\nwindow.View=TitleChangelogView;')
        page.wait_for_function('typeof window.View === "function"')
        page.evaluate('''({notes,version})=>{window.starts=0;window.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='Enter')window.starts++});document.querySelector('#enter').onclick=()=>window.starts++; window.view=new window.View(notes,version);document.querySelector('#title').append(window.view.element);}''',{'notes':notes,'version':version})
        opener=page.get_by_role('button',name='Changelog',exact=True)
        dialog=page.get_by_role('dialog',name='10-99 release changelog')
        opener.click();expect(dialog).to_be_visible()
        expect(dialog).to_contain_text('Frontend / playable world');expect(dialog).to_contain_text('Backend / world engine')
        expect(dialog).to_contain_text(f'v{version}');expect(dialog).to_contain_text('<img src=x')
        assert dialog.locator('img').count()==0 and not page.evaluate('Boolean(window.injected)')
        assert page.evaluate('document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth+1')
        # Space on focused modal and key events on selector must not reach global entry.
        dialog.get_by_role('combobox').select_option('1');expect(dialog).to_contain_text(f'v{notes[1]["version"]}')
        dialog.get_by_role('combobox').press('Space');page.keyboard.press('Escape')
        if dialog.is_visible():page.keyboard.press('Escape')
        expect(dialog).not_to_be_visible();assert page.evaluate('window.starts')==0
        expect(opener).to_be_focused();opener.click();expect(dialog).to_contain_text(f'v{version}')
        dialog.get_by_role('button',name='Close changelog').click();expect(dialog).not_to_be_visible()
        opener.click();page.evaluate('window.view.close()');expect(dialog).not_to_be_visible()
        opener.click();page.evaluate('window.view.dispose();window.view.dispose()');expect(dialog).not_to_be_visible();expect(opener).to_have_count(0)
        assert page.evaluate('''notes=>{try{new window.View(notes,'invalid-release');return false}catch(e){return /version mismatch/.test(e.message)}}''',notes)
        print('TITLE CHANGELOG DOM PASS: mobile modal, sections, history, escaped text, keyboard ownership, focus, close, disposal, stale version rejection')
    finally:browser.close()
