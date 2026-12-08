// File: native/civil64/corridor.cpp — atomic finite open road corridor admission.
// L2 construction; owns temporary station/draft arrays and returned band ranges.
// Depends corridor.hpp, stripConstruction.hpp, stripFootprint.hpp, stdlib.
// Consumers tests/native/corridor64_test.cpp; output shared TriangleIndex.
// WGS84 degrees/ellipsoid metres, ECEF binary64; band-major uint64 ID ranges.
// Explicit boundary source and provenance, one common chart, no gap filling,
// inferred widths, intersections/grade/cross-feature claims or persistence.
// Pure deterministic construction; invalid data/policy/work limits throw before
// publishing results. Tests scripts/testCorridor64.py; native-physical64.md and
// unified-construction.md, R128 register. Experimental native reference.
#include "corridor.hpp"
#include "stripConstruction.hpp"
#include <limits>
#include <set>
#include <utility>
namespace civil64 {
namespace {
bool lane(BandKind k){return k==BandKind::lane_forward||k==BandKind::lane_reverse;}
void validatePolicy(std::span<const BandSpec> bands){
    // Every band has unique ownership, and travel/walking surfaces are solid.
    std::set<std::string_view> keys;
    std::size_t first=bands.size(),last=0,median=bands.size();
    for(std::size_t i=0;i<bands.size();++i){
        const auto& b=bands[i];
        if(b.key.empty()||!keys.insert(b.key).second)
            throw std::invalid_argument("missing or duplicate corridor band key");
        switch(b.kind){
        case BandKind::lane_forward:case BandKind::lane_reverse:
            if(first==bands.size())first=i;
            last=i;
            [[fallthrough]];
        case BandKind::sidewalk:
            if(b.role!=r64::SurfaceRole::solid)
                throw std::invalid_argument("travel or pedestrian band must be solid");
            break;
        case BandKind::median:
            if(median!=bands.size())throw std::invalid_argument("multiple corridor medians");
            median=i;break;
        case BandKind::verge:case BandKind::drainage:break;
        default:throw std::invalid_argument("unknown corridor band kind");
        }
    }
    if(first==bands.size())throw std::invalid_argument("corridor requires a lane");
    // Do not allow a sidewalk/verge to silently replace an interior median or lane.
    for(std::size_t i=first;i<=last;++i){
        if(!lane(bands[i].kind)&&i!=median)
            throw std::invalid_argument("non-lane interior corridor band");
    }
    if(median!=bands.size()){
        // Owner divided-road invariant: explicit equal two-or-more lanes per side.
        if(median<=first||median>=last||median-first<2||median-first!=last-median)
            throw std::invalid_argument("divided corridor lane count mismatch");
        if(bands[first].kind==bands[last].kind)
            throw std::invalid_argument("divided corridor directions must oppose");
        for(std::size_t i=first;i<median;++i)
            if(bands[i].kind!=bands[first].kind)throw std::invalid_argument("mixed lane direction before median");
        for(std::size_t i=median+1;i<=last;++i)
            if(bands[i].kind!=bands[last].kind)throw std::invalid_argument("mixed lane direction after median");
    }else{
        // Undivided corridors may be one-way or two contiguous directional groups.
        std::size_t switches=0;
        for(std::size_t i=first+1;i<=last;++i)
            if(bands[i].kind!=bands[i-1].kind&&++switches>1)
                throw std::invalid_argument("interleaved corridor lane directions");
    }
}
} // namespace
Corridor buildCorridor(std::span<const GeoPoint> vertices,std::span<const BandSpec> bands,
    std::string_view key,std::uint64_t first_id,std::uint64_t budget,
    double max_edge_m,FootprintLimits limits){
    // Validate layout and total ID/triangle budget before constructing any band.
    if(key.empty()||bands.empty()||bands.size()==std::numeric_limits<std::size_t>::max()||first_id==0)
        throw std::invalid_argument("invalid corridor identity or layout");
    const auto stride=bands.size()+1,stations=vertices.size()/stride;
    if(vertices.size()%stride!=0||stations<2||bands.size()>budget/2/(stations-1))
        throw std::invalid_argument("corridor dimensions or triangle budget exceeded");
    const auto perBand=static_cast<std::uint64_t>(stations-1)*2;
    const auto total=perBand*static_cast<std::uint64_t>(bands.size());
    Corridor result{std::string(key),{}, {}};
    if(total>result.triangles.max_size()||total-1>std::numeric_limits<std::uint64_t>::max()-first_id)
        throw std::invalid_argument("corridor triangle capacity or identity range exceeded");
    validatePolicy(bands);
    result.triangles.reserve(static_cast<std::size_t>(total));result.bands.reserve(bands.size());
    std::vector<Station> strip;strip.reserve(stations);r64::Vec3 chartUp{};
    // Build all local band drafts using the same source boundary rows. No draft
    // leaves this function until cross-band connectivity and topology pass.
    for(std::size_t i=0;i<bands.size();++i){
        strip.clear();
        for(std::size_t j=0;j<stations;++j)
            strip.push_back({vertices[j*stride+i],vertices[j*stride+i+1]});
        const auto& spec=bands[i];const auto id=first_id+static_cast<std::uint64_t>(i)*perBand;
        auto draft=detail::buildStripDraft(strip,spec.source_feature_key,spec.source_sha256,
            spec.role,spec.rgb,id,perBand,max_edge_m);
        if(i==0)chartUp=draft.chart_up;
        result.bands.push_back({std::string(spec.key),std::move(draft.strip.feature_key),
            std::move(draft.strip.source_sha256),spec.kind,spec.role,id,perBand});
        result.triangles.insert(result.triangles.end(),draft.strip.triangles.begin(),draft.strip.triangles.end());
    }
    // Shared physical geometry is admitted atomically as one bounded disk.
    validateGridFootprint(result.triangles,bands.size(),stations,chartUp,limits);
    return result;
}
} // namespace civil64
