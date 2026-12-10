// File: native/spatial64/projectedTriangleDepth.hpp — deterministic ray-chart depth.
// Native spatial64 numerical layer; owns projected edge and depth evaluation only.
// Depends ../math64/vec3.hpp and C++20 stdlib; consumed by triangleIndex.cpp.
// Public projectedTriangleDepth: returns finite binary64 ray distance in metres,
// or nullopt for outside, degenerate or unrepresentable projected geometry.
// Vertices share a ray-aligned chart; x/y are projected metres, z is ray depth.
// Canonical order is query-local and never changes source winding or face identity.
// Exact zero-weight edges use only their endpoints, not the opposite vertex.
// R122 uses the shared compensated determinant for cancellation-sensitive edges.
// No geometry inflation, clip policy, mutation, IO or fallback; not an exact
// predicate for all extreme or nearly degenerate configurations.
// Tests tests/native/renderer64_test.cpp and support64_test.cpp via scripts/testRenderer64.py
// and testSupport64.py; ADR/knowledge native-physical64.md, native-renderer64.md, R120/R122 registers.
// Status: experimental native reference, not live actor collision.
#pragma once
#include "../math64/vec3.hpp"
#include <array>
#include <optional>
#include <utility>
namespace r64 {
namespace projected_depth_detail {
// Lexicographic chart order makes arithmetic independent of source permutation.
inline bool before(Vec3 a,Vec3 b){
    return a.x<b.x||(a.x==b.x&&(a.y<b.y||(a.y==b.y&&a.z<b.z)));
}
// Once a ray lies on a computed zero-weight edge, its parameter is determined
// entirely by the two projected endpoints. Use the better-conditioned axis.
inline std::optional<double> edgeDepth(Vec3 a,Vec3 b){
    const double dx=b.x-a.x,dy=b.y-a.y;
    if(!std::isfinite(dx)||!std::isfinite(dy))return std::nullopt;
    const bool useX=std::abs(dx)>=std::abs(dy);
    const double delta=useX?dx:dy;
    if(delta==0)return std::nullopt;
    const double t=-(useX?a.x:a.y)/delta;
    // Do not extrapolate an edge or widen the physical interval.
    if(!std::isfinite(t)||t<0||t>1)return std::nullopt;
    const double depth=std::lerp(a.z,b.z,t);
    return std::isfinite(depth)?std::optional<double>{depth}:std::nullopt;
}
}
inline std::optional<double> projectedTriangleDepth(Vec3 a,Vec3 b,Vec3 c){
    if(!finite(a)||!finite(b)||!finite(c))return std::nullopt;
    // Fixed three-comparison sorting network; original mesh winding is untouched.
    using projected_depth_detail::before;
    if(before(b,a))std::swap(a,b);
    if(before(c,b))std::swap(b,c);
    if(before(b,a))std::swap(a,b);
    const std::array<Vec3,3> vertices{a,b,c};
    // Use the shared cancellation-conditioned determinant, also used by face
    // admission and normal construction. Reversing endpoints reverses its sign.
    const std::array<double,3> weights{compensatedDeterminant2(c.x,b.y,c.y,b.x),
        compensatedDeterminant2(a.x,c.y,a.y,c.x),compensatedDeterminant2(b.x,a.y,b.y,a.x)};
    const auto [u,v,w]=weights;
    // Inclusive signed-edge test; adjacent endpoints share the same chart.
    if((u<0||v<0||w<0)&&(u>0||v>0||w>0))return std::nullopt;
    const double det=u+v+w;
    if(det==0||!std::isfinite(det))return std::nullopt;
    std::array<Vec3,3> active{};
    std::size_t count=0;
    // Identify contributing vertices before any area-weighted depth arithmetic.
    for(std::size_t i=0;i<weights.size();++i){
        if(weights[i]!=0)active[count++]=vertices[i];
    }
    // Preserve R119's exact constant-depth behavior, including vertex hits.
    if(count==0)return std::nullopt;
    bool constant=true;
    for(std::size_t i=1;i<count;++i){if(active[i].z!=active[0].z)constant=false;}
    if(constant)return active[0].z;
    // Unlike area-weighted interpolation, this edge path cannot depend on the
    // third vertex or on the adjacent face's area/winding.
    if(count==2)return projected_depth_detail::edgeDepth(active[0],active[1]);
    // Interior interpolation uses canonical summation order for identical faces.
    // General oblique intersections retain binary64 rounding; no tolerance added.
    const double depth=(u*a.z+v*b.z+w*c.z)/det;
    return std::isfinite(depth)?std::optional<double>{depth}:std::nullopt;
}
} // namespace r64
