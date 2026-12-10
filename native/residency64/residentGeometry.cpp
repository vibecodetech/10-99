// File: native/residency64/residentGeometry.cpp — staged immutable resident geometry.
// L3 single-owner publication; depends residentGeometry.hpp, math64/roundingMode.hpp, stdlib.
// Consumers tests/native/residentGeometry64_test.cpp, residentCapacity64_test.cpp; no persistence, network, locks or GPU.
// Preserves caller-owned stable IDs and explicit roles, all geometry in binary64 Cartesian metres.
// On failure no change to membership/revision/index. Existing snapshot leases remain valid.
// R157 checks borrowed/moved inputs before geometry copies or candidate allocation.
// Rebuilds one combined BVH per successful transaction; input buffers and old leases are not capped here.
// Tests scripts/testRenderer64.py; artifacts/r139-residency-audit.md, r142-release-audit.md, r156-residency-capacity-audit.md, r157-residency-input-audit.md, persistence.md. Experimental.
#include "residentGeometry.hpp"
#include "../math64/roundingMode.hpp"
#include <set>
#include <utility>
namespace residency64 {
ResidentGeometry::ResidentGeometry(std::size_t maxChunks,std::size_t maxFaces)
    :maxChunks_(maxChunks),maxFaces_(maxFaces){
    // Explicit bounded configuration, including an empty initial world.
    if(maxChunks==0||maxFaces==0)throw std::invalid_argument("invalid residency limits");
    current_=std::make_shared<const Snapshot>(Snapshot{0,r64::TriangleIndex({})});
}
void ResidentGeometry::apply(std::uint64_t expectedRevision,const std::vector<ChunkGeometry>& replacements,
                             const std::vector<ChunkId>& removals){
    // A caller-owned lvalue is not copied until the same admission gate passes.
    const auto count=preflight(expectedRevision,replacements,removals);
    auto owned=replacements;
    publish(expectedRevision,std::move(owned),removals,count);
}
void ResidentGeometry::apply(std::uint64_t expectedRevision,std::vector<ChunkGeometry>&& replacements,
                             const std::vector<ChunkId>& removals){
    // An rvalue is borrowed during preflight; publication may consume its faces.
    const auto count=preflight(expectedRevision,replacements,removals);
    publish(expectedRevision,std::move(replacements),removals,count);
}
std::size_t ResidentGeometry::preflight(std::uint64_t expectedRevision,const std::vector<ChunkGeometry>& replacements,
                                        const std::vector<ChunkId>& removals) const{
    math64::requireNearestRounding();
    // No stale transaction or wraparound may alias an existing snapshot revision.
    if(expectedRevision!=current_->revision||expectedRevision==std::numeric_limits<std::uint64_t>::max())
        throw std::invalid_argument("stale or exhausted residency revision");
    if(replacements.empty()&&removals.empty())throw std::invalid_argument("empty residency transaction");
    // Every distinct replacement survives in the final scene and every removal
    // targets an existing chunk. Reject impossible cardinalities before any staging.
    if(replacements.size()>maxChunks_||removals.size()>chunks_.size())
        throw std::invalid_argument("resident operation limit");
    std::set<ChunkId> touched;
    std::size_t chunkCount=chunks_.size(),count=0;
    // Published membership already satisfies the aggregate face bound.
    for(const auto& entry:chunks_)count+=entry.second->size();
    // Subtract all removed/replaced geometry before charging incoming faces;
    // a valid rebalance must not fail because of temporary operation order.
    for(auto id:removals){
        const auto existing=chunks_.find(id);
        if(id==0||!touched.insert(id).second||existing==chunks_.end())
            throw std::invalid_argument("invalid residency removal");
        --chunkCount;count-=existing->second->size();
    }
    for(const auto& chunk:replacements){
        // Each operation owns exactly one nonempty replacement and one unique ID.
        if(chunk.id==0||!touched.insert(chunk.id).second||chunk.triangles.empty()||chunk.triangles.size()>maxFaces_)
            throw std::invalid_argument("invalid residency replacement");
        const auto existing=chunks_.find(chunk.id);
        if(existing!=chunks_.end())count-=existing->second->size();
        else {
            // Check before incrementing to avoid overflow at the configured limit.
            if(chunkCount==maxChunks_)throw std::invalid_argument("resident chunk limit");
            ++chunkCount;
        }
    }
    for(const auto& chunk:replacements){
        if(chunk.triangles.size()>maxFaces_-count)throw std::invalid_argument("resident face limit");
        count+=chunk.triangles.size();
    }
    return count;
}
void ResidentGeometry::publish(std::uint64_t expectedRevision,std::vector<ChunkGeometry>&& replacements,
                               const std::vector<ChunkId>& removals,std::size_t count){
    // Only a capacity-admitted transaction may allocate a candidate membership map
    // and transfer face ownership. The old snapshot remains untouched on failure.
    auto staged=chunks_;
    for(auto id:removals)staged.erase(id);
    for(auto& chunk:replacements)
        staged[chunk.id]=std::make_shared<const std::vector<r64::Triangle>>(std::move(chunk.triangles));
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
