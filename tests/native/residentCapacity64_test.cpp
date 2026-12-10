// File: tests/native/residentCapacity64_test.cpp — bounded L3 transaction regression.
// Depends native/residency64/residentGeometry.hpp/.cpp, spatial64/triangleIndex.cpp.
// Consumer scripts/testRenderer64.py; owns process-local allocation instrumentation.
// Synthetic Cartesian metres and exact IDs; no geography, GPU, actor or L2 writes.
// Counts ordinary C++ allocations during rejection only (not caller input buffers).
// Actual BVH verifies physical/visible identity, revision rollback and retained leases.
// Throws on failed assertion; allocation threshold is a regression budget, not total RAM.
// Knowledge: artifacts/r156-residency-capacity-audit.md, r157-residency-input-audit.md. Experimental reference.
#include "../../native/residency64/residentGeometry.hpp"
#include <cstdlib>
#include <iostream>
#include <new>
#include <string_view>
#include <utility>
namespace {
bool measuring=false;
std::size_t allocations=0;
// Count allocation attempts without allocating or modifying production code.
void* allocate(std::size_t n){
    if(measuring)++allocations;
    if(auto* p=std::malloc(n?n:1))return p;
    throw std::bad_alloc();
}
}
// Process-local replacement allocation functions; never linked into the game.
[[gnu::noinline]] void* operator new(std::size_t n){return allocate(n);}
[[gnu::noinline]] void* operator new[](std::size_t n){return allocate(n);}
[[gnu::noinline]] void operator delete(void* p) noexcept{std::free(p);}
[[gnu::noinline]] void operator delete[](void* p) noexcept{std::free(p);}
[[gnu::noinline]] void operator delete(void* p,std::size_t) noexcept{std::free(p);}
[[gnu::noinline]] void operator delete[](void* p,std::size_t) noexcept{std::free(p);}
namespace {
using namespace residency64;
using namespace r64;
void require(bool ok,const char* reason){if(!ok)throw std::runtime_error(reason);}
// Construct nondegenerate triangles, with unique identities and explicit roles.
Triangle face(std::uint64_t id,double z=0,SurfaceRole role=SurfaceRole::solid){
    return {{-2,-2,z},{2,-2,z},{0,2,z},{.2,.3,.4},id,role};
}
// Require an explicit failure and the exact previous snapshot object.
template<class F> void rejects(ResidentGeometry& owner,F&& f){
    const auto before=owner.snapshot();bool rejected=false;
    try{f();}catch(const std::invalid_argument&){rejected=true;}
    require(rejected&&owner.snapshot()==before,"transaction rollback failed");
}
}
int main(){
    ResidentGeometry owner(2,3);
    owner.apply(0,{{1,{face(1)}},{2,{face(2,2,SurfaceRole::visual_only),face(3,1)}}},{});
    const auto old=owner.snapshot();
    // Build caller-owned payload before measurement, then move it into apply.
    std::vector<ChunkGeometry> large;large.reserve(4096);
    for(std::uint64_t i=0;i<4096;++i)large.push_back({i+100,{face(i+100)}});
    // A borrowed request must be admitted before copying its caller-owned geometry.
    bool borrowedRejected=false;allocations=0;measuring=true;
    try{owner.apply(1,large,{});}catch(const std::invalid_argument&){borrowedRejected=true;}
    catch(...){measuring=false;throw;}
    measuring=false;
    std::cout<<"oversized borrowed batch allocations="<<allocations<<std::endl;
    require(borrowedRejected&&owner.snapshot()==old&&large.size()==4096&&large.front().triangles.size()==1,"borrowed rejection changed input or scene");
    require(allocations<=16,"borrowed batch copied before admission");
    // Stale borrowed work must also reject without copying its payload.
    borrowedRejected=false;allocations=0;measuring=true;
    try{owner.apply(0,large,{});}catch(const std::invalid_argument&){borrowedRejected=true;}
    catch(...){measuring=false;throw;}
    measuring=false;
    require(borrowedRejected&&owner.snapshot()==old&&allocations<=16,"stale borrowed batch copied or published");
    bool rejected=false;allocations=0;measuring=true;
    try{owner.apply(1,std::move(large),{});}catch(const std::invalid_argument&){rejected=true;}
    catch(...){measuring=false;throw;}
    measuring=false;
    std::cout<<"oversized rejected batch allocations="<<allocations<<std::endl;
    require(rejected&&owner.snapshot()==old,"oversized batch changed resident scene");
    // Allow exception implementation overhead, but not per-operation staging.
    require(allocations<=16,"oversized batch allocated per-operation staging");
    // Full capacity may be rebalanced without an artificial transient face cap.
    const std::vector<ChunkGeometry> borrowed{{1,{face(10),face(11,.5)}},{2,{face(12,2,SurfaceRole::visual_only)}}};
    owner.apply(1,borrowed,{});
    require(borrowed[0].triangles.size()==2&&borrowed[1].triangles[0].id==12,"accepted borrowed input changed");
    const auto balanced=owner.snapshot();
    const Ray ray{{0,0,4},{0,0,-1}};
    require(balanced->revision==2&&balanced->index.trace(ray,0,8).id==12&&balanced->index.tracePhysicalSurface(ray,0,8).hit.id==11,"rebalance changed support/visibility");
    require(old->index.trace(ray,0,8).id==2&&old->index.tracePhysicalSurface(ray,0,8).hit.id==3,"old lease changed");
    // Capacity and ownership controls must not discard previously published support.
    rejects(owner,[&]{owner.apply(2,{{2,{face(12),face(13)}}},{});});
    rejects(owner,[&]{owner.apply(2,{{3,{face(13)}}},{});});
    rejects(owner,[&]{owner.apply(2,{{1,{face(10)}},{1,{face(11)}}},{});});
    rejects(owner,[&]{owner.apply(2,{{1,{face(10)}}},{1});});
    rejects(owner,[&]{owner.apply(2,{}, {1,1});});
    rejects(owner,[&]{owner.apply(2,{}, {1,2,3});});
    rejects(owner,[&]{owner.apply(2,{{2,{face(10)}}},{});}); // real shared BVH duplicate ID
    rejects(owner,[&]{owner.apply(2,{{2,{}}},{});});
    rejects(owner,[&]{owner.apply(1,{}, {2});});
    // Explicit eviction frees capacity for a different nonempty chunk in one transaction.
    owner.apply(2,{{3,{face(20,3)}}},{2});
    require(owner.snapshot()->revision==3&&owner.snapshot()->index.tracePhysicalSurface(ray,0,8).hit.id==20,"evict/add support failed");
    require(balanced->index.tracePhysicalSurface(ray,0,8).hit.id==11,"retained lease changed");
    std::cout<<"RESIDENT_CAPACITY64 PASS: borrowed and moved rejection, stale borrowed rejection, nine rollback controls, balanced replacement, eviction/addition, visible/physical identities and leases\n";
}
