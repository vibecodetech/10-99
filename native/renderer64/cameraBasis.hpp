// File: native/renderer64/cameraBasis.hpp — conditioned reference camera basis.
// L3 renderer mathematics; owns only query-local orthonormal directions, no
// camera state, projection, frame allocation, scene, physics or gameplay policy.
// Depends ../math64/vec3.hpp; consumed by native/renderer64/render.cpp.
// Public cameraBasis: finite nonzero Cartesian direction inputs, dimensionless
// unit forward/right/up output. Right = forward x supplied up; up = right x forward.
// Scale inputs by binary powers before their cross, never independently rounded
// unit vectors. Reject unrepresentable/collinear directions rather than invent roll.
// R122 shared compensated determinant retains near-cancellation direction.
// No IO or mutable state; deterministic within supported binary64 build. Extreme
// underflow or near-collinear conditioning remains limited by binary64 arithmetic.
// Tests tests/native/renderer64_test.cpp and tests/native/test_renderer64_packet.py
// via scripts/testRenderer64.py; ADR native-renderer64.md, R121/R122 registers.
// Status: experimental headless renderer; not live desktop/XR camera integration.
#pragma once
#include "../math64/vec3.hpp"
namespace r64 {
struct CameraBasis { Vec3 forward,right,up; };
namespace camera_basis_detail {
// A power-of-two rescale preserves exact component ratios when representable,
// and bounds the product magnitudes without creating a normalized-vector cross.
inline Vec3 boundedDirection(Vec3 input){
    if(!finite(input))throw std::invalid_argument("nonfinite camera direction");
    const double magnitude=std::max({std::abs(input.x),std::abs(input.y),std::abs(input.z)});
    if(magnitude==0)throw std::invalid_argument("zero camera direction");
    const int exponent=std::ilogb(magnitude);
    const Vec3 scaled{std::scalbn(input.x,-exponent),std::scalbn(input.y,-exponent),std::scalbn(input.z,-exponent)};
    // Do not silently discard a represented direction component under rescaling.
    if((input.x!=0&&scaled.x==0)||(input.y!=0&&scaled.y==0)||(input.z!=0&&scaled.z==0))
        throw std::invalid_argument("unrepresentable camera direction");
    return scaled;
}
}
inline CameraBasis cameraBasis(Vec3 forward,Vec3 upHint){
    const Vec3 f=camera_basis_detail::boundedDirection(forward);
    const Vec3 hint=camera_basis_detail::boundedDirection(upHint);
    // The cross of proportional vectors is zero before unit rounding can
    // manufacture a perpendicular direction. unit() rejects a zero cross.
    const Vec3 right=unit(cross(f,hint));
    const Vec3 direction=unit(f);
    return {direction,right,unit(cross(right,direction))};
}
}
