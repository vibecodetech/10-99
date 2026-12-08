// File: native/geodesy64/wgs84.hpp — WGS84 geodetic to Cartesian contract.
// Shared native numerical layer; pure computation, no mutable state or IO.
// Depends math64/vec3.hpp shared vector contract; consumed by wgs84.cpp,
// terrain64/surface.cpp and native terrain tests. Input degrees and *ellipsoid*
// metres, output ECEF metres, binary64. Reject invalid coordinates/overflow.
// R137 rejects non-nearest rounding without modifying the caller mode.
// No geoid inference, datum conversion, lunar model or inverse transform.
// Tests scripts/testTerrain64.py; artifacts/native-terrain64.md. Experimental.
#pragma once
#include "../math64/vec3.hpp"
namespace geodesy64 {
r64::Vec3 toEcef(double latitude_deg,double longitude_deg,double ellipsoid_height_m);
}
