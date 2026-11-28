"""File: tests/browser/planetary_flight.py — continuous developer flight smoke.
Purpose: drive the real UI from near surface to 400 km and back without a
teleport after the initial setup. Responsibilities: input, altitude gates,
telemetry and screenshot evidence. Non-responsibilities: GPU pixel-perfect
coverage, orbital mechanics or owner acceptance.
Depends on game_ui.py, evidence.py, Playwright; consumer run_smoke.py.
Units: metres, seconds, geodetic degrees, milliseconds; no world mutation
except ordinary UI controls. Determinism limited by real browser timing.
Failure: missing telemetry, timeout, discontinuity or coverage failure fails.
Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/planetary-continuity.md.
Status: implemented, exact-build validation pending.
"""
import math
import time
from playwright.sync_api import expect

def continuous_flight(ui, evidence):
    # One explicit initial setup only. Every measured leg uses held keys.
    start=ui.teleport(17.504275,-88.196351,45,False)
    samples=[]
    evidence.report["continuous_flight"]={"initial":start,"samples":samples}
    def speed(log_speed):
        drawer=ui.open_dev("Explore")
        drawer.get_by_text("Altitude-Adaptive Flight Speed",exact=True).locator("..").locator("input").set_checked(False)
        slider=drawer.locator("input[type=range]:visible")
        expect(slider).to_have_count(1)
        slider.fill(str(log_speed))
        ui.close_dev()
        ui.page.locator("body").click(position={"x":5,"y":5},force=True,timeout=15000)
    def leg(key,target,log_speed,timeout=100):
        speed(log_speed)
        deadline=time.monotonic()+timeout
        ui.page.keyboard.down(key)
        try:
            while time.monotonic()<deadline:
                current=ui.hud()
                assert current.get("mode")=="flight",str(current)
                assert current.get("terrain_coverage_failures")==0,str(current)
                assert current.get("active_tiles",0)>0,str(current)
                assert isinstance(current.get("flight_distance_m"),(int,float)),str(current)
                if samples:
                    prev=samples[-1]
                    delta=current["flight_distance_m"]-prev["flight_distance_m"]
                    assert delta>=-0.001,"Flight distance reset during a measured leg"
                    assert abs(current["alt_m"]-prev["alt_m"])<=delta+0.05,"Altitude changed without integrated travel"
                samples.append(current)
                if (key=="e" and current["alt_m"]>=target) or (key=="q" and current["alt_m"]<=target):
                    break
                ui.page.wait_for_timeout(200)
            else:
                raise AssertionError("Flight altitude gate timed out: "+str(target))
        finally:
            ui.page.keyboard.up(key)
        # Capture each checkpoint once input is released, not a teleport.
        ui.page.wait_for_timeout(250)
        evidence.screenshot("flight_"+key+"_"+str(target))
        evidence.save()
        return ui.hud()
    # Cross low altitude transitions slowly enough to exercise intermediate LOD.
    leg("e",900,2.5)
    leg("e",1650,2.5)
    leg("e",4500,3)
    leg("e",10000,3.5)
    leg("e",30000,4)
    leg("e",100000,4.5)
    high=leg("e",400000,5)
    leg("q",100000,5)
    leg("q",30000,4.5)
    leg("q",10000,4)
    leg("q",4500,3.5)
    leg("q",1650,3)
    leg("q",900,2.5)
    low=leg("q",15,2)
    assert low["alt_m"]>=0 and low["alt_m"]<=15,str(low)
    assert ui.distance(start,low)<10,"Vertical flight changed the subpoint"
    assert low["flight_distance_m"]>=2*(400000-start["alt_m"])-1,"Insufficient continuous path distance"
    return {"initial":start,"peak":high,"returned":low,"sample_count":len(samples),
            "max_sampled_frame_ms":max(s.get("frame_ms",0) for s in samples),
            "visual_acceptance":"NOT VERIFIED — screenshots/video for independent review"}
