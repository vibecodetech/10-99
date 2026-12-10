"""File: tests/browser/dump_truck_smoke.py.
Purpose: exercise actual truck spawn, entry, movement, brake, load and exit via UI.
Depends on game_ui.py, Playwright; consumer run_smoke.py.
Non-responsibilities: survey, crash simulation, hardware performance certification.
Units: metres, kg, seconds, m/s; no internal scene mutation.
One ordinary developer coordinate setup is used to reach the safe door.
Failure: assertion or timeout fails case; exact-build status pending.
Knowledge: artifacts/dump-truck.md.
"""
import json
import time
from playwright.sync_api import expect

def truck_smoke(ui):
    # Use the already regression-tested North Front Street spawn neighbourhood.
    ui.teleport(17.499995,-88.191960,0,True)
    ui.close_dev()
    page=ui.page
    panel=page.locator("#dump-truck-hud")
    def read():
        return json.loads(panel.get_attribute("data-vehicle",timeout=15000))
    def wait(predicate,timeout=30):
        deadline=time.monotonic()+timeout
        state={}
        while time.monotonic()<deadline:
            state=read()
            if predicate(state):return state
            page.wait_for_timeout(200)
        raise AssertionError("Truck state timeout: "+str(state))
    page.locator("body").click(position={"x":5,"y":5},force=True)
    expect(panel).to_be_visible()
    page.keyboard.press("t")
    spawn=wait(lambda x:x["spawned"])
    assert spawn.get("door_lat") is not None,"No safe entry point"
    # Legitimate UI teleport to the exterior door, then normal G entry.
    ui.teleport(spawn["door_lat"],spawn["door_lon"],spawn["door_alt"],True)
    ui.close_dev()
    page.locator("body").click(position={"x":5,"y":5},force=True)
    page.keyboard.press("g")
    entered=wait(lambda x:x["driving"])
    assert entered["mass_kg"]==14000
    page.keyboard.press("l")
    loaded=wait(lambda x:x["mass_kg"]==29000)
    page.keyboard.down("w")
    try:
        moving=wait(lambda x:x["speed_mps"]>.5,45)
        travelled=wait(lambda x:ui.distance(loaded,x)>1,45)
    finally:
        page.keyboard.up("w")
    page.keyboard.down("Space")
    try:
        stopped=wait(lambda x:abs(x["speed_mps"])<.15,30)
    finally:
        page.keyboard.up("Space")
    page.keyboard.press("v")
    page.keyboard.press("g")
    exited=wait(lambda x:not x["driving"])
    # T replaces the old parked truck after moving to a different road.
    ui.teleport(17.499995,-88.191960,0,True)
    ui.close_dev()
    page.locator('body').click(position={'x':5,'y':5},force=True)
    page.keyboard.press('t')
    replacement=wait(lambda x:x['spawned'] and x['mass_kg']==14000)
    assert not replacement['driving']
    return {"spawn":spawn,"entered":entered,"loaded":loaded,"moving":moving,"travelled":travelled,"stopped":stopped,"exited":exited,"replacement":replacement}
