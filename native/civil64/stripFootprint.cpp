// File: native/civil64/stripFootprint.cpp — reject self-intersecting open strips.
// L2 civil geometry admission; temporary tangent-chart vertices and edge sweep
// only. Depends stripFootprint.hpp, ../math64/orientation2d.hpp, stdlib; consumers surfaceStrip.cpp and corridor.cpp.
// ECEF metres are retained; an orthogonal right-handed chart is for topology
// checks only, bounded by caller radius and uint64 candidate-work budget.
// A simple boundary plus consistently oriented station triangles across every band establishes
// a local single-sheet open strip. R126 uses exact represented-chart orientation
// in a bounded exponent range; source/projection rounding remains.
// Rejects inconsistent actual ECEF face connectivity, nonadjacent boundary
// contacts, adjacent backtracking, projected folds,
// nonfinite values and exhausted work. Closed rings, grade-separated paths and
// cross-feature topology need separate explicit contracts. No IO or state.
// Tests scripts/testCivil64.py, tests/native/civil64_test.cpp, scripts/testCorridor64.py; R124–R128 registers,
// artifacts/native-physical64.md. Experimental native reference.
#include "stripFootprint.hpp"
#include "../math64/orientation2d.hpp"
#include <algorithm>
#include <vector>
namespace civil64 {
namespace {
using Point=r64::Point2;
struct Edge {Point a,b;double min_x,max_x,min_y,max_y;std::size_t order;};
// The caller may pass persisted or independently assembled triangles. Require
// actual 3D endpoint equality, not just coincident chart projections. NaNs and
// infinities must never be accepted even when duplicated in two faces.
bool sameFiniteVertex(r64::Vec3 a,r64::Vec3 b){
    return r64::finite(a)&&r64::finite(b)&&a.x==b.x&&a.y==b.y&&a.z==b.z;
}
bool onSegment(Point a,Point b,Point p){
    return p.x>=std::min(a.x,b.x)&&p.x<=std::max(a.x,b.x)&&
           p.y>=std::min(a.y,b.y)&&p.y<=std::max(a.y,b.y);
}
bool opposite(int a,int b){return (a>0&&b<0)||(a<0&&b>0);}
bool intersects(const Edge& a,const Edge& b){
    // Touching non-neighbour boundaries are ambiguous, not a valid open sheet.
    const int p=r64::orientation2d(a.a,a.b,b.a),q=r64::orientation2d(a.a,a.b,b.b),
                 r=r64::orientation2d(b.a,b.b,a.a),s=r64::orientation2d(b.a,b.b,a.b);
    return (opposite(p,q)&&opposite(r,s))||
        (p==0&&onSegment(a.a,a.b,b.a))||(q==0&&onSegment(a.a,a.b,b.b))||
        (r==0&&onSegment(b.a,b.b,a.a))||(s==0&&onSegment(b.a,b.b,a.b));
}
void validateBoundary(const std::vector<Point>& points,std::uint64_t budget){
    const auto count=points.size();std::vector<Edge> edges;edges.reserve(count);
    for(std::size_t i=0;i<count;++i){
        const Point a=points[i],b=points[(i+1)%count],c=points[(i+2)%count];
        // Adjacent edges may share one endpoint but may not retrace each other.
        if((a.x==b.x&&a.y==b.y)||(r64::orientation2d(a,b,c)==0&&
            (onSegment(a,b,c)||onSegment(b,c,a))))
            throw std::invalid_argument("civil footprint boundary backtracks");
        edges.push_back({a,b,std::min(a.x,b.x),std::max(a.x,b.x),
            std::min(a.y,b.y),std::max(a.y,b.y),i});
    }
    // Deterministic x-axis sweep; count every tested candidate (even y misses)
    // so a pathological strip cannot silently consume unbounded quadratic work.
    std::sort(edges.begin(),edges.end(),[](const Edge& a,const Edge& b){
        return a.min_x<b.min_x||(a.min_x==b.min_x&&a.order<b.order);
    });
    for(std::size_t i=0;i<edges.size();++i){
        const auto& a=edges[i];
        for(std::size_t j=i+1;j<edges.size()&&edges[j].min_x<=a.max_x;++j){
            if(budget==0)throw std::invalid_argument("civil footprint work budget exceeded");
            --budget;const auto& b=edges[j];
            const auto gap=std::max(a.order,b.order)-std::min(a.order,b.order);
            if(gap==1||gap==count-1||b.min_y>a.max_y||a.min_y>b.max_y)continue;
            if(intersects(a,b))throw std::invalid_argument("civil footprint boundary self-intersects");
        }
    }
}
} // namespace
void validateGridFootprint(std::span<const r64::Triangle> faces,std::size_t bands,
    std::size_t stations,r64::Vec3 up,FootprintLimits limits){
    // Validate dimensions with division before multiplication. The entire grid
    // shares one chart and one perimeter comparison budget, not one per band.
    if(bands==0||stations<2||faces.size()%2!=0||
       faces.size()/2%bands!=0||faces.size()/2/bands!=stations-1||
       !std::isfinite(limits.max_radius_m)||limits.max_radius_m<=0||limits.max_pairs==0)
        throw std::invalid_argument("invalid civil footprint contract");
    up=r64::unit(up);const auto origin=faces.front().a;
    // Select a nonparallel axis even at the poles; never modify original ECEF.
    const auto east=r64::unit(r64::cross(std::abs(up.z)<.9?r64::Vec3{0,0,1}:r64::Vec3{1,0,0},up));
    const auto north=r64::cross(up,east);
    const auto project=[&](r64::Vec3 v){
        const auto d=v-origin;const double radius=std::hypot(d.x,d.y,d.z);
        if(!std::isfinite(radius)||radius>limits.max_radius_m)
            throw std::invalid_argument("civil footprint chart radius exceeded");
        return Point{r64::dot(d,east),r64::dot(d,north)};
    };
    const auto bandFaces=2*(stations-1);
    std::vector<r64::Vec3> previousSeam;
    std::vector<Point> outerLeft,outerRight,startInterior,endInterior;
    previousSeam.reserve(stations);outerLeft.reserve(stations);outerRight.reserve(stations);
    // Validate each actual face and all internal seams in the common chart.
    for(std::size_t band=0;band<bands;++band){
        const auto strip=faces.subspan(band*bandFaces,bandFaces);
        auto left=strip.front().a,right=strip.front().b;
        auto a=project(left),b=project(right);
        if(band==0)outerLeft.push_back(a);
        else startInterior.push_back(a);
        if(band+1==bands)outerRight.push_back(b);
        for(std::size_t cell=0;cell<stations-1;++cell){
            const auto& first=strip[2*cell];const auto& second=strip[2*cell+1];
            // Check actual ECEF equality before any shared projected reuse.
            if(!sameFiniteVertex(first.a,left)||!sameFiniteVertex(first.b,right)||
               !sameFiniteVertex(second.a,first.a)||!sameFiniteVertex(second.b,first.c)||
               (band!=0&&!sameFiniteVertex(left,previousSeam[cell])))
                throw std::invalid_argument("civil footprint face connectivity mismatch");
            const Point c=project(first.c),d=project(second.c);
            if(!(r64::orientation2d(a,b,c)>0&&r64::orientation2d(a,c,d)>0))
                throw std::invalid_argument("civil footprint chart fold");
            // Reuse the previous seam storage only after checking its old vertex.
            if(band==0)previousSeam.push_back(right);else previousSeam[cell]=right;
            left=second.c;right=first.c;a=d;b=c;
            if(band==0)outerLeft.push_back(d);
            if(band+1==bands)outerRight.push_back(c);
        }
        if(band!=0&&!sameFiniteVertex(left,previousSeam.back()))
            throw std::invalid_argument("civil footprint terminal seam mismatch");
        if(band==0)previousSeam.push_back(right);else previousSeam.back()=right;
        if(band!=0)endInterior.push_back(a);
    }
    // Include every terminal cross-section boundary, even if not collinear.
    // A positive-oriented triangulated disk with simple perimeter has no
    // overlapping interior in this chart; source truth remains separate.
    std::vector<Point> boundary;
    boundary.insert(boundary.end(),outerRight.begin(),outerRight.end());
    boundary.insert(boundary.end(),endInterior.rbegin(),endInterior.rend());
    boundary.insert(boundary.end(),outerLeft.rbegin(),outerLeft.rend());
    boundary.insert(boundary.end(),startInterior.begin(),startInterior.end());
    validateBoundary(boundary,limits.max_pairs);
}

void validateStripFootprint(std::span<const r64::Triangle> faces,r64::Vec3 up,FootprintLimits limits){
    // Keep existing single-strip callers on the same full-grid admission path.
    validateGridFootprint(faces,1,faces.size()/2+1,up,limits);
}
} // namespace civil64
