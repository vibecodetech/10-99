// File: native/renderer64/main.cpp — headless native binary64 renderer CLI.
// L3 experimental engineering entry point. Depends packet.hpp/packet.cpp and
// render.hpp/render.cpp/scene.cpp; invoked scripts/testRenderer64.py and external
// diagnostic caller via stdin/stdout. Owns one scene/frame, no files or network.
// Binary64 metre/radian geometry and uint64 dimensions/IDs. Reads exact versioned
// packet, constructs immutable scene, renders, writes f64 output. Explicit error
// with nonzero exit and stderr; no fallback renderer. POSIX headless only tested.
// Tests tests/native/test_renderer64_packet.py; ADR artifacts/native-renderer64.md.
// Status Experimental, not wired into the game or release.
#include "packet.hpp"
#include <iostream>
#include <utility>
int main(){
    try{
        // Input is fully parsed and validated before any frame is emitted.
        auto p=r64::readScene(std::cin);
        const r64::Scene scene(std::move(p.triangles));
        r64::writeFrame(std::cout,r64::render(scene,p.camera,p.width,p.height));
        return 0;
    }catch(const std::exception& e){
        std::cerr<<"renderer64: "<<e.what()<<'\n';
        return 1;
    }
}
