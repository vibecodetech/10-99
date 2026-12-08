// File: native/spatial64/geometry.hpp — shared binary64 geometric contracts.
// Native spatial layer; Ray, Triangle, Hit. Depends ../math64/vec3.hpp;
// consumers triangleIndex.hpp/.cpp, renderer64/geometry.hpp, physics64/support.hpp,
// terrain64/surface.hpp. Coordinates Cartesian metres, normalized directions,
// uint64 identity; legacy RGB accompanies triangle for presentation only. R123 adds explicit
// solid/visual-only participation; legacy aggregate/packet faces default solid.
// SurfaceHit normal is original winding, zero for misses. No state, IO, residency,
// material inference or actor dynamics. Tests testRenderer64.py and
// testTerrain64.py/testSupport64.py; artifacts/native-physical64.md. Experimental.
#pragma once
#include "../math64/vec3.hpp"

namespace r64 {
struct Ray {Vec3 origin,direction;};
// A face has one canonical geometry. Participation is explicit, never inferred
// from color, elevation, feature name or winding. Legacy reference faces are
// solid by default; new civil admission must provide the role from its source.
enum class SurfaceRole : std::uint64_t {solid=1,visual_only=2};
struct Triangle {Vec3 a,b,c,rgb; std::uint64_t id; SurfaceRole role=SurfaceRole::solid;};
struct Hit {
    double distance=std::numeric_limits<double>::infinity();
    std::uint64_t id=0; // zero is reserved for a miss.
    Vec3 rgb{};
};
// Physical probes need a face normal; render pixels retain the compact Hit.
struct SurfaceHit {Hit hit;Vec3 normal{};};
} // namespace r64
