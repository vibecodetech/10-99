// File: native/io64/sha256.cpp — standard SHA-256 compression of immutable octets.
// Responsibility: FIPS 180-4 SHA-256 byte digest; no trust policy, signatures, IO or geography.
// Depends sha256.hpp and standard integer/bit operations; consumer authenticatedChunk.cpp.
// Input exact bytes; unsigned 32-bit arithmetic modulo 2^32, big-endian SHA words.
// Deterministic, no platform floating point or global state, constant auxiliary storage.
// Reject impossible message bit length; allocation failure propagates. Not a crypto-module certification.
// Tests chunkDigest64_test.cpp and independent hashlib oracle in scripts/testRenderer64.py.
// Knowledge artifacts/r141-asset-admission-audit.md. Experimental reference.
#include "sha256.hpp"
#include <array>
#include <bit>
#include <climits>
#include <cstdint>
#include <limits>
#include <stdexcept>
namespace io64 {
namespace {
static_assert(CHAR_BIT==8);
using Word=std::uint32_t;
using Block=std::array<unsigned char,64>;
using State=std::array<Word,8>;
// Standard SHA-256 round constants and initialization words, not configurable parameters.
constexpr std::array<Word,64> constants{
    0x428a2f98U,0x71374491U,0xb5c0fbcfU,0xe9b5dba5U,0x3956c25bU,0x59f111f1U,0x923f82a4U,0xab1c5ed5U,
    0xd807aa98U,0x12835b01U,0x243185beU,0x550c7dc3U,0x72be5d74U,0x80deb1feU,0x9bdc06a7U,0xc19bf174U,
    0xe49b69c1U,0xefbe4786U,0x0fc19dc6U,0x240ca1ccU,0x2de92c6fU,0x4a7484aaU,0x5cb0a9dcU,0x76f988daU,
    0x983e5152U,0xa831c66dU,0xb00327c8U,0xbf597fc7U,0xc6e00bf3U,0xd5a79147U,0x06ca6351U,0x14292967U,
    0x27b70a85U,0x2e1b2138U,0x4d2c6dfcU,0x53380d13U,0x650a7354U,0x766a0abbU,0x81c2c92eU,0x92722c85U,
    0xa2bfe8a1U,0xa81a664bU,0xc24b8b70U,0xc76c51a3U,0xd192e819U,0xd6990624U,0xf40e3585U,0x106aa070U,
    0x19a4c116U,0x1e376c08U,0x2748774cU,0x34b0bcb5U,0x391c0cb3U,0x4ed8aa4aU,0x5b9cca4fU,0x682e6ff3U,
    0x748f82eeU,0x78a5636fU,0x84c87814U,0x8cc70208U,0x90befffaU,0xa4506cebU,0xbef9a3f7U,0xc67178f2U};
constexpr State initial{0x6a09e667U,0xbb67ae85U,0x3c6ef372U,0xa54ff53aU,0x510e527fU,0x9b05688cU,0x1f83d9abU,0x5be0cd19U};
// Expand and compress a complete block; unsigned overflow is the required modular arithmetic.
void compress(State& state,const Block& block){
    std::array<Word,64> w{};
    for(std::size_t i=0;i<16;++i){
        for(std::size_t j=0;j<4;++j)w[i]=(w[i]<<8)|static_cast<Word>(block[i*4+j]);
    }
    for(std::size_t i=16;i<64;++i){
        const Word a=w[i-15],b=w[i-2];
        w[i]=w[i-16]+(std::rotr(a,7)^std::rotr(a,18)^(a>>3))+w[i-7]+(std::rotr(b,17)^std::rotr(b,19)^(b>>10));
    }
    auto [a,b,c,d,e,f,g,h]=state;
    for(std::size_t i=0;i<64;++i){
        const Word t1=h+(std::rotr(e,6)^std::rotr(e,11)^std::rotr(e,25))+((e&f)^((~e)&g))+constants[i]+w[i];
        const Word t2=(std::rotr(a,2)^std::rotr(a,13)^std::rotr(a,22))+((a&b)^(a&c)^(b&c));
        h=g;g=f;f=e;e=d+t1;d=c;c=b;b=a;a=t1+t2;
    }
    const State round{a,b,c,d,e,f,g,h};
    for(std::size_t i=0;i<state.size();++i)state[i]+=round[i];
}
}
std::string sha256Hex(std::string_view bytes){
    if(bytes.size()>std::numeric_limits<std::uint64_t>::max()/8)throw std::length_error("SHA-256 message too long");
    State state=initial;Block block{};
    std::size_t offset=0;
    // Explicit unsigned octets avoid signed-char and host-endian dependence.
    while(bytes.size()-offset>=block.size()){
        for(std::size_t j=0;j<block.size();++j)block[j]=static_cast<unsigned char>(bytes[offset+j]);
        compress(state,block);offset+=block.size();
    }
    block.fill(0);const auto remainder=bytes.size()-offset;
    for(std::size_t j=0;j<remainder;++j)block[j]=static_cast<unsigned char>(bytes[offset+j]);
    // Append the mandatory one bit, zero padding, then original bit length; extra block if needed.
    block[remainder]=0x80U;
    if(remainder>=56){compress(state,block);block.fill(0);}
    const auto bitLength=static_cast<std::uint64_t>(bytes.size())*8;
    for(std::size_t i=0;i<8;++i)block[63-i]=static_cast<unsigned char>(bitLength>>(8*i));
    compress(state,block);
    // Canonical lower-case digest independent of locale and formatting flags.
    constexpr std::string_view hex="0123456789abcdef";
    std::string result;result.reserve(64);
    for(Word word:state){for(int shift=28;shift>=0;shift-=4)result.push_back(hex[(word>>shift)&15U]);}
    return result;
}
}
