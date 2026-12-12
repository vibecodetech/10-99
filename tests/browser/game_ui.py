"""Drive normal 10-99 browser controls and inspect observable HUD/diagnostics.

File: tests/browser/game_ui.py. Engineering layer; owns ordinary browser UI actions.
Depends on Playwright, evidence.py and read-only UI telemetry/Atlas coordinates.
Consumers run_smoke.py, world_route_smoke.py, planetary_flight.py, dump_truck_smoke.py.
Units: WGS84 degrees, metres ASL, milliseconds. Missing data or failed actions fail.
Knowledge docs/browser-smoke.md; v0.1.18-alpha separates input latency from observed physical spawn.
Both remain required, no synthetic retry or relaxed timeout.
R188 measures navigation-to-title and input-to-verified-player elapsed time
without conflating pointer latency with world readiness. Tests test_game_ui_startup_timing.py.
Knowledge r188-world-entry-audit.md. Status: browser execution pending.
Responsibility: UI interaction only. No internal scene access, bundle rewriting,
artificial player movement, or fabricated physical measurements.
"""
import math
import json
import re
import time

# Preserve genuine pointer interactions; allow bounded software-renderer latency.
ACTION_TIMEOUT = 60000
from playwright.sync_api import expect
from evidence import NotVerified

class GameUI:
    def __init__(self, page, url):
        self.page, self.url = page, url
        # Keep monotonic anchors even when click dispatch times out. No retry.
        self.navigation_started = None
        self.enter_started = None

    def button(self, text):
        return self.page.get_by_role("button", name=text, exact=True)

    def launch(self):
        self.navigation_started = time.monotonic()
        response = self.page.goto(self.url, wait_until="domcontentloaded", timeout=90000)
        dom_ready = time.monotonic()
        assert response and response.ok, "Game document did not load successfully"
        expect(self.button("Enter World")).to_be_visible(timeout=150000)
        title_ready = time.monotonic()
        return {"http": response.status, "title": self.page.title(),
                "navigation_to_dom_seconds": round(dom_ready-self.navigation_started, 3),
                "navigation_to_title_seconds": round(title_ready-self.navigation_started, 3)}

    def hud(self):
        node=self.page.locator('.hud-coords')
        raw=node.inner_text(timeout=15000)
        telemetry=node.get_attribute('data-telemetry',timeout=15000)
        if telemetry:
            return {**json.loads(telemetry),'raw':raw,'region':self.page.locator('.hud-region').inner_text(timeout=15000),'precision':'engine telemetry'}
        match = re.search(r"([\d.]+)°\s*([NS]).*?([\d.]+)°\s*([EW]).*?(-?[\d.]+)\s*(km|m) ASL", raw, re.S)
        if not match:
            raise NotVerified("Cannot parse player HUD: " + raw)
        lat, ns, lon, ew, alt, unit = match.groups()
        return {"lat": float(lat)*(-1 if ns=="S" else 1),
                "lon": float(lon)*(-1 if ew=="W" else 1),
                "alt_m": float(alt)*(1000 if unit=="km" else 1),
                "raw": raw, "region": self.page.locator(".hud-region").inner_text(timeout=15000)}

    @staticmethod
    def distance(a, b):
        # Small-distance estimate; HUD is rounded to four decimal degrees (~11 m).
        return math.hypot((a["lat"]-b["lat"])*111132,
                          (a["lon"]-b["lon"])*111320*math.cos(math.radians(a["lat"])))

    def near(self, target, tolerance=25, timeout=75):
        deadline = time.monotonic()+timeout
        last = None
        while time.monotonic()<deadline:
            last = self.hud()
            if self.distance(last,target)<=tolerance:
                return last
            self.page.wait_for_timeout(700)
        raise AssertionError(f"Spawn target not reached within {tolerance} m HUD tolerance: {last}")

    def begin_enter(self, lat, lon):
        """Dispatch exactly one genuine pointer action; keep the hard 30 s gate."""
        self.page.locator("#spawn-lat").fill(str(lat))
        self.page.locator("#spawn-lon").fill(str(lon))
        self.enter_started=time.monotonic()
        self.button("Enter World").click(timeout=30000)
        elapsed=time.monotonic()-self.enter_started
        assert elapsed<=30.0, f"Enter World input took {elapsed:.3f} seconds"
        return {"input_elapsed_seconds":elapsed,"limit_seconds":30}

    def observe_enter(self, lat, lon):
        """Separately require actual player mode, exact telemetry and destination.
        A timed-out input may still have executed. Never retry or hide its failure."""
        expect(self.page.locator('.hud-shell')).to_have_attribute('data-app-mode','playing',timeout=90000)
        expect(self.page.locator('.title-overlay')).to_have_class(re.compile(r'\bhidden\b'),timeout=15000)
        actual=self.near({'lat':lat,'lon':lon},tolerance=1.0)
        assert actual.get("precision")=="engine telemetry" and actual.get("mode")=="player", str(actual)
        # Timestamp only after the actual mode, title and destination checks pass.
        # Null denotes an unavailable anchor (e.g. input fill failed before click).
        # Navigation total includes harness interaction and any intervening capture.
        ready=time.monotonic()
        return {**actual,
                "input_to_verified_player_seconds": None if self.enter_started is None else round(ready-self.enter_started,3),
                "navigation_to_verified_player_seconds": None if self.navigation_started is None else round(ready-self.navigation_started,3)}

    def open_dev(self, tab):
        drawer = self.page.locator(".dev-drawer")
        if 'hidden' in (drawer.get_attribute('class') or '').split():
            self.page.keyboard.press("F2")
        expect(drawer).not_to_have_class(re.compile(r'\bhidden\b'),timeout=20000)
        self.button(tab).click(timeout=20000)
        return drawer

    def close_dev(self):
        if 'hidden' not in (self.page.locator('.dev-drawer').get_attribute('class') or '').split():
            self.page.locator(".dev-drawer").get_by_role("button",name="Close",exact=True).click(timeout=ACTION_TIMEOUT)
            expect(self.page.locator(".dev-drawer")).to_have_class(re.compile(r"\bhidden\b"),timeout=ACTION_TIMEOUT)

    def diagnostics(self):
        drawer = self.open_dev("Diag")
        self.page.wait_for_timeout(1000)
        rows = drawer.locator(".metric-row:visible").evaluate_all(
            """els => els.map(e => [e.querySelector('.metric-label')?.textContent,
                                    e.querySelector('.metric-value')?.textContent])""")
        return {k:v for k,v in rows if k and v}

    def verify(self):
        drawer = self.open_dev("Verify")
        self.button("Run Live In-Engine Verification Suite").click(timeout=30000)
        expect(drawer.locator(".audit-head:visible").first).to_be_visible(timeout=30000)
        rows = drawer.locator(".audit-item:visible").evaluate_all(
            """els => els.map(e => ({title:e.querySelector('.audit-head span')?.textContent,
                status:e.querySelector('[class*="status-"]')?.textContent,
                detail:e.querySelector('.audit-detail')?.textContent}))""")
        return rows

    def move(self, sprint=False):
        self.close_dev()
        # Move focus out of any former input before keyboard interaction.
        self.page.locator('body').click(position={'x':5,'y':5},force=True,timeout=15000)
        before = self.hud()
        samples = []
        key = "Shift"
        try:
            if sprint:
                self.page.keyboard.down(key)
            self.page.keyboard.down("w")
            deadline = time.monotonic()+25
            while time.monotonic()<deadline:
                self.page.wait_for_timeout(1000)
                samples.append(self.hud())
                if self.distance(before,samples[-1]) >= 3:
                    break
        finally:
            self.page.keyboard.up("w")
            if sprint:
                self.page.keyboard.up(key)
        moved = max((self.distance(before,s) for s in samples),default=0)
        return {"before":before,"after":self.hud(),"max_hud_displacement_m":round(moved,2),"samples":samples}

    def jump(self):
        self.close_dev()
        self.page.wait_for_timeout(1200)
        before = self.hud()
        samples=[]
        self.page.keyboard.down("Space")
        try:
            deadline=time.monotonic()+10
            while time.monotonic()<deadline:
                self.page.wait_for_timeout(250)
                samples.append(self.hud())
                if any("jump" in s["raw"].lower() or s["alt_m"]>before["alt_m"]+0.25 for s in samples):
                    break
        finally:
            self.page.keyboard.up("Space")
        return {"before":before,"samples":samples,
                "observed":any("jump" in s["raw"].lower() or s["alt_m"]>before["alt_m"]+0.25 for s in samples)}

    def camera(self):
        self.close_dev()
        control=self.page.get_by_role("button",name=re.compile(r"^(1st|3rd) Person"))
        before=control.inner_text(timeout=15000)
        control.click(timeout=15000)
        expect(control).not_to_have_text(before,timeout=15000)
        after=control.inner_text()
        control.click(timeout=15000)
        expect(control).to_have_text(before,timeout=15000)
        return {"before":before,"after":after}

    def atlas(self):
        self.close_dev()
        overlay=self.page.locator(".full-map-overlay")
        if not overlay.is_visible():
            self.button("Full Map (M)").click(timeout=20000)
        expect(overlay).to_be_visible(timeout=20000)
        return overlay

    def search(self, query):
        overlay=self.atlas()
        overlay.locator(".full-map-search-input").fill(query,timeout=20000)
        self.page.wait_for_timeout(600)
        return overlay.locator(".full-map-search-item:visible").all_inner_texts()

    def atlas_spawn(self, query, pattern):
        hits=self.search(query)
        overlay=self.page.locator(".full-map-overlay")
        match=overlay.locator(".full-map-search-item:visible").filter(has_text=re.compile(pattern,re.I))
        if not match.count():
            raise AssertionError("No appropriate Atlas result for "+query+": "+str(hits))
        # Bind clicked source hit to exact inspector selection; reject stale cards.
        chosen=match.first
        lat=chosen.get_attribute("data-lat",timeout=ACTION_TIMEOUT)
        lon=chosen.get_attribute("data-lon",timeout=ACTION_TIMEOUT)
        assert lat is not None and lon is not None, "Missing exact Atlas hit coordinates"
        target={"lat":float(lat),"lon":float(lon)}
        chosen.click(timeout=ACTION_TIMEOUT)
        card=overlay.locator(".full-map-inspector")
        expect(card).to_be_visible(timeout=ACTION_TIMEOUT)
        expect(card).to_have_attribute("data-lat",lat,timeout=ACTION_TIMEOUT)
        expect(card).to_have_attribute("data-lon",lon,timeout=ACTION_TIMEOUT)
        card.get_by_role("button",name="Spawn Character Here",exact=True).click(timeout=ACTION_TIMEOUT)
        expect(overlay).to_be_hidden(timeout=ACTION_TIMEOUT)
        actual=self.near(target,tolerance=1.0)
        assert actual.get("mode")=="player", "Atlas did not spawn actual player"
        return {"query":query,"hits":hits,"target":target,"actual":actual,
                "hud_deviation_m":round(self.distance(actual,target),2)}

    def teleport(self, lat, lon, alt, player):
        drawer=self.open_dev("Explore")
        inputs=drawer.locator(".dev-grid-3:visible input")
        expect(inputs).to_have_count(3,timeout=15000)
        for field,value in zip(inputs.all(),[lat,lon,alt]):
            field.fill(str(value),timeout=15000)
        drawer.get_by_text("Spawn playable character at destination",exact=True).locator("..").locator("input").set_checked(player)
        self.button("Teleport to Coordinate").click(timeout=ACTION_TIMEOUT)
        self.close_dev()
        actual=self.near({'lat':lat,'lon':lon},tolerance=1.0)
        if player:
            assert actual.get("mode")=="player", "Developer teleport did not spawn player"
        if not player:
            assert "free-flight" in actual["raw"].lower(), "Developer flight mode not observed: "+str(actual)
        return actual
