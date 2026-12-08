// File: native/civil64/stripFootprint.hpp — bounded local topology admission.
// L2 native civil construction validation; owns no persistent geometry, source
// acquisition, network junction ownership, datum conversion or actor state.
// Depends ../spatial64/geometry.hpp; used by surfaceStrip.hpp/.cpp and corridor.cpp, implemented
// by stripFootprint.cpp. Tests tests/native/civil64_test.cpp via testCivil64.py.
// Public FootprintLimits, validateStripFootprint, validateGridFootprint; ECEF metres, binary64 chart,
// uint64 comparison budget. Pure validation of the emitted open-strip faces;
// no coordinate modification. Represented chart orientation has an explicit
// exponent range (see ../math64/orientation2d.hpp). Invalid chart, folds, boundary self-contact and
// exhausted budget throw. Cross-feature/closed-loop/grade-separated topology
// require separate admission. See artifacts/native-physical64.md, R124–R126 registers.
// Status: experimental reference, not live gameplay.
#pragma once
#include "../spatial64/geometry.hpp"
#include <span>
namespace civil64 {
// Callers must specify a finite chart radius and work budget; no unbounded sweep.
struct FootprintLimits {double max_radius_m;std::uint64_t max_pairs;};
// Band-major ordered pairs must use the exact two-face station layout from buildStrip.
// All actual shared ECEF vertices must be finite and equal in 3D; mismatches throw.
void validateStripFootprint(std::span<const r64::Triangle> faces,r64::Vec3 up,FootprintLimits limits);
// Equal-length adjacent bands share their full ECEF seam. The entire open grid
// must form one oriented disk in one common chart; budgets apply to the whole grid.
void validateGridFootprint(std::span<const r64::Triangle> faces,std::size_t bands,
    std::size_t stations,r64::Vec3 up,FootprintLimits limits);
}
