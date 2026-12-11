// File: native/persistence64/authenticatedChunk.cpp — verify immutable L2 bytes before decoding.
// Owns one bounded local input buffer; no file reopen, registry trust, scheduler or publication.
// Depends authenticatedChunk.hpp, chunkFormat.hpp, io64/sha256.hpp, io64/decodedCapacity.hpp,
// math64/roundingMode.hpp, chunkGeometry.cpp and stdlib.
// Consumed by residency64/chunkAssetAdmission.hpp; exact bytes, binary64 ECEF metres, uint64 IDs.
// Bound requested growth by caller face budget and format cap; R162 read complete 64 KiB blocks
// before growth. Require exact EOF and SHA-256. No second whole-buffer copy for structural parsing.
// Same verified byte buffer is parsed; errors leave residency untouched. Memory includes decoder/BVH.
// Tests scripts/testRenderer64.py, scripts/testCivil64.py, decodedStreamCapacity64_test.cpp;
// artifacts/r141-asset-admission-audit.md, r162-stream-capacity-audit.md.
// Experimental; no claim of signed source provenance or nationwide throughput.
// R166: exactStreamEnd.hpp owns fresh clean EOF admission; no failbit acceptance.
// Regression: tests/native/exactStreamEnd64_test.cpp, artifacts/r166-stream-end-audit.md.
#include "authenticatedChunk.hpp"
#include "chunkFormat.hpp"
#include "../io64/sha256.hpp"
#include "../io64/decodedCapacity.hpp"
#include "../io64/exactStreamEnd.hpp"
#include "../math64/roundingMode.hpp"
#include <algorithm>
#include <array>
#include <streambuf>
#include <vector>
namespace persistence64 {
namespace {
constexpr std::size_t readBlockBytes=64*1024;
// Expose verified bytes to the existing structural reader without another copy.
// The owning vector outlives the stream and is not mutated while parsing.
class VerifiedInputBuffer final:public std::streambuf{
public:
    explicit VerifiedInputBuffer(std::vector<char>& bytes){setg(bytes.data(),bytes.data(),bytes.data()+bytes.size());}
};
}
ChunkAsset readAuthenticatedChunk(std::istream& input,ChunkIdentity expected,std::uint64_t max_faces){
    using namespace chunkFormat;
    math64::requireNearestRounding();
    // Reject impossible or unbounded expectations before touching the caller's stream.
    if(expected.id==0||max_faces==0||!validDigest(expected.construction_manifest_sha256)||!validDigest(expected.asset_sha256)||
        expected.byte_count<headerBytes+fixedFaceBytes+1||expected.byte_count>headerBytes+(fixedFaceBytes+maxKey)*std::min(max_faces,maxFormatFaces))
        throw std::invalid_argument("invalid authenticated chunk expectation");
    std::vector<char> bytes;
    if(expected.byte_count>bytes.max_size())throw std::length_error("authenticated byte extent exceeds vector limit");
    const auto extent=static_cast<std::size_t>(expected.byte_count);
    std::array<char,readBlockBytes> block{};
    // Retain only complete blocks, including the final short block. An expected
    // extent identifies the file, but cannot prove that the stream supplies it.
    while(bytes.size()<extent){
        const auto length=std::min(block.size(),extent-bytes.size());
        if(!input.read(block.data(),static_cast<std::streamsize>(length)))
            throw std::runtime_error("truncated authenticated chunk");
        io64::reserveDecodedCapacity(bytes,length,extent);
        bytes.insert(bytes.end(),block.data(),block.data()+length);
    }
    io64::requireExactStreamEnd(input,"authenticated chunk extent mismatch");
    // Verify the exact buffer to be decoded, rather than hashing and reopening a mutable path.
    if(io64::sha256Hex(std::string_view(bytes.data(),bytes.size()))!=expected.asset_sha256)throw std::runtime_error("authenticated chunk SHA-256 mismatch");
    math64::requireNearestRounding();
    VerifiedInputBuffer buffer(bytes);std::istream verified(&buffer);
    return readChunk(verified,expected.id,expected.construction_manifest_sha256,max_faces);
}
}
