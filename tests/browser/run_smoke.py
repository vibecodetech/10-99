"""Orchestrate live Cloudflare smoke tests using pinned Playwright Chromium.

File: tests/browser/run_smoke.py. Engineering orchestrator for core/flight/world suites.
Depends on evidence.py, game_ui.py, smoke_suites.py, world_route_smoke.py,
planetary_flight.py and dump_truck_smoke.py. Consumers: scripts/ci/runBrowserSmoke.sh; historical browser-smoke.yml.
Units WGS84 degrees, metres ASL, seconds; owns run evidence, no production mutation.
Tests: test_smoke_triage.py; docs/browser-smoke.md; status: validation pending.
Separate required input latency and actual player spawn gates; failure stays visible.
Only the exact intended release is tested; unavailable deployment or rendering
capability is NOT VERIFIED and fails required coverage. Browser evidence is
collected via ordinary UI and actual network events, never patched game code.
"""
import json
import os
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from playwright.sync_api import sync_playwright, expect
from evidence import Evidence, NotVerified
from game_ui import GameUI
from planetary_flight import continuous_flight
from dump_truck_smoke import truck_smoke
from smoke_suites import required_cases
from world_route_smoke import crossing_smoke, hotel_smoke, hotel_door_cycle

URL=os.environ.get("SMOKE_URL","https://10-99.10-99.workers.dev").rstrip("/")
EXPECTED=os.environ.get("SMOKE_EXPECTED_COMMIT","")
SUITE=os.environ.get("SMOKE_SUITE","all")
REQUIRED=required_cases(SUITE)
E=Evidence(os.environ.get("SMOKE_OUTPUT","smoke-evidence"),URL)
FLAGS=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"]

def release():
    deadline=time.monotonic()+600
    last=None
    while time.monotonic()<deadline:
        try:
            req=Request(URL+"/release.json?smoke="+str(time.time_ns()),headers={"Cache-Control":"no-cache","User-Agent":"10-99-Browser-Smoke/1.0 (repository 10-99-group/10-99)"})
            with urlopen(req,timeout=15) as res:
                last=json.load(res)
            if last.get("name")=="10-99" and last.get("commit") and (not EXPECTED or last["commit"]==EXPECTED):
                E.report["release"]=last
                return last
        except HTTPError as exc:
            last=str(exc)
            E.report['release_http_error']={'status':exc.code,'server':exc.headers.get('server'),'cf_ray':exc.headers.get('cf-ray'),'content_type':exc.headers.get('content-type'),'body_prefix':exc.read(1024).decode('utf-8','replace')}
            if exc.code in (401,403):
                raise NotVerified('Public endpoint denied access; no bypass attempted. See HTTP evidence.') from exc
        except Exception as exc:
            last=str(exc)
        print("Awaiting release:",str(last)[:350],flush=True)
        time.sleep(15)
    raise NotVerified("Expected release not available: "+str(last))

def visible_version(page, surface):
    # Compare visible compiled UI identity against the independently fetched release manifest.
    version=E.report['release'].get('version')
    assert isinstance(version,str) and version, 'Missing release version'
    label=page.locator('[data-game-version="'+surface+'"]')
    expect(label).to_be_visible(timeout=20000)
    expect(label).to_have_text('v'+version,timeout=20000)
    return {'surface':surface,'version':version}

def require_move(ui,sprint):
    data=ui.move(sprint)
    E.report["sprint" if sprint else "walk"]=data
    if data['max_hud_displacement_m']<0.5:
        raise AssertionError('Player displacement below 0.5 m after keyboard input; see samples')
    if sprint and not any("sprint" in s["raw"].lower() for s in data["samples"]):
        raise NotVerified("Displacement observed but sprint state not sampled")
    return data

def jump(ui):
    data=ui.jump()
    E.report["jump"]=data
    if not data["observed"]:
        raise NotVerified("Jump not observable at sampled software-rendering cadence")
    return data

def bridge_verify(ui):
    diag=ui.diagnostics()
    rows=ui.verify()
    E.report["swing_bridge_diagnostics"]=diag
    E.report["swing_bridge_verifier"]=rows
    assert diag.get("Active Surface") not in (None,"—"),"Missing live surface diagnostic"
    surface=[r for r in rows if "parity" in (r.get("title") or "").lower()]
    if not surface or not any(r.get("status")=="PASS" for r in surface):
        if any(r.get("status")=="FAIL" for r in surface):
            raise AssertionError("Bridge mesh/support verifier reports FAIL: "+str(surface))
        raise NotVerified("No local parity PASS at actual player location: "+str(surface))
    assert any(k in diag.get("Active Surface","").lower() for k in ("bridge","sidewalk")),str(diag)
    assert "swing" in diag.get("Road / Structure","").lower(), "Unexpected supporting structure: "+str(diag)
    return {"diagnostics":diag,"local_parity":surface,"all_verification_rows":rows}

def pallotti_walk(ui):
    # Actual player via developer coordinate teleport, then ordinary keyboard
    # movement. Do not substitute an Atlas selection for a traversal assertion.
    start=ui.teleport(17.50421,-88.196762,0,True)
    diag=ui.diagnostics()
    assert "overpass" in diag.get("Active Surface","").lower(),str(diag)
    data=ui.move(False)
    E.report["pallotti_walk"]=data
    assert data["max_hud_displacement_m"]>=2.0,"Overpass player blocked: "+str(data)
    assert min(s["alt_m"] for s in data["samples"])>=start["alt_m"]-.55,"Overpass player fell through: "+str(data)
    after=ui.diagnostics()
    assert "overpass" in after.get("Active Surface","").lower(),str(after)
    ui.close_dev()
    return {"start":start,"movement":data,"support":after}

def search(ui,query,pattern):
    hits=ui.search(query)
    if not any(pattern.lower() in h.lower() and (query != "Haulover Creek" or "haulover creek street" not in h.lower()) for h in hits):
        raise AssertionError("Expected Atlas match missing: "+str(hits))
    return {"query":query,"hits":hits}

def inspect_spawn(ui,query,pattern):
    result=ui.atlas_spawn(query,pattern)
    result["diagnostics"]=ui.diagnostics()
    ui.close_dev()
    return result

def network():
    assert not E.report["page_errors"],str(E.report["page_errors"])
    assert not E.report["world_http_errors"],str(E.report["world_http_errors"])
    assert not E.report["external_requests"],str(E.report["external_requests"])
    return {"external_requests":0,"page_errors":0,"world_http_errors":0,
            "scope":"observed browser session only; failed/aborted requests recorded separately"}

def main():
    if not E.case("01_release_identity",release,capture=False):
        return E.finish(REQUIRED)
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True,args=FLAGS)
            context=browser.new_context(viewport={"width":960,"height":600},device_scale_factor=1,
                record_video_dir=str(E.root/"video"),record_video_size={"width":960,"height":600})
            context.tracing.start(screenshots=True,snapshots=True,sources=False)
            page=context.new_page()
            E.bind(page)
            ui=GameUI(page,URL)
            try:
                def renderer():
                    value=page.evaluate("""() => {
                      const gl=document.createElement('canvas').getContext('webgl2');
                      if(!gl)return null;
                      const ext=gl.getExtension('WEBGL_debug_renderer_info');
                      return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
                    }""")
                    if not value: raise NotVerified("Runner has no WebGL 2")
                    if "swiftshader" not in value.lower() and "software" not in value.lower() and "llvmpipe" not in value.lower():
                        raise NotVerified("Software renderer not confirmed: "+value)
                    return {"renderer":value,"browser":browser.version}
                ready=E.case("02_software_webgl",renderer) and E.case("03_title_screen",ui.launch)
                if ready:
                    E.case("03a_title_release_version",lambda:visible_version(page,"title"))
                # Preserve input failure even if the actual player later reaches
                # the target. Keep collecting genuine gameplay evidence if safe.
                if ready:
                    E.case("04b_startup_input_latency",lambda:ui.begin_enter(17.495376,-88.186983),capture=False)
                entered=ready and E.case("04_cold_swing_bridge_spawn",lambda:ui.observe_enter(17.495376,-88.186983))
                if entered:
                    E.case("04a_hud_release_version",lambda:visible_version(page,"hud"))
                if entered and SUITE in ("core","all"):
                    E.case("05_swing_bridge_collision",lambda:bridge_verify(ui))
                    E.case("06_forward_movement",lambda:require_move(ui,False))
                    E.case("07_sprint",lambda:require_move(ui,True))
                    E.case("08_jump",lambda:jump(ui))
                    E.case("09_camera_toggle",ui.camera)
                    for i,query,pattern in [(10,"Cleopatra","Cleopatra White"),(11,"Haulover Creek","Haulover Creek"),(12,"Pallotti","Manuel Esquivel")]:
                        E.case(f"{i:02d}_atlas_search_{query.lower().replace(' ','_')}",lambda q=query,p=pattern:search(ui,q,p),required=True)
                    for i,query,pattern in [(13,"BelCan Bridge","BelCan Bridge"),(14,"Manuel Esquivel","Manuel Esquivel"),(15,"Belcan Flag Roundabout","Belcan Flag Roundabout"),(16,"Princess Margaret Drive","Princess Margaret Drive"),(17,"Baron Bliss Lighthouse","Baron Bliss Lighthouse"),(18,"Belmopan","Belmopan")]:
                        E.case(f"{i:02d}_visit_{query.lower().replace(' ','_')}",lambda q=query,p=pattern:inspect_spawn(ui,q,p))
                    if page.locator(".full-map-overlay").is_visible():
                        ui.button("Close (M)").click(timeout=20000)
                    E.case("19_north_front_street_spawn",lambda:ui.teleport(17.499995,-88.191960,0,True))
                    E.case("20_north_front_street_diagnostics",ui.diagnostics)
                    E.case("20a_dump_truck_spawn_enter_drive_brake_exit",lambda:truck_smoke(ui))
                    E.case("21_offshore_spawn",lambda:ui.teleport(17.4956,-88.1500,0,True))
                    E.case("22_offshore_diagnostics",ui.diagnostics)
                    def observe_swim():
                        ui.close_dev()
                        current=ui.hud()
                        if "swim" not in current["raw"].lower():
                            raise NotVerified("Swimming not observed after offshore spawn: "+str(current))
                        return current
                    E.case("22b_offshore_swimming_state",observe_swim)
                    E.case("23a_pallotti_actual_player_walk",lambda:pallotti_walk(ui))
                if entered and SUITE in ("world","all"):
                    E.case("26_albert_sidewalk_crossing",lambda:crossing_smoke(ui,E))
                    E.case("27_hotel_doorway_enter_exit",lambda:hotel_smoke(ui,E))
                    E.case("28_hotel_physical_door_cycle",lambda:hotel_door_cycle(ui,E))
                if entered and SUITE in ("flight","all"):
                    E.case("23_free_flight",lambda:ui.teleport(17.4956,-88.1864,120,False))
                    E.case("23b_continuous_surface_space_surface",lambda:continuous_flight(ui,E))
                if not entered:
                    E.case("gameplay_coverage",lambda:(_ for _ in ()).throw(NotVerified("Startup or spawn failed")),capture=False)
                E.case("24_browser_network_and_errors",network,capture=False)
            finally:
                try: context.tracing.stop(path=str(E.root/"trace.zip"))
                finally:
                    context.close()
                    browser.close()
            def recovery():
                other=p.chromium.launch(headless=True,args=["--disable-webgl","--disable-webgl2"])
                ctx=other.new_context(viewport={"width":960,"height":600})
                try:
                    pg=ctx.new_page()
                    pg.goto(URL,wait_until="domcontentloaded",timeout=90000)
                    expect(pg.get_by_role("heading",name="10-99 could not start")).to_be_visible(timeout=45000)
                    expect(pg.get_by_role("button",name="Retry startup")).to_be_visible(timeout=15000)
                    pg.screenshot(path=str(E.root/"25_webgl_disabled_recovery.png"),timeout=15000)
                    return {"dialog":pg.locator("dialog").inner_text()}
                finally:
                    ctx.close()
                    other.close()
            E.case("25_webgl_disabled_recovery",recovery,capture=False)
    except Exception as exc:
        E.case("runner_failure",lambda:(_ for _ in ()).throw(exc),capture=False)
    return E.finish(REQUIRED)

if __name__=="__main__":
    raise SystemExit(main())
