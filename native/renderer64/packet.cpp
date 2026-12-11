// File: native/renderer64/packet.cpp — versioned little-endian FP64 packet codec.
// L3 engineering interchange, owns temporary parsed geometry only. Depends
// packet.hpp, render.hpp, ../io64/geometryWords.hpp, ../io64/decodedCapacity.hpp, stdlib. Consumers native/renderer64/main.cpp,
// tests/native/test_renderer64_packet.py. Physical fields IEEE binary64;
// integer sizes/IDs uint64. Byte transport is lossless, not physical arithmetic.
// R64SCN1 has no participation field; legacy decoded faces are explicitly solid.
// R64SCN2 stores explicit uint64 participation per triangle; writeScene emits v2.
// Reject malformed/oversized input before publication. No persistent asset
// mutation, implicit float cast or runtime web dependency. Partial output on IO
// failure is invalid (caller must require exit 0 and validate length).
// R139 validates frame dimensions/cardinality before output. R162 grows only for complete input records.
// Tests scripts/testRenderer64.py, tests/native/decodedStreamCapacity64_test.cpp;
// ADR artifacts/native-renderer64.md, r162-stream-capacity-audit.md. Experimental.
// R166: exactStreamEnd.hpp owns fresh clean EOF admission; no failbit acceptance.
// Regression: tests/native/exactStreamEnd64_test.cpp, artifacts/r166-stream-end-audit.md.
#include "packet.hpp"
#include "../io64/geometryWords.hpp"
#include "../io64/decodedCapacity.hpp"
#include "../io64/exactStreamEnd.hpp"
#include <array>
#include <string_view>
namespace r64 {
namespace {
using namespace io64;
// Both versions share the bounded allocation and exact dimension contract.
void requirePacketSize(std::uint64_t w,std::uint64_t h,std::uint64_t n){
    if(w==0||h==0||w>4096||h>4096||w*h>4'194'304||n>1'000'000)
        throw std::runtime_error("scene packet allocation limit");
}

}
ScenePacket readScene(std::istream& in){
    std::array<char,8> magic{};
    if(!in.read(magic.data(),8))throw std::runtime_error("truncated scene magic");
    const std::string_view version(magic.data(),8);
    const bool roleAware=version=="R64SCN2\n";
    if(!roleAware&&version!="R64SCN1\n")throw std::runtime_error("invalid scene magic/version");
    const auto w=readWord(in),h=readWord(in),n=readWord(in);
    // Match renderer allocation contract and bound untrusted input count.
    requirePacketSize(w,h,n);
    Camera c{readVec(in),readVec(in),readVec(in),readDouble(in),readDouble(in),readDouble(in)};
    std::vector<Triangle> triangles;
    for(std::uint64_t i=0;i<n;++i){
        const auto id=readWord(in);
        // Only the historical v1 format has the implicit all-solid contract.
        const auto role=roleAware?readRole(readWord(in)):SurfaceRole::solid;
        // A complete wire record, not the count in the header, authorizes growth.
        const Triangle triangle{readVec(in),readVec(in),readVec(in),readVec(in),id,role};
        reserveDecodedCapacity(triangles,1,static_cast<std::size_t>(n));
        triangles.push_back(triangle);
    }
    requireExactStreamEnd(in,"trailing or failed scene data");
    return {c,w,h,std::move(triangles)};
}
void writeScene(std::ostream& out,const ScenePacket& p){
    // Validate packet shape and every participation tag before emitting bytes.
    // Geometry/camera admission is still owned by TriangleIndex/render.
    requirePacketSize(p.width,p.height,p.triangles.size());
    for(const auto& t:p.triangles)readRole(static_cast<std::uint64_t>(t.role));
    if(!out.write("R64SCN2\n",8))throw std::runtime_error("scene header failed");
    writeWord(out,p.width);writeWord(out,p.height);writeWord(out,p.triangles.size());
    writeVec(out,p.camera.origin);writeVec(out,p.camera.forward);writeVec(out,p.camera.up);
    writeDouble(out,p.camera.vertical_fov_rad);writeDouble(out,p.camera.near_m);writeDouble(out,p.camera.far_m);
    for(const auto& t:p.triangles){
        // The v2 record adds one uint64 immediately after the primitive ID.
        writeWord(out,t.id);writeWord(out,static_cast<std::uint64_t>(t.role));
        writeVec(out,t.a);writeVec(out,t.b);writeVec(out,t.c);writeVec(out,t.rgb);
    }
    if(!out.flush())throw std::runtime_error("scene flush failed");
}
void writeFrame(std::ostream& out,const Frame& f){
    // Enforce exact frame cardinality before emitting any bytes. A malformed
    // diagnostic frame must not advertise more (or fewer) pixels than it carries.
    requirePacketSize(f.width,f.height,0);
    if(f.pixels.size()!=f.width*f.height)throw std::runtime_error("frame pixel count mismatch");
    // No quantization to an ordinary display color/depth encoding here.
    if(!out.write("R64FRM1\n",8))throw std::runtime_error("frame header failed");
    writeWord(out,f.width);writeWord(out,f.height);
    for(const auto& p:f.pixels){
        writeWord(out,p.id);writeDouble(out,p.distance);
        writeDouble(out,p.rgb.x);writeDouble(out,p.rgb.y);writeDouble(out,p.rgb.z);
    }
    if(!out.flush())throw std::runtime_error("frame flush failed");
}
}
