// File: native/math64/roundingMode.hpp — floating-point environment admission.
// Native math contract; checks the current thread's rounding mode, owns no
// state, never changes the environment, performs no geometry or datum work.
// Depends C++20 <cfenv>, <stdexcept>; consumers terrain64/grid.cpp,
// terrain64/surface.cpp, geodesy64/wgs84.cpp, spatial64/triangleIndex.cpp,
// renderer64/render.cpp. Public requireNearestRounding.
// Dimensionless execution policy for represented binary64 degrees/metres.
// Require round-to-nearest before arithmetic and after caller-owned callbacks;
// unsupported/unknown mode throws invalid_argument, leaving caller state intact.
// Does not certify other FP control flags or arbitrary compiler optimizations.
// Tests tests/native/terrain64_test.cpp and support64_test.cpp via
// scripts/testTerrain64.py and testSupport64.py;
// artifacts/r137-terrain-rounding-audit.md, native-terrain64.md. Experimental.
#pragma once
#include <cfenv>
#include <stdexcept>

namespace math64 {
// Reject rather than silently resetting caller state. A later caller may
// explicitly restore the mode and retry the whole discarded operation.
inline void requireNearestRounding(){
    if(std::fegetround()!=FE_TONEAREST)
        throw std::invalid_argument("native geometry requires round-to-nearest");
}
} // namespace math64
