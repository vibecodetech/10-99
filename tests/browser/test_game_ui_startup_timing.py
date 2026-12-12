"""File: tests/browser/test_game_ui_startup_timing.py — timing evidence controls.

Engineering unit tests of GameUI's timing projection, not actual browser smoke.
Depends on game_ui.py, unittest.mock and Playwright installed for the driver.
Consumers: GitHub and GitLab browser runners. Seconds, injected monotonic clock.
Verifies separate DOM/title/input/verified-player times, timeout retention and
missing anchors. Mocks only test harness interactions; no runtime game injection.
No network, files or persistence. Failure exits nonzero. Knowledge:
docs/browser-smoke.md, r188-world-entry-audit.md. Status: unit evidence only.
"""
import unittest
from unittest.mock import Mock, patch
from game_ui import GameUI


class StartupTimingTest(unittest.TestCase):
    def setUp(self):
        # Browser observations are controlled here; real smoke remains independent.
        self.page = Mock()
        self.page.goto.return_value = Mock(ok=True, status=200)
        self.page.title.return_value = "10-99"
        self.ui = GameUI(self.page, "https://example.invalid")
        self.ui.near = Mock(return_value={"lat": 17.5, "lon": -88.2,
                                          "precision": "engine telemetry", "mode": "player"})

    @patch("game_ui.expect")
    @patch("game_ui.time.monotonic", side_effect=[10, 13, 15, 20, 21, 50])
    def test_distinct_clocks(self, clock, expect):
        launch = self.ui.launch()
        self.assertEqual(launch["navigation_to_dom_seconds"], 3)
        self.assertEqual(launch["navigation_to_title_seconds"], 5)
        self.assertEqual(self.ui.begin_enter(17.5, -88.2)["input_elapsed_seconds"], 1)
        actual = self.ui.observe_enter(17.5, -88.2)
        self.assertEqual(actual["input_to_verified_player_seconds"], 30)
        self.assertEqual(actual["navigation_to_verified_player_seconds"], 40)
        self.assertEqual(actual["mode"], "player")
        self.page.get_by_role.return_value.click.assert_called_once_with(timeout=30000)

    @patch("game_ui.expect")
    @patch("game_ui.time.monotonic", side_effect=[10, 42])
    def test_timeout_preserves_original_input_anchor(self, clock, expect):
        self.page.get_by_role.return_value.click.side_effect = TimeoutError("injected pointer timeout")
        with self.assertRaises(TimeoutError):
            self.ui.begin_enter(17.5, -88.2)
        actual = self.ui.observe_enter(17.5, -88.2)
        self.assertEqual(actual["input_to_verified_player_seconds"], 32)
        self.assertIsNone(actual["navigation_to_verified_player_seconds"])
        self.page.get_by_role.return_value.click.assert_called_once_with(timeout=30000)

    @patch("game_ui.expect")
    @patch("game_ui.time.monotonic", return_value=99)
    def test_missing_anchors_explicit(self, clock, expect):
        actual = self.ui.observe_enter(17.5, -88.2)
        self.assertIsNone(actual["input_to_verified_player_seconds"])
        self.assertIsNone(actual["navigation_to_verified_player_seconds"])

    @patch("game_ui.expect")
    def test_unverified_player_not_timed_as_success(self, expect):
        self.ui.near.return_value["mode"] = "free-flight"
        with self.assertRaises(AssertionError):
            self.ui.observe_enter(17.5, -88.2)


if __name__ == "__main__":
    unittest.main()
