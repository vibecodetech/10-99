// File: native/civil64/surfaceStrip.cpp — build exact finite ECEF civil strip cells.
// L2/L3 construction; owns temporary projected stations and returned strip only.
// Depends stripConstruction.hpp, surfaceStrip.hpp, stripFootprint.hpp, ../geodesy64/wgs84.hpp and stdlib; consumers
// corridor.cpp, tests/native/civil64_test.cpp and the returned shared spatial64 TriangleIndex.
// WGS84 degrees/ellipsoid metres; ECEF binary64, source-order uint64 IDs. Preserve
// both boundaries exactly, never widen, offset, snap, flatten, or infer roles.
// Reject locally inverted/degenerate cells, unrepresentable or over-budget edges,
// malformed provenance and invalid IDs before returning any result.
// R124 validates the entire open strip in a bounded common chart. Does not
// certify crossings with other features, surface sag,
// grade, source truth or datum; caller owns those admission gates. No IO/state.
// Tests scripts/testCivil64.py; artifacts/native-physical64.md and R124 register.
// Status: experimental native construction reference, not live gameplay.
#include "stripConstruction.hpp"
#include "../geodesy64/wgs84.hpp"
#include <algorithm>
#include <limits>
#include <numbers>
#include <utility>

namespace civil64 {
namespace {
struct Projected {r64::Vec3 position,up;};
struct ProjectedStation {Projected left,right;};

// The geodetic normal, not a global Z axis, defines the local outward direction.
Projected project(GeoPoint p){
    const auto pos=geodesy64::toEcef(p.latitude_deg,p.longitude_deg,p.ellipsoid_height_m);
    const double lat=p.latitude_deg*std::numbers::pi/180.0;
    const double lon=(p.longitude_deg==180?-180:p.longitude_deg)*std::numbers::pi/180.0;
    const double c=std::abs(p.latitude_deg)==90?0:std::cos(lat);
    return {pos,{c*std::cos(lon),c*std::sin(lon),std::sin(lat)}};
}

bool digestValid(std::string_view digest){
    // Preserve source identity; a syntactically valid digest is not a verification claim.
    return digest.size()==64&&std::all_of(digest.begin(),digest.end(),[](char c){
        return (c>='0'&&c<='9')||(c>='a'&&c<='f');
    });
}

bool edgeValid(r64::Vec3 a,r64::Vec3 b,double limit){
    const auto d=b-a;
    const double length=std::hypot(d.x,d.y,d.z);
    return std::isfinite(length)&&length>0&&length<=limit;
}

void appendFace(Strip& strip,const Projected& a,const Projected& b,const Projected& c,
    r64::SurfaceRole role,r64::Vec3 rgb,std::uint64_t first_id,double max_edge_m){
    // Limit each chord (including the diagonal) without altering source dimensions.
    if(!edgeValid(a.position,b.position,max_edge_m)||!edgeValid(b.position,c.position,max_edge_m)||
       !edgeValid(c.position,a.position,max_edge_m))
        throw std::invalid_argument("civil strip edge outside admitted extent");
    const auto n=r64::cross(b.position-a.position,c.position-a.position);
    const double length=std::hypot(n.x,n.y,n.z);
    // Reject a folded or inverted cell; do not repair winding by flipping faces.
    if(!r64::finite(n)||!std::isfinite(length)||length==0||
       !(r64::dot(n,a.up)>0&&r64::dot(n,b.up)>0&&r64::dot(n,c.up)>0))
        throw std::invalid_argument("civil strip face not locally outward");
    strip.triangles.push_back({a.position,b.position,c.position,rgb,
        first_id+static_cast<std::uint64_t>(strip.triangles.size()),role});
}
} // namespace

detail::StripDraft detail::buildStripDraft(std::span<const Station> stations,std::string_view key,std::string_view digest,
    r64::SurfaceRole role,r64::Vec3 rgb,std::uint64_t first_id,std::uint64_t budget,double max_edge_m){
    // The caller owns source/datum/feature truth; reject missing identity or policy.
    if(stations.size()<2||key.empty()||!digestValid(digest)||first_id==0||
       (role!=r64::SurfaceRole::solid&&role!=r64::SurfaceRole::visual_only)||
       !r64::finite(rgb)||rgb.x<0||rgb.x>1||rgb.y<0||rgb.y>1||rgb.z<0||rgb.z>1||
       !std::isfinite(max_edge_m)||max_edge_m<=0)
        throw std::invalid_argument("invalid civil strip contract");
    Strip result{std::string(key),std::string(digest),{}};
    const auto cells=stations.size()-1;
    // Count and ID arithmetic must be safe before any geometry allocation.
    if(cells>budget/2||cells>result.triangles.max_size()/2)
        throw std::invalid_argument("civil strip triangle budget exceeded");
    const auto count=static_cast<std::uint64_t>(cells)*2;
    if(count-1>std::numeric_limits<std::uint64_t>::max()-first_id)
        throw std::invalid_argument("civil strip identity range overflow");
    result.triangles.reserve(static_cast<std::size_t>(count));
    // Each station is projected once; consecutive cells share identical endpoint bits.
    ProjectedStation previous{project(stations.front().left),project(stations.front().right)};
    const auto chart_up=previous.left.up;
    for(std::size_t i=1;i<stations.size();++i){
        const ProjectedStation current{project(stations[i].left),project(stations[i].right)};
        // A fixed diagonal and original source order give deterministic local winding.
        appendFace(result,previous.left,previous.right,current.right,role,rgb,first_id,max_edge_m);
        appendFace(result,previous.left,current.right,current.left,role,rgb,first_id,max_edge_m);
        previous=current;
    }
    // Draft is private to the civil constructor family, never published directly.
    return {std::move(result),chart_up};
}

Strip buildStrip(std::span<const Station> stations,std::string_view key,std::string_view digest,
    r64::SurfaceRole role,r64::Vec3 rgb,std::uint64_t first_id,std::uint64_t budget,double max_edge_m,FootprintLimits footprint_limits){
    // Public single-band admission uses the same complete topology contract as corridors.
    auto draft=detail::buildStripDraft(stations,key,digest,role,rgb,first_id,budget,max_edge_m);
    validateStripFootprint(draft.strip.triangles,draft.chart_up,footprint_limits);
    return std::move(draft.strip);
}
} // namespace civil64
