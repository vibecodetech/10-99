// File: native/terrain64/surface.cpp — bounded binary64 terrain triangulation.
// L2/L3 adapter; owns temporary ECEF nodes and returned triangles. Depends
// surface.hpp, geodesy64/wgs84.hpp, math64/roundingMode.hpp; consumers native terrain tests and renderer
// Scene through returned Triangle vector. Explicit caller vertical datum transform;
// no source assumptions, runtime IO, streaming, LOD, collision publication.
// WGS84 degrees/metres, uint64 patch indices/IDs; each cell two outward solid triangles.
// Reject invalid ranges/budgets, bad color, degenerate and polar patch geometry;
// no hidden fallback or truncation. No global polar/antimeridian tessellator yet.
// R137 rejects unsupported FP mode at entry and after each datum callback.
// Tests scripts/testTerrain64.py; artifacts/native-terrain64.md. Experimental.
#include "surface.hpp"
#include "../geodesy64/wgs84.hpp"
#include "../math64/roundingMode.hpp"
#include <limits>
namespace terrain64 {
std::vector<r64::Triangle> buildPatch(const Grid& g,Patch p,const EllipsoidHeight& transform,
    std::uint64_t id,std::uint64_t budget,r64::Vec3 rgb){
    // All generated nodes must use the same admitted numerical environment.
    math64::requireNearestRounding();
    if(!transform||id==0||p.north_row>=p.south_row||p.west_col>=p.east_col||
       p.south_row>=g.height()||p.east_col>=g.width()||!r64::finite(rgb)||
       rgb.x<0||rgb.x>1||rgb.y<0||rgb.y>1||rgb.z<0||rgb.z>1)
        throw std::invalid_argument("invalid terrain patch contract");
    const auto rows=p.south_row-p.north_row,cols=p.east_col-p.west_col;
    std::vector<r64::Triangle> triangles;
    // Check products and identity extent before allocating either node or face arrays.
    if(rows>budget/2/cols||rows>triangles.max_size()/2/cols)
        throw std::invalid_argument("terrain patch exceeds triangle budget");
    const auto count=rows*cols*2;
    if(count-1>std::numeric_limits<std::uint64_t>::max()-id)
        throw std::invalid_argument("terrain identity range overflow");
    if(std::abs(g.coordinates(p.north_row,p.west_col).lat)==90||std::abs(g.coordinates(p.south_row,p.west_col).lat)==90)
        throw std::invalid_argument("polar terrain tessellation not implemented");
    // Coarse cells spanning a hemisphere cannot represent their geographic arc
    // with a single chord triangle. This adapter requires an admitted fine grid.
    const auto bounds=g.bounds();
    if((bounds.east-bounds.west)/static_cast<double>(g.width()-1)>=180.0)
        throw std::invalid_argument("terrain cell crosses a hemisphere");
    std::vector<r64::Vec3> nodes;
    if(rows+1>nodes.max_size()/(cols+1))throw std::invalid_argument("terrain node extent overflow");
    nodes.reserve((rows+1)*(cols+1));triangles.reserve(count);
    // Evaluate each canonical source node once. No resampling or Float32 storage.
    for(auto r=p.north_row;r<=p.south_row;++r){
        for(auto c=p.west_col;c<=p.east_col;++c){
            const auto geo=g.coordinates(r,c);
            // A caller-supplied transform must not leak a different rounding
            // mode into projection or subsequent geometry. Discard this local
            // patch on violation, preserving caller-owned environment state.
            const auto height=transform(geo,g.at(r,c));
            math64::requireNearestRounding();
            nodes.push_back(geodesy64::toEcef(geo.lat,geo.lon,height));
        }
    }
    auto emit=[&](r64::Vec3 a,r64::Vec3 b,r64::Vec3 c){
        const auto n=r64::cross(b-a,c-a);
        if(!r64::finite(n)||std::hypot(n.x,n.y,n.z)==0)
            throw std::invalid_argument("degenerate terrain patch triangle");
        // The validated ID interval includes UINT64_MAX; do not increment past it.
        // Terrain bed is a solid surface, even when submerged. Water presentation
        // requires a separately classified visual-only face.
        triangles.push_back({a,b,c,rgb,id+triangles.size(),r64::SurfaceRole::solid});
    };
    for(std::uint64_t r=0;r<rows;++r){
        for(std::uint64_t c=0;c<cols;++c){
            const auto i=r*(cols+1)+c,j=i+cols+1;
            // A consistent NW-SE diagonal shares the exact neighboring nodes.
            emit(nodes[i],nodes[j],nodes[j+1]);emit(nodes[i],nodes[j+1],nodes[i+1]);
        }
    }
    return triangles;
}
}
