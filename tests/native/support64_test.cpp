// File: tests/native/support64_test.cpp — independent physical probe fixtures.
// Test-only; depends physics64/support.hpp and spatial64/triangleIndex.hpp.
// Consumer scripts/testSupport64.py. Synthetic binary64 metre geometry and
// uint64 IDs; no real source/actor/renderer deployment. Checks actual common
// face identity/depth, independent plane and slope, misses, blocked underside,
// shared edge, R123 solid/visual admission and invalid input. Knowledge native-physical64.md. Experimental.
#include "../../native/physics64/support.hpp"
#include "../../native/renderer64/render.hpp"
#include <iostream>
#include <cfenv>
#include <iomanip>
#include <utility>
namespace {
void require(bool result,const char* message){if(!result)throw std::runtime_error(message);}
template<class F>void rejects(F f){bool failed=false;try{f();}catch(const std::invalid_argument&){failed=true;}require(failed,"invalid query accepted");}
using r64::Vec3;using r64::Triangle;using r64::TriangleIndex;using physics64::SupportStatus;
constexpr std::uint64_t base=1ULL<<60;
Triangle floor(Vec3 o,double z,std::uint64_t id){return {o+Vec3{-2,-2,z},o+Vec3{2,-2,z},o+Vec3{0,2,z},{.2,.4,.6},id};}
}
int main(){
    const Vec3 up{0,0,1};
    // R138: geometry admission, shared trace and frame construction must
    // enforce the same execution environment as native terrain and geodesy.
    const TriangleIndex nearest({floor({},0,base)});
    const r64::Ray ray{{0,0,2},{0,0,-1}};
    int accepted=0;
    for(int mode:{FE_DOWNWARD,FE_UPWARD,FE_TOWARDZERO}){
        require(std::fesetround(mode)==0,"unable to set rounding mode");
        const auto check=[&](auto operation){
            try{operation();++accepted;}catch(const std::invalid_argument&){}
            require(std::fegetround()==mode,"caller rounding mode changed");
        };
        check([&]{TriangleIndex({floor({},0,base)});});
        check([&]{nearest.trace(ray,0,3);});
        check([&]{nearest.traceSurface(ray,0,3);});
        check([&]{nearest.tracePhysicalSurface(ray,0,3);});
        check([&]{physics64::probe(nearest,ray.origin,up,3,.7);});
        check([&]{r64::render(nearest,{ray.origin,ray.direction,{0,1,0},1,0,3},1,1);});
        require(std::fesetround(FE_TONEAREST)==0,"unable to restore rounding mode");
    }
    std::cout<<"SPATIAL_ROUNDING accepted="<<accepted<<" expected=0 controls=18"<<std::endl;
    require(accepted==0,"unsupported spatial rounding mode accepted");
    // R123: a visible overlay may be water, paint or another nonsolid
    // presentation layer. Preserve rendering but never let it shorten the
    // physical ray or win a physical depth tie. Exercise multiple BVH leaves.
    for(double offset:{0.0,6378137.0,384400000.0,-384400000.0}){
        const Vec3 o{offset,offset,offset},origin=o+Vec3{0,0,4};
        const auto solid=floor(o,0,base+20);
        auto overlay=floor(o,2,base+1);overlay.role=r64::SurfaceRole::visual_only;
        auto coincident=floor(o,0,base);coincident.role=r64::SurfaceRole::visual_only;
        auto below=floor(o,-1,base+21);
        auto back=floor(o,1,base+2);std::swap(back.b,back.c);
        std::vector<Triangle> faces{solid,overlay,coincident,below};
        // Force a branched BVH with visual-only surfaces above/below the query.
        for(std::uint64_t i=0;i<6;++i){
            auto remote=floor(o+Vec3{10+static_cast<double>(i)*5,0,0},3,base+30+i);
            remote.role=r64::SurfaceRole::visual_only;faces.push_back(remote);
        }
        for(int order=0;order<2;++order){
            const TriangleIndex index(faces);
            const auto visible=r64::render(index,{origin,{0,0,-1},{0,1,0},1,0,6},1,1).pixels.front();
            const auto physical=physics64::probe(index,origin,up,6,.7);
            require(visible.id==overlay.id&&visible.distance==2,"visual overlay lost from renderer");
            require(index.traceSurface({origin,up*(-1)},0,6).hit.id==overlay.id,"visible surface contract changed");
            require(physical.status==SupportStatus::supported&&physical.hit.id==solid.id&&physical.hit.distance==4&&physical.point.z==offset,"visual layer created phantom support");
            require(physics64::probe(index,origin,up,3,.7).status==SupportStatus::missing,"visual overlay shortened physical range");
            require(physics64::probe(index,origin,up,4,.7).hit.id==solid.id,"physical inclusive clipping changed");
            std::reverse(faces.begin(),faces.end());
        }
        // A genuine solid underside still blocks; it is not bypassed merely
        // because a visible-only surface was skipped first.
        const auto blocked=physics64::probe(TriangleIndex({overlay,back,solid}),origin,up,6,.7);
        require(blocked.status==SupportStatus::blocked&&blocked.hit.id==back.id,"nearest solid underside bypassed");
        const TriangleIndex waterOnly({overlay,coincident});
        require(physics64::probe(waterOnly,origin,up,6,.7).status==SupportStatus::missing,"visual-only scene produced support");
        auto invalid=overlay;invalid.role=static_cast<r64::SurfaceRole>(0);
        rejects([&]{TriangleIndex({invalid});});
        rejects([&]{TriangleIndex({solid,Triangle{overlay.a,overlay.b,overlay.c,overlay.rgb,solid.id,overlay.role}});});
    }
    std::cout<<"PHYSICAL_ADMISSION PASS frames=4 bvh_orders=8 visual_depth_m=2 solid_depth_m=4 clip_underside_missing_invalid_controls=32\n";
    // Four actual coordinate magnitudes, including positive/negative lunar distance.
    for(double offset:{0.0,6378137.0,384400000.0,-384400000.0}){
        const Vec3 o{offset,offset,offset};
        auto top=floor(o,.001,base+1);auto bottom=floor(o,0,base);
        const TriangleIndex index({bottom,top});const auto origin=o+Vec3{0,0,2};
        const auto hit=physics64::probe(index,origin,up,3,.7);
        const auto visible=r64::render(index,{origin,{0,0,-1},{0,1,0},1,0,3},1,1).pixels.front();
        require(hit.status==SupportStatus::supported&&hit.hit.id==base+1&&hit.hit.id==visible.id&&hit.hit.distance==visible.distance,"support/render mismatch");
        require(std::abs(hit.hit.distance-1.999)<1e-7&&std::abs(hit.point.z-(offset+.001))<1e-7,"independent plane depth");
        require(hit.normal.z==1,"upward normal");
        require(physics64::probe(index,origin,up,1,.7).status==SupportStatus::missing,"clip should miss");
        require(physics64::probe(index,o+Vec3{10,10,2},up,3,.7).status==SupportStatus::missing,"outside footprint should miss");
        std::swap(top.b,top.c);const TriangleIndex underside({bottom,top});
        const auto blocked=physics64::probe(underside,origin,up,3,.7);
        require(blocked.status==SupportStatus::blocked&&blocked.hit.id==base+1&&blocked.normal.z==-1,"nearest underside must block");
        // z=x plane has an independently known 45-degree slope.
        const Triangle ramp{o+Vec3{-2,-2,-2},o+Vec3{2,-2,2},o+Vec3{0,2,0},{},base+2};
        const TriangleIndex slope({ramp});
        const auto steep=physics64::probe(slope,origin,up,3,.8);
        require(steep.status==SupportStatus::blocked&&std::abs(steep.normal.z-std::sqrt(.5))<1e-14,"slope classification");
        require(physics64::probe(slope,origin,up,3,.7).status==SupportStatus::supported,"walkable slope control");
        // Same shared diagonal and exact depth tie, stable lower ID.
        const Triangle a{o+Vec3{-1,-1,0},o+Vec3{1,-1,0},o+Vec3{1,1,0},{},base+4};
        const Triangle b{o+Vec3{-1,-1,0},o+Vec3{1,1,0},o+Vec3{-1,1,0},{},base+3};
        require(physics64::probe(TriangleIndex({a,b}),origin,up,3,.7).hit.id==base+3,"shared edge tie");
        std::cout<<std::setprecision(17)<<"SUPPORT offset="<<offset<<" depth_m="<<hit.hit.distance<<" id="<<hit.hit.id<<'\n';
    }
    // R119: shared physical/render depth must retain the inclusive max drop.
    for(double offset:{0.0,6378137.0,384400000.0,-384400000.0}){
        const Vec3 o{offset,offset,offset};
        const Triangle a{o,o+Vec3{10,0,0},o+Vec3{0,10,0},{},base+1};
        const Triangle b{o,o+Vec3{11,0,0},o+Vec3{0,11,0},{},base};
        const TriangleIndex index({a,b});
        const Vec3 origin=o+Vec3{.1,29*.1,.001};
        const double depth=origin.z-o.z;
        const auto hit=physics64::probe(index,origin,up,depth,1);
        require(physics64::probe(TriangleIndex({a}),origin,up,depth,1).status==SupportStatus::supported,"single support exact max drop");
        require(hit.status==SupportStatus::supported&&hit.hit.id==base&&hit.hit.distance==depth,"support exact clip boundary/tie");
        require(physics64::probe(index,origin,up,std::nextafter(depth,0.0),1).status==SupportStatus::missing,"support beyond max drop");
    }
    // R120: both source faces share a sloping edge. The lower ID must win
    // at the exact represented common depth, preserving its own face normal.
    const Triangle edgeA{{-1,-2,-.001},{3,6,-1.123},{66,-53,-3},{},base};
    const Triangle edgeB{{3,6,-1.123},{-1,-2,-.001},{-31,57,-4},{},base+1};
    // Compare individual queries first; the previous interpolation introduced
    // a third-vertex-dependent depth before any policy could classify the hit.
    const auto ea=physics64::probe(TriangleIndex({edgeA}),{},up,1,.7);
    const auto eb=physics64::probe(TriangleIndex({edgeB}),{},up,1,.7);
    require(ea.hit.id==base&&eb.hit.id==base+1&&ea.hit.distance==eb.hit.distance,"support sloped seam depth disagreement");
    require(std::abs(ea.hit.distance-.2815)<1e-15,"support analytical edge depth");
    const auto both=physics64::probe(TriangleIndex({edgeA,edgeB}),{},up,ea.hit.distance,.7);
    require(both.hit.id==base&&both.normal.x==ea.normal.x&&both.normal.y==ea.normal.y&&both.normal.z==ea.normal.z,"support seam identity or normal changed");
    require(physics64::probe(TriangleIndex({edgeA,edgeB}),{},up,std::nextafter(ea.hit.distance,0.0),.7).status==SupportStatus::missing,"support seam outside clip");
    // A zero-slope policy must accept parallel normals regardless of binary64
    // rounding of their squared length, and reject a genuinely nonparallel face.
    for(double offset:{0.0,6378137.0,384400000.0,-384400000.0}){
        const Vec3 o{offset,offset,offset};
        const Vec3 b{1,-1,0},c{3,0,-1};
        const Vec3 radial= r64::unit(r64::cross(b,c));
        const TriangleIndex aligned({{o,o+b,o+c,{},base}});
        const Vec3 origin=o+(b+c)*.25+radial*2;
        require(physics64::probe(aligned,origin,radial,3,1).status==SupportStatus::supported,"parallel normal at zero permitted slope");
        const auto tilted=r64::unit(radial+Vec3{1e-8,0,0});
        require(physics64::probe(aligned,origin,tilted,3,1).status==SupportStatus::blocked,"nonparallel normal at zero permitted slope");
    }
    // Near-perpendicular directions have distinct cosines even when their
    // angles both round to pi/2. Test an actual intersecting shallow ray.
    const TriangleIndex horizontal({{{-4,-4,0},{4,-4,0},{0,4,0},{},base}});
    for(double cosine:{1e-18,1e-17,1e-16}){
        const auto result=physics64::probe(horizontal,{1,0,cosine},{1,0,cosine},2,1e-17);
        require(result.hit.id==base,"near perpendicular must intersect");
        require(result.status==(cosine<1e-17?SupportStatus::blocked:SupportStatus::supported),"near perpendicular threshold classification");
    }
    // R122: independent binary inputs whose exact determinant is 2^-54.
    // The shared cross product must retain magnitude and winding, even
    // when separately rounded products would make this face appear degenerate.
    const double epsilon=std::scalbn(1.0,-27);
    const Vec3 first{1,1+epsilon,0},second{1-epsilon,1,0};
    require(r64::cross(first,second).z==epsilon*epsilon,"nonzero geometric determinant lost to cancellation");
    require(r64::cross(second,first).z==-epsilon*epsilon,"geometric determinant winding lost");
    require(r64::cross(first,first).z==0,"exact collinearity not preserved");
    // Admit and intersect this nonzero-area face at its exact dyadic interior
    // point, with an independent vertical ray depth and positive face normal.
    const TriangleIndex thinFace({{{},first,second,{},base}});
    const Vec3 thinOrigin=(first+second)*.25+up;
    const auto thinSupport=physics64::probe(thinFace,thinOrigin,up,2,1);
    require(thinSupport.status==SupportStatus::supported&&thinSupport.hit.id==base&&thinSupport.hit.distance==1&&thinSupport.normal.z==1,"conditioned thin face must support");
    require(thinFace.trace({thinOrigin,up*(-1)},0,2).id==base,"conditioned thin face render parity");
    // Independent sloping fixture: exact dyadic barycentric weights are
    // 1/2, 1/4, 1/4. Rounded edge products previously discarded two weights
    // and returned depth 1 instead of the analytical 2.5 metres.
    const TriangleIndex thinSlope({{up,first+up*3,second+up*5,{},base}});
    const auto sloped=thinSlope.trace({(first+second)*.25,up},0,10);
    require(sloped.id==base&&sloped.distance==2.5,"conditioned projected edge weights lost interior depth");
    // A point outside the face must not acquire support from compensation.
    require(physics64::probe(thinFace,first+second+up,up,2,1).status==SupportStatus::missing,"conditioned thin face outside control");
    // Subnormal vector components must not produce a non-unit direction.
    const double tiny=std::numeric_limits<double>::denorm_min();
    const auto small=r64::unit({tiny,tiny,0});
    require(std::abs(r64::dot(small,small)-1)<1e-14,"subnormal direction normalization");
    // A finite cross product can still have an overflowing length. Reject it
    // before a physical normal query reaches a malformed face.
    rejects([&]{TriangleIndex({{{0,0,0},{1.1e154,0,1.1e154},{0,1.1e154,1.1e154},{},base}});});
    const TriangleIndex empty({});
    rejects([&]{physics64::probe(empty,{},up,0,.7);});
    rejects([&]{physics64::probe(empty,{},{0,0,2},1,.7);});
    rejects([&]{physics64::probe(empty,{},up,1,0);});
    rejects([&]{physics64::probe(empty,{},up,1,1.1);});
    rejects([&]{physics64::probe(empty,{},up,1,std::numeric_limits<double>::quiet_NaN());});
    std::cout<<"SUPPORT64 PASS coordinate_frames=4 invalid_queries=5 invalid_geometry=1 aligned_frames=4 tilted_frames=4 subnormal_direction=1 compensated_determinant=1 thin_face_positive_negative=1\n";
}
