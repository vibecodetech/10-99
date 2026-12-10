// File: native/spatial64/triangleIndex.hpp — shared immutable binary64 BVH.
// Owns triangle copy and bounds, uint64 indices; no material inference or actor policy.
// Depends geometry.hpp; consumers triangleIndex.cpp, renderer64/scene.hpp,
// physics64/support.hpp. Cartesian metres; trace requires unit ray, finite clip.
// Stable lowest ID on exact depth tie. Original face normal returned with hit.
// R123 physical queries admit only explicitly solid faces; render queries see all.
// No mutation, streaming, dynamic objects or broadphase contacts. Invalid input
// throws; construction and queries require round-to-nearest (R138). Tests testRenderer64.py, testTerrain64.py, testSupport64.py;
// artifacts/native-physical64.md. Experimental reference index.
#pragma once
#include "geometry.hpp"
#include <vector>
namespace r64 {
class TriangleIndex {
public:
    explicit TriangleIndex(std::vector<Triangle> triangles);
    Hit trace(Ray ray,double near_m,double far_m) const;
    SurfaceHit traceSurface(Ray ray,double near_m,double far_m) const;
    // Nearest solid only; visual-only geometry never owns physical support.
    SurfaceHit tracePhysicalSurface(Ray ray,double near_m,double far_m) const;
private:
    enum class QueryDomain {visible,solid};
    struct Bounds {Vec3 lo,hi;};
    struct Node {Bounds box; std::uint64_t begin,end,left,right;};
    std::vector<Triangle> triangles_;
    std::vector<Node> nodes_;
    std::uint64_t build(std::uint64_t begin,std::uint64_t end);
    static bool intersects(const Bounds&,Ray,double,double);
    static void intersectTriangle(const Triangle&,Ray,double,Hit&,Vec3* normal);
    void visit(std::uint64_t,Ray,double,Hit&,Vec3* normal,QueryDomain) const;
    Hit traceImpl(Ray,double,double,Vec3* normal,QueryDomain) const;
};
} // namespace r64
