// File: native/renderer64/packet.hpp — lossless native reference scene/frame IO.
// L3 engineering interchange; no world authority, archive rewrite, network,
// display or gameplay. Depends render.hpp and stdlib; consumed packet.cpp,
// main.cpp and tests/native/test_renderer64_packet.py via the native executable.
// Public readScene (v1 legacy or explicit-role v2), writeScene (v2), writeFrame; explicit LE binary64 scalars, uint64 IDs/counts,
// metres/radians. Exact magic, bounded sizes, rejects truncation/trailing data.
// Bounded packet serialization; invalid role or frame shape rejected before writing. Geometry
// admission remains TriangleIndex/render; output stream failures throw, caller
// owns atomic file publication. No compression.
// Tests scripts/testRenderer64.py; ADR artifacts/native-renderer64.md.
// Status Experimental diagnostic interchange, not the native L2 world schema.
#pragma once
#include "render.hpp"
#include <istream>
#include <ostream>
namespace r64 {
struct ScenePacket {Camera camera;std::uint64_t width,height;std::vector<Triangle> triangles;};
ScenePacket readScene(std::istream&);
void writeScene(std::ostream&,const ScenePacket&);
void writeFrame(std::ostream&,const Frame&);
}
