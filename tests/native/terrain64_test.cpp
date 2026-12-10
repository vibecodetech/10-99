// File: tests/native/terrain64_test.cpp — native grid and ECEF patch integration.
// Engineering fixtures; depends grid.hpp, surface.hpp, geodesy64/wgs84.hpp,
// renderer64/scene.hpp, physics64/support.hpp and stdlib; invoked scripts/testTerrain64.py. Owns no
// permanent data. Inputs actual JS writer packet and independent corrupt controls;
// WGS84 degrees and explicit synthetic ellipsoid metres. Tests exact values,
// rejection, shared nodes, R136 represented-axis sampling/admission, R137 FP
// environment boundaries and datum callback leak, R123 visual
// overlay admission and actual renderer visibility. No production collision,
// scientific datum or survey acceptance. Knowledge native-terrain64.md. Experimental.
#include "../../native/terrain64/grid.hpp"
#include "../../native/terrain64/surface.hpp"
#include "../../native/geodesy64/wgs84.hpp"
#include "../../native/renderer64/scene.hpp"
#include "../../native/physics64/support.hpp"
#include <bit>
#include <cfenv>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <iterator>
#include <sstream>
#include <string>
#include <utility>
namespace {
void require(bool result,const char* message){if(!result)throw std::runtime_error(message);}
template<class F>void rejects(F fn){bool failed=false;try{fn();}catch(const std::exception&){failed=true;}require(failed,"invalid terrain input accepted");}
void put(std::string& bytes,std::uint64_t offset,std::uint64_t value){
    for(std::uint64_t i=0;i<8;++i)bytes.at(offset+i)=static_cast<char>((value>>(8*i))&255);
}
void real(std::string& bytes,std::uint64_t offset,double value){put(bytes,offset,std::bit_cast<std::uint64_t>(value));}
terrain64::Grid read(const std::string& bytes,std::uint64_t budget=1000){
    std::istringstream in(bytes,std::ios::binary);return terrain64::Grid::read(in,budget);
}
bool same(r64::Vec3 a,r64::Vec3 b){return a.x==b.x&&a.y==b.y&&a.z==b.z;}
}
int main(int argc,char** argv){
    require(argc==6,"expected NARE writer, baked national/city and legacy national/city paths");
    std::ifstream input(argv[1],std::ios::binary);require(input.good(),"fixture unavailable");
    const std::string bytes((std::istreambuf_iterator<char>(input)),{});
    const auto grid=read(bytes);
    require(grid.width()==3&&grid.height()==3,"dimensions");
    const double expected[9]={-3791.989746123456,-3276.900000000005,-10.125000000007,1.000000000001,2.000000000002,3.000000000003,4.000000000004,5.000000000005,6.000000000006};
    for(std::uint64_t r=0;r<3;++r){for(std::uint64_t c=0;c<3;++c){require(grid.at(r,c)==expected[r*3+c],"exact writer sample");}}
    const auto b=grid.bounds();
    require(grid.coordinates(0,0).lat==b.north&&grid.coordinates(0,0).lon==b.west,"NW endpoint");
    require(grid.coordinates(2,2).lat==b.south&&grid.coordinates(2,2).lon==b.east,"SE endpoint");
    require(grid.sample(b.north,b.west)==expected[0]&&grid.sample(b.south,b.east)==expected[8],"corner sampling");
    const auto center=grid.coordinates(1,1);require(std::abs(*grid.sample(center.lat,center.lon)-expected[4])<1e-9,"center sample");
    const auto sw=grid.coordinates(2,0);
    const auto quarter=grid.sample((center.lat+sw.lat)/2,(center.lon+sw.lon)/2);
    require(quarter&&std::abs(*quarter-(expected[3]+expected[4]+expected[6]+expected[7])/4)<1e-8,"bilinear sample");
    require(!grid.sample(0,0),"outside sample");
    rejects([&]{grid.sample(std::numeric_limits<double>::quiet_NaN(),0);});
    rejects([&]{grid.at(3,0);});rejects([&]{grid.coordinates(0,3);});
    // Corrupt independent words and extents; each must reject before publication.
    for(const auto& [offset,value]:{std::pair<std::uint64_t,std::uint64_t>{0,0x000000014e415245ULL},{0,0x000000024e415245ULL},{8,0},{16,1},{8,std::numeric_limits<std::uint64_t>::max()}}){
        auto bad=bytes;put(bad,offset,value);rejects([&]{read(bad);});
    }
    for(const auto& [offset,value]:{std::pair<std::uint64_t,double>{24,-91},{48,181},{56,-9999},{64,-9999},{72,std::numeric_limits<double>::infinity()}}){
        auto bad=bytes;real(bad,offset,value);rejects([&]{read(bad);});
    }
    rejects([&]{read(bytes.substr(0,bytes.size()-1));});rejects([&]{read(bytes+"x");});rejects([&]{read(bytes,8);});
    // Sampling the represented source node must recover its exact source value.
    // The inverse normalized grid fraction can round to either side of an
    // internal node, even for ordinary Belize-sized coordinate bounds.
    const auto internal=grid.coordinates(1,1);
    const auto internalSample=grid.sample(internal.lat,internal.lon);
    std::cout<<std::setprecision(17)<<"NODE_REPLAY actual="<<*internalSample<<" expected="<<grid.at(1,1)<<std::endl;
    require(internalSample==grid.at(1,1),"represented source node lost exact elevation");
    for(std::uint64_t r=0;r<grid.height();++r)for(std::uint64_t c=0;c<grid.width();++c){
        const auto node=grid.coordinates(r,c);
        require(grid.sample(node.lat,node.lon)==grid.at(r,c),"exact grid node replay");
    }
    // A three-node axis spanning one binary64 ULP cannot represent distinct
    // middle and endpoint coordinates. Reject instead of admitting a folded grid.
    auto collapsed=bytes;
    real(collapsed,32,std::nextafter(b.south,b.north));
    rejects([&]{read(collapsed);});
    collapsed=bytes;real(collapsed,48,std::nextafter(b.west,b.east));
    rejects([&]{read(collapsed);});
    // A representable two-ULP span has three distinct coordinates. It must
    // remain admissible, proving this is not an arbitrary distance threshold.
    auto narrow=bytes;
    real(narrow,32,std::nextafter(std::nextafter(b.south,b.north),b.north));
    real(narrow,48,std::nextafter(std::nextafter(b.west,b.east),b.east));
    const auto fine=read(narrow);
    for(std::uint64_t r=0;r<3;++r)for(std::uint64_t c=0;c<3;++c){
        const auto node=fine.coordinates(r,c);
        require(fine.sample(node.lat,node.lon)==fine.at(r,c),"two ULP source grid replay");
    }
    std::cout<<"REPRESENTED_AXIS PASS exact_nodes=18 collapsed_axes=2 narrow_positive=1\n";
    // R137: the represented grid is admitted under round-to-nearest. A caller
    // must not construct or query a different coordinate lattice by switching
    // the FP environment. Also check a datum callback that leaks a changed mode.
    int roundingFailures=0;
    const auto checkMode=[&](int mode,const char* label,const auto& action){
        require(std::fesetround(mode)==0,"set terrain rounding mode");
        bool rejected=false;
        try{action();}catch(const std::exception&){rejected=true;}
        const bool unchanged=std::fegetround()==mode;
        require(std::fesetround(FE_TONEAREST)==0,"restore terrain rounding mode");
        std::cout<<"ROUNDING_CONTROL "<<label<<" mode="<<mode<<" rejected="<<rejected<<" preserved="<<unchanged<<std::endl;
        if(!rejected||!unchanged)++roundingFailures;
    };
    for(int mode:{FE_DOWNWARD,FE_UPWARD,FE_TOWARDZERO}){
        checkMode(mode,"read",[&]{(void)read(bytes);});
        checkMode(mode,"coordinates",[&]{(void)grid.coordinates(1,1);});
        checkMode(mode,"sample",[&]{(void)grid.sample(internal.lat,internal.lon);});
        checkMode(mode,"projection",[&]{(void)geodesy64::toEcef(internal.lat,internal.lon,grid.at(1,1));});
        checkMode(mode,"patch",[&]{(void)terrain64::buildPatch(grid,{0,2,0,2},[](auto,double h){return h;},1,8,{});});
    }
    // The callback is caller-owned: reject a leaked mode rather than silently
    // resetting it. The test restores it explicitly, including on failure.
    bool callbackRejected=false;
    try{(void)terrain64::buildPatch(grid,{0,2,0,2},[](auto,double h){
        if(std::fesetround(FE_DOWNWARD)!=0)throw std::runtime_error("set datum rounding mode");
        return h;
    },1,8,{});}catch(const std::exception&){callbackRejected=true;}
    const bool callbackPreserved=std::fegetround()==FE_DOWNWARD;
    require(std::fesetround(FE_TONEAREST)==0,"restore datum rounding mode");
    std::cout<<"ROUNDING_CONTROL datum_callback rejected="<<callbackRejected<<" preserved="<<callbackPreserved<<std::endl;
    if(!callbackRejected||!callbackPreserved)++roundingFailures;
    require(roundingFailures==0,"terrain rounding contract violated");
    // Native projection controls at poles, equator and dateline.
    require(same(geodesy64::toEcef(0,0,0),{6378137,0,0}),"equator");
    require(same(geodesy64::toEcef(0,-180,0),geodesy64::toEcef(0,180,0)),"dateline");
    const auto north=geodesy64::toEcef(90,75,0);require(north.x==0&&north.y==0&&std::abs(north.z-6356752.314245179)<1e-8,"pole");
    rejects([&]{geodesy64::toEcef(91,0,0);});
    // Explicit controlled datum mapping. Never assume the NARE datum is ellipsoid.
    std::uint64_t calls=0;const terrain64::EllipsoidHeight datum=[&](terrain64::Coordinate,double h){++calls;return h+25.125;};
    constexpr std::uint64_t first=1ULL<<60;
    const auto tris=terrain64::buildPatch(grid,{0,2,0,2},datum,first,8,{.3,.5,.7});
    require(tris.size()==8&&calls==9,"one evaluation per node");
    require(same(tris[0].a,tris[1].a)&&same(tris[0].c,tris[1].b),"shared diagonal");
    for(std::uint64_t i=0;i<tris.size();++i){require(tris[i].id==first+i&&tris[i].role==r64::SurfaceRole::solid,"stable IDs and solid terrain role");}
    // Independent reference comparison is performed by Python against these nodes.
    const auto nw=tris[0].a;std::cout<<std::setprecision(17)<<"NW "<<nw.x<<' '<<nw.y<<' '<<nw.z<<'\n';
    const r64::Scene scene(tris);
    const auto& t=tris[6];const auto centroid=t.a+(t.b-t.a)*(1.0/3.0)+(t.c-t.a)*(1.0/3.0);
    const auto n=r64::unit(r64::cross(t.b-t.a,t.c-t.a));
    const auto hit=scene.trace({centroid+n*20.0,n*(-1.0)},.01,100.0);
    require(hit.id==t.id&&std::abs(hit.distance-20.0)<1e-7,"native terrain visibility");
    std::cout<<"TERRAIN HIT "<<hit.id<<' '<<hit.distance<<'\n';
    // The native physical probe consumes the exact same immutable faces as
    // rendering, rather than a separately interpolated DEM sample.
    const auto support=physics64::probe(scene,centroid+n*20.0,n,100.0,.9);
    require(support.status==physics64::SupportStatus::supported&&support.hit.id==hit.id&&support.hit.distance==hit.distance,"terrain physical/visibility parity");
    // Compare independently assembled neighboring patches, not duplicate emission.
    const auto a=terrain64::buildPatch(grid,{0,2,0,1},datum,1,4,{.3,.5,.7});
    const auto c=terrain64::buildPatch(grid,{0,2,1,2},datum,5,4,{.3,.5,.7});
    require(same(a[1].c,c[0].a)&&same(a[0].c,c[0].b)&&same(a[2].c,c[2].b),"cross-patch shared boundary");
    rejects([&]{terrain64::buildPatch(grid,{0,2,0,2},{},1,8,{});});
    rejects([&]{terrain64::buildPatch(grid,{0,2,0,2},datum,1,7,{});});
    rejects([&]{terrain64::buildPatch(grid,{0,2,0,2},datum,std::numeric_limits<std::uint64_t>::max(),8,{});});
    rejects([&]{terrain64::buildPatch(grid,{0,3,0,2},datum,1,20,{});});
    rejects([&]{terrain64::buildPatch(grid,{0,2,0,2},[](auto,double){return std::numeric_limits<double>::quiet_NaN();},1,8,{});});
    // Consume the actual baker's full national and city outputs at original grid
    // dimensions. The constant synthetic field is independently known exactly.
    std::uint64_t baked_nodes=0;
    for(int file=2;file<=3;++file){
        std::ifstream baked(argv[file],std::ios::binary);
        const auto complete=terrain64::Grid::read(baked,1'000'000);
        require(complete.width()==(file==2?384ULL:512ULL)&&complete.height()==512,"baked grid dimensions");
        for(std::uint64_t row=0;row<complete.height();++row){for(std::uint64_t col=0;col<complete.width();++col){
            require(complete.at(row,col)==-4096.0,"baked sample differs from source");++baked_nodes;
        }}
        const auto mid_row=complete.height()/2,mid_col=complete.width()/2;
        const auto patch=terrain64::buildPatch(complete,{mid_row,mid_row+2,mid_col,mid_col+2},datum,1,8,{.3,.5,.7});
        const auto& face=patch.front();const auto p=face.a+(face.b-face.a)*(1.0/3.0)+(face.c-face.a)*(1.0/3.0);
        const auto normal=r64::unit(r64::cross(face.b-face.a,face.c-face.a));
        const auto result=r64::Scene(patch).trace({p+normal*20.0,normal*(-1.0)},.01,100.0);
        require(result.id==face.id&&std::abs(result.distance-20.0)<1e-7,"baked native patch visibility");
        const auto physical=physics64::probe(r64::Scene(patch),p+normal*20.0,normal,100.0,.9);
        require(physical.status==physics64::SupportStatus::supported&&physical.hit.id==result.id&&physical.hit.distance==result.distance,"baked native support parity");
        // Overlay the actual generated terrain face with a controlled visible
        // plane two metres above it. This is a synthetic water-stage fixture,
        // not an assertion of the regional source's physical water level.
        auto layered=patch;
        auto overlay=face;
        overlay.a=overlay.a+normal*2;overlay.b=overlay.b+normal*2;overlay.c=overlay.c+normal*2;
        overlay.id=100;overlay.role=r64::SurfaceRole::visual_only;
        layered.push_back(overlay);
        const r64::Scene layeredScene(layered);
        const auto visible=layeredScene.trace({p+normal*20,normal*(-1)},.01,100);
        const auto bed=physics64::probe(layeredScene,p+normal*20,normal,100,.9);
        require(visible.id==100&&std::abs(visible.distance-18)<1e-7,"visual layer missing from generated terrain");
        require(bed.status==physics64::SupportStatus::supported&&bed.hit.id==face.id&&bed.hit.distance==physical.hit.distance,"visual layer changed generated terrain support");
        std::cout<<"BAKED ADMISSION visual_m="<<visible.distance<<" bed_m="<<bed.hit.distance<<'\n';
        std::cout<<"BAKED GRID "<<complete.width()<<'x'<<complete.height()<<" hit_m="<<result.distance<<'\n';
    }
    // Original persistent v1 assets are not accepted by the strict native path.
    for(int file=4;file<=5;++file){
        std::ifstream legacy(argv[file],std::ios::binary);require(legacy.good(),"missing original legacy asset");
        rejects([&]{terrain64::Grid::read(legacy,1'000'000);});
    }
    require(baked_nodes==458752,"baker node count");
    std::cout<<"TERRAIN64 PASS nodes=9 triangles=8 malformed=13 datum_explicit=1 baked_nodes="<<baked_nodes<<" legacy_rejected=2 physical_support_parity=3\n";
}
