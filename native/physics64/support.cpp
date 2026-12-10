// File: native/physics64/support.cpp — nearest static surface classification.
// Depends support.hpp; consumers native support/terrain regression fixtures.
// Binary64 metres, dimensionless unit up/normal dot, uint64 face identity.
// Read-only, deterministic, no hidden fallback or slope reinterpretation.
// R123: physical domain skips explicitly visual-only geometry before depth selection.
// R118: cross/dot inequality avoids inverse-trigonometric endpoint rounding.
// Reject invalid query via explicit policy and shared trace validation.
// Does not move actors, detect walls outside the point ray, or implement sweeps.
// Tests testSupport64.py/testTerrain64.py; artifacts/native-physical64.md.
// Experimental native physical support foundation.
#include "support.hpp"
namespace physics64 {
Support probe(const r64::TriangleIndex& index,r64::Vec3 origin,r64::Vec3 up,double max_drop_m,double min_up_dot){
    // A strictly positive threshold prevents vertical faces becoming support.
    if(!std::isfinite(min_up_dot)||min_up_dot<=0||min_up_dot>1)
        throw std::invalid_argument("invalid support normal threshold");
    const auto surface=index.tracePhysicalSurface({origin,up*(-1.0)},0,max_drop_m);
    const auto& hit=surface.hit;
    if(hit.id==0)return {SupportStatus::missing,hit,{},{}};
    const auto point=origin-up*hit.distance;
    if(!r64::finite(point))throw std::invalid_argument("support point overflow");
    // Do not skip an inadmissible nearest solid face and claim a lower floor supports
    // the actor through it. Winding is preserved, not flipped to face the ray.
    // Compare sin(theta)*minimumCosine <= cos(theta)*maximumSine,
    // without inverse trig rounding at either zero or ninety degrees.
    // Positive alignment is required independently to reject backfaces.
    // Factoring 1-cos² preserves the small difference near cosine one.
    const auto perpendicular=r64::cross(surface.normal,up);
    const double sine=std::hypot(perpendicular.x,perpendicular.y,perpendicular.z);
    const double cosine=r64::dot(surface.normal,up);
    const double maxSine=std::sqrt((1-min_up_dot)*(1+min_up_dot));
    const auto status=cosine>0&&sine*min_up_dot<=cosine*maxSine
        ?SupportStatus::supported:SupportStatus::blocked;
    return {status,hit,point,surface.normal};
}
}
