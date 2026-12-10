// File: native/persistence64/authenticatedChunk.cpp — verify immutable L2 bytes before decoding.
// Owns one bounded local input buffer; no file reopen, registry trust, scheduler or publication.
// Depends authenticatedChunk.hpp, chunkFormat.hpp, io64/sha256.hpp, math64/roundingMode.hpp, chunkGeometry.cpp.
// Consumed by residency64/chunkAssetAdmission.hpp; exact bytes, binary64 ECEF metres, uint64 IDs.
// Bound allocation by caller face budget and format cap; require exact EOF and SHA-256.
// Same verified byte buffer is parsed; errors leave residency untouched. Memory includes decoder/BVH.
// Tests scripts/testRenderer64.py, scripts/testCivil64.py; artifacts/r141-asset-admission-audit.md.
// Experimental; no claim of signed source provenance or nationwide throughput.
#include "authenticatedChunk.hpp"
#include "chunkFormat.hpp"
#include "../io64/sha256.hpp"
#include "../math64/roundingMode.hpp"
#include <algorithm>
#include <sstream>
#include <utility>
namespace persistence64 {
ChunkAsset readAuthenticatedChunk(std::istream& input,ChunkIdentity expected,std::uint64_t max_faces){
    using namespace chunkFormat;
    math64::requireNearestRounding();
    // Reject impossible or unbounded expectations before touching the caller's stream.
    if(expected.id==0||max_faces==0||!validDigest(expected.construction_manifest_sha256)||!validDigest(expected.asset_sha256)||
        expected.byte_count<headerBytes+fixedFaceBytes+1||expected.byte_count>headerBytes+(fixedFaceBytes+maxKey)*std::min(max_faces,maxFormatFaces))
        throw std::invalid_argument("invalid authenticated chunk expectation");
    std::string bytes(static_cast<std::size_t>(expected.byte_count),'\0');
    if(!input.read(bytes.data(),static_cast<std::streamsize>(bytes.size())))throw std::runtime_error("truncated authenticated chunk");
    if(input.peek()!=std::char_traits<char>::eof()||input.bad()||!input.eof())throw std::runtime_error("authenticated chunk extent mismatch");
    // Verify the exact buffer to be decoded, rather than hashing and reopening a mutable path.
    if(io64::sha256Hex(bytes)!=expected.asset_sha256)throw std::runtime_error("authenticated chunk SHA-256 mismatch");
    math64::requireNearestRounding();
    std::istringstream verified(std::move(bytes),std::ios::in|std::ios::binary);
    return readChunk(verified,expected.id,expected.construction_manifest_sha256,max_faces);
}
}
