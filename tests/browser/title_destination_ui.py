"""File: tests/browser/title_destination_ui.py — actual title controls in Chromium.
Depends on locked esbuild (transitive tsx dependency), title_destination_fixture.html,
fixture TS, Playwright, archived index,
production TitleSpawnView and CSS. Owns browser interactions; no game renderer or spawn physics.
Public CLI --chromium, --screenshot; no browser HTTP required. Deterministic source coordinates, CSS pixels.
Failures propagate; closes browser. Tests country search, pagination, keyboard, target selection,
manual validation, busy/failure and responsive controls. Knowledge gameplay.md; R100.
Status: DOM regression, not interactive world acceptance.
"""
import argparse
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


def run(chromium, screenshot):
    # Bundle the actual imported modules without changing runtime code, then inline local styles.
    root = Path(__file__).resolve().parents[2]
    fixture = Path(__file__).with_name('title_destination_fixture.html').read_text()
    for path in ['src/index.css', 'src/ui/titleDestinationPicker.css']:
        fixture = fixture.replace(f'<link rel="stylesheet" href="/{path}">', f'<style>{(root / path).read_text()}</style>')
    with tempfile.TemporaryDirectory() as directory:
        bundle = Path(directory) / 'fixture.js'
        subprocess.run([str(root / 'node_modules/.bin/esbuild'), 'tests/browser/title_destination_fixture.ts', '--bundle', '--format=iife', '--platform=browser', f'--outfile={bundle}'], cwd=root, check=True)
        script = bundle.read_text()
    # Mount only the real title component, with its production styling and native catalogue.
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=chromium, headless=True, args=['--no-sandbox', '--disable-dev-shm-usage'])
        try:
            page = browser.new_page(viewport={'width': 1762, 'height': 831})
            page.set_content(fixture)
            page.add_script_tag(content=script)
            country = page.get_by_role('combobox', name='Country / territory / region')
            destinations = page.locator('#spawn-destination')
            query = page.locator('#spawn-destination-search')
            category = page.locator('#spawn-destination-category')
            entry = page.get_by_role('button', name='Enter World', exact=True)
            xr = page.get_by_role('button', name='Enter XR', exact=True)
            expect(entry).to_be_enabled(timeout=15000)
            expect(country).to_have_value('Belize')
            expect(page.locator('#spawn-lat')).to_have_value('17.4956')
            expect(destinations.locator('option')).to_have_count(60)
            # Repeated pages expose all records without constructing thousands of DOM nodes.
            page.get_by_role('button', name='Next', exact=True).click()
            expect(page.locator('.title-destination-pagination')).to_contain_text('61–120')
            page.get_by_role('button', name='Previous', exact=True).click()
            query.fill('Cleopatra White Polyclinic II')
            category.select_option('POIs')
            expect(destinations.locator('option')).to_have_count(1)
            destinations.select_option('mapped:Belize:b_375998604')
            expect(page.locator('#spawn-lat')).to_have_value('17.504664')
            expect(page.locator('#spawn-lon')).to_have_value('-88.196007')
            expect(page.locator('.title-spawn-label')).to_contain_text('Cleopatra White Polyclinic II')
            # Entry invokes the existing callback with unrounded coordinates and freezes the form.
            entry.click()
            expect(page.locator('.title-spawn-view')).to_have_attribute('aria-busy', 'true')
            assert page.evaluate('window.titleFixture.state.calls') == [[17.504664, -88.196007]]
            page.evaluate('window.titleFixture.view.start()')
            assert len(page.evaluate('window.titleFixture.state.calls')) == 1
            page.evaluate('window.titleFixture.state.pending.resolve()')
            expect(entry).to_be_enabled()
            # Explicit country selection clears the former target; keyboard choice cannot spawn.
            country.fill('Guate'); country.press('ArrowDown'); country.press('Enter')
            expect(country).to_have_value('Guatemala')
            expect(entry).to_be_disabled(); expect(page.locator('#spawn-lat')).to_have_value('')
            assert page.evaluate('window.titleFixture.state.calls.length') == 1
            query.fill('Antigua'); expect(destinations.locator('option')).not_to_have_count(0)
            destinations.select_option(index=0); expect(entry).to_be_enabled()
            assert page.evaluate('window.titleFixture.view.coordinates().latDeg') != 17.504664
            # A pending XR permission/entry request captures the same exact target and
            # blocks ordinary entry as well as duplicate XR activation.
            target=page.evaluate('window.titleFixture.view.coordinates()')
            xr.click(); expect(entry).to_be_disabled();expect(xr).to_be_disabled()
            assert page.evaluate('window.titleFixture.state.xr') == [target]
            page.evaluate('window.titleFixture.view.start();window.titleFixture.view.startXr()')
            assert page.evaluate('window.titleFixture.state.calls.length') == 1
            assert len(page.evaluate('window.titleFixture.state.xr')) == 1
            page.evaluate('window.titleFixture.state.xrPending.reject(new Error("XR permission denied"))')
            expect(entry).to_be_enabled();expect(xr).to_be_enabled()
            xr.click();page.evaluate('window.titleFixture.state.xrPending.resolve()');expect(entry).to_be_enabled()
            # Search without a match shows explicit empty results and does not alter the chosen target.
            query.fill('not-a-real-place-1234'); expect(destinations).to_be_disabled()
            expect(page.locator('.title-destination-pagination')).to_contain_text('No matching destinations')
            # Country dropdown works with the pointer, not only keyboard.
            page.get_by_role('button', name='Show countries').click()
            country.fill('Belize'); page.get_by_role('option', name='Belize', exact=True).click()
            expect(country).to_have_value('Belize'); expect(entry).to_be_disabled()
            query.fill("Ben's Bluff"); category.select_option('Vistas')
            expect(destinations.locator('option')).not_to_have_count(0)
            destinations.select_option(index=0)
            if screenshot: page.screenshot(path=screenshot, full_page=True)
            # Invalid and custom coordinates cannot silently spawn in Belize or clamp values.
            page.locator('#spawn-lat').fill('90'); expect(entry).to_be_disabled()
            page.locator('#spawn-lat').fill('17.500123'); page.locator('#spawn-lon').fill('-88.200123'); expect(entry).to_be_enabled()
            expect(page.locator('.title-spawn-label')).to_have_text('Custom coordinates')
            entry.click(); page.evaluate('window.titleFixture.state.pending.reject(new Error("injected entry failure"))')
            expect(entry).to_be_enabled(); assert page.evaluate('window.titleFixture.state.notices').pop().startswith('World entry failed')
            # The smaller viewport retains access to the entry action without horizontal overflow.
            page.set_viewport_size({'width': 390, 'height': 650})
            entry.scroll_into_view_if_needed(); expect(entry).to_be_visible()
            assert page.evaluate('document.querySelector(".title-overlay").scrollWidth <= document.querySelector(".title-overlay").clientWidth + 1')
            print('Title destination DOM PASS: paging, POI, exact target, async gate, country keyboard and pointer, XR callback, empty filter, vista, manual validation, error recovery, mobile layout')
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', default='/usr/bin/chromium')
    parser.add_argument('--screenshot')
    args = parser.parse_args()
    run(args.chromium, args.screenshot)
