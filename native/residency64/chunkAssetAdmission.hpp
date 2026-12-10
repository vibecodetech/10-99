// File: native/residency64/chunkAssetAdmission.hpp — L2 to L3 geometry preparation.
// Owns no resident state; decodes one explicitly identified asset into staged geometry.
// Depends ../persistence64/authenticatedChunk.hpp and residentGeometry.hpp; consumed by
// tests/native/chunkGeometry64_test.cpp and tests/native/civil64_test.cpp. ECEF binary64 metres and stable uint64 IDs.
// Requires independently trusted asset digest/extent; caller owns registry trust, revision and IO.
// L2 feature references remain in the persistent asset; L3 currently carries only faces.
// No publication if decode fails; no permanent file writes, scheduler or concurrent access.
// Tests scripts/testRenderer64.py; artifacts/r141-asset-admission-audit.md, persistence.md. Experimental.
#pragma once
#include "../persistence64/authenticatedChunk.hpp"
#include "residentGeometry.hpp"
#include <utility>
namespace residency64 {
// Verify exact bytes, decode and validate before constructing a replacement for a separate owner transaction.
inline ChunkGeometry prepareChunk(std::istream& input,persistence64::ChunkIdentity expected,std::uint64_t max_faces){
    auto asset=persistence64::readAuthenticatedChunk(input,std::move(expected),max_faces);
    ChunkGeometry chunk{asset.chunk_id,{}};
    chunk.triangles.reserve(asset.faces.size());
    for(const auto& face:asset.faces)chunk.triangles.push_back(face.triangle);
    return chunk;
}
}
