// File: native/renderer64/scene.hpp — renderer scene compatibility interface.
// L3 reference rendering; aliases common immutable spatial index, no ownership
// beyond TriangleIndex. Depends ../spatial64/triangleIndex.hpp; consumers
// render.cpp, packet.cpp, main.cpp, renderer64 and terrain64 tests.
// Public Scene alias preserves binary64 ray/depth and uint64 IDs. No IO or
// physics policy. Tests testRenderer64.py; artifacts/native-physical64.md.
// Experimental; renderer and physical probes now consume one spatial index.
#pragma once
#include "../spatial64/triangleIndex.hpp"
namespace r64 {using Scene=TriangleIndex;}
