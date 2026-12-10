// File: native/math64/vec3.hpp — shared native binary64 vector math.
// Shared numerical layer; no renderer, geodesy, physical publication or IO.
// Depends C++20 stdlib; consumers spatial64/geometry.hpp, geodesy64/wgs84.hpp,
// terrain64/surface.cpp and physics64/support.cpp transitively. Public Vec3, dot/cross/finite/unit in
// existing r64 namespace; compensatedDeterminant2 for spatial64/projectedTriangleDepth.hpp.
// Binary64 Cartesian components; caller defines units.
// Finite normalized direction or explicit invalid_argument; no mutable state.
// R122 preserves cancellation-sensitive 2x2 determinants via explicit FMA residuals.
// IEEE binary64 rounding/overflow/underflow remain; not an exact predicate.
// Tests scripts/testRenderer64.py/testTerrain64.py/testSupport64.py;
// knowledge native-renderer64.md/native-terrain64.md. Experimental native math.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <limits>
#include <stdexcept>

namespace r64 {
// Reject platforms that cannot honor the physical arithmetic contract.
static_assert(sizeof(double)==8 && std::numeric_limits<double>::is_iec559 &&
              std::numeric_limits<double>::digits==53);
static_assert(sizeof(std::uint64_t)==8);
struct Vec3 {
    double x{},y{},z{};
    Vec3 operator+(Vec3 b) const {return {x+b.x,y+b.y,z+b.z};}
    Vec3 operator-(Vec3 b) const {return {x-b.x,y-b.y,z-b.z};}
    Vec3 operator*(double k) const {return {x*k,y*k,z*k};}
    double axis(std::uint64_t i) const {return i==0?x:i==1?y:z;}
};
// All component operations stay binary64; no intermediate vertex narrowing.
inline double dot(Vec3 a,Vec3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
// A common 2x2 determinant must not lose the difference of two products
// merely because both rounded products are equal. Compensate close finite
// products with their explicit FMA residuals; keep the ordinary fast path
// for well-separated products. Swapping the two product pairs negates the
// expression, preserving shared-edge orientation (apart from signed zero).
// Extremely small residuals can still underflow; nonfinite products remain
// nonfinite and are rejected by the existing geometry/direction admission.
inline double compensatedDeterminant2(double a,double b,double c,double d){
    const double p=a*b,q=c*d;
    const double difference=p-q;
    // A mathematically zero pair needs no residual evaluation (common in
    // axis-aligned civil faces). Check operands, not the rounded products.
    if((a==0||b==0)&&(c==0||d==0))return difference;
    if(!std::isfinite(p)||!std::isfinite(q)||
       std::abs(difference)>0.5*std::max(std::abs(p),std::abs(q)))return difference;
    const double pError=std::fma(a,b,-p),qError=std::fma(c,d,-q);
    return difference+(pError-qError);
}
// The same determinant contract serves camera bases, face normals and support.
inline Vec3 cross(Vec3 a,Vec3 b){
    return {compensatedDeterminant2(a.y,b.z,a.z,b.y),
            compensatedDeterminant2(a.z,b.x,a.x,b.z),
            compensatedDeterminant2(a.x,b.y,a.y,b.x)};
}
inline bool finite(Vec3 a){return std::isfinite(a.x)&&std::isfinite(a.y)&&std::isfinite(a.z);}
inline Vec3 unit(Vec3 a){
    const double length=std::hypot(a.x,a.y,a.z);
    if(!std::isfinite(length)||length<=0.0)throw std::invalid_argument("invalid direction");
    // A subnormal length has too few significant bits to normalize reliably.
    // Rescale before computing the norm; component division avoids an
    // overflowing reciprocal. Ordinary vectors retain their existing path.
    if(length<std::numeric_limits<double>::min()){
        const double scale=std::max({std::abs(a.x),std::abs(a.y),std::abs(a.z)});
        const Vec3 scaled{a.x/scale,a.y/scale,a.z/scale};
        const double scaledLength=std::hypot(scaled.x,scaled.y,scaled.z);
        return {scaled.x/scaledLength,scaled.y/scaledLength,scaled.z/scaledLength};
    }
    // Component division avoids overflowing a reciprocal for tiny vectors.
    return {a.x/length,a.y/length,a.z/length};
}
} // namespace r64
