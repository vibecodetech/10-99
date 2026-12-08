// File: native/io64/geometryWords.hpp — exact little-endian geometry word transport.
// Shared L2/L3 codec primitives; no geometry validation, provenance, filesystem or state.
// Depends ../spatial64/geometry.hpp and stdlib; consumed renderer64/packet.cpp,
// persistence64/chunkGeometry.cpp. Binary64 Cartesian metres, uint64 words and roles.
// Explicit octets independent of host endian; read/write failures and unknown roles throw.
// Tests scripts/testRenderer64.py, tests/native/sceneRolePacket64_test.cpp,
// tests/native/chunkGeometry64_test.cpp; knowledge artifacts/r140-chunk-audit.md.
// Status Experimental reference transport.
#pragma once
#include "../spatial64/geometry.hpp"
#include <array>
#include <bit>
#include <climits>
#include <istream>
#include <ostream>
namespace io64 {
static_assert(CHAR_BIT==8);
// The binary transport uses exact octets, independently of host endianness.
inline std::uint64_t readWord(std::istream& in){
    std::array<unsigned char,8> bytes{};
    if(!in.read(reinterpret_cast<char*>(bytes.data()),8))throw std::runtime_error("truncated binary64 word");
    std::uint64_t v=0;
    for(std::uint64_t i=0;i<8;++i)v|=static_cast<std::uint64_t>(bytes[i])<<(i*8);
    return v;
}
inline void writeWord(std::ostream& out,std::uint64_t v){
    std::array<unsigned char,8> bytes{};
    for(std::uint64_t i=0;i<8;++i)bytes[i]=static_cast<unsigned char>((v>>(i*8))&255);
    if(!out.write(reinterpret_cast<const char*>(bytes.data()),8))throw std::runtime_error("binary64 output failed");
}
inline double readDouble(std::istream& in){return std::bit_cast<double>(readWord(in));}
inline r64::Vec3 readVec(std::istream& in){return {readDouble(in),readDouble(in),readDouble(in)};}
inline void writeDouble(std::ostream& out,double v){writeWord(out,std::bit_cast<std::uint64_t>(v));}
inline void writeVec(std::ostream& out,r64::Vec3 v){writeDouble(out,v.x);writeDouble(out,v.y);writeDouble(out,v.z);}
// Do not reinterpret unknown flags as solid or visual-only geometry.
inline r64::SurfaceRole readRole(std::uint64_t word){
    if(word==static_cast<std::uint64_t>(r64::SurfaceRole::solid))return r64::SurfaceRole::solid;
    if(word==static_cast<std::uint64_t>(r64::SurfaceRole::visual_only))return r64::SurfaceRole::visual_only;
    throw std::runtime_error("invalid surface role");
}
}
