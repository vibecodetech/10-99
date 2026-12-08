// File: native/persistence64/chunkFormat.hpp — shared R64CHK1 admission constants.
// Owns format bounds and canonical nonzero digest-reference grammar, not geometry or trust.
// Depends standard library; consumers chunkGeometry.cpp, authenticatedChunk.cpp.
// Byte lengths and uint64 face counts; constants preserve R140 on-disk format unchanged.
// Pure deterministic bounds/grammar; invalid references return false, consumers reject explicitly.
// Tests chunkGeometry64_test.cpp, civil64_test.cpp; scripts/testRenderer64.py, testCivil64.py.
// Knowledge artifacts/r141-asset-admission-audit.md, persistence.md. Experimental reference.
#pragma once
#include <algorithm>
#include <cstdint>
#include <string_view>
namespace persistence64::chunkFormat {
inline constexpr std::uint64_t headerBytes=88;
inline constexpr std::uint64_t fixedFaceBytes=120;
inline constexpr std::uint64_t maxKey=128;
inline constexpr std::uint64_t maxFormatFaces=1'000'000;
// All-zero is reserved as an invalid reference by the chunk admission policy.
inline bool validDigest(std::string_view digest){
    return digest.size()==64&&std::all_of(digest.begin(),digest.end(),[](char c){return (c>='0'&&c<='9')||(c>='a'&&c<='f');})&&
        std::any_of(digest.begin(),digest.end(),[](char c){return c!='0';});
}
}
