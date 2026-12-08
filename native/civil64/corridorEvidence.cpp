// File: native/civil64/corridorEvidence.cpp — reconcile anchored civil sections.
// L2 pure source-to-construction adapter. Owns temporary boundary rows and
// returned source lineage, not survey verification, IO, source acquisition,
// vertical-datum transformation, topology beyond the existing corridor contract,
// L2 serialization or actor state. Depends corridorEvidence.hpp, corridor.cpp,
// ../geodesy64/wgs84.hpp, stdlib; consumers tests/native/corridorEvidence64_test.cpp.
// Binary64 WGS84 degrees/ellipsoid metres and ECEF chord metres. Source anchors
// remain exact; internal interpolation is a bounded estimate in geodetic space.
// Every supplied width is reconciled against actual emitted endpoint chords.
// Invalid provenance, missing evidence, bounds, conflicting widths, invalid
// topology or budgets throw; no mutation/partial publication. Round-to-nearest.
// Tests scripts/testCorridorEvidence64.py; native-physical64.md, R129 register.
// Status: experimental native reference, not production generation.
#include "corridorEvidence.hpp"
#include "../geodesy64/wgs84.hpp"
#include <algorithm>
#include <cfenv>
#include <limits>
#include <utility>

namespace civil64 {
namespace {
void validateSource(const EvidenceSource& source){
    // A hash binds a caller's source reference, but does not certify its truth.
    switch(source.basis){
    case EvidenceBasis::observed:case EvidenceBasis::reported:
    case EvidenceBasis::estimated:case EvidenceBasis::controlled_test:break;
    default:throw std::invalid_argument("unknown corridor source evidence");
    }
    if(source.key.empty()||source.sha256.size()!=64||
       !std::all_of(source.sha256.begin(),source.sha256.end(),[](char c){
           return (c>='0'&&c<='9')||(c>='a'&&c<='f');}))
        throw std::invalid_argument("invalid corridor evidence identity");
}
r64::Vec3 ecef(GeoPoint p){
    return geodesy64::toEcef(p.latitude_deg,p.longitude_deg,p.ellipsoid_height_m);
}
double chord(GeoPoint a,GeoPoint b){
    const auto d=ecef(b)-ecef(a);
    return std::hypot(d.x,d.y,d.z);
}
GeoPoint interpolate(GeoPoint a,GeoPoint b,double fraction,double max_degrees){
    // Interpolate across the shortest represented longitude branch; reject
    // ambiguous/large angular spans even when their endpoint chord is small.
    const double delta=std::remainder(b.longitude_deg-a.longitude_deg,360.0);
    if(std::abs(delta)>max_degrees||std::abs(b.latitude_deg-a.latitude_deg)>max_degrees||
       std::abs(a.latitude_deg)==90||std::abs(b.latitude_deg)==90)
        throw std::invalid_argument("unsupported corridor interpolation chart");
    const double lon=std::remainder(a.longitude_deg+fraction*delta,360.0);
    return {std::lerp(a.latitude_deg,b.latitude_deg,fraction),lon,
        std::lerp(a.ellipsoid_height_m,b.ellipsoid_height_m,fraction)};
}
ReconciledSection reconcileSection(const SectionEvidence& input,std::size_t bands,EvidenceLimits limits){
    // Require complete outer anchor ownership and explicit individual widths;
    // a carriageway-wide source value alone does not establish its lane split.
    if(input.widths.size()!=bands||input.anchors.size()<2||input.anchors.size()>bands+1||
       input.anchors.front().boundary!=0||input.anchors.back().boundary!=bands)
        throw std::invalid_argument("incomplete corridor section evidence");
    for(std::size_t i=0;i<input.anchors.size();++i){
        const auto& a=input.anchors[i];
        if(i&&a.boundary<=input.anchors[i-1].boundary)
            throw std::invalid_argument("unordered corridor anchors");
        validateSource(a.horizontal);validateSource(a.height);
        (void)ecef(a.point);
    }
    for(const auto& w:input.widths){
        validateSource(w.source);
        if(!std::isfinite(w.metres)||w.metres<=0||w.metres>limits.max_section_m||
           !std::isfinite(w.tolerance_m)||w.tolerance_m<0||w.tolerance_m>limits.max_width_error_m)
            throw std::invalid_argument("invalid corridor width claim");
    }
    ReconciledSection result{input,std::vector<GeoPoint>(bands+1),
        std::vector<BoundaryLineage>(bands+1),{}};
    // Retain original anchors exactly, including height and longitude spelling.
    for(std::size_t i=0;i<input.anchors.size();++i){
        const auto& a=input.anchors[i];
        result.vertices[a.boundary]=a.point;result.lineage[a.boundary]={i,i,0,false};
    }
    double sectionLength=0;
    for(std::size_t i=1;i<input.anchors.size();++i){
        const auto& a=input.anchors[i-1];const auto& b=input.anchors[i];
        double total=0;
        // Dimension sums control fractions only; they cannot silently resize
        // anchored geometry. Actual chord closure is checked below per band.
        for(std::size_t j=a.boundary;j<b.boundary;++j)total+=input.widths[j].metres;
        sectionLength+=total;
        if(!std::isfinite(sectionLength)||sectionLength>limits.max_section_m||
           chord(a.point,b.point)>limits.max_section_m)
            throw std::invalid_argument("corridor cross-section extent exceeded");
        double prefix=0;
        for(std::size_t j=a.boundary+1;j<b.boundary;++j){
            prefix+=input.widths[j-1].metres;
            const double fraction=prefix/total;
            if(!(fraction>0&&fraction<1))throw std::invalid_argument("unrepresentable corridor subdivision");
            result.vertices[j]=interpolate(a.point,b.point,fraction,limits.max_interpolation_degrees);
            result.lineage[j]={i-1,i,fraction,true};
        }
    }
    // Compare every constructed cross-section against its independent source
    // claim, retaining the measured chord and original uncertainty separately.
    double actual=0;
    result.chord_widths_m.reserve(bands);
    for(std::size_t j=0;j<bands;++j){
        const double width=chord(result.vertices[j],result.vertices[j+1]);
        const auto& claim=input.widths[j];actual+=width;
        if(!std::isfinite(width)||width<=0||!std::isfinite(actual)||actual>limits.max_section_m||
           std::abs(width-claim.metres)>claim.tolerance_m)
            throw std::invalid_argument("corridor width evidence conflict");
        result.chord_widths_m.push_back(width);
    }
    return result;
}
} // namespace
EvidenceCorridor reconcileCorridor(std::span<const SectionEvidence> sections,
    std::span<const BandSpec> bands,std::string_view key,std::uint64_t first_id,
    std::uint64_t max_triangles,double max_edge_m,FootprintLimits footprint,EvidenceLimits limits){
    // Reject before allocating or interpreting data. The constructor remains
    // the final authority for lane policy, primitive IDs and common topology.
    if(std::fegetround()!=FE_TONEAREST||sections.size()<2||bands.empty()||
       bands.size()==std::numeric_limits<std::size_t>::max()||
       bands.size()>max_triangles/2/(sections.size()-1)||
       !std::isfinite(limits.max_section_m)||limits.max_section_m<=0||
       !std::isfinite(limits.max_width_error_m)||limits.max_width_error_m<0||
       !std::isfinite(limits.max_interpolation_degrees)||limits.max_interpolation_degrees<=0||
       limits.max_interpolation_degrees>1)
        throw std::invalid_argument("invalid corridor evidence contract");
    std::vector<GeoPoint> points;const auto stride=bands.size()+1;
    if(sections.size()>points.max_size()/stride)throw std::invalid_argument("corridor evidence capacity exceeded");
    points.reserve(sections.size()*stride);
    std::vector<ReconciledSection> reconciled;reconciled.reserve(sections.size());
    for(const auto& input:sections){
        auto row=reconcileSection(input,bands.size(),limits);
        points.insert(points.end(),row.vertices.begin(),row.vertices.end());
        reconciled.push_back(std::move(row));
    }
    auto geometry=buildCorridor(points,bands,key,first_id,max_triangles,max_edge_m,footprint);
    return {std::move(geometry),std::move(reconciled)};
}
} // namespace civil64
