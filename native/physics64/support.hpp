// File: native/physics64/support.hpp — bounded binary64 static surface probe.
// Native physics query; depends ../spatial64/triangleIndex.hpp, consumer
// support.cpp and testSupport64.py/testTerrain64.py. No owned world state,
// rendering, actor dynamics, collider publication, material inference or gravity policy.
// Caller supplies immutable classified faces (R123 solid domain), unit up, metres and minimum
// up-normal cosine threshold (compared using a cross/dot inequality). Nearest solid face only: misses or steep/back-facing hits are explicit,
// not permission to pass through obstacles. uint64 identity. Throws malformed
// query; shared trace enforces round-to-nearest (R138). Tests native/support64_test.cpp; artifacts/native-physical64.md.
// Experimental point support, not a capsule sweep or complete collision engine.
#pragma once
#include "../spatial64/triangleIndex.hpp"
namespace physics64 {
enum class SupportStatus : std::uint64_t {missing,blocked,supported};
struct Support {SupportStatus status; r64::Hit hit; r64::Vec3 point,normal;};
Support probe(const r64::TriangleIndex& index,r64::Vec3 origin,r64::Vec3 up,double max_drop_m,double min_up_dot);
}
