"""File: tests/browser/world_route_smoke.py — real player reconstruction scenarios.
Engineering layer; depends on game_ui.py, evidence.py, exact-SHA route JSON exported by
tests/albert-frontage-repair.ts and tests/hotel-crossings.ts. Consumer run_smoke.py.
Owns measured route samples; no direct game state writes, no teleport between waypoints.
Units WGS84 degrees, metres, heading degrees, seconds. Real input is nondeterministic.
Missing route, exact heading or live surface is NOT VERIFIED; blocked traversal fails.
Non-responsibilities: surveyed hotel layout, visual paint fidelity, stairs/elevators not built.
Door-cycle case observes real E interaction, blocked approach and reopened traversal.
Unexpected timeouts checkpoint screenshot and live diagnostics via route_failure_evidence.py;
expected closed-door blocking is excluded. Original traversal assertions remain authoritative.
Knowledge docs/browser-smoke.md, continuous-repair-loop.md; status validation pending.
"""
import json
import math
import time
from route_failure_evidence import capture_route_failure
from evidence import NotVerified

KEYS = (("w",),("w","d"),("d",),("s","d"),("s",),("s","a"),("a",),("w","a"))

def fixture(evidence, name):
    """Read only exact-build engineering coordinates; fail closed if absent."""
    path=evidence.root/(name+".json")
    if not path.is_file():
        raise NotVerified("Missing route fixture: "+name)
    return json.loads(path.read_text(encoding="utf-8"))

def vector(a,b):
    """Local ENU approximation for a short route, not global distance."""
    return ((b["lon"]-a["lon"])*111320*math.cos(math.radians(a["lat"])),(b["lat"]-a["lat"])*111132)

def observe(ui, expected):
    """Observe actual supporting surface after movement; retain diagnostic evidence."""
    data=ui.diagnostics()
    ui.close_dev()
    actual=data.get("Active Surface","").lower()
    assert actual==expected, f"Expected support {expected}, got {actual}: {data}"
    return data

def walk_to(ui, evidence, target, samples, timeout=120, capture_failure=True):
    """Steer using ordinary crouch + WASD; no coordinates injected into the player."""
    deadline=time.monotonic()+timeout
    ui.close_dev()
    ui.page.locator("body").click(position={"x":5,"y":5},timeout=60000)
    while time.monotonic()<deadline:
        current=ui.hud()
        samples.append(current)
        evidence.save()
        assert current.get("mode")=="player",str(current)
        if current.get("precision")!="engine telemetry" or not isinstance(current.get("heading_deg"),(float,int)):
            raise NotVerified("Exact heading and player coordinates unavailable")
        east,north=vector(current,target)
        if math.hypot(east,north)<=.38:
            return current
        bearing=math.degrees(math.atan2(east,north))
        relative=(bearing-current["heading_deg"])%360
        keys=KEYS[int((relative+22.5)//45)%8]
        # Short bounded key pulses preserve physical input and avoid overshooting.
        held=[]
        try:
            for key in ("c",)+keys:
                ui.page.keyboard.down(key);held.append(key)
            ui.page.wait_for_timeout(350)
        finally:
            for key in reversed(held):
                ui.page.keyboard.up(key)
    if capture_failure:
        capture_route_failure(ui,evidence,target,samples)
    raise AssertionError("Player did not reach waypoint: "+str(target)+"; last="+str(samples[-1] if samples else None))

def start_route(ui, point):
    """One setup teleport, followed by strict observed position and player mode."""
    ui.teleport(point["lat"],point["lon"],0,True)
    return ui.near(point,tolerance=.38,timeout=35)

def crossing_smoke(ui,evidence):
    """Actual sidewalk -> asphalt -> sidewalk without intermediate teleportation."""
    route=fixture(evidence,"crossing-route").get("route")
    if not route:
        raise NotVerified("No continuous sidewalk-road-sidewalk fixture derived from source")
    samples=[]
    result={"route":route,"samples":samples,"checks":[]}
    evidence.report["albert_crossing_route"]=result
    start=start_route(ui,route["start"]);samples.append(start)
    result["checks"].append(observe(ui,"sidewalk"))
    for point,kind in ((route["middle"],"road"),(route["end"],"sidewalk")):
        walk_to(ui,evidence,point,samples)
        result["checks"].append(observe(ui,kind))
        evidence.screenshot("crossing_"+kind+"_"+str(len(result["checks"])))
    assert all(abs(b["alt_m"]-a["alt_m"])<=.45 for a,b in zip(samples,samples[1:])), "Abrupt elevation or fall on crossing"
    return result

def hotel_smoke(ui,evidence):
    """Enter the physical doorway, observe floor support, then walk back outside."""
    route=fixture(evidence,"hotel-route")
    samples=[]
    result={"route":route,"samples":samples,"checks":[]}
    evidence.report["hotel_doorway_route"]=result
    start=start_route(ui,route["outside"]);samples.append(start)
    outside=ui.diagnostics();ui.close_dev()
    assert outside.get("Active Surface","").lower()!="building_floor","Setup already inside"
    result["checks"].append(outside)
    walk_to(ui,evidence,route["inside"],samples)
    result["checks"].append(observe(ui,"building_floor"))
    evidence.screenshot("hotel_inside")
    walk_to(ui,evidence,route["outside"],samples)
    after=ui.diagnostics();ui.close_dev()
    assert after.get("Active Surface","").lower()!="building_floor","Exit remains inside floor"
    result["checks"].append(after)
    assert all(abs(b["alt_m"]-a["alt_m"])<=.45 for a,b in zip(samples,samples[1:])), "Abrupt elevation or fall through doorway"
    return result


def hotel_door_cycle(ui,evidence):
    """Real E-key close, attempted blocked walking, reopen and actual entry/exit."""
    route=fixture(evidence,"hotel-route")
    samples=[]
    start=start_route(ui,route["outside"])
    ui.close_dev()
    ui.page.locator("body").click(position={"x":5,"y":5},timeout=60000)
    ui.page.keyboard.press("e")
    from playwright.sync_api import expect
    expect(ui.page.locator(".hud-toast")).to_have_text("Door closed.",timeout=60000)
    evidence.screenshot("hotel_door_closed")
    # A failed walk alone does not prove collision. Require measured progress
    # toward the door and that no sample crossed the closed doorway plane.
    try:
        walk_to(ui,evidence,route["inside"],samples,timeout=35,capture_failure=False)
    except AssertionError as exc:
        if not str(exc).startswith("Player did not reach waypoint:"):
            raise
    else:
        raise AssertionError("Player traversed a closed door")
    east,north=vector(route["outside"],route["inside"])
    length=math.hypot(east,north)
    progress=[(vector(route["outside"],p)[0]*east+vector(route["outside"],p)[1]*north)/length for p in samples]
    assert progress and max(progress)>.45,"Closed-door test never moved toward the door"
    assert max(progress)<length/2+.12,"Player crossed closed-door plane"
    # Step away from sweep before toggling again, using ordinary movement.
    walk_to(ui,evidence,route["outside"],samples)
    ui.page.keyboard.press("e")
    expect(ui.page.locator(".hud-toast")).to_have_text("Door opened.",timeout=60000)
    evidence.screenshot("hotel_door_open")
    walk_to(ui,evidence,route["inside"],samples)
    inside=observe(ui,"building_floor")
    walk_to(ui,evidence,route["outside"],samples)
    result={"start":start,"closed_max_progress_m":max(progress),"closed_plane_m":length/2,"inside":inside,"samples":samples}
    evidence.report["hotel_door_cycle"]=result
    return result
