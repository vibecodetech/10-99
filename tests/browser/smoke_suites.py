"""File: tests/browser/smoke_suites.py — required coverage by independent suite.
Engineering layer; owns stable scenario identities; no browser, network or persistence.
Consumers: run_smoke.py, smoke_triage.py, test_smoke_triage.py, smoke issue publisher.
Invariants: all old required cases retained; input latency and physical spawn independently mandatory.
Units: scenario IDs. Deterministic; unknown suite rejected. Knowledge docs/browser-smoke.md.
Status: implemented; exact-SHA execution pending.
"""
COMMON = [
    "01_release_identity",
    "02_software_webgl",
    "03_title_screen",
    "03a_title_release_version",
    "04b_startup_input_latency",
    "04_cold_swing_bridge_spawn",
    "04a_hud_release_version",
    "24_browser_network_and_errors",
    "25_webgl_disabled_recovery"
]
SUITES = {
    "core": [
        "05_swing_bridge_collision",
        "06_forward_movement",
        "07_sprint",
        "08_jump",
        "09_camera_toggle",
        "10_atlas_search_cleopatra",
        "11_atlas_search_haulover_creek",
        "12_atlas_search_pallotti",
        "13_visit_belcan_bridge",
        "14_visit_manuel_esquivel",
        "15_visit_belcan_flag_roundabout",
        "16_visit_princess_margaret_drive",
        "17_visit_baron_bliss_lighthouse",
        "18_visit_belmopan",
        "19_north_front_street_spawn",
        "20_north_front_street_diagnostics",
        "20a_dump_truck_spawn_enter_drive_brake_exit",
        "21_offshore_spawn",
        "22_offshore_diagnostics",
        "22b_offshore_swimming_state",
        "23a_pallotti_actual_player_walk"
    ],
    "flight": [
        "23_free_flight",
        "23b_continuous_surface_space_surface"
    ],
    "world": [
        "26_albert_sidewalk_crossing",
        "27_hotel_doorway_enter_exit",
        "28_hotel_physical_door_cycle"
    ]
}

def required_cases(suite):
    """Return immutable expected coverage, never derive it from observed passes."""
    if suite == "all":
        return tuple(COMMON + [case for group in SUITES.values() for case in group])
    return tuple(COMMON + SUITES[suite])
