// File: native/renderer64/render.hpp — binary64 camera and frame contract.
// L3 standalone renderer, owns returned RGB/depth/ID buffers. Depends scene.hpp;
// consumed by render.cpp and tests/native/renderer64_test.cpp. No GPU/display,
// physics, streaming, world acquisition or gameplay. Cartesian metres, radians,
// uint64 pixel dimensions, double RGB and ray distance; zero ID means sky.
// Deterministic immutable input, bounded allocation; invalid input or non-nearest rounding throws.
// Forward/up must define a representable noncollinear basis; FOV scale must
// be positive and finite. No fallback orientation for a degenerate camera.
// Tests scripts/testRenderer64.py; ADR artifacts/native-renderer64.md.
// Status Experimental, headless reference only.
#pragma once
#include "scene.hpp"
namespace r64 {
struct Camera {Vec3 origin,forward,up;double vertical_fov_rad,near_m,far_m;};
struct Frame {std::uint64_t width,height;std::vector<Hit> pixels;};
Frame render(const Scene&,const Camera&,std::uint64_t width,std::uint64_t height);
} // namespace r64
