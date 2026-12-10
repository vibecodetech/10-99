"""File: tests/browser/atlas_destination_ui.py — production atlas DOM and 2D canvas test.
Depends on fixture TS, locked esbuild, actual title/atlas UI and CSS, Chromium/Playwright.
CLI --chromium/--screenshot; no HTTP, world renderer or GPU requirement. Uses archived search
records and controlled terrain, instrumented asynchronous travel, WGS84 and CSS pixels.
Asserts country/filter/paging, legacy search, exact targets, pending/failure/close and mobile.
Failures propagate; closes browser. Knowledge gameplay.md, validation.md; R101 candidate.
"""
import argparse
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


def run(chromium, screenshot):
    root = Path(__file__).resolve().parents[2]
    css = '\n'.join((root / name).read_text() for name in ['src/index.css','src/ui/titleDestinationPicker.css','src/ui/atlasDestinationSearch.css'])
    with tempfile.TemporaryDirectory() as directory:
        bundle = Path(directory) / 'fixture.js'
        subprocess.run([str(root / 'node_modules/.bin/esbuild'), 'tests/browser/atlas_destination_fixture.ts', '--bundle', '--format=iife', '--platform=browser', f'--outfile={bundle}'], cwd=root, check=True)
        script = bundle.read_text()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=chromium, headless=True, args=['--no-sandbox','--disable-dev-shm-usage'])
        try:
            page = browser.new_page(viewport={'width':1762,'height':831})
            errors = []
            page.on('pageerror',lambda error: errors.append(str(error)))
            page.set_content(f'<html><head><style>{css}</style></head><body></body></html>')
            page.add_script_tag(content=script)
            atlas = page.get_by_role('dialog', name='10-99 Earth Atlas')
            toggle = atlas.get_by_role('button', name='Destinations ▾')
            panel = atlas.locator('#atlas-destination-panel')
            country = atlas.locator('#atlas-country')
            query = atlas.locator('#atlas-destination-search')
            category = atlas.locator('#atlas-destination-category')
            places = atlas.locator('#atlas-destination')
            travel = atlas.get_by_role('button', name='Travel here', exact=True)
            inspect = atlas.get_by_role('button', name='Show on map', exact=True)
            expect(atlas).to_be_visible();expect(panel).to_be_hidden()
            # Both title and atlas are mounted; independent namespaces and state are required.
            assert page.evaluate('new Set([...document.querySelectorAll("[id]")].map(x=>x.id)).size===document.querySelectorAll("[id]").length')
            toggle.click();expect(panel).to_be_visible();expect(country).to_have_value('Belize');expect(travel).to_be_disabled()
            expect(places.locator('option')).to_have_count(60)
            panel.get_by_role('button',name='Next',exact=True).click();expect(panel.locator('.title-destination-pagination')).to_contain_text('61–120')
            query.fill('Cleopatra White Polyclinic II');category.select_option('POIs')
            places.select_option('mapped:Belize:b_375998604')
            expect(atlas.locator('#atlas-lat')).to_have_value('17.504664');expect(atlas.locator('#atlas-lon')).to_have_value('-88.196007')
            expect(travel).to_be_enabled();assert page.evaluate('window.atlasFixture.state.calls.length')==0
            expect(page.locator('#spawn-lat')).to_have_value('17.4956')
            if screenshot: page.screenshot(path=screenshot)
            # Explicit request holds all atlas controls; false leaves target and atlas ready to retry.
            travel.click();expect(atlas).to_have_attribute('aria-busy','true');expect(atlas.locator('.atlas-travel-blocker')).to_be_visible()
            assert page.evaluate('window.atlasFixture.state.calls')==[{'kind':'character','target':[17.504664,-88.196007]}]
            assert page.evaluate('window.atlasFixture.map.closeMap()') is False
            page.evaluate('document.querySelector(".atlas-destination-actions .btn-primary-sm").click()')
            assert page.evaluate('window.atlasFixture.state.calls.length')==1
            page.evaluate('window.atlasFixture.state.pending.resolve(false)');expect(atlas).not_to_have_attribute('aria-busy','true');expect(travel).to_be_enabled();expect(panel).to_be_visible()
            travel.click();page.evaluate('window.atlasFixture.state.pending.reject(new Error("injected"))');expect(travel).to_be_enabled();expect(atlas).to_be_visible()
            assert 'injected' in page.evaluate('window.atlasFixture.state.errors[0]')
            # Country switching invalidates target; keyboard selection and atlas title state isolated.
            country.fill('Guate');country.press('ArrowDown');country.press('Enter');expect(country).to_have_value('Guatemala');expect(travel).to_be_disabled()
            expect(atlas.locator('#atlas-lat')).to_have_value('');expect(page.locator('#spawn-country')).to_have_value('Belize')
            query.fill('Antigua');expect(places.locator('option')).not_to_have_count(0);places.select_option(index=0)
            coordinate=[float(atlas.locator('#atlas-lat').input_value()),float(atlas.locator('#atlas-lon').input_value())]
            inspect.click();expect(panel).to_be_hidden();card=atlas.locator('.full-map-inspector');expect(card).to_be_visible()
            assert float(card.get_attribute('data-lat'))==coordinate[0] and float(card.get_attribute('data-lon'))==coordinate[1]
            card.get_by_role('button',name='Spawn Character Here').click();expect(atlas).to_have_attribute('aria-busy','true')
            assert page.evaluate('window.atlasFixture.state.calls.at(-1).target')==coordinate
            page.evaluate('window.atlasFixture.state.pending.resolve(true)');expect(atlas).to_be_hidden();assert page.evaluate('window.atlasFixture.state.closed')==1
            # Existing street search and camera action continue through the same travel gate.
            page.evaluate('window.atlasFixture.open()');expect(atlas).to_be_visible()
            atlas.locator('.full-map-search-input').fill('Albert Street');hit=atlas.locator('.full-map-search-item').filter(has_text='Albert Street').first;expect(hit).to_be_visible()
            lat=float(hit.get_attribute('data-lat'));lon=float(hit.get_attribute('data-lon'));hit.click()
            expect(card).to_be_visible();card.get_by_role('button',name='Fly Camera Here').click();expect(atlas).to_have_attribute('aria-busy','true')
            assert page.evaluate('window.atlasFixture.state.calls.at(-1)')=={'kind':'camera','target':[lat,lon,98]}
            page.evaluate('window.atlasFixture.state.pending.resolve(true)');expect(atlas).to_be_hidden()
            # Intermediate widths reserve a full row rather than extending beyond the viewport.
            page.evaluate('window.atlasFixture.open()');page.set_viewport_size({'width':650,'height':650});toggle.click()
            bounds=panel.bounding_box();assert bounds and bounds['x']>=0 and bounds['x']+bounds['width']<=650
            toggle.click();page.evaluate('window.atlasFixture.map.closeMap()')
            # Manual validation and small viewport; country dropdown Escape first closes itself.
            page.evaluate('window.atlasFixture.open()');page.set_viewport_size({'width':390,'height':650});toggle.click()
            country.fill('Belize');country.press('ArrowDown');country.press('Enter');expect(country).to_have_value('Belize');expect(travel).to_be_disabled()
            query.fill("Ben's Bluff");category.select_option('Vistas');places.select_option(index=0)
            atlas.locator('#atlas-lat').fill('90');expect(travel).to_be_disabled();atlas.locator('#atlas-lat').fill('17.500123');atlas.locator('#atlas-lon').fill('-88.200123');expect(travel).to_be_enabled()
            travel.scroll_into_view_if_needed();expect(travel).to_be_visible()
            assert page.evaluate('document.querySelector("#atlas-destination-panel").scrollWidth<=document.querySelector("#atlas-destination-panel").clientWidth+1')
            query.fill('not-a-real-place-1234');expect(places).to_be_disabled();expect(panel.locator('.title-destination-pagination')).to_contain_text('No matching destinations')
            query.press('Escape');expect(panel).to_be_hidden();expect(atlas).to_be_visible()
            # Retired views must not retain global resize/mouse listeners or publish late travel results.
            toggle.click();travel.click();expect(atlas).to_have_attribute('aria-busy','true')
            closed_before=page.evaluate('window.atlasFixture.state.closed')
            page.evaluate('window.atlasFixture.map.dispose();window.atlasFixture.state.pending.resolve(true);window.atlasFixture.open()')
            expect(atlas).to_have_count(0)
            page.evaluate('window.dispatchEvent(new Event("resize"));window.dispatchEvent(new MouseEvent("mousemove"))')
            assert page.evaluate('window.atlasFixture.state.closed')==closed_before
            assert not errors, errors
            print('Atlas destination DOM PASS: shared catalogue, distinct IDs, paging, exact POI, failure/retry, inspection, country keyboard, street search, camera gate, manual validation, mobile and Escape')
        finally:
            browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--chromium',default='/usr/bin/chromium');parser.add_argument('--screenshot');args=parser.parse_args();run(args.chromium,args.screenshot)
