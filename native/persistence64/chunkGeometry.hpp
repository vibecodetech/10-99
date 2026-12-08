// File: native/persistence64/chunkGeometry.hpp — versioned L2 geometry asset contract.
// Owns decoded chunk identity, construction manifest reference, feature ownership and faces.
// No source acquisition, digest authentication, atomic filesystem publication or L3 residency.
// Depends ../spatial64/geometry.hpp and stdlib; implemented chunkGeometry.cpp;
// consumed by authenticatedChunk.cpp, tests/native/chunkGeometry64_test.cpp and civil64_test.cpp.
// R64CHK1, little-endian binary64 ECEF metres and uint64 IDs; bounded ASCII feature keys.
// Caller supplies expected chunk and construction manifest identity from a trusted registry;
// these references are NOT verification of the file bytes or real-world survey truth.
// Residency must use authenticatedChunk.hpp to verify actual bytes before structural decoding.
// Reader and writer reject invalid geometry, role, ID, framing and budgets before return/output.
// Tests scripts/testRenderer64.py; knowledge artifacts/r140-chunk-audit.md, persistence.md.
// Status Experimental L2 reference; no production format migration or asset publication.
#pragma once
#include "../spatial64/geometry.hpp"
#include <istream>
#include <ostream>
#include <string>
#include <string_view>
#include <vector>
namespace persistence64 {
struct OwnedFace {std::string feature_key; r64::Triangle triangle;};
struct ChunkAsset {std::uint64_t chunk_id; std::string construction_manifest_sha256; std::vector<OwnedFace> faces;};
// The expected manifest digest identifies a construction evidence registry, not the asset hash.
ChunkAsset readChunk(std::istream&,std::uint64_t expected_chunk,std::string_view expected_manifest,
                     std::uint64_t max_faces);
void writeChunk(std::ostream&,const ChunkAsset&,std::uint64_t max_faces);
}
