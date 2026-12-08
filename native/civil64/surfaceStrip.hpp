// File: native/civil64/surfaceStrip.hpp — explicit finite civil surface construction.
// L2/L3 native construction adapter; owns returned primitive geometry/provenance,
// not source acquisition, inferred width, alignment, intersection repair, LOD,
// actor collision or material inference. Depends stripFootprint.hpp and
// stdlib; implemented by surfaceStrip.cpp, exercised by tests/native/civil64_test.cpp.
// Public GeoPoint, Station, Strip, buildStrip. WGS84 degrees, explicitly ellipsoid
// heights in metres, ECEF binary64 output, exact uint64 primitive IDs. Left/right
// station orientation follows forward source order. Each cell is locally outward,
// shares exact endpoints, and remains within an explicit caller edge budget.
// Source key/digest identify input provenance, not independent survey verification.
// Pure deterministic construction; returns only after complete local and bounded footprint validation;
// invalid contracts, folds, degeneracy or budget/ID overflow throw. Bounded common-chart open-strip footprint admission; no
// cross-feature
// intersection/grade or curvature-sag certification. No persistence.
// Tests scripts/testCivil64.py; ADR/knowledge native-physical64.md, R124 register.
// Status: experimental native reference, not deployed road/sidewalk generation.
#pragma once
#include "stripFootprint.hpp"
#include <span>
#include <string>
#include <string_view>
#include <vector>

namespace civil64 {
// Source datum conversion is the caller's responsibility; never silently treat ASL as ellipsoidal.
struct GeoPoint {double latitude_deg,longitude_deg,ellipsoid_height_m;};
struct Station {GeoPoint left,right;};
struct Strip {
    std::string feature_key;
    std::string source_sha256;
    std::vector<r64::Triangle> triangles;
};
// Role is deliberately required for new construction. Legacy packet defaults do not apply here.
Strip buildStrip(std::span<const Station> stations,std::string_view feature_key,
    std::string_view source_sha256,r64::SurfaceRole role,r64::Vec3 rgb,
    std::uint64_t first_id,std::uint64_t max_triangles,double max_edge_m,FootprintLimits footprint_limits);
} // namespace civil64
