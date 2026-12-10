// File: native/persistence64/authenticatedChunk.hpp — exact-byte L2 admission contract.
// Owns trusted expected asset identity by value at call boundary, not trust registry or storage.
// Depends chunkGeometry.hpp; implemented authenticatedChunk.cpp; consumer chunkAssetAdmission.hpp.
// Bytes, lowercase SHA-256, uint64 chunk/face budgets, ECEF metres. Existing R64CHK1 unchanged.
// Verify exact bounded consumed bytes before parsing; invalid expectation, IO or digest throws.
// Trusted expected digest MUST come from independently authenticated metadata, not the file itself.
// Tests chunkGeometry64_test.cpp, chunkDigest64_test.cpp, civil64_test.cpp; scripts/testRenderer64.py.
// Knowledge artifacts/r141-asset-admission-audit.md. Experimental reference, not signed manifests.
#pragma once
#include "chunkGeometry.hpp"
namespace persistence64 {
struct ChunkIdentity {
    std::uint64_t id;
    std::string construction_manifest_sha256;
    std::uint64_t byte_count;
    std::string asset_sha256;
};
// No decoded geometry escapes until both byte identity and structural admission succeed.
ChunkAsset readAuthenticatedChunk(std::istream&,ChunkIdentity expected,std::uint64_t max_faces);
}
