// File: tests/native/residentGeometry64_test.cpp — transactional L3 snapshot fixture.
// Depends native/residency64/residentGeometry.hpp, renderer64/packet.hpp, physics64/support.hpp.
// Consumed scripts/testRenderer64.py. Synthetic metres, exact uint64 IDs/revisions.
// Exercises decoded role-aware triangles, failed transactions, replacement/eviction and leases.
// No external state or geographic accuracy claim. Throws on failure. Experimental.
// Knowledge artifacts/r139-residency-audit.md, r142-release-audit.md and persistence.md.
#include "../../native/residency64/residentGeometry.hpp"
#include "../../native/renderer64/packet.hpp"
#include "../../native/physics64/support.hpp"
#include <iostream>
#include <sstream>
#include <type_traits>
// A stable owner must not be replaceable or leave a moved-from null snapshot.
static_assert(!std::is_copy_constructible_v<residency64::ResidentGeometry>);
static_assert(!std::is_copy_assignable_v<residency64::ResidentGeometry>);
static_assert(!std::is_move_constructible_v<residency64::ResidentGeometry>);
static_assert(!std::is_move_assignable_v<residency64::ResidentGeometry>);
namespace {
void require(bool ok,const char* why){if(!ok)throw std::runtime_error(why);}
// Verify failures preserve the exact snapshot object, not just its revision number.
template<class F>void rejects(residency64::ResidentGeometry& owner,F f){
    const auto old=owner.snapshot();bool rejected=false;
    try{f();}catch(const std::invalid_argument&){rejected=true;}
    require(rejected&&owner.snapshot()==old,"failed transaction altered snapshot");
}
}
int main(){
    using namespace r64;
    using namespace residency64;
    for(double offset:{0.0,6378137.0,384400000.0,-384400000.0}){
        const Vec3 o{offset,offset,offset};
        const Camera camera{o+Vec3{0,0,4},{0,0,-1},{0,1,0},.8,0,8};
        const Triangle base{o+Vec3{-2,-2,0},o+Vec3{2,-2,0},o+Vec3{0,2,0},{.2,.3,.4},1,SurfaceRole::solid};
        auto overlay=base;overlay.a.z+=2;overlay.b.z+=2;overlay.c.z+=2;overlay.id=2;overlay.role=SurfaceRole::visual_only;
        std::stringstream bytes;writeScene(bytes,{camera,1,1,{base,overlay}});
        const auto decoded=readScene(bytes);
        ResidentGeometry owner(2,2);
        const auto empty=owner.snapshot();
        owner.apply(0,{{11,{decoded.triangles[0]}},{22,{decoded.triangles[1]}}},{});
        const auto first=owner.snapshot();
        const auto check=[&](const Snapshot& snapshot,std::uint64_t visual,std::uint64_t physical,double distance){
            require(render(snapshot.index,camera,1,1).pixels.front().id==visual,"visible residency mismatch");
            const auto support=physics64::probe(snapshot.index,camera.origin,{0,0,1},8,.7);
            require(support.status==(physical==0?physics64::SupportStatus::missing:physics64::SupportStatus::supported)&&
                    support.hit.id==physical&&support.hit.distance==distance,"physical residency mismatch");
        };
        require(first->revision==1&&empty->revision==0,"revision mismatch");
        check(*first,2,1,4);
        rejects(owner,[&]{owner.apply(0,{{11,{base}}},{});}); // stale work
        rejects(owner,[&]{owner.apply(1,{{22,{base}}},{});}); // duplicate global primitive
        rejects(owner,[&]{owner.apply(1,{{11,{base}}},{11});}); // ambiguous operations
        rejects(owner,[&]{owner.apply(1,{}, {99});}); // unknown removal
        auto third=base;third.id=3;
        rejects(owner,[&]{owner.apply(1,{{33,{third}}},{});}); // actual nonempty chunk cap
        rejects(owner,[&]{owner.apply(1,{{11,{}}},{});}); // must not implicitly remove support
        rejects(owner,[&]{owner.apply(1,{{33,{}}},{22});}); // empty addition within chunk cap
        check(*owner.snapshot(),2,1,4);
        auto extra=base;extra.id=3;
        rejects(owner,[&]{owner.apply(1,{{11,{base,extra}}},{});}); // total face cap
        auto invalid=base;invalid.role=static_cast<SurfaceRole>(3);
        rejects(owner,[&]{owner.apply(1,{{11,{invalid}}},{});}); // invalid role
        // Atomic replacement and eviction; the earlier lease retains both surfaces.
        auto raised=base;raised.a.z+=1;raised.b.z+=1;raised.c.z+=1;
        owner.apply(1,{{11,{raised}}},{22});
        const auto second=owner.snapshot();require(second->revision==2,"replacement revision");
        check(*second,1,1,3);check(*first,2,1,4);
        owner.apply(2,{}, {11});
        check(*owner.snapshot(),0,0,std::numeric_limits<double>::infinity());
        check(*second,1,1,3);
        // Re-admit the same stable identities after eviction; no source IO occurred.
        owner.apply(3,{{11,{base}},{22,{overlay}}},{});check(*owner.snapshot(),2,1,4);
        require(owner.snapshot()->revision==4,"reload revision");
    }
    std::cout<<"RESIDENT_GEOMETRY64 PASS four frames, 36 rollback controls, replacement, eviction, reload, retained leases\n";
}
