// File: tests/native/renderer64_test.cpp — independent native renderer fixtures.
// Engineering tests; owns synthetic geometry and timing observations only.
// Depends native/renderer64/render.hpp and stdlib; invoked scripts/testRenderer64.py.
// No real-world geography or production renderer acceptance. Units metres,
// radians, milliseconds. Tests deterministic visibility, near/far, translated
// world frames, metre/sub-centimetre depth and invalid input. Fails explicitly.
// ADR artifacts/native-renderer64.md. Experimental executable regression.
#include "../../native/renderer64/render.hpp"
#include "../../native/renderer64/cameraBasis.hpp"
#include <algorithm>
#include <array>
#include <chrono>
#include <iostream>
#include <iomanip>
#include <functional>
#include <utility>
using namespace r64;
namespace {
void require(bool pass,const char* message){if(!pass)throw std::runtime_error(message);}
void close(double got,double expected,double tolerance){require(std::abs(got-expected)<=tolerance,"distance mismatch");}
Triangle panel(Vec3 origin,double z,std::uint64_t id){return {origin+Vec3{-2,-2,z},origin+Vec3{2,-2,z},origin+Vec3{0,2,z},{0.2,0.5,0.8},id};}
void rejects(const std::function<void()>& f){try{f();}catch(const std::invalid_argument&){return;}throw std::runtime_error("invalid input accepted");}
}
int main(){
    std::cout<<std::setprecision(17);
    // Independent plane intersection is exactly z-depth for the centre ray.
    for(const double offset:{0.0,6378137.0,384400000.0,-384400000.0}){
        const Vec3 o{offset,offset,offset};
        const Scene scene({panel(o,10.01,2),panel(o,10.0,1)});
        auto frame=render(scene,{o,{0,0,1},{0,1,0},0.8,0.1,400000000.0},3,3);
        require(frame.pixels[4].id==1,"wrong near owner");close(frame.pixels[4].distance,10.0,1e-7);
        const Scene far({panel(o,10.01,2)});
        const Scene millimetre({panel(o,10.001,3)});
        close(millimetre.trace({o,{0,0,1}},0.1,100).distance-10.0,0.001,1e-7);
        const auto second=far.trace({o,{0,0,1}},0.1,100.0);
        close(second.distance-frame.pixels[4].distance,0.01,1e-7);
        std::cout<<"LOCAL offset="<<offset<<" separation="<<second.distance-frame.pixels[4].distance<<'\n';
        require(scene.trace({o,{0,0,1}},10.005,100).id==2,"near clip");
        require(scene.trace({o,{0,0,1}},0.1,9.0).id==0,"far clip");
        require(scene.trace({o,{1,0,0}},0.1,100).id==0,"parallel miss");
    }
    // R119: inclusive ray-normal plane clipping must not depend on triangle area.
    // Adjacent representable clip bounds must still reject the surface.
    for(double offset:{0.0,6378137.0,384400000.0,-384400000.0}){
        const Vec3 o{offset,offset,offset};
        const Triangle a{o,o+Vec3{10,0,0},o+Vec3{0,10,0},{},19};
        const Triangle b{o,o+Vec3{11,0,0},o+Vec3{0,11,0},{},18};
        const Scene coincident({a,b});
        for(double requested:{.001,.01,.1,.3,1.999}){
            const double z=offset+requested,depth=z-offset;
            const Ray ray{{offset+.1,offset+29*.1,z},{0,0,-1}};
            const auto exact=coincident.trace(ray,0,depth);
            require(exact.id==18&&exact.distance==depth,"constant-depth far boundary/tie");
            require(coincident.trace(ray,depth,depth+1).id==18,"constant-depth near boundary");
            require(coincident.trace(ray,0,std::nextafter(depth,0.0)).id==0,"outside far boundary accepted");
            require(coincident.trace(ray,std::nextafter(depth,depth+1),depth+1).id==0,"outside near boundary accepted");
            const auto frame=render(coincident,{ray.origin,ray.direction,{0,1,0},.8,0,depth},1,1);
            require(frame.pixels.front().id==18&&frame.pixels.front().distance==depth,"renderer clip boundary");
        }
    }
    std::cout<<"CLIP_DEPTH PASS: 20 translated exact plane cases and 40 outside controls\n";
    // R120: identical oblique faces in every vertex permutation must have the
    // same depth, with the lower ID winning regardless of winding or input order.
    const std::array<Vec3,3> points{{{0,0,.001},{19,0,9.125},{0,99,1.125}}};
    const Ray oblique{{.1,.3,0},{0,0,1}};
    std::array<std::size_t,3> order{0,1,2};
    const Triangle reference{points[0],points[1],points[2],{},99};
    const double expected=Scene({reference}).trace(oblique,0,1).distance;
    std::uint64_t permutations=0;
    do {
        const Triangle alternate{points[order[0]],points[order[1]],points[order[2]],{},98};
        const auto hit=Scene({alternate}).trace(oblique,0,1);
        require(hit.distance==expected,"oblique depth depends on vertex permutation");
        require(Scene({reference,alternate}).trace(oblique,0,1).id==98,"oblique exact tie lost");
        require(Scene({alternate,reference}).trace(oblique,0,1).id==98,"oblique reverse input tie lost");
        ++permutations;
    } while(std::next_permutation(order.begin(),order.end()));
    // Shared sloping edge, with unlike opposite vertices/triangle areas. An
    // exactly-on-edge ray must not get a depth determined by either third vertex.
    const Triangle edgeA{{-1,-2,.001},{3,6,1.123},{66,-53,3},{},97};
    const Triangle edgeB{{3,6,1.123},{-1,-2,.001},{-31,57,4},{},96};
    const Ray edgeRay{{0,0,0},{0,0,1}};
    const auto da=Scene({edgeA}).trace(edgeRay,0,1),db=Scene({edgeB}).trace(edgeRay,0,1);
    require(da.id==97&&db.id==96&&da.distance==db.distance,"sloped shared edge depth depends on third vertex");
    close(da.distance,.2815,1e-15);
    require(Scene({edgeA,edgeB}).trace(edgeRay,0,da.distance).id==96,"sloped seam at inclusive far clip");
    require(Scene({edgeA,edgeB}).trace(edgeRay,0,std::nextafter(da.distance,0.0)).id==0,"sloped seam outside clip");
    std::cout<<"OBLIQUE_DEPTH PASS permutations="<<permutations<<" shared_edge=1\n";
    // R114: oblique coplanar seam at large coordinates; both old edge tests
    // rejected the same shared boundary. Do not widen geometry to hide cracks.
    for(double offset:{384400000.0,6378137.0,0.0,-384400000.0}){
        const Vec3 a{offset,offset,offset},b=a+Vec3{5,-88,61},c=a+Vec3{7,-95,15};
        const Vec3 q=b+c-a,mid=(b+c)*0.5,v{47,-24,96};
        const Ray r{mid-v,unit(v)};
        Triangle first{a,b,c,{1,0,0},101},second{q,c,b,{0,1,0},102};
        for(bool reverse:{false,true}){
            if(reverse){std::swap(first.b,first.c);std::swap(second.b,second.c);}
            const Scene seam({first,second});
            auto hit=seam.trace(r,0,1000);
            require(hit.id==101||hit.id==102,"shared edge fell through both triangles");
            close(hit.distance,std::hypot(v.x,v.y,v.z),1e-7);
            // Interior witnesses on either side must retain their own identity.
            require(seam.trace({r.origin+(a-mid)*0.01,r.direction},0,1000).id==101,"first side missing");
            require(seam.trace({r.origin+(q-mid)*0.01,r.direction},0,1000).id==102,"second side missing");
        }
    }
    std::cout<<"SHARED_EDGE PASS: 8 seams and 16 interior controls\n";
    // Distinguish depths one centimetre apart even at lunar distance from camera.
    const Vec3 zero{};
    const Scene deep({panel(zero,384400000.01,22),panel(zero,384400000.0,21)});
    const auto distant=deep.trace({zero,{0,0,1}},1,400000000);
    require(distant.id==21,"deep depth occlusion");close(distant.distance,384400000.0,1e-7);
    const auto farther=deep.trace({zero,{0,0,1}},384400000.005,400000000);
    require(farther.id==22,"deep near clip");close(farther.distance-distant.distance,0.01,1e-7);
    std::cout<<"DEEP separation="<<farther.distance-distant.distance<<'\n';
    const auto angled=unit(Vec3{0.01,0.02,1});
    close(Scene({panel(zero,10,77)}).trace({zero,angled},0,100).distance,10/angled.z,1e-10);
    // Exercise multi-leaf traversal against independently known plane depths.
    std::vector<Triangle> grid;
    for(std::uint64_t y=0;y<16;++y)for(std::uint64_t x=0;x<16;++x){
        Vec3 p{static_cast<double>(x)*5-37.5,static_cast<double>(y)*5-37.5,0};
        grid.push_back(panel(p,60,1+y*16+x));
    }
    Scene dense(grid);
    // A reordered source list must give identical visible IDs and depths.
    std::reverse(grid.begin(),grid.end());
    Scene reversed(grid);
    for(std::uint64_t y=0;y<16;++y)for(std::uint64_t x=0;x<16;++x){
        Vec3 p{static_cast<double>(x)*5-37.5,static_cast<double>(y)*5-37.5,0};
        auto h=dense.trace({p,{0,0,1}},0.1,100);
        require(h.id==1+y*16+x,"BVH cell identity");close(h.distance,60,1e-10);
    }
    const Scene tie({panel(zero,10,90),panel(zero,10,8)});
    require(tie.trace({zero,{0,0,1}},0,100).id==8,"tie identity");
    const Scene empty({});require(empty.trace({zero,{0,0,1}},0,100).id==0,"empty scene");
    rejects([&]{Scene invalid({panel(zero,10,1),panel(zero,10,1)});});
    rejects([&]{auto t=panel(zero,10,1);t.c=t.a;Scene invalid({t});});
    rejects([&]{auto t=panel(zero,10,1);t.a.x=std::numeric_limits<double>::quiet_NaN();Scene invalid({t});});
    rejects([&]{dense.trace({zero,{0,0,2}},0,100);});
    rejects([&]{render(dense,{zero,{0,0,1},{0,0,1},1,0,100},3,3);});
    // R121: proportional non-axis directions must not become a false camera basis
    // when independent normalization produces different rounding in the cross.
    for(double k:{11.0,17.0,100.0,-11.0,-17.0,-100.0}){
        const Vec3 forward{1,2,3};
        rejects([&]{render(dense,{zero,forward,forward*k,1,0,100},3,3);});
    }
    // Valid directions remain invariant to binary scale, even near the ends
    // of the normal exponent range. Verify orthogonality and handedness.
    const auto basis=cameraBasis({1,2,3},{0,1,0});
    for(int exponent:{-900,0,900}){
        const auto scaled=cameraBasis(Vec3{1,2,3}*std::scalbn(1.0,exponent),Vec3{0,1,0}*std::scalbn(1.0,-exponent));
        require(dot(scaled.forward,basis.forward)>1-1e-14&&dot(scaled.right,basis.right)>1-1e-14&&dot(scaled.up,basis.up)>1-1e-14,"camera scale invariance");
        require(std::abs(dot(scaled.forward,scaled.right))<1e-14&&std::abs(dot(scaled.forward,scaled.up))<1e-14&&std::abs(dot(scaled.right,scaled.up))<1e-14,"camera basis orthogonality");
    }
    // R122: represented nonparallel directions have determinant 2^-54,
    // although the separately rounded products compare equal.
    const double epsilon=std::scalbn(1.0,-27);
    const Vec3 cancellationForward{1,1+epsilon,0}, cancellationUp{1-epsilon,1,0};
    const auto cancellationBasis=cameraBasis(cancellationForward,cancellationUp);
    require(cancellationBasis.right.z==1,"nonzero camera determinant lost to cancellation");
    require(std::abs(dot(cancellationBasis.forward,cancellationBasis.up))<1e-14,"conditioned camera basis not orthogonal");
    // Reversing source directions reverses the right axis, not invented roll.
    require(cameraBasis(cancellationUp,cancellationForward).right.z==-1,"camera determinant orientation");
    // A valid noncollinear oblique camera must still render the intended plane.
    const auto obliqueFrame=render(Scene({panel({0,0,0},10,55)}),{zero,{0,0,11},{0,17,0},1,0,100},1,1);
    require(obliqueFrame.pixels.front().id==55&&obliqueFrame.pixels.front().distance==10,"scaled camera centre ray");
    std::cout<<"CAMERA_BASIS PASS: six collinear rejections, three scales, compensated near-parallel orientation, valid camera\n";
    // A strictly positive FOV whose half-angle underflows is not a projection.
    rejects([&]{render(dense,{zero,{0,0,1},{0,1,0},std::numeric_limits<double>::denorm_min(),0,100},3,3);});

    rejects([&]{render(dense,{zero,{0,0,1},{0,1,0},1,0,100},0,3);});
    // Compare complete frames bit-for-value on a stable synthetic scene. Timing
    // is an observation, not an acceptance threshold or real-game benchmark.
    const Camera camera{zero,{0,0,1},{0,1,0},1.2,0.1,100};
    for(auto w:{std::uint64_t{640},std::uint64_t{1280}}){
        auto h=w*9/16;
        const auto start=std::chrono::steady_clock::now();
        auto a=render(dense,camera,w,h);
        const double ms=std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-start).count();
        auto b=render(reversed,camera,w,h);
        std::uint64_t visible=0;
        for(std::uint64_t i=0;i<a.pixels.size();++i){
            const auto& p=a.pixels[i];const auto& q=b.pixels[i];
            require(p.id==q.id&&p.distance==q.distance&&p.rgb.x==q.rgb.x&&p.rgb.y==q.rgb.y&&p.rgb.z==q.rgb.z,"nondeterministic frame");
            if(p.id!=0)++visible;
        }
        require(visible>0&&visible<w*h,"missing or full-frame geometry");
        std::cout<<"FRAME "<<w<<'x'<<h<<" triangles=256 hits="<<visible<<" bytes="<<a.pixels.size()*sizeof(Hit)<<" ms="<<ms<<'\n';
    }
    std::cout<<"RENDERER64 PASS\n";
}
