// File: native/renderer64/packet.cpp — versioned little-endian FP64 packet codec.
// L3 engineering interchange, owns temporary parsed geometry only. Depends
// packet.hpp, render.hpp, stdlib. Consumers native/renderer64/main.cpp,
// tests/native/test_renderer64_packet.py. Physical fields IEEE binary64;
// integer sizes/IDs uint64. Byte transport is lossless, not physical arithmetic.
// R64SCN1 has no participation field; legacy decoded faces are explicitly solid.
// Reject malformed/oversized input before publication. No persistent asset
// mutation, implicit float cast or runtime web dependency. Partial output on IO
// failure is invalid (caller must require exit 0 and validate length).
// Tests scripts/testRenderer64.py; ADR artifacts/native-renderer64.md. Experimental.
#include "packet.hpp"
#include <bit>
#include <array>
#include <climits>
#include <string_view>
namespace r64 {
namespace {
static_assert(CHAR_BIT==8);
// The binary transport uses exact octets, independently of host endianness.
std::uint64_t readWord(std::istream& in){
    std::array<unsigned char,8> bytes{};
    if(!in.read(reinterpret_cast<char*>(bytes.data()),8))throw std::runtime_error("truncated scene word");
    std::uint64_t v=0;
    for(std::uint64_t i=0;i<8;++i)v|=static_cast<std::uint64_t>(bytes[i])<<(i*8);
    return v;
}
void writeWord(std::ostream& out,std::uint64_t v){
    std::array<unsigned char,8> bytes{};
    for(std::uint64_t i=0;i<8;++i)bytes[i]=static_cast<unsigned char>((v>>(i*8))&255);
    if(!out.write(reinterpret_cast<const char*>(bytes.data()),8))throw std::runtime_error("frame output failed");
}
double readDouble(std::istream& in){return std::bit_cast<double>(readWord(in));}
Vec3 readVec(std::istream& in){return {readDouble(in),readDouble(in),readDouble(in)};}
void writeDouble(std::ostream& out,double v){writeWord(out,std::bit_cast<std::uint64_t>(v));}
}
ScenePacket readScene(std::istream& in){
    std::array<char,8> magic{};
    if(!in.read(magic.data(),8)||std::string_view(magic.data(),8)!="R64SCN1\n")throw std::runtime_error("invalid scene magic/version");
    const auto w=readWord(in),h=readWord(in),n=readWord(in);
    // Match renderer allocation contract and bound untrusted input count.
    if(w==0||h==0||w>4096||h>4096||w*h>4'194'304||n>1'000'000)throw std::runtime_error("scene packet allocation limit");
    Camera c{readVec(in),readVec(in),readVec(in),readDouble(in),readDouble(in),readDouble(in)};
    std::vector<Triangle> triangles;
    triangles.reserve(n);
    for(std::uint64_t i=0;i<n;++i){
        const auto id=readWord(in);
        triangles.push_back({readVec(in),readVec(in),readVec(in),readVec(in),id,SurfaceRole::solid});
    }
    if(in.peek()!=std::char_traits<char>::eof()||in.bad())throw std::runtime_error("trailing or failed scene data");
    return {c,w,h,std::move(triangles)};
}
void writeFrame(std::ostream& out,const Frame& f){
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
