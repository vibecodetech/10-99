"""File: tests/browser/title_changelog_hud_wiring.py — actual HUD modal wiring test.
Frontend integration fixture. Depends on real hudController.ts, titleChangelogView.ts,
releaseVersion.ts, releaseNotes.json, titleChangelog.css, TypeScript CLI and Playwright.
Owns disposable source copies and explicit test doubles for unrelated HUD dependencies.
Consumer: isolated UI validation, not production build/typecheck/render/physics acceptance.
Units: release strings, CSS pixels; no geographical values. Local data modules only; no network.
Failures propagate; closes browser and removes temp files. Docs r147-release-notes-audit.md.
Status: scoped production HUD wiring regression, not complete gameplay smoke.
"""
import json
import base64
import posixpath
import re
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
# Stub only imported subsystems unrelated to the title changelog; never ship them.
STUBS = {
    'geodesy/customaryUnits.ts': 'export const formatDistance=String,formatMph=String;',
    'world/narcoWorldRepo.ts': 'export const narcoWorldRepo={getNativeDestinationIndex:()=>[]};',
    'geospatial/titleDestinationCatalogue.ts': 'export const buildTitleDestinationCatalogue=()=>[]; export type TitleDestination=never;',
    'geospatial/geospatialPipeline.ts': 'export class GeospatialPipeline {}',
    'types.ts': 'export type AppMode="title"|"playing"|"paused";',
    'ui/devDrawerView.ts': 'export class DevDrawerView {element=document.createElement("div");dispose(){} }',
    'ui/fullMapView.ts': 'export class FullMapView {element=document.createElement("div");isOpen(){return false;}dispose(){} }',
    'ui/minimapView.ts': 'export class MinimapView {element=document.createElement("div");dispose(){} }',
    'ui/titleSpawnView.ts': '''export class TitleSpawnView {
      element=document.createElement('div'); private enter;
      constructor(_catalogue,enter){this.enter=enter;const b=document.createElement('button');
      b.textContent='Enter World';b.onclick=()=>this.start();this.element.append(b);}
      start(){return this.enter(17.4956,-88.1864);}
    }''',
}


def compile_fixture(directory: Path) -> Path:
    """Compile the actual HUD and changelog using disposable dependencies, noCheck explicit."""
    src = directory/'src'
    for name in ('ui/hudController.ts', 'ui/titleChangelogView.ts', 'releaseVersion.ts', 'releaseNotes.json'):
        target = src/name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT/'src'/name, target)
    for name, content in STUBS.items():
        target = src/name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content)
    # Isolated compile is a runtime wiring fixture, not the project's locked strict typecheck.
    config = {'compilerOptions': {'target':'es2022','module':'es2022','moduleResolution':'bundler',
        'resolveJsonModule':True,'rewriteRelativeImportExtensions':True,'noCheck':True,
        'outDir':'out','rootDir':'src'},'include':['src/**/*.ts']}
    (directory/'tsconfig.json').write_text(json.dumps(config))
    compiler = ROOT/'node_modules/.bin/tsc'
    if not compiler.is_file():
        compiler = os.environ.get('TEN99_SCOPED_TSC')
        if not compiler:
            raise RuntimeError('Locked compiler unavailable; specify scoped compiler explicitly')
    subprocess.run([str(compiler), '--project', str(directory/'tsconfig.json')], check=True)
    return directory/'out'


def exercise(out: Path):
    """Mount the emitted HUD and test doubles using local data modules."""
    fixture = '''<!doctype html><main id="ui-root"></main><style>.hidden{display:none!important}</style>
    <script type="module">
      import {HudController} from '@fixture/ui/hudController.js';
      import {GAME_VERSION} from '@fixture/releaseVersion.js';
      window.calls=0;window.version=GAME_VERSION;
      window.hud=new HudController(document.querySelector('#ui-root'),{}, {
        onStartWorld:()=>window.calls++,onEnterXr:()=>{},onResume:()=>{},onReturnToTitle:()=>{},
        onTogglePerspective:()=>{},onSetUtcHours:()=>{},onToggleMute:()=>false,
        onResetBelize:()=>{},onToggleDevMode:()=>{},onToggleFullMap:()=>{}
      },{},{});window.hud.setMode('title');
    </script>'''
    # Build an import map for emitted local modules. No HTTP, DNS or mocked external service.
    imports = {}
    for target in sorted(out.rglob('*')):
        if not target.is_file() or target.suffix not in ('.js', '.json'):
            continue
        relative = target.relative_to(out).as_posix()
        body = target.read_text()
        if target.suffix == '.json':
            # Match Vite's JSON module export only, not its production build pipeline.
            body = 'export default '+body+';'
        else:
            # Scope fixture relative module resolution to exact emitted module identities.
            def resolve(match):
                dependency = posixpath.normpath(posixpath.join(posixpath.dirname(relative), match[2]))
                assert (out/dependency).is_file(), dependency
                return match[1]+'@fixture/'+dependency+match[3]
            body = re.sub(r"(from\s+['\"])(\.{1,2}/[^'\"]+)(['\"])", resolve, body)
        imports['@fixture/'+relative] = 'data:text/javascript;base64,'+base64.b64encode(body.encode()).decode()
    fixture = '<script type="importmap">'+json.dumps({'imports':imports})+'</script>'+fixture
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('TEN99_CHROMIUM'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
        try:
            page = browser.new_page(viewport={'width':390,'height':650})
            errors = []
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.set_content(fixture)
            page.wait_for_function('Boolean(window.hud)')
            page.add_style_tag(content=(ROOT/'src/ui/titleChangelog.css').read_text())
            opener = page.locator('.title-hero').get_by_role('button',name='Changelog',exact=True)
            dialog = page.get_by_role('dialog',name='10-99 release changelog')
            expect(opener).to_be_visible(); opener.click(); expect(dialog).to_be_visible()
            expect(dialog).to_contain_text('v'+page.evaluate('window.version'))
            assert page.evaluate('window.calls') == 0
            # Verify the real HUD setMode owns retirement of the actual dialog before hiding the title.
            page.evaluate("window.hud.setMode('playing')")
            expect(dialog).not_to_be_visible(); expect(opener).not_to_be_visible()
            assert page.locator('.title-overlay').evaluate('(e)=>e.inert')
            page.evaluate("window.hud.setMode('title')")
            expect(opener).to_be_visible(); opener.click(); expect(dialog).to_be_visible()
            dialog.get_by_role('button',name='Close changelog').click()
            page.get_by_role('button',name='Enter World',exact=True).click()
            assert page.evaluate('window.calls') == 1
            opener.click(); page.evaluate('window.hud.dispose()')
            expect(dialog).not_to_be_visible(); expect(opener).to_have_count(0)
            assert not errors, errors
            print('TITLE CHANGELOG HUD WIRING PASS: real HUD mount, release identity, mode exit, reentry, world callback, disposal; subsystem stubs')
        finally:
            browser.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as temp:
        exercise(compile_fixture(Path(temp)))
