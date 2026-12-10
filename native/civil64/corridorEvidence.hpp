// File: native/civil64/corridorEvidence.hpp — finite source cross-section reconciliation.
// L2 construction boundary; owns returned source observations, derived boundary
// lineage and canonical corridor, not acquisition, survey certification, traffic,
// grade separation, datum conversion, persistence or actor state. Depends on
// corridor.hpp; implementation corridorEvidence.cpp; consumers tests/native/
// corridorEvidence64_test.cpp via scripts/testCorridorEvidence64.py.
// WGS84 degrees, explicit ellipsoid metres, width metric = 3D ECEF chord metres.
// Only internal boundaries between explicit anchors may be derived; dimensions,
// tolerances, horizontal and vertical provenance must be supplied independently.
// Deterministic and atomic; unknown/conflicting evidence, unsupported angular
// extent, budgets or invalid topology throw; estimates remain identified.
// See artifacts/native-physical64.md, continuation-state.md and R129 register.
// Status: experimental reference; no production-world wiring or survey claim.
#pragma once
#include "corridor.hpp"

namespace civil64 {
// Basis is a caller-supplied provenance classification, never a survey verdict.
enum class EvidenceBasis {observed,reported,estimated,controlled_test,unknown};
struct EvidenceSource {std::string key,sha256;EvidenceBasis basis;};
struct SectionAnchor {
    std::size_t boundary;
    GeoPoint point;
    EvidenceSource horizontal,height;
};
// Explicitly defined as 3D chord, not a generic OSM width tag or horizontal width.
struct ChordWidthClaim {double metres,tolerance_m;EvidenceSource source;};
struct SectionEvidence {
    std::vector<SectionAnchor> anchors;
    std::vector<ChordWidthClaim> widths;
};
struct BoundaryLineage {
    std::size_t left_anchor,right_anchor; // indices in retained station anchors
    double fraction; // 0 for explicit anchor; otherwise internal interpolation fraction
    bool derived;
};
struct ReconciledSection {
    SectionEvidence source;
    std::vector<GeoPoint> vertices;
    std::vector<BoundaryLineage> lineage;
    std::vector<double> chord_widths_m;
};
struct EvidenceLimits {
    double max_section_m,max_width_error_m,max_interpolation_degrees;
};
struct EvidenceCorridor {Corridor geometry;std::vector<ReconciledSection> sections;};
// One width claim per band/station, complete terminal anchors and explicit datum.
// No extrapolation, width fallback or inferred traffic lane count. Final geometry
// is admitted through the existing corridor owner; no partial result escapes.
EvidenceCorridor reconcileCorridor(std::span<const SectionEvidence> sections,
    std::span<const BandSpec> bands,std::string_view key,std::uint64_t first_id,
    std::uint64_t max_triangles,double max_edge_m,FootprintLimits footprint,
    EvidenceLimits evidence);
}
