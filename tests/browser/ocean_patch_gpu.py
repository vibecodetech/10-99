"""File: tests/browser/ocean_patch_gpu.py — isolated shader integration.
Consumer: manual/hosted browser validation. Depends on Playwright, Chromium,
and a Vite-compatible served test fixture. No live-game or survey claim.
Requires base URL; deterministic pixel admission, propagates errors. No IO beyond
browser and stdout. See r227-release-audit.md and tests/browser/ocean_patch_fixture.ts.
"""
import argparse
import json
from playwright.sync_api import sync_playwright


def main():
    """Reject shader/compiler console errors and missing or failed readback."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base_url')
    parser.add_argument('--chromium')
    args = parser.parse_args()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=args.chromium, args=[
            '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.goto(args.base_url.rstrip('/') + '/tests/browser/ocean_patch_fixture.html')
        page.wait_for_function('document.body.dataset.result !== undefined')
        result = json.loads(page.locator('body').get_attribute('data-result'))
        print(json.dumps({'result': result, 'errors': errors}, indent=2))
        browser.close()
        if errors or not result['pass'] or result['programs'] < 2:
            raise SystemExit(1)


if __name__ == '__main__':
    main()
