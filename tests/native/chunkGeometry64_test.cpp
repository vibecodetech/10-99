// File: tests/native/chunkGeometry64_test.cpp — independent L2 bytes and L3 admission fixture.
// Depends persistence64/chunkGeometry.hpp, residency64/chunkAssetAdmission.hpp,
// renderer64/render.hpp, physics64/support.hpp; consumed scripts/testRenderer64.py.
// Uses a runner-owned temporary file; no production asset changes. Synthetic ECEF metre offsets,
// exact uint64 IDs, explicit roles and synthetic manifest reference (not authenticated survey data).
// Checks independent octet layout, file reload, malformed bytes and rollback. Failure throws.
// Knowledge artifacts/r140-chunk-audit.md and persistence.md. Experimental regression.
#include "../../native/residency64/chunkAssetAdmission.hpp"
#include "../../native/io64/sha256.hpp"
#include "../../native/renderer64/render.hpp"
#include "../../native/physics64/support.hpp"
#include <bit>
#include <fstream>
#include <iostream>
#include <sstream>
namespace {
void require(bool ok,const char* why){if(!ok)throw std::runtime_error(why);}
template<class F> void rejects(F f){bool rejected=false;try{f();}catch(const std::invalid_argument&){rejected=true;}catch(const std::runtime_error&){rejected=true;}require(rejected,"malformed asset accepted");}
// Independent byte oracle: no shared production codec functions used.
void word(std::string& out,std::uint64_t v){for(unsigned i=0;i<8;++i)out.push_back(static_cast<char>((v>>(8*i))&255));}
void vec(std::string& out,r64::Vec3 v){for(double x:{v.x,v.y,v.z})word(out,std::bit_cast<std::uint64_t>(x));}
std::string fixture(const persistence64::ChunkAsset& asset){
    std::string bytes="R64CHK1\n";word(bytes,asset.chunk_id);word(bytes,asset.faces.size());bytes+=asset.construction_manifest_sha256;
    for(const auto& face:asset.faces){const auto& t=face.triangle;word(bytes,face.feature_key.size());bytes+=face.feature_key;
        word(bytes,t.id);word(bytes,static_cast<std::uint64_t>(t.role));vec(bytes,t.a);vec(bytes,t.b);vec(bytes,t.c);vec(bytes,t.rgb);}
    return bytes;
}
void overwrite(std::string& bytes,std::size_t offset,std::uint64_t v){std::string encoded;word(encoded,v);bytes.replace(offset,8,encoded);}
}
int main(int argc,char** argv){
    using namespace r64;using namespace persistence64;using namespace residency64;
    require(argc==2,"temporary fixture path required");
    const std::string digest(64,'a');const std::uint64_t chunk=1ULL<<60,primitive=(1ULL<<61)+1;
    std::size_t negative=0;
    for(double offset:{0.0,6378137.0,384400000.0,-384400000.0}){
        const Vec3 o{offset,offset,offset};const Camera camera{o+Vec3{0,0,4},{0,0,-1},{0,1,0},.8,0,8};
        const Triangle solid{o+Vec3{-2,-2,0},o+Vec3{2,-2,0},o+Vec3{0,2,0},{.2,.3,.4},primitive,SurfaceRole::solid};
        auto overlay=solid;overlay.a.z+=2;overlay.b.z+=2;overlay.c.z+=2;overlay.id++;overlay.role=SurfaceRole::visual_only;
        const ChunkAsset asset{chunk,digest,{{"surface:1",solid},{"paint:2",overlay}}};
        const auto bytes=fixture(asset);
        const ChunkIdentity expected{chunk,digest,bytes.size(),io64::sha256Hex(bytes)};
        std::ostringstream encoded;writeChunk(encoded,asset,2);require(encoded.str()==bytes,"asset bytes differ from oracle");
        std::istringstream original(bytes);auto decoded=readChunk(original,chunk,digest,2);
        require(decoded.faces[0].feature_key=="surface:1"&&decoded.faces[1].feature_key=="paint:2","feature keys changed");
        std::ostringstream replay;writeChunk(replay,decoded,2);require(replay.str()==bytes,"chunk replay mismatch");
        // Persist the actual format to a runner-owned file, close and reopen for resident loading.
        {std::ofstream out(argv[1],std::ios::binary|std::ios::trunc);require(bool(out),"fixture open");writeChunk(out,asset,2);out.close();require(bool(out),"fixture close");}
        const auto load=[&]{std::ifstream in(argv[1],std::ios::binary);require(bool(in),"fixture reopen");return prepareChunk(in,expected,2);};
        ResidentGeometry owner(2,2);owner.apply(0,{load()},{});const auto initial=owner.snapshot();
        const auto check=[&](const Snapshot& s){const auto hit=render(s.index,camera,1,1).pixels.front();const auto support=physics64::probe(s.index,camera.origin,{0,0,1},8,.7);
            require(hit.id==primitive+1&&hit.distance==2&&support.status==physics64::SupportStatus::supported&&support.hit.id==primitive&&support.hit.distance==4,"persistent role/geometry mismatch");};
        check(*initial);
        // Every malformed read must fail before the current resident snapshot can change.
        const auto bad=[&](const std::string& data,std::uint64_t id,std::string_view manifest,std::uint64_t budget){
            // Keep R140's direct structural negative controls, then exercise the mandatory authenticated path.
            rejects([&]{std::istringstream in(data);(void)readChunk(in,id,manifest,budget);});
            rejects([&]{std::istringstream in(data);owner.apply(1,{prepareChunk(in,ChunkIdentity{id,std::string(manifest),data.size(),io64::sha256Hex(data)},budget)},{});});
            require(owner.snapshot()==initial,"invalid asset changed residency");++negative;
        };
        // Structurally valid altered geometry must not pass the independently pinned identity.
        auto changed=asset;changed.faces[0].triangle.a.z+=.25;changed.faces[0].triangle.b.z+=.25;changed.faces[0].triangle.c.z+=.25;
        const auto alteredBytes=fixture(changed);
        {std::istringstream in(alteredBytes);const auto structurallyValid=readChunk(in,chunk,digest,2);require(structurallyValid.faces.size()==2,"altered fixture structurally invalid");}
        const auto authBad=[&](const std::string& data,ChunkIdentity identity){
            rejects([&]{std::istringstream in(data);owner.apply(1,{prepareChunk(in,std::move(identity),2)},{});});
            require(owner.snapshot()==initial,"failed byte identity changed residency");++negative;
        };
        authBad(alteredBytes,expected);authBad(bytes+'x',expected);authBad(bytes.substr(0,bytes.size()-1),expected);
        auto wrong=expected;wrong.byte_count=0;authBad(bytes,wrong);wrong=expected;wrong.byte_count=1'000'000'000;authBad(bytes,wrong);
        wrong=expected;wrong.asset_sha256=std::string(64,'A');authBad(bytes,wrong);
        wrong=expected;wrong.asset_sha256=std::string(64,'0');authBad(bytes,wrong);
        wrong=expected;wrong.asset_sha256=std::string(64,'b');authBad(bytes,wrong);
        bad(bytes,chunk+1,digest,2);bad(bytes,chunk,std::string(64,'b'),2);bad(bytes,chunk,digest,1);
        bad(bytes+'x',chunk,digest,2);
        // Exhaustive prefix truncation; no partial packet is admissible.
        for(std::size_t i=0;i<bytes.size();++i)bad(bytes.substr(0,i),chunk,digest,2);
        const std::size_t first=88+8+asset.faces.front().feature_key.size();
        const std::size_t second=first+112+8+asset.faces.back().feature_key.size();
        for(const auto& [at,value]:std::initializer_list<std::pair<std::size_t,std::uint64_t>>{{8,0},{16,0},{16,1'000'001},{88,0},{88,129},{first,0},{first+8,3},{second,primitive},{first+16,0x7ff8000000000000ULL}}){
            auto altered=bytes;overwrite(altered,at,value);bad(altered,chunk,digest,2);
        }
        auto key=bytes;key[96]='\0';bad(key,chunk,digest,2);
        auto wrongMagic=bytes;wrongMagic[6]='2';bad(wrongMagic,chunk,digest,2);
        // Writer validation is pre-output, not a partial asset publication.
        for(int mode=0;mode<4;++mode){auto invalid=asset;
            if(mode==0)invalid.faces[0].triangle.role=static_cast<SurfaceRole>(0);
            if(mode==1)invalid.faces[1].triangle.id=primitive;
            if(mode==2)invalid.faces[0].feature_key.clear();
            if(mode==3)invalid.construction_manifest_sha256=std::string(64,'0');
            std::ostringstream out;rejects([&]{writeChunk(out,invalid,2);});require(out.str().empty(),"invalid asset wrote output");++negative;
        }
        owner.apply(1,{}, {chunk});require(physics64::probe(owner.snapshot()->index,camera.origin,{0,0,1},8,.7).status==physics64::SupportStatus::missing,"eviction retained phantom support");
        // The file is still present; loading the same stable ID restores support and roles.
        owner.apply(2,{load()},{});check(*owner.snapshot());check(*initial);require(owner.snapshot()->revision==3,"reload revision");
        std::ifstream preserved(argv[1],std::ios::binary);std::ostringstream disk;disk<<preserved.rdbuf();require(disk.str()==bytes,"residency modified persistent asset");
    }
    std::cout<<"CHUNK_GEOMETRY64 PASS four file roundtrips, exact bytes/feature keys, role support, eviction/reload, "<<negative<<" negative cases (R140 structural cases also tested directly)\n";
}
