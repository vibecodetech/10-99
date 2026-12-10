// File: native/civil64/stripConstruction.hpp — internal civil strip draft boundary.
// L2 civil construction; temporary geometry and first geodetic normal only.
// Depends surfaceStrip.hpp; implemented by surfaceStrip.cpp; only corridor.cpp
// and surfaceStrip.cpp consume it. NOT an admission API: caller must validate
// complete footprint before publishing any triangles. No independent persistence.
// WGS84 degrees/ellipsoid metres -> ECEF binary64; exact uint64 IDs. Deterministic
// local faces, source identity, winding, edge and count checks; throws on invalid
// input. No network ownership or global topology. Tests testCivil64.py and
// testCorridor64.py; native-physical64.md, R128 register. Experimental reference.
#pragma once
#include "surfaceStrip.hpp"
namespace civil64::detail {
struct StripDraft {Strip strip;r64::Vec3 chart_up;};
StripDraft buildStripDraft(std::span<const Station> stations,std::string_view feature_key,
    std::string_view source_sha256,r64::SurfaceRole role,r64::Vec3 rgb,
    std::uint64_t first_id,std::uint64_t max_triangles,double max_edge_m);
}
