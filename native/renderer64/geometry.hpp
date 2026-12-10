// File: native/renderer64/geometry.hpp — compatibility import for shared geometry.
// L3 renderer interface, no numerical state or ownership. Depends ../spatial64/geometry.hpp;
// consumers scene.hpp, render.hpp, packet.hpp, renderer64 tests. Re-exports
// Ray, Triangle, Hit and binary64 math; metres and uint64 IDs unchanged.
// No IO or effects. Tests testRenderer64.py; artifacts/native-physical64.md.
// Experimental reference renderer; geometry authority belongs to spatial64.
#pragma once
#include "../spatial64/geometry.hpp"
