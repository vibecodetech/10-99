// File: native/residency64/residentGeometry.hpp — bounded L3 physical scene publication.
// Owns current resident chunk membership and an immutable, shared render/support index.
// No L1/L2 IO, source qualification, scheduling, GPU, actor motion or thread synchronization.
// Depends native/spatial64/triangleIndex.hpp, stdlib; consumer tests/native/residentGeometry64_test.cpp.
// Public snapshot/apply; uint64 nonzero chunk and face IDs, monotonic revision, Cartesian metres.
// Single noncopyable/nonmovable writer and externally serialized snapshot acquisition; retained snapshots are immutable.
// Owner lifetime defines its revision namespace; assignment cannot reset it.
// All replacements/removals validate before publication; failures leave previous revision intact.
// R157 admits borrowed and moved requests before copying or transferring geometry.
// Bounded resident face/chunk counts; caller input, old leases and BVH staging memory are additional.
// Tests scripts/testRenderer64.py; knowledge artifacts/r139-residency-audit.md, r142-release-audit.md, r156-residency-capacity-audit.md, r157-residency-input-audit.md, persistence.md.
// Status Experimental native L3 reference; not wired to browser or permanent world storage.
#pragma once
#include "../spatial64/triangleIndex.hpp"
#include <map>
#include <memory>
#include <vector>
namespace residency64 {
using ChunkId=std::uint64_t;
struct ChunkGeometry {ChunkId id;std::vector<r64::Triangle> triangles;};
struct Snapshot {std::uint64_t revision; r64::TriangleIndex index;};
class ResidentGeometry {
public:
    ResidentGeometry(std::size_t maxChunks,std::size_t maxFaces);
    // A revision is meaningful only within the lifetime of one stable owner.
    ResidentGeometry(const ResidentGeometry&)=delete;
    ResidentGeometry& operator=(const ResidentGeometry&)=delete;
    ResidentGeometry(ResidentGeometry&&)=delete;
    ResidentGeometry& operator=(ResidentGeometry&&)=delete;
    std::shared_ptr<const Snapshot> snapshot() const {return current_;}
    // A transaction replaces nonempty whole chunk geometry or explicitly removes an existing chunk.
    // Revisions prevent stale prepared work from overwriting a newer physical scene.
    // Borrowed input is unchanged; moved input may be consumed after preflight.
    void apply(std::uint64_t expectedRevision,const std::vector<ChunkGeometry>& replacements,
               const std::vector<ChunkId>& removals);
    void apply(std::uint64_t expectedRevision,std::vector<ChunkGeometry>&& replacements,
               const std::vector<ChunkId>& removals);
private:
    // Shared read-only admission; publication receives only capacity-admitted input.
    std::size_t preflight(std::uint64_t expectedRevision,const std::vector<ChunkGeometry>& replacements,
                          const std::vector<ChunkId>& removals) const;
    void publish(std::uint64_t expectedRevision,std::vector<ChunkGeometry>&& replacements,
                 const std::vector<ChunkId>& removals,std::size_t count);
    using Faces=std::shared_ptr<const std::vector<r64::Triangle>>;
    std::map<ChunkId,Faces> chunks_;
    std::shared_ptr<const Snapshot> current_;
    std::size_t maxChunks_,maxFaces_;
};
}
