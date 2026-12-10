// File: native/renderer64/render.cpp — camera-ray generation and frame assembly.
// L3 experimental reference renderer. Depends render.hpp, cameraBasis.hpp, ../math64/roundingMode.hpp and stdlib;
// consumed by main.cpp and tests/native/renderer64_test.cpp. Owns no retained state; returns
// per-pixel binary64 radiance and ray distance, uint64 ID. No display encoding,
// atmospheric integration, textures, shadows, input or actual gameplay.
// Metres, radians, exact integer pixels. Bounded dimensions; rejects invalid
// camera before allocating. Deterministic single-thread sampling at pixel centres.
// Tests scripts/testRenderer64.py; ADR artifacts/native-renderer64.md.
#include "render.hpp"
#include "../math64/roundingMode.hpp"
#include "cameraBasis.hpp"
#include <numbers>
namespace r64 {
Frame render(const Scene& scene,const Camera& c,std::uint64_t w,std::uint64_t h){
    // Enforce the spatial execution contract before camera arithmetic or allocation.
    math64::requireNearestRounding();
    // Explicit reference allocation limit; not a world extent limit.
    if(w==0||h==0||w>4096||h>4096||w*h>4'194'304||
       !finite(c.origin)||!finite(c.forward)||!finite(c.up)||
       !std::isfinite(c.vertical_fov_rad)||c.vertical_fov_rad<=0||c.vertical_fov_rad>=std::numbers::pi||
       !std::isfinite(c.near_m)||!std::isfinite(c.far_m)||c.near_m<0||c.far_m<=c.near_m)
        throw std::invalid_argument("invalid frame or camera");
    // Reject a degenerate basis before allocating a frame or tracing any rays.
    const auto [f,right,up]=cameraBasis(c.forward,c.up);
    const double scale=std::tan(c.vertical_fov_rad*0.5),aspect=static_cast<double>(w)/static_cast<double>(h);
    // An underflowed half-angle is not a representable perspective projection.
    if(!std::isfinite(scale)||scale<=0)throw std::invalid_argument("unrepresentable camera projection");
    Frame frame{w,h,std::vector<Hit>(w*h)};
    // Independent camera rays require no graphics API or reduced-precision depth.
    for(std::uint64_t y=0;y<h;++y){
        for(std::uint64_t x=0;x<w;++x){
            const double sx=(2.0*(static_cast<double>(x)+0.5)/static_cast<double>(w)-1.0)*aspect*scale;
            const double sy=(1.0-2.0*(static_cast<double>(y)+0.5)/static_cast<double>(h))*scale;
            frame.pixels[y*w+x]=scene.trace({c.origin,unit(f+right*sx+up*sy)},c.near_m,c.far_m);
        }
    }
    return frame;
}
} // namespace r64
