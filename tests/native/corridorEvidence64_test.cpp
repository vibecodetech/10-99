// File: tests/native/corridorEvidence64_test.cpp — finite evidence reconciliation controls.
// Engineering fixtures only; consumes corridorEvidence.hpp and physics64/support.hpp.
// Invoked by scripts/testCorridorEvidence64.py; reads temporary archived-derived
// coordinates and independent WGS84 oracle from testCorridor64.fixture. All
// internal lane widths and heights remain controlled, not surveyed or runtime.
// Metres/degrees, ECEF chord width metric, source digests, stable uint64 IDs.
// Tests explicit anchor preservation, estimated subdivisions, retained lineage,
// contradiction/missing-source rejection, dateline and solid/visual ownership.
// No world writes; failure propagates. See native-physical64.md, R129 register.
#include "../../native/civil64/corridorEvidence.hpp"
#include "../../native/physics64/support.hpp"
#include <array>
#include <cfenv>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <limits>
namespace {
using namespace civil64;
using r64::Vec3;
void require(bool ok,const char* why){if(!ok)throw std::runtime_error(why);}
template<class F>void rejects(F f){bool failed=false;try{f();}catch(const std::invalid_argument&){failed=true;}require(failed,"invalid corridor evidence accepted");}
double norm(Vec3 v){return std::hypot(v.x,v.y,v.z);}
bool same(GeoPoint a,GeoPoint b){return a.latitude_deg==b.latitude_deg&&a.longitude_deg==b.longitude_deg&&a.ellipsoid_height_m==b.ellipsoid_height_m;}
}
int main(int argc,char** argv){
    require(argc==2,"expected archived-derived fixture");
    std::ifstream in(argv[1]);std::string west,east,digest;
    require(bool(in>>west>>east>>digest),"source fixture header");
    std::array<GeoPoint,24> points{};std::array<Vec3,24> oracle{};
    for(std::size_t i=0;i<points.size();++i){auto& p=points[i];auto& q=oracle[i];
        require(bool(in>>p.latitude_deg>>p.longitude_deg>>p.ellipsoid_height_m>>q.x>>q.y>>q.z),"source fixture vertex");}
    const EvidenceSource controlled{"archived-derived controlled boundary fixture",digest,EvidenceBasis::controlled_test};
    const EvidenceSource height{"controlled ellipsoid height, not archived elevation",digest,EvidenceBasis::controlled_test};
    const EvidenceSource width{"independent ECEF oracle chord, not archived width tag",digest,EvidenceBasis::controlled_test};
    constexpr auto solid=r64::SurfaceRole::solid,visual=r64::SurfaceRole::visual_only;
    constexpr auto reverse=BandKind::lane_reverse,forward=BandKind::lane_forward;
    const std::array<BandSpec,7> bands{{
        {"walk-west",west,digest,BandKind::sidewalk,solid,{}},
        {"lane-west-a",west,digest,reverse,solid,{}},{"lane-west-b",west,digest,reverse,solid,{}},
        {"median","controlled-gap",digest,BandKind::median,visual,{}},
        {"lane-east-a",east,digest,forward,solid,{}},{"lane-east-b",east,digest,forward,solid,{}},
        {"walk-east",east,digest,BandKind::sidewalk,solid,{}}
    }};
    std::vector<SectionEvidence> sections;
    for(std::size_t j=0;j<3;++j){
        SectionEvidence row;const auto base=j*8;
        // Only six anchors are provided; two internal lane boundaries must be
        // derived from explicit controlled width claims, not the road total.
        for(const auto i:std::array<std::size_t,6>{0,1,3,4,6,7})row.anchors.push_back({i,points[base+i],controlled,height});
        for(std::size_t i=0;i<7;++i)row.widths.push_back({norm(oracle[base+i+1]-oracle[base+i]),1e-5,width});
        sections.push_back(std::move(row));
    }
    const auto build=[&](std::span<const SectionEvidence> input,EvidenceLimits limits=EvidenceLimits{30,1e-4,.001}){
        return reconcileCorridor(input,bands,"controlled-evidence",1ULL<<60,28,100,{1000,10000},limits);};
    const auto reconciled=build(sections);const auto& triangles=reconciled.geometry.triangles;
    require(triangles.size()==28&&reconciled.sections.size()==3,"complete reconciled geometry");
    double maxWidthError=0,maxVertexError=0;
    for(std::size_t j=0;j<3;++j){const auto& row=reconciled.sections[j];
        require(row.source.anchors.size()==6&&row.source.widths.size()==7&&row.vertices.size()==8&&row.lineage.size()==8,"retained evidence");
        for(std::size_t i=0;i<8;++i){const auto& l=row.lineage[i];const bool derived=i==2||i==5;
            require(l.derived==derived&&l.left_anchor<6&&l.right_anchor<6,"explicit derived status");
            if(!derived)require(same(row.vertices[i],points[j*8+i])&&l.left_anchor==l.right_anchor,"anchor changed");
            else require(l.left_anchor+1==l.right_anchor&&l.fraction>0&&l.fraction<1,"derived anchor lineage");
        }
        for(std::size_t i=0;i<7;++i){
            require(row.source.widths[i].source.basis==EvidenceBasis::controlled_test,"controlled width upgraded");
            maxWidthError=std::max(maxWidthError,std::abs(row.chord_widths_m[i]-sections[j].widths[i].metres));
        }
    }
    // Independently compare all emitted faces, and verify classified physical
    // ownership with actual spatial probes rather than trusting metadata alone.
    const r64::TriangleIndex index(triangles);
    for(std::size_t i=0;i<7;++i)for(std::size_t j=0;j<2;++j){const auto& a=triangles[i*4+j*2];const auto& b=triangles[i*4+j*2+1];const auto s=j*8+i;
        for(double d:{norm(a.a-oracle[s]),norm(a.b-oracle[s+1]),norm(a.c-oracle[s+9]),norm(b.a-oracle[s]),norm(b.b-oracle[s+9]),norm(b.c-oracle[s+8])})maxVertexError=std::max(maxVertexError,d);
        const auto normal=r64::unit(r64::cross(a.b-a.a,a.c-a.a));
        const auto origin=a.a+(a.b-a.a)*.25+(a.c-a.a)*.25+normal*2;
        require(index.trace({origin,normal*(-1)},0,4).id==a.id,"reconciled visible ownership");
        const auto support=physics64::probe(index,origin,normal,4,.7);
        require(i==3?support.status==physics64::SupportStatus::missing:support.status==physics64::SupportStatus::supported&&support.hit.id==a.id,"reconciled solid ownership");
    }
    require(maxVertexError<1e-6&&maxWidthError<1e-6,"independent reconstructed geometry error");
    // A source-wide 7m value cannot prove individual lane widths, sidewalk
    // dimensions or a vertical datum. Missing inputs must be rejected.
    auto bad=sections;bad[0].widths.resize(2);rejects([&]{build(bad);});
    bad=sections;bad[0].anchors[0].height.basis=EvidenceBasis::unknown;rejects([&]{build(bad);});
    bad=sections;bad[0].anchors[0].horizontal.basis=EvidenceBasis::unknown;rejects([&]{build(bad);});
    bad=sections;bad[0].widths[1].source.basis=EvidenceBasis::unknown;rejects([&]{build(bad);});
    bad=sections;bad[0].widths[1].metres+=.2;rejects([&]{build(bad);});
    bad=sections;bad[0].widths[1].tolerance_m=.1;rejects([&]{build(bad);});
    bad=sections;bad[0].anchors.erase(bad[0].anchors.begin());rejects([&]{build(bad);});
    bad=sections;std::swap(bad[0].anchors[1],bad[0].anchors[2]);rejects([&]{build(bad);});
    bad=sections;bad[0].anchors[0].horizontal.sha256="bad";rejects([&]{build(bad);});
    bad=sections;bad[0].widths[0].metres=std::numeric_limits<double>::quiet_NaN();rejects([&]{build(bad);});
    rejects([&]{build(sections,{10,1e-4,.001});});
    rejects([&]{build(sections,{30,1e-4,1e-8});});
    rejects([&]{reconcileCorridor(sections,bands,"budget",1,27,100,{1000,10000},{30,1e-4,.001});});
    require(std::fesetround(FE_DOWNWARD)==0,"set rounding control");
    rejects([&]{build(sections);});require(std::fegetround()==FE_DOWNWARD,"caller rounding changed");
    require(std::fesetround(FE_TONEAREST)==0,"restore nearest");
    // All explicit anchors are also supported, with no unnecessary interpolation.
    auto explicitRows=sections;
    for(std::size_t j=0;j<3;++j){explicitRows[j].anchors.clear();for(std::size_t i=0;i<8;++i)explicitRows[j].anchors.push_back({i,points[j*8+i],controlled,height});}
    const auto direct=build(explicitRows);for(const auto& row:direct.sections)for(const auto& l:row.lineage)require(!l.derived,"explicit anchor derived");
    // Independent equatorial chord formula; derived longitude crosses the
    // antimeridian rather than taking the 360-degree route.
    const std::array<BandSpec,2> oneWay{bands[4],bands[5]};std::vector<SectionEvidence> date;
    constexpr double radians=3.14159265358979323846/180.;
    for(double lat:{0.,.0001}){const double r=6378137./std::sqrt(1-(1./298.257223563)*(2-1./298.257223563)*std::pow(std::sin(lat*radians),2))*std::cos(lat*radians);
        const double w=2*r*std::sin(.00001*radians/2);
        date.push_back({{{0,{lat,179.99999,0},controlled,height},{2,{lat,-179.99999,0},controlled,height}},{{w,1e-5,width},{w,1e-5,width}}});}
    const auto dateline=reconcileCorridor(date,oneWay,"date",1,4,100,{1000,10000},{30,1e-4,.001});
    for(const auto& row:dateline.sections)require(std::abs(std::abs(row.vertices[1].longitude_deg)-180)<1e-10,"antimeridian subdivision");
    std::cout<<std::setprecision(17)<<"CORRIDOR_EVIDENCE64 PASS stations=3 anchors=18 derived=6 faces=28 width_claims=21 max_width_error_m="<<maxWidthError<<" max_vertex_error_m="<<maxVertexError<<" visible=14 solid=12 visual_only=2 negative=14 explicit_rows=3 antimeridian=2\n";
}
