// File: native/persistence64/chunkGeometry.cpp — bounded role-aware L2 chunk serialization.
// Owns temporary decoded geometry only; no filesystem mutation or publication policy.
// Depends chunkGeometry.hpp, chunkFormat.hpp, ../io64/geometryWords.hpp, ../io64/decodedCapacity.hpp, ../spatial64/triangleIndex.hpp,
// ../math64/roundingMode.hpp and stdlib; consumers chunkAssetAdmission.hpp, native fixture.
// R64CHK1 header: 8 magic, 8 chunk ID, 8 face count, 64 lowercase digest characters.
// Each face: 8 key length, 1..128 ASCII key bytes, 112 geometry bytes (ID, role, vertices, RGB).
// ECEF metres; uint64 IDs; exact octets, source record order preserved, no inferred roles.
// For residency use authenticatedChunk.cpp; a matching manifest reference alone
// is not authenticity. Invalid data throws; IO failures may leave partial output, caller owns recovery.
// Decoded face storage grows only after a complete record, capped by declared count (R161/R162).
// Tests scripts/testRenderer64.py, tests/native/chunkAllocation64_test.cpp; knowledge
// artifacts/r140-chunk-audit.md, r161-chunk-allocation-audit.md, r162-stream-capacity-audit.md, persistence.md.
// Status Experimental L2 reference, not production assets or world manifest activation.
// R166: exactStreamEnd.hpp owns fresh clean EOF admission; no failbit acceptance.
// Regression: tests/native/exactStreamEnd64_test.cpp, artifacts/r166-stream-end-audit.md.
#include "chunkGeometry.hpp"
#include "chunkFormat.hpp"
#include "../io64/geometryWords.hpp"
#include "../io64/decodedCapacity.hpp"
#include "../io64/exactStreamEnd.hpp"
#include "../spatial64/triangleIndex.hpp"
#include "../math64/roundingMode.hpp"
#include <algorithm>
#include <utility>
namespace persistence64 {
namespace {
using chunkFormat::maxFormatFaces;
using chunkFormat::maxKey;
// Bound counts before allocating. Empty assets are not a substitute for an absent chunk.
void requireHeader(std::uint64_t id,std::uint64_t n,std::uint64_t budget,std::string_view digest){
    if(id==0||n==0||n>budget||n>maxFormatFaces||!chunkFormat::validDigest(digest))
        throw std::invalid_argument("invalid chunk header or admission budget");
}
// Exact feature ownership key, not a name or geometry-derived ID. Limit grammar to printable ASCII.
void requireKey(std::string_view key){
    if(key.empty()||key.size()>maxKey||!std::all_of(key.begin(),key.end(),[](unsigned char c){return c>=33&&c<=126;}))
        throw std::invalid_argument("invalid chunk feature key");
}
// Reuse the actual rendering/physics admission contract; no divergent L2 geometry policy.
void validate(const ChunkAsset& asset,std::uint64_t budget){
    math64::requireNearestRounding();
    requireHeader(asset.chunk_id,asset.faces.size(),budget,asset.construction_manifest_sha256);
    std::vector<r64::Triangle> triangles;
    triangles.reserve(asset.faces.size());
    for(const auto& face:asset.faces){requireKey(face.feature_key);triangles.push_back(face.triangle);}
    const r64::TriangleIndex index(std::move(triangles));
}
// These bounded byte fields are exact; no NUL termination or whitespace normalization.
std::string readText(std::istream& in,std::uint64_t length){
    std::string value(static_cast<std::size_t>(length),'\0');
    if(!in.read(value.data(),static_cast<std::streamsize>(length)))throw std::runtime_error("truncated chunk text");
    return value;
}
void writeText(std::ostream& out,std::string_view value){
    if(!out.write(value.data(),static_cast<std::streamsize>(value.size())))throw std::runtime_error("chunk output failed");
}
}
ChunkAsset readChunk(std::istream& in,std::uint64_t expected_chunk,std::string_view expected_manifest,std::uint64_t max_faces){
    math64::requireNearestRounding();
    // The caller supplies a trusted identity and budget. Do not infer it from the asset.
    requireHeader(expected_chunk,1,max_faces,expected_manifest);
    if(readText(in,8)!="R64CHK1\n")throw std::runtime_error("invalid chunk magic/version");
    const auto id=io64::readWord(in), count=io64::readWord(in);
    auto digest=readText(in,64);
    requireHeader(id,count,max_faces,digest);
    if(id!=expected_chunk||digest!=expected_manifest)throw std::invalid_argument("chunk identity mismatch");
    ChunkAsset asset{id,std::move(digest),{}};
    for(std::uint64_t i=0;i<count;++i){
        // Check variable-length key before allocating; each triangle carries its explicit role.
        const auto length=io64::readWord(in);
        if(length==0||length>maxKey)throw std::invalid_argument("chunk feature key length");
        auto key=readText(in,length);requireKey(key);
        const auto primitive=io64::readWord(in);
        const auto role=io64::readRole(io64::readWord(in));
        // Decode the entire record before growing resident face storage. A legal header
        // count alone is not evidence that its payload exists; truncated streams must
        // not allocate storage for absent faces. Geometric growth remains bounded by
        // the admitted count, including for non-seekable streams.
        OwnedFace face{std::move(key),{io64::readVec(in),io64::readVec(in),io64::readVec(in),io64::readVec(in),primitive,role}};
        io64::reserveDecodedCapacity(asset.faces,1,static_cast<std::size_t>(count));
        asset.faces.push_back(std::move(face));
    }
    // Require exact stream extent and complete shared geometry validation before returning.
    io64::requireExactStreamEnd(in,"trailing or failed chunk data");
    validate(asset,max_faces);
    return asset;
}
void writeChunk(std::ostream& out,const ChunkAsset& asset,std::uint64_t max_faces){
    // No header is emitted if a supplied face, key, budget or identity is invalid.
    validate(asset,max_faces);
    writeText(out,"R64CHK1\n");io64::writeWord(out,asset.chunk_id);io64::writeWord(out,asset.faces.size());
    writeText(out,asset.construction_manifest_sha256);
    for(const auto& face:asset.faces){
        // Keep source order and exact coordinate bits rather than BVH traversal order.
        io64::writeWord(out,face.feature_key.size());writeText(out,face.feature_key);
        const auto& t=face.triangle;
        io64::writeWord(out,t.id);io64::writeWord(out,static_cast<std::uint64_t>(t.role));
        io64::writeVec(out,t.a);io64::writeVec(out,t.b);io64::writeVec(out,t.c);io64::writeVec(out,t.rgb);
    }
    if(!out.flush())throw std::runtime_error("chunk flush failed");
}
}
