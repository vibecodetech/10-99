// File: tests/native/corridor64_test.cpp — shared native civil corridor controls.
// Engineering fixture only; depends ../../native/civil64/corridor.hpp and
// physics64/support.hpp, invoked by scripts/testCorridor64.py. Exact source
// digest, independent ECEF oracle, controlled widths/heights/roles; no survey
// or production reconstruction claims. Metres/degrees, uint64 IDs. Verifies
// 2+2 lane continuity, all band seams, physical/visible query ownership,
// source provenance, invalid policy/layout/geometry and aggregate work limits.
// Deterministic, temporary file read only. Knowledge native-physical64.md,
// unified-construction.md and R128 register. Experimental regression.
#include "../../native/civil64/corridor.hpp"
#include "../../native/physics64/support.hpp"
#include <array>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <limits>
namespace {
using civil64::GeoPoint;using civil64::BandSpec;using civil64::BandKind;using r64::SurfaceRole;using r64::Vec3;
void require(bool result,const char* why){if(!result)throw std::runtime_error(why);}
template<class F>void rejects(F f){bool failed=false;try{f();}catch(const std::invalid_argument&){failed=true;}require(failed,"invalid corridor accepted");}
double norm(Vec3 v){return std::hypot(v.x,v.y,v.z);}
bool same(Vec3 a,Vec3 b){return a.x==b.x&&a.y==b.y&&a.z==b.z;}
}
int main(int argc,char** argv){
    require(argc==2,"expected archived paired-road fixture");
    std::ifstream in(argv[1]);std::string west,east,digest;
    require(bool(in>>west>>east>>digest),"source fixture header");
    std::array<GeoPoint,24> points{};std::array<Vec3,24> oracle{};
    for(std::size_t i=0;i<points.size();++i){auto& p=points[i];auto& q=oracle[i];
        require(bool(in>>p.latitude_deg>>p.longitude_deg>>p.ellipsoid_height_m>>q.x>>q.y>>q.z),"source fixture vertex");}
    constexpr auto solid=SurfaceRole::solid,visual=SurfaceRole::visual_only;
    constexpr auto reverse=BandKind::lane_reverse,forward=BandKind::lane_forward;
    const std::array<BandSpec,7> bands{{
        {"west-walk",west,digest,BandKind::sidewalk,solid,{.5,.5,.5}},
        {"west-outer",west,digest,reverse,solid,{.2,.2,.2}},
        {"west-inner",west,digest,reverse,solid,{.2,.2,.2}},
        {"median", "controlled-paired-centreline-gap",digest,BandKind::median,visual,{.2,.4,.1}},
        {"east-inner",east,digest,forward,solid,{.2,.2,.2}},
        {"east-outer",east,digest,forward,solid,{.2,.2,.2}},
        {"east-walk",east,digest,BandKind::sidewalk,solid,{.5,.5,.5}}
    }};
    constexpr std::uint64_t first=1ULL<<60;
    const auto build=[&](std::span<const GeoPoint> p,std::span<const BandSpec> b){
        return civil64::buildCorridor(p,b,"paired-road-fixture",first,28,100,{1000,10000});};
    const auto corridor=build(points,bands);const auto& t=corridor.triangles;
    require(t.size()==28&&corridor.bands.size()==7,"complete seven-band layout");
    std::array<Vec3,24> emitted{};
    const r64::TriangleIndex index(t);
    for(std::size_t i=0;i<bands.size();++i){
        const auto& range=corridor.bands[i];const auto start=i*4;
        require(range.key==bands[i].key&&range.source_feature_key==bands[i].source_feature_key&&range.source_sha256==digest&&
                range.kind==bands[i].kind&&range.role==bands[i].role&&range.first_id==first+start&&range.triangle_count==4,"band provenance/ownership");
        // Compare all actual face vertices against an independent oracle, not
        // against the construction routine's own copy of its input.
        for(std::size_t j=0;j<2;++j){const auto& a=t[start+2*j];const auto& b=t[start+2*j+1];
            const auto s=j*8+i;
            require(norm(a.a-oracle[s])<1e-8&&norm(a.b-oracle[s+1])<1e-8&&norm(a.c-oracle[s+9])<1e-8&&
                norm(b.a-oracle[s])<1e-8&&norm(b.b-oracle[s+9])<1e-8&&norm(b.c-oracle[s+8])<1e-8,"independent ECEF vertex parity");
            require(a.id==first+start+2*j&&b.id==a.id+1&&a.role==range.role&&b.role==range.role,"primitive ownership");
            emitted[s]=a.a;emitted[s+1]=a.b;emitted[s+8]=b.c;emitted[s+9]=a.c;
            if(i>0){const auto& prior=t[start-4+2*j];require(same(prior.b,a.a)&&same(prior.c,b.c),"cross-band seam mismatch");}
            const auto normal=r64::unit(r64::cross(a.b-a.a,a.c-a.a));
            const auto center=a.a+(a.b-a.a)*(1./3)+(a.c-a.a)*(1./3);
            const auto origin=center+normal*2;
            const auto hit=index.trace({origin,normal*(-1)},0,4);
            const auto support=physics64::probe(index,origin,normal,4,.7);
            require(hit.id==a.id&&std::abs(hit.distance-2)<1e-7,"visible band ownership");
            if(range.role==solid)require(support.status==physics64::SupportStatus::supported&&support.hit.id==a.id,"solid band ownership");
            else require(support.status==physics64::SupportStatus::missing,"visual median false support");
        }
    }
    std::cout<<std::setprecision(17);
    for(std::size_t j=0;j<3;++j){const auto s=j*8;
        const double w=norm(emitted[s+3]-emitted[s+1]),e=norm(emitted[s+6]-emitted[s+4]),m=norm(emitted[s+4]-emitted[s+3]);
        require(std::abs(w-7)<.001&&std::abs(e-7)<.001&&m>0,"controlled archived corridor widths");
        std::cout<<"CORRIDOR WIDTH station="<<j<<" west_m="<<w<<" east_m="<<e<<" median_gap_m="<<m<<'\n';}
    const auto up=r64::unit(r64::cross(t[0].b-t[0].a,t[0].c-t[0].a));
    civil64::validateGridFootprint(t,7,3,up,{1000,10000});
    // A translated lane still passes isolated-strip admission. Its shared seam
    // is invalid in the corridor; never hide the gap with a tolerance.
    auto gap=t;for(std::size_t i=4;i<8;++i){gap[i].a=gap[i].a+up*.01;gap[i].b=gap[i].b+up*.01;gap[i].c=gap[i].c+up*.01;}
    civil64::validateStripFootprint(std::span<const r64::Triangle>(gap).subspan(4,4),up,{1000,10000});
    rejects([&]{civil64::validateGridFootprint(gap,7,3,up,{1000,10000});});
    auto terminal=t;terminal[7].c=terminal[7].c+up*.01;
    rejects([&]{civil64::validateGridFootprint(terminal,7,3,up,{1000,10000});});
    rejects([&]{civil64::validateGridFootprint(t,6,3,up,{1000,10000});});
    auto altered=bands;altered[2].kind=BandKind::sidewalk;rejects([&]{build(points,altered);});
    altered=bands;altered[3].kind=BandKind::sidewalk;rejects([&]{build(points,altered);});
    altered=bands;altered[2].kind=forward;rejects([&]{build(points,altered);});
    altered=bands;altered[4].key=altered[1].key;rejects([&]{build(points,altered);});
    altered=bands;altered[1].role=visual;rejects([&]{build(points,altered);});
    altered=bands;altered[5].source_sha256="bad";rejects([&]{build(points,altered);});
    altered=bands;altered[6].kind=static_cast<BandKind>(99);rejects([&]{build(points,altered);});
    auto folded=points;std::swap(folded[10],folded[11]);rejects([&]{build(folded,bands);});
    rejects([&]{build(std::span<const GeoPoint>(points).first(23),bands);});
    rejects([&]{civil64::buildCorridor(points,bands,"id",first,27,100,{1000,10000});});
    rejects([&]{civil64::buildCorridor(points,bands,"id",std::numeric_limits<std::uint64_t>::max()-26,28,100,{1000,10000});});
    rejects([&]{civil64::buildCorridor(points,bands,"id",first,28,100,{1000,1});});
    rejects([&]{civil64::buildCorridor(points,bands,"id",first,28,100,{1,10000});});
    // A one-lane-per-side median layout is physically supplied but prohibited
    // by the owner policy. Reject it instead of making new lane boundaries.
    const std::array<BandSpec,3> collapsed{bands[1],bands[3],bands[4]};
    std::array<GeoPoint,12> collapsedPoints{};
    for(std::size_t j=0;j<3;++j)for(std::size_t i=0;i<4;++i)collapsedPoints[j*4+i]=points[j*8+std::array<std::size_t,4>{1,3,4,6}[i]];
    rejects([&]{build(collapsedPoints,collapsed);});
    // A supplied undivided one-way lane remains supported; no artificial median.
    const std::array<BandSpec,1> one{bands[4]};std::array<GeoPoint,6> onePoints{};
    for(std::size_t j=0;j<3;++j){onePoints[2*j]=points[8*j+4];onePoints[2*j+1]=points[8*j+5];}
    require(build(onePoints,one).triangles.size()==4,"valid undivided lane rejected");
    // Three lanes per side and opposite driving-side ordering must also be
    // supported without a country-specific branch. Cross the dateline in each
    // hemisphere using independently supplied synthetic station boundaries.
    const std::array<BandSpec,7> wide{{
        {"a",west,digest,forward,solid,{}},{"b",west,digest,forward,solid,{}},
        {"c",west,digest,forward,solid,{}},bands[3],
        {"d",east,digest,reverse,solid,{}},{"e",east,digest,reverse,solid,{}},
        {"f",east,digest,reverse,solid,{}}
    }};
    for(const double latitude:{-75.,-17.5,0.,17.5,75.}){
        std::array<GeoPoint,24> dateline{};
        for(std::size_t j=0;j<3;++j)for(std::size_t i=0;i<8;++i){
            double lon=179.99998+static_cast<double>(i)*.00001;
            if(lon>180)lon-=360;
            dateline[j*8+i]={latitude+static_cast<double>(j)*.00005,lon,2};
        }
        const auto global=build(dateline,wide);
        require(global.triangles.size()==28&&global.bands[0].kind==forward&&global.bands[6].kind==reverse,"global 3+3 dateline corridor");
    }
    // Exact terminal primitive identity is legal, unlike overflow by one.
    const auto terminalId=civil64::buildCorridor(points,bands,"terminal",std::numeric_limits<std::uint64_t>::max()-27,28,100,{1000,10000});
    require(terminalId.triangles.back().id==std::numeric_limits<std::uint64_t>::max(),"terminal corridor ID");
    std::cout<<"CORRIDOR64 PASS bands=7 lanes=2+2 faces=28 vertices=24 visible_probes=14 solid_probes=12 visual_only_probes=2 seam_cells=12 negative=17 undivided=1 isolated_gap_admitted=1 corridor_gap_rejected=1 global_dateline_3plus3=5 terminal_id=1\n";
}
