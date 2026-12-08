// File: native/spatial64/triangleIndex.cpp — shared binary64 ray/BVH implementation.
// Depends triangleIndex.hpp, projectedTriangleDepth.hpp, ../math64/roundingMode.hpp and stdlib; consumed by renderer and support query
// through TriangleIndex. Owns no actor state or render resources; all bounds,
// intersections and depth in binary64 metres, uint64 identity. R114 common
// ray-aligned edge functions and one-ULP padded bounds retained unchanged.
// R116 returns normalized original face normal; exact depth ties choose low ID.
// R120 delegates canonical ray-chart depth to projectedTriangleDepth.hpp;
// R119 exact constant depth retained, source winding preserved.
// R123 validates roles at construction and filters before physical intersection;
// a single triangle/BVH owner serves both domains. No material inference.
// Reject invalid input; no exact predicates for extreme/degenerate geometry.
// Tests testRenderer64.py/testTerrain64.py/testSupport64.py; knowledge
// native-physical64.md. Experimental, no production collision publication.
#include "triangleIndex.hpp"
#include "../math64/roundingMode.hpp"
#include "projectedTriangleDepth.hpp"
#include <algorithm>
#include <unordered_set>
#include <utility>
namespace r64 {
namespace {
// Restrict radiance only; do not modify physical coordinates.
bool colorValid(Vec3 c){return finite(c)&&c.x>=0&&c.y>=0&&c.z>=0&&c.x<=1&&c.y<=1&&c.z<=1;}
Vec3 minimum(Vec3 a,Vec3 b){return {std::min(a.x,b.x),std::min(a.y,b.y),std::min(a.z,b.z)};}
Vec3 maximum(Vec3 a,Vec3 b){return {std::max(a.x,b.x),std::max(a.y,b.y),std::max(a.z,b.z)};}
Vec3 center(const Triangle& t){return t.a+(t.b-t.a)*(1.0/3.0)+(t.c-t.a)*(1.0/3.0);}
}
TriangleIndex::TriangleIndex(std::vector<Triangle> triangles):triangles_(std::move(triangles)){
    // Bounds, centroids and normals must use the same represented arithmetic as queries.
    math64::requireNearestRounding();
    std::unordered_set<std::uint64_t> ids;
    // Invalid geometry is rejected instead of silently disappearing from the scene.
    for(const auto& t:triangles_){
        const Vec3 normal=cross(t.b-t.a,t.c-t.a);
        const double normalLength=std::hypot(normal.x,normal.y,normal.z);
        if(!finite(t.a)||!finite(t.b)||!finite(t.c)||!finite(center(t))||
           !finite(normal)||!std::isfinite(normalLength)||normalLength==0.0||
           !colorValid(t.rgb)||(t.role!=SurfaceRole::solid&&t.role!=SurfaceRole::visual_only)||t.id==0||!ids.insert(t.id).second)
            throw std::invalid_argument("invalid or duplicate triangle");
    }
    if(!triangles_.empty())build(0,triangles_.size());
}
std::uint64_t TriangleIndex::build(std::uint64_t begin,std::uint64_t end){
    auto lo=triangles_[begin].a,hi=lo;
    // Bounds include every vertex; pad by one representable value to protect
    // shared boundary traversal from a narrowing step.
    for(auto i=begin;i<end;++i){
        const auto& t=triangles_[i];
        lo=minimum(lo,minimum(t.a,minimum(t.b,t.c)));
        hi=maximum(hi,maximum(t.a,maximum(t.b,t.c)));
    }
    const double inf=std::numeric_limits<double>::infinity();
    const Bounds bounds{{std::nextafter(lo.x,-inf),std::nextafter(lo.y,-inf),std::nextafter(lo.z,-inf)},
                        {std::nextafter(hi.x,inf),std::nextafter(hi.y,inf),std::nextafter(hi.z,inf)}};
    const auto index=static_cast<std::uint64_t>(nodes_.size());
    nodes_.push_back({bounds,begin,end,0,0});
    // Leaves are bounded; balanced median avoids pathological recursion depth.
    if(end-begin<=4)return index;
    const Vec3 ext=hi-lo;
    if(!finite(ext))throw std::invalid_argument("scene extent overflow");
    const std::uint64_t axis=ext.x>=ext.y&&ext.x>=ext.z?0:ext.y>=ext.z?1:2;
    const auto mid=begin+(end-begin)/2;
    // Vector size is bounded by its signed difference_type/max_size contract.
    using Offset=std::vector<Triangle>::difference_type;
    std::nth_element(triangles_.begin()+static_cast<Offset>(begin),
        triangles_.begin()+static_cast<Offset>(mid),triangles_.begin()+static_cast<Offset>(end),
        [axis](const Triangle& a,const Triangle& b){
            const double x=center(a).axis(axis),y=center(b).axis(axis);
            return x<y||(x==y&&a.id<b.id);
        });
    const auto left=build(begin,mid),right=build(mid,end);
    nodes_[index].left=left;nodes_[index].right=right;
    return index;
}
bool TriangleIndex::intersects(const Bounds& b,Ray r,double near_m,double far_m){
    // Slab intersection handles parallel rays without 0/0 or false misses.
    for(std::uint64_t axis=0;axis<3;++axis){
        const double o=r.origin.axis(axis),d=r.direction.axis(axis);
        if(d==0.0){if(o<b.lo.axis(axis)||o>b.hi.axis(axis))return false;continue;}
        double a=(b.lo.axis(axis)-o)/d,c=(b.hi.axis(axis)-o)/d;
        if(a>c)std::swap(a,c);
        near_m=std::max(near_m,a);far_m=std::min(far_m,c);
        if(near_m>far_m)return false;
    }
    return true;
}
void TriangleIndex::intersectTriangle(const Triangle& t,Ray r,double near_m,Hit& hit,Vec3* normal){
    // Project into a common ray-aligned 2D chart. Adjacent triangles use the
    // identical translated endpoint operations, so their common edge function
    // has the opposite sign under reversed order (no per-triangle epsilon).
    const Vec3 d=r.direction;
    const std::uint64_t kz=std::abs(d.x)>=std::abs(d.y)&&std::abs(d.x)>=std::abs(d.z)?0:
        std::abs(d.y)>=std::abs(d.z)?1:2;
    std::uint64_t kx=(kz+1)%3,ky=(kx+1)%3;
    if(d.axis(kz)<0)std::swap(kx,ky);
    const double sx=d.axis(kx)/d.axis(kz),sy=d.axis(ky)/d.axis(kz);
    const auto project=[&](Vec3 vertex){
        const Vec3 p=vertex-r.origin;
        return Vec3{p.axis(kx)-sx*p.axis(kz),p.axis(ky)-sy*p.axis(kz),p.axis(kz)/d.axis(kz)};
    };
    // Canonical projected depth makes duplicate faces permutation-invariant
    // and shared sloped edges independent of their opposite vertices.
    const auto intersection=projectedTriangleDepth(project(t.a),project(t.b),project(t.c));
    if(!intersection)return;
    const double depth=*intersection;
    // Near/far clipping and tie policy are shared across all BVH leaves.
    if(!std::isfinite(depth)||depth<near_m||depth>hit.distance)return;
    if(depth<hit.distance||hit.id==0||t.id<hit.id){
        hit={depth,t.id,t.rgb};
        // Only physical queries request a normal; frame pixels keep their
        // original compact layout and visibility needs no extra normalization.
        if(normal)*normal=unit(cross(t.b-t.a,t.c-t.a));
    }
}
void TriangleIndex::visit(std::uint64_t index,Ray r,double near_m,Hit& hit,Vec3* normal,QueryDomain domain) const{
    const auto& n=nodes_[index];
    if(!intersects(n.box,r,near_m,hit.distance))return;
    if(n.end-n.begin<=4){
        // Reject non-solid faces before depth clipping/tie selection. Filtering
        // the nearest visible hit afterward would hide the real support below.
        for(auto i=n.begin;i<n.end;++i){
            const auto& triangle=triangles_[i];
            if(domain==QueryDomain::solid&&triangle.role!=SurfaceRole::solid)continue;
            intersectTriangle(triangle,r,near_m,hit,normal);
        }
    }else{visit(n.left,r,near_m,hit,normal,domain);visit(n.right,r,near_m,hit,normal,domain);}
}
Hit TriangleIndex::trace(Ray ray,double near_m,double far_m) const{
    return traceImpl(ray,near_m,far_m,nullptr,QueryDomain::visible);
}
SurfaceHit TriangleIndex::traceSurface(Ray ray,double near_m,double far_m) const{
    SurfaceHit result{};
    result.hit=traceImpl(ray,near_m,far_m,&result.normal,QueryDomain::visible);
    return result;
}
SurfaceHit TriangleIndex::tracePhysicalSurface(Ray ray,double near_m,double far_m) const{
    SurfaceHit result{};
    result.hit=traceImpl(ray,near_m,far_m,&result.normal,QueryDomain::solid);
    return result;
}
Hit TriangleIndex::traceImpl(Ray ray,double near_m,double far_m,Vec3* normal,QueryDomain domain) const{
    // Reject incompatible execution before any clipping or ray-chart arithmetic.
    math64::requireNearestRounding();
    // Normalization belongs to the camera; reject a malformed external ray.
    if(!finite(ray.origin)||!finite(ray.direction)||std::abs(dot(ray.direction,ray.direction)-1.0)>1e-12||
       !std::isfinite(near_m)||!std::isfinite(far_m)||near_m<0||far_m<=near_m)
        throw std::invalid_argument("invalid ray or clipping range");
    Hit h{far_m,0,{}};
    if(!nodes_.empty())visit(0,ray,near_m,h,normal,domain);
    if(h.id==0)h.distance=std::numeric_limits<double>::infinity();
    return h;
}
} // namespace r64
