// File: native/civil64/corridor.hpp — explicit source-backed open road corridor.
// L2 construction adapter; owns returned band ranges, provenance and triangles.
// Depends surfaceStrip.hpp; implemented corridor.cpp, tested by
// tests/native/corridor64_test.cpp and scripts/testCorridor64.py. Consumers may
// submit returned triangles to spatial64/triangleIndex.hpp; no runtime wiring yet.
// Station-major WGS84 degrees/ellipsoid metres; band-major binary64 ECEF output.
// One shared vertex row per station, exact uint64 primitive identities and
// explicit feature roles. No inferred widths, lane counts, datum, source truth,
// curb walls, rings, intersections, grade separations, persistence or traffic AI.
// Caller bounds total triangles, chord length and common topology workload.
// Deterministic, no IO; invalid policies, topology or identity fail atomically.
// Knowledge native-physical64.md, unified-construction.md, R128 register.
// Status: experimental native reference, not deployed road generation.
#pragma once
#include "surfaceStrip.hpp"
namespace civil64 {
// Direction is relative to station order, not a hardcoded driving-side country.
enum class BandKind {lane_forward,lane_reverse,median,sidewalk,verge,drainage};
struct BandSpec {
    std::string_view key,source_feature_key,source_sha256;
    BandKind kind;
    r64::SurfaceRole role;
    r64::Vec3 rgb;
};
struct BandRange {
    std::string key,source_feature_key,source_sha256;
    BandKind kind;
    r64::SurfaceRole role;
    std::uint64_t first_id,triangle_count;
};
struct Corridor {
    std::string key;
    std::vector<BandRange> bands;
    std::vector<r64::Triangle> triangles;
};
// Each row contains bands.size()+1 explicit boundaries ordered left to right.
// A median requires two or more equal-count opposite-direction lane groups;
// insufficient source boundaries fail, never fabricate additional lanes.
Corridor buildCorridor(std::span<const GeoPoint> vertices,std::span<const BandSpec> bands,
    std::string_view key,std::uint64_t first_id,std::uint64_t max_triangles,
    double max_edge_m,FootprintLimits footprint_limits);
}
