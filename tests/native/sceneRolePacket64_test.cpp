// File: tests/native/sceneRolePacket64_test.cpp — role-aware scene packet regression.
// Native engineering fixture, no geographic authority or persistent world publication.
// Depends renderer64/packet.hpp, physics64/support.hpp, standard streams/bit utilities;
// consumed by scripts/testRenderer64.py. Exact LE uint64 IDs/roles, binary64 metres/radians.
// Tests native v2 write/read bytes, legacy v1 decode, malformed role, framing and physical
// versus visual depth. No mutable external state. Throws on any failed assertion.
// Knowledge: native-physical64.md, native-renderer64.md, r138-spatial-role-audit.md.
// Experimental diagnostic interchange, not production storage or actor dynamics.
#include "../../native/renderer64/packet.hpp"
#include "../../native/physics64/support.hpp"
#include <sstream>
#include <iostream>
#include <bit>
#include <string>
namespace {
void require(bool ok,const char* message){if(!ok)throw std::runtime_error(message);}
template<class F>void rejects(F f){bool rejected=false;try{f();}catch(const std::runtime_error&){rejected=true;}require(rejected,"malformed packet accepted");}
// Independent little-endian octet oracle, not the codec's own writer.
void word(std::string& out,std::uint64_t v){for(unsigned i=0;i<8;++i)out.push_back(static_cast<char>((v>>(8*i))&255));}
void scalar(std::string& out,double v){word(out,std::bit_cast<std::uint64_t>(v));}
void vec(std::string& out,r64::Vec3 v){scalar(out,v.x);scalar(out,v.y);scalar(out,v.z);}
std::string fixture(const r64::ScenePacket& p,bool v2){
    std::string bytes=v2?"R64SCN2\n":"R64SCN1\n";
    word(bytes,p.width);word(bytes,p.height);word(bytes,p.triangles.size());
    vec(bytes,p.camera.origin);vec(bytes,p.camera.forward);vec(bytes,p.camera.up);
    scalar(bytes,p.camera.vertical_fov_rad);scalar(bytes,p.camera.near_m);scalar(bytes,p.camera.far_m);
    for(const auto& t:p.triangles){
        word(bytes,t.id);if(v2)word(bytes,static_cast<std::uint64_t>(t.role));
        vec(bytes,t.a);vec(bytes,t.b);vec(bytes,t.c);vec(bytes,t.rgb);
    }
    return bytes;
}
r64::ScenePacket decode(const std::string& bytes){std::istringstream input(bytes);return r64::readScene(input);}
}
int main(){
    using namespace r64;
    const std::uint64_t id=1ULL<<60;
    for(double offset:{0.0,6378137.0,384400000.0,-384400000.0}){
        const Vec3 o{offset,offset,offset};
        // Two aligned visible faces; only the lower one owns physical support.
        const Triangle lower{o+Vec3{-2,-2,0},o+Vec3{2,-2,0},o+Vec3{0,2,0},{.2,.3,.4},id,SurfaceRole::solid};
        Triangle overlay=lower;overlay.a.z+=2;overlay.b.z+=2;overlay.c.z+=2;
        overlay.id=id+1;overlay.role=SurfaceRole::visual_only;
        const ScenePacket p{{o+Vec3{0,0,4},{0,0,-1},{0,1,0},.8,0,8},1,1,{overlay,lower}};
        std::ostringstream output;writeScene(output,p);
        const auto expected=fixture(p,true);
        require(output.str()==expected&&expected.size()==128+2*112,"v2 exact octet contract");
        const auto parsed=decode(expected);
        std::ostringstream replay;writeScene(replay,parsed);
        require(replay.str()==expected,"role-aware roundtrip changed bytes");
        const TriangleIndex index(parsed.triangles);
        const auto visible=render(index,parsed.camera,1,1).pixels.front();
        const auto solid=physics64::probe(index,parsed.camera.origin,{0,0,1},8,.7);
        require(visible.id==id+1&&visible.distance==2,"overlay visibility lost");
        require(solid.status==physics64::SupportStatus::supported&&solid.hit.id==id&&solid.hit.distance==4,"visual-only overlay became physical");
        // Old v1 bytes retain their documented historical all-solid interpretation.
        const TriangleIndex old(decode(fixture(p,false)).triangles);
        require(physics64::probe(old,p.camera.origin,{0,0,1},8,.7).hit.id==id+1,"legacy v1 role behavior changed");
        // Reject unknown and zero flags, short records and extra trailing bytes.
        for(unsigned flag:{0U,3U,255U}){
            auto invalid=expected;invalid[136]=static_cast<char>(flag);rejects([&]{decode(invalid);});
        }
        rejects([&]{decode(expected.substr(0,140));});
        rejects([&]{decode(expected.substr(0,expected.size()-1));});
        rejects([&]{decode(expected+'x');});
        auto invalid=p;invalid.triangles.back().role=static_cast<SurfaceRole>(3);
        std::ostringstream rejected;rejects([&]{writeScene(rejected,invalid);});
        require(rejected.str().empty(),"invalid role produced partial packet");
    }
    // Invalid output shape must fail before any header or pixel is emitted.
    for(const Frame& malformed:{Frame{2,2,{{}}},Frame{1,1,{{},{}}},Frame{0,1,{}},Frame{4097,1,{}}}){
        std::ostringstream out;rejects([&]{writeFrame(out,malformed);});
        require(out.str().empty(),"invalid frame produced bytes");
    }
    std::cout<<"FRAME_SHAPE64 PASS four malformed frame controls\n";
    std::cout<<"SCENE_ROLE_PACKET64 PASS four coordinate frames, exact octets and replay, visible/solid depth, legacy v1, 28 malformed controls\n";
}
