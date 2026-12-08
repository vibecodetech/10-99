// File: native/residency64/residentGeometry.cpp — staged immutable resident geometry.
// L3 single-owner publication; depends residentGeometry.hpp, math64/roundingMode.hpp, stdlib.
// Consumer tests/native/residentGeometry64_test.cpp; no persistence, network, locks or GPU.
// Preserves caller-owned stable IDs and explicit roles, all geometry in binary64 Cartesian metres.
// On failure no change to membership/revision/index. Existing snapshot leases remain valid.
// Rebuilds one combined BVH per successful transaction; not a measured streaming optimization.
// Tests scripts/testRenderer64.py; artifacts/r139-residency-audit.md, r142-release-audit.md, persistence.md. Experimental.
#include "residentGeometry.hpp"
#include "../math64/roundingMode.hpp"
#include <set>
namespace residency64 {
ResidentGeometry::ResidentGeometry(std::size_t maxChunks,std::size_t maxFaces)
    :maxChunks_(maxChunks),maxFaces_(maxFaces){
    // Explicit bounded configuration, including an empty initial world.
    if(maxChunks==0||maxFaces==0)throw std::invalid_argument("invalid residency limits");
    current_=std::make_shared<const Snapshot>(Snapshot{0,r64::TriangleIndex({})});
}
void ResidentGeometry::apply(std::uint64_t expectedRevision,std::vector<ChunkGeometry> replacements,
                             const std::vector<ChunkId>& removals){
    math64::requireNearestRounding();
    // No stale transaction or wraparound may alias an existing snapshot revision.
    if(expectedRevision!=current_->revision||expectedRevision==std::numeric_limits<std::uint64_t>::max())
        throw std::invalid_argument("stale or exhausted residency revision");
    if(replacements.empty()&&removals.empty())throw std::invalid_argument("empty residency transaction");
    auto staged=chunks_;
    std::set<ChunkId> touched;
    // Reject ambiguous duplicate operations rather than choosing order-dependent ownership.
    for(auto id:removals){
        if(id==0||!touched.insert(id).second||staged.erase(id)!=1)
            throw std::invalid_argument("invalid residency removal");
    }
    for(auto& chunk:replacements){
        // An empty replacement is neither a constructed chunk nor an explicit removal.
        if(chunk.id==0||!touched.insert(chunk.id).second||chunk.triangles.empty()||chunk.triangles.size()>maxFaces_)
            throw std::invalid_argument("invalid residency replacement");
        staged[chunk.id]=std::make_shared<const std::vector<r64::Triangle>>(std::move(chunk.triangles));
    }
    // Check complete candidate counts before flattening; subtraction avoids overflow.
    if(staged.size()>maxChunks_)throw std::invalid_argument("resident chunk limit");
    std::size_t count=0;
    for(const auto& entry:staged){
        if(entry.second->size()>maxFaces_-count)throw std::invalid_argument("resident face limit");
        count+=entry.second->size();
    }
    std::vector<r64::Triangle> faces;
    faces.reserve(count);
    // Deterministic chunk order; global face identity/role/geometry validated by shared BVH.
    for(const auto& entry:staged)faces.insert(faces.end(),entry.second->begin(),entry.second->end());
    auto next=std::make_shared<const Snapshot>(Snapshot{expectedRevision+1,r64::TriangleIndex(std::move(faces))});
    // Both publication operations are nonthrowing; no externally visible intermediate state
    // under the single-writer, serialized acquisition contract.
    chunks_.swap(staged);
    current_=std::move(next);
}
}
