// File: native/geodesy64/wgs84.cpp — pure binary64 Earth ellipsoid projection.
// Native math, no state, IO, source authority or automatic datum conversion.
// Depends wgs84.hpp, ../math64/roundingMode.hpp and stdlib; consumers terrain64/surface.cpp, terrain64 tests.
// WGS84 degrees -> ECEF metres, exact constants, rejects nonfinite inputs/output.
// R137 requires round-to-nearest, never changes caller FP environment.
// Pole handling exact; longitude at antimeridian uses canonical -180 degrees.
// Tests scripts/testTerrain64.py; artifacts/native-terrain64.md. Experimental.
#include "wgs84.hpp"
#include "../math64/roundingMode.hpp"
#include <numbers>
namespace geodesy64 {
r64::Vec3 toEcef(double lat,double lon,double h){
    // The projected coordinates must use the native represented FP contract.
    math64::requireNearestRounding();
    if(!std::isfinite(lat)||!std::isfinite(lon)||!std::isfinite(h)||lat< -90||lat>90||lon< -180||lon>180)
        throw std::invalid_argument("invalid WGS84 coordinate");
    constexpr double a=6378137.0,f=1.0/298.257223563,e2=f*(2.0-f);
    // All distances are metres. Canonical poles and dateline avoid artificial seams.
    if(lon==180)lon=-180;
    const double phi=lat*std::numbers::pi/180.0,lambda=lon*std::numbers::pi/180.0;
    const double s=std::sin(phi),c=std::abs(lat)==90?0.0:std::cos(phi);
    const double n=a/std::sqrt(1.0-e2*s*s);
    const r64::Vec3 result{(n+h)*c*std::cos(lambda),(n+h)*c*std::sin(lambda),(n*(1.0-e2)+h)*s};
    if(!r64::finite(result))throw std::invalid_argument("WGS84 projection overflow");
    return result;
}
}
