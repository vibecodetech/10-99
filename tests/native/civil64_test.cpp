// File: tests/native/civil64_test.cpp — explicit native civil strip integration.
// Engineering fixture; depends ../../native/civil64/surfaceStrip.hpp, shared
// renderer64/render.hpp, physics64/support.hpp and residency64/chunkAssetAdmission.hpp;
// invoked by scripts/testCivil64.py. R140 also tests controlled constructed geometry through L2/L3.
// Owns temporary source-boundary fixtures only. Independent Python WGS84 ECEF
// coordinates and archived road width compare actual emitted geometry; controlled
// heights/derived edges are not surveyed road surfaces. Test source identity,
// exact shared endpoints, role visibility/support, curved-strip and bounded
// common-chart overlap, closure, direct face connectivity and work-limit failures;
// R126 valid near-collinear boundary regression.
// Binary64 degrees/metres, exact uint64 IDs. Only runner-owned temporary L2 file IO.
// Tests fail explicitly; deterministic, no source mutation. Knowledge native-physical64.md.
// Status: experimental native reference regression.
#include "../../native/civil64/surfaceStrip.hpp"
#include "../../native/renderer64/render.hpp"
#include "../../native/physics64/support.hpp"
#include "../../native/residency64/chunkAssetAdmission.hpp"
#include "../../native/io64/sha256.hpp"
#include <sstream>
#include <array>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <limits>
#include <numbers>

namespace {
using civil64::GeoPoint;using civil64::Station;using r64::Vec3;using r64::SurfaceRole;
void require(bool result,const char* message){if(!result)throw std::runtime_error(message);}
template<class F>void rejects(F f){
    bool failed=false;try{f();}catch(const std::invalid_argument&){failed=true;}
    require(failed,"invalid civil strip accepted");
}
double norm(Vec3 v){return std::hypot(v.x,v.y,v.z);}
bool same(Vec3 a,Vec3 b){return a.x==b.x&&a.y==b.y&&a.z==b.z;}
}
int main(int argc,char** argv){
    require(argc==4,"expected independent archived-road fixture, L2 temporary path and evidence manifest digest");
    std::ifstream in(argv[1]);std::string key,digest;double width{};
    std::array<Station,3> stations{};std::array<Vec3,6> expected{};
    // The source reader is a test transport, not a world persistence format.
    require(bool(in>>key>>digest>>width),"fixture header");
    for(std::size_t i=0;i<stations.size();++i){
        for(auto* p:{&stations[i].left,&stations[i].right})
            require(bool(in>>p->latitude_deg>>p->longitude_deg>>p->ellipsoid_height_m),"fixture point");
        for(std::size_t j=0;j<2;++j){auto& p=expected[i*2+j];require(bool(in>>p.x>>p.y>>p.z),"fixture oracle");}
    }
    constexpr std::uint64_t first=1ULL<<60;
    const auto build=[&](std::span<const Station> s,SurfaceRole role=SurfaceRole::solid){
        return civil64::buildStrip(s,key,digest,role,{.2,.3,.4},first,4,100,{1000,10000});
    };
    const auto strip=build(stations);
    require(strip.feature_key==key&&strip.source_sha256==digest&&strip.triangles.size()==4,"identity and primitive count");
    const auto& t=strip.triangles;
    // Independent ECEF oracle for all six canonical boundary points. Shared
    // cell endpoints and diagonals must retain exact binary64 bits.
    const std::array<Vec3,6> actual{t[0].a,t[0].b,t[1].c,t[0].c,t[3].c,t[2].c};
    for(std::size_t i=0;i<actual.size();++i)require(norm(actual[i]-expected[i])<1e-8,"ECEF source boundary mismatch");
    require(same(t[0].a,t[1].a)&&same(t[0].c,t[1].b)&&same(t[1].c,t[2].a)&&same(t[0].c,t[2].b),"strip seam discontinuity");
    for(std::size_t i=0;i<t.size();++i)require(t[i].id==first+i&&t[i].role==SurfaceRole::solid,"primitive identity/role");
    std::cout<<std::setprecision(17);
    for(std::size_t i=0;i<3;++i){
        const double measured=norm(actual[i*2+1]-actual[i*2]);
        // The independently derived local cross sections approximate the archived
        // width. This is not evidence that the actual road width is surveyed.
        require(std::abs(measured-width)<.001,"archived-width fixture changed");
        std::cout<<"CIVIL WIDTH station="<<i<<" archived_m="<<width<<" emitted_m="<<measured<<'\n';
    }
    // Direct admission must validate the actual supplied faces, not a reconstructed
    // ideal strip. Each repeated endpoint is independently corrupted, including
    // a nonfinite coordinate and a height-only displacement outside the chart.
    const auto chartUp=r64::unit(r64::cross(t[0].b-t[0].a,t[0].c-t[0].a));
    civil64::validateStripFootprint(t,chartUp,{1000,10000});
    for(const auto& location:std::array<std::pair<std::size_t,Vec3 r64::Triangle::*>,6>{{
        {1,&r64::Triangle::a},{1,&r64::Triangle::b},{2,&r64::Triangle::a},
        {2,&r64::Triangle::b},{3,&r64::Triangle::a},{3,&r64::Triangle::b}}}){
        auto malformed=t;
        malformed[location.first].*location.second=malformed[location.first].*location.second+chartUp*2000;
        rejects([&]{civil64::validateStripFootprint(malformed,chartUp,{1000,10000});});
    }
    auto nonfinite=t;nonfinite[1].a.x=std::numeric_limits<double>::quiet_NaN();
    rejects([&]{civil64::validateStripFootprint(nonfinite,chartUp,{1000,10000});});
    // Near the chart origin, a valid thin cell has exact positive area but
    // subtracting from the distant corner can erase the separation entirely.
    const double tiny=std::ldexp(1.0,-55);
    const auto point=[](double x,double y){return Vec3{6378137,x,y};};
    const std::array<r64::Triangle,2> thin{{
        {point(0,0),point(-1,-1),point(-.5,-1),{},1,SurfaceRole::solid},
        {point(0,0),point(-.5,-1),point(tiny,0),{},2,SurfaceRole::solid}}};
    civil64::validateStripFootprint(thin,{1,0,0},{10,100});
    // A controlled raised presentation layer has identical source boundaries
    // except for the explicit test height. Its geometry must render without
    // ever owning load-bearing physical support.
    auto overlayStations=stations;
    for(auto& s:overlayStations){s.left.ellipsoid_height_m+=.025;s.right.ellipsoid_height_m+=.025;}
    const auto overlay=civil64::buildStrip(overlayStations,key,digest,SurfaceRole::visual_only,{1,1,1},first+4,4,100,{1000,10000});
    auto all=t;all.insert(all.end(),overlay.triangles.begin(),overlay.triangles.end());
    const r64::Scene index(all);
    const auto& face=t[0];const auto centroid=face.a+(face.b-face.a)*(1.0/3.0)+(face.c-face.a)*(1.0/3.0);
    const auto up=r64::unit(r64::cross(face.b-face.a,face.c-face.a));
    const auto origin=centroid+up*2;
    const auto frame=r64::render(index,{origin,up*(-1),face.b-face.a,.8,0,5},1,1);
    const auto ground=physics64::probe(index,origin,up,5,.7);
    require(frame.pixels[0].id==first+4&&std::abs(frame.pixels[0].distance-1.975)<1e-6,"civil overlay visibility");
    require(ground.status==physics64::SupportStatus::supported&&ground.hit.id==first&&std::abs(ground.hit.distance-2)<1e-8,"civil solid support");
    // Carry the actual controlled archived-derived civil mesh into the new L2 format.
    // Manifest identity is supplied by the runner, separate from the original source pack digest.
    persistence64::ChunkAsset asset{91,argv[3],{}};
    for(const auto& triangle:all)asset.faces.push_back({key,triangle});
    {std::ofstream out(argv[2],std::ios::binary|std::ios::trunc);require(bool(out),"civil L2 open");
        persistence64::writeChunk(out,asset,8);out.close();require(bool(out),"civil L2 close");}
    {std::ifstream stored(argv[2],std::ios::binary);auto decoded=persistence64::readChunk(stored,91,argv[3],8);
        require(decoded.faces.size()==all.size(),"civil L2 cardinality");
        for(std::size_t i=0;i<all.size();++i){const auto& actualFace=decoded.faces[i];const auto& expectedFace=all[i];
            require(actualFace.feature_key==key&&actualFace.triangle.id==expectedFace.id&&actualFace.triangle.role==expectedFace.role&&
                same(actualFace.triangle.a,expectedFace.a)&&same(actualFace.triangle.b,expectedFace.b)&&same(actualFace.triangle.c,expectedFace.c)&&
                same(actualFace.triangle.rgb,expectedFace.rgb),"civil L2 face mismatch");}}
    // Load, evict and reload without ever mutating the on-disk fixture.
    // Derive fixture expectation from the in-memory constructed asset, not the subsequently loaded file.
    std::ostringstream planned; persistence64::writeChunk(planned,asset,8);
    const auto plannedBytes=planned.str();
    const persistence64::ChunkIdentity identity{91,argv[3],plannedBytes.size(),io64::sha256Hex(plannedBytes)};
    residency64::ResidentGeometry resident(1,8);
    const auto load=[&]{std::ifstream stored(argv[2],std::ios::binary);return residency64::prepareChunk(stored,identity,8);};
    const auto check=[&]{const auto snapshot=resident.snapshot();const auto visible=r64::render(snapshot->index,{origin,up*(-1),face.b-face.a,.8,0,5},1,1).pixels.front();
        const auto support=physics64::probe(snapshot->index,origin,up,5,.7);
        require(visible.id==frame.pixels[0].id&&visible.distance==frame.pixels[0].distance&&support.status==ground.status&&
            support.hit.id==ground.hit.id&&support.hit.distance==ground.hit.distance,"civil L2/L3 physical mismatch");};
    resident.apply(0,{load()},{});check();resident.apply(1,{}, {91});
    require(physics64::probe(resident.snapshot()->index,origin,up,5,.7).status==physics64::SupportStatus::missing,"civil evicted support");
    resident.apply(2,{load()},{});check();
    std::cout<<"CIVIL_L2_L3 PASS feature="<<key<<" faces="<<all.size()<<" exact face values, render/support, eviction and reload\n";
    // Independent strips using the same station must retain identical seams.
    const auto west= civil64::buildStrip(std::span<const Station>(stations.data(),2),key,digest,SurfaceRole::solid,{},first,2,100,{1000,10000});
    const auto east= civil64::buildStrip(std::span<const Station>(stations.data()+1,2),key,digest,SurfaceRole::solid,{},first+2,2,100,{1000,10000});
    require(same(west.triangles[1].c,east.triangles[0].a)&&same(west.triangles[0].c,east.triangles[0].b),"independent civil strip seam");
    // A point beyond the finite explicit road width cannot acquire phantom support.
    const auto across=r64::unit(face.b-face.a);
    const auto outside=origin+across*(2*width);
    require(physics64::probe(index,outside,up,5,.7).status==physics64::SupportStatus::missing,"outside civil strip acquired support");
    require(index.trace({outside,up*(-1)},0,5).id==0,"outside civil strip acquired visibility");
    // Synthetic WGS84 controls at diverse latitudes and across the antimeridian
    // exercise the same constructor, with no Belize-specific code or planar wrap.
    for(double latitude:{-75.,-17.5,0.,17.5,75.}){
        const std::array<Station,2> dateline{{
            {{latitude,179.99998,2},{latitude,-179.99998,2}},
            {{latitude+.0001,179.99998,2},{latitude+.0001,-179.99998,2}}}};
        const auto global=civil64::buildStrip(dateline,"synthetic-dateline",digest,SurfaceRole::solid,{},first,2,100,{1000,10000});
        const auto& triangle=global.triangles.front();
        const auto point=triangle.a+(triangle.b-triangle.a)*(1.0/3.0)+(triangle.c-triangle.a)*(1.0/3.0);
        const auto normal=r64::unit(r64::cross(triangle.b-triangle.a,triangle.c-triangle.a));
        const auto hit=physics64::probe(r64::Scene(global.triangles),point+normal*2,normal,5,.7);
        require(hit.status==physics64::SupportStatus::supported&&hit.hit.id==first&&std::abs(hit.hit.distance-2)<1e-8,"global dateline strip support");
    }
    // A circular strip which traverses its first cell twice is locally outward
    // throughout; distinct IDs do not authorize duplicate physical coverage.
    std::array<Station,10> loop{};
    for(std::size_t i=0;i<8;++i){
        const double angle=static_cast<double>(i)*std::numbers::pi/4;
        const auto point=[&](double radius){return GeoPoint{radius*std::sin(angle),radius*std::cos(angle),2};};
        loop[i]={point(.0001),point(.00015)};
    }
    loop[8]=loop[0];loop[9]=loop[1];
    // The first five stations form a valid half-turn; the extra turn overlaps.
    const auto half=civil64::buildStrip(std::span<const Station>(loop.data(),5),key,digest,SurfaceRole::solid,{},first,8,100,{1000,10000});
    require(half.triangles.size()==8,"valid curved strip rejected");
    rejects([&]{civil64::buildStrip(loop,key,digest,SurfaceRole::solid,{},first,18,100,{1000,10000});});
    // Nonidentical revisits overlap without duplicate coordinates; the polygon
    // crossing, not equality of source vertices, must cause rejection.
    auto overlap=loop;
    for(std::size_t i=8;i<overlap.size();++i){
        const double angle=2*std::numbers::pi+static_cast<double>(i-7)*std::numbers::pi/8;
        const auto point=[&](double radius){return GeoPoint{radius*std::sin(angle),radius*std::cos(angle),2};};
        overlap[i]={point(.0001),point(.00015)};
    }
    rejects([&]{civil64::buildStrip(overlap,key,digest,SurfaceRole::solid,{},first,18,100,{1000,10000});});
    // Radius and sweep budgets must fail explicitly, not silently skip validation.
    rejects([&]{civil64::buildStrip(stations,key,digest,SurfaceRole::solid,{},first,4,100,{1,10000});});
    rejects([&]{civil64::buildStrip(stations,key,digest,SurfaceRole::solid,{},first,4,100,{1000,1});});
    // A closed ring is a separate topology, not an open strip with coincident ends.
    rejects([&]{civil64::buildStrip(std::span<const Station>(loop.data(),9),key,digest,SurfaceRole::solid,{},first,16,100,{1000,10000});});
    // Source orientation, degeneracy and admission limits must fail explicitly.
    auto reversed=stations;std::reverse(reversed.begin(),reversed.end());rejects([&]{build(reversed);});
    auto crossed=stations;std::swap(crossed[1].left,crossed[1].right);rejects([&]{build(crossed);});
    auto duplicate=stations;duplicate[1]=duplicate[0];rejects([&]{build(duplicate);});
    auto invalid=stations;invalid[0].left.latitude_deg=91;rejects([&]{build(invalid);});
    rejects([&]{build(std::span<const Station>(stations.data(),1));});
    rejects([&]{build(stations,static_cast<SurfaceRole>(0));});
    rejects([&]{civil64::buildStrip(stations,"",digest,SurfaceRole::solid,{},first,4,100,{1000,10000});});
    rejects([&]{civil64::buildStrip(stations,key,"bad-digest",SurfaceRole::solid,{},first,4,100,{1000,10000});});
    rejects([&]{civil64::buildStrip(stations,key,digest,SurfaceRole::solid,{},first,3,100,{1000,10000});});
    rejects([&]{civil64::buildStrip(stations,key,digest,SurfaceRole::solid,{},std::numeric_limits<std::uint64_t>::max()-2,4,100,{1000,10000});});
    rejects([&]{civil64::buildStrip(stations,key,digest,SurfaceRole::solid,{},first,4,1,{1000,10000});});
    rejects([&]{civil64::buildStrip(stations,key,digest,SurfaceRole::solid,{1,2,3},first,4,100,{1000,10000});});
    const auto terminal=civil64::buildStrip(stations,key,digest,SurfaceRole::solid,{},std::numeric_limits<std::uint64_t>::max()-3,4,100,{1000,10000});
    require(terminal.triangles.back().id==std::numeric_limits<std::uint64_t>::max(),"exact terminal primitive ID");
    std::cout<<"CIVIL64 PASS feature="<<key<<" stations=3 faces=4 global_dateline=5 independent_seam=1 outside=2 negative=24 thin_valid=1 actual_face_layout=7 curved_open=1 duplicate_loop=1 nonidentical_overlap=1 closed_ring=1 bounded_chart=2 visible_m="<<frame.pixels[0].distance<<" solid_m="<<ground.hit.distance<<'\n';
}
