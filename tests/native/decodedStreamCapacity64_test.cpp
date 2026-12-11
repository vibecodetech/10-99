// File: tests/native/decodedStreamCapacity64_test.cpp — bounded native stream admission regression.
// Owns independent synthetic octets, non-seekable stream views and process-local allocation observation.
// Native engineering validation, not production geometry, allocation policy, geography or network IO.
// Depends native/renderer64/packet.hpp, terrain64/grid.hpp, persistence64/authenticatedChunk.hpp,
// io64/sha256.hpp; linked implementations by scripts/testRenderer64.py (standalone consumer).
// Bytes, binary64 Cartesian metres/degrees, uint64 counts/IDs. Input ownership stays with fixture.
// Single-threaded; records largest ordinary operator new request during actual reader calls only.
// Negative cases reject missing records and partial blocks; positive controls preserve exact wire format,
// explicit/legacy roles, sample values and authenticated geometry. Non-seekable inputs must work.
// No total memory guarantee or live performance claim; fails explicitly on any acceptance mismatch.
// Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r162-stream-capacity-audit.md.
// R166 injects failbit at terminal underflow into all four actual readers, including both scene formats.
// R167 covers clean EOF with enabled exceptions and failure rejection under the same mask.
// Knowledge artifacts/r166-stream-end-audit.md, r167-stream-mask-audit.md.
// Status Experimental; no permanent asset changes.
#include "../../native/renderer64/packet.hpp"
#include "../../native/terrain64/grid.hpp"
#include "../../native/persistence64/authenticatedChunk.hpp"
#include "../../native/io64/sha256.hpp"
#include <algorithm>
#include <bit>
#include <cstdlib>
#include <iostream>
#include <new>
#include <sstream>
#include <streambuf>
#include <string_view>
namespace {
constexpr std::size_t blockBytes=64*1024;
bool observing=false;
std::size_t largest=0;
void require(bool ok,const char* reason){if(!ok)throw std::runtime_error(reason);}
// Build independent little-endian bytes, never call the production geometry-word codec.
void word(std::string& bytes,std::uint64_t n){
    for(unsigned i=0;i<8;++i)bytes.push_back(static_cast<char>((n>>(8*i))&255));
}
void real(std::string& bytes,double value){word(bytes,std::bit_cast<std::uint64_t>(value));}
// A read-only view with no seek implementation ensures admission does not assume file length.
class NonSeekable final:public std::streambuf{
public:
    explicit NonSeekable(std::string& bytes){setg(bytes.data(),bytes.data(),bytes.data()+bytes.size());}
};
// Supply complete bytes but signal a failed terminal read; no seek or truncation.
class FailedTerminal final:public std::streambuf{
public:
    std::istream* owner=nullptr;
    explicit FailedTerminal(std::string& bytes){setg(bytes.data(),bytes.data(),bytes.data()+bytes.size());}
protected:
    int_type underflow() override{
        owner->setstate(std::ios::failbit);
        return traits_type::eof();
    }
};
// Real decoder integration must reject despite all expected payload bytes being present.
template<class F> void rejectTerminal(std::string& bytes,F read){
    // Default and all-enabled masks must both reject the terminal failure.
    for(auto mask:{std::ios::goodbit,std::ios::eofbit|std::ios::failbit|std::ios::badbit}){
        FailedTerminal buffer(bytes);std::istream in(&buffer);buffer.owner=&in;in.exceptions(mask);
        bool rejected=false;
        try{read(in);}catch(const std::runtime_error&){rejected=true;}
        require(rejected&&in.exceptions()==mask,"failed terminal probe accepted or mask changed");
    }
    // The identical complete bytes must be accepted under the all-enabled mask.
    NonSeekable complete(bytes);std::istream valid(&complete);
    const auto mask=std::ios::eofbit|std::ios::failbit|std::ios::badbit;
    valid.exceptions(mask);read(valid);
    require(valid.eof()&&!valid.fail()&&valid.exceptions()==mask,"valid masked EOF rejected or mask changed");
}
// Canonical scene camera and records, with a legacy or explicit role tag.
std::string scene(bool roleAware,std::uint64_t count,std::size_t complete,bool partial){
    std::string bytes=roleAware?"R64SCN2\n":"R64SCN1\n";
    word(bytes,1);word(bytes,1);word(bytes,count);
    for(double x:{0.,0.,4.,0.,0.,-1.,0.,1.,0.,.8,0.,8.})real(bytes,x);
    for(std::size_t i=0;i<complete;++i){
        word(bytes,i+1);
        if(roleAware)word(bytes,i==0?1:2);
        const double z=static_cast<double>(i);
        for(double x:{-2.,-2.,z,2.,-2.,z,0.,2.,z,.2,.3,.4})real(bytes,x);
    }
    if(partial){word(bytes,complete+1);bytes.push_back('x');}
    return bytes;
}
// Exact NARE v3 framing, ordinary represented axes and declared extrema.
std::string grid(std::uint64_t w,std::uint64_t h,std::size_t complete,bool partial){
    std::string bytes;word(bytes,0x000000034e415245ULL);word(bytes,w);word(bytes,h);
    for(double x:{17.,18.,-89.,-88.,1.,1.})real(bytes,x);
    for(std::size_t i=0;i<complete;++i)real(bytes,1.);
    if(partial)bytes.push_back('x');
    return bytes;
}
// Chunk encoder is production only for positive round-trip; expected digest is
// independently pinned by test setup before the malformed stream is substituted.
std::string chunk(std::size_t faceCount=1){
    using namespace persistence64;
    ChunkAsset asset{42,std::string(64,'a'),{}};
    // A multi-block asset uses stable unique IDs and exact nondegenerate faces.
    for(std::size_t i=0;i<faceCount;++i){
        const auto z=static_cast<double>(i);
        asset.faces.push_back({"solid",{{-2,-2,z},{2,-2,z},{0,2,z},{.2,.3,.4},i+1,r64::SurfaceRole::solid}});
    }
    std::ostringstream out;writeChunk(out,asset,faceCount);return out.str();
}
// Observe only the decoder; allocate source buffers and expected inputs beforehand.
template<class F> bool rejectBounded(std::string_view name,std::string bytes,std::size_t limit,F read){
    NonSeekable buffer(bytes);std::istream in(&buffer);
    largest=0;observing=true;bool rejected=false;
    try{read(in);}catch(const std::runtime_error&){rejected=true;}catch(const std::invalid_argument&){rejected=true;}
    catch(...){observing=false;throw;}
    observing=false;
    std::cout<<name<<" input_bytes="<<bytes.size()<<" largest_ordinary_new="<<largest<<'\n';
    require(rejected,"malformed stream accepted");
    return largest<=limit;
}
}
// Allocation instrumentation never enters the production executable or shared library.
[[gnu::noinline]] void* operator new(std::size_t n){
    if(observing)largest=std::max(largest,n);
    if(void* p=std::malloc(n?n:1))return p;
    throw std::bad_alloc();
}
[[gnu::noinline]] void operator delete(void* p) noexcept{std::free(p);}
[[gnu::noinline]] void operator delete(void* p,std::size_t) noexcept{std::free(p);}
int main(){
    bool bounded=true;
    // Both wire versions must reject legal counts whose actual records are absent.
    for(bool v2:{false,true}){
        const auto label=v2?"SCENE2":"SCENE1";
        for(std::size_t prefix:{0U,2U}){
            bounded=rejectBounded(label,scene(v2,1'000'000,prefix,prefix!=0),blockBytes,
                [](std::istream& in){(void)r64::readScene(in);})&&bounded;
        }
        // Check a non-seekable valid source; v1 is all-solid, v2 preserves explicit roles.
        auto bytes=scene(v2,3,3,false);NonSeekable buffer(bytes);std::istream in(&buffer);
        const auto decoded=r64::readScene(in);
        require(decoded.triangles.size()==3&&decoded.triangles[1].id==2&&
            decoded.triangles[1].role==(v2?r64::SurfaceRole::visual_only:r64::SurfaceRole::solid),"scene roles/IDs changed");
        if(v2){std::ostringstream out;r64::writeScene(out,decoded);require(out.str()==bytes,"scene v2 exact replay changed");}
    }
    // Terrain allocation depends on decoded samples, not a legal million-node header.
    for(std::size_t prefix:{0U,3U}){
        bounded=rejectBounded("NARE3",grid(1024,1024,prefix,prefix!=0),blockBytes,
            [](std::istream& in){(void)terrain64::Grid::read(in,1'048'576);})&&bounded;
    }
    auto terrain=grid(2,2,4,false);NonSeekable terrainBuffer(terrain);std::istream terrainInput(&terrainBuffer);
    const auto decodedGrid=terrain64::Grid::read(terrainInput,4);
    require(decodedGrid.at(1,1)==1.&&decodedGrid.sample(17.5,-88.5)==1.,"terrain sample changed");
    // Large expected identity is legal but a broken backing stream may end immediately.
    // The pin is pre-existing metadata, not derived from the truncated stream.
    using namespace persistence64;
    const ChunkIdentity expected{42,std::string(64,'a'),248'000'088,std::string(64,'b')};
    for(std::size_t prefix:{0U,65539U}){
        bounded=rejectBounded("AUTH_CHUNK",std::string(prefix,'x'),2*blockBytes,
            [&](std::istream& in){(void)readAuthenticatedChunk(in,expected,1'000'000);})&&bounded;
    }
    // A genuine byte-pinned asset still authenticates and round-trips from non-seekable input.
    auto bytes=chunk();const ChunkIdentity pin{42,std::string(64,'a'),bytes.size(),io64::sha256Hex(bytes)};
    NonSeekable chunkBuffer(bytes);std::istream chunkInput(&chunkBuffer);
    const auto decodedChunk=readAuthenticatedChunk(chunkInput,pin,1);std::ostringstream replay;
    writeChunk(replay,decodedChunk,1);require(replay.str()==bytes,"authenticated exact replay changed");
    // Cover multiple complete blocks and a final short block with exact byte replay.
    auto many=chunk(600);require(many.size()>blockBytes&&many.size()%blockBytes!=0,"multi-block fixture size");
    const ChunkIdentity manyPin{42,std::string(64,'a'),many.size(),io64::sha256Hex(many)};
    NonSeekable manyBuffer(many);std::istream manyInput(&manyBuffer);
    const auto decodedMany=readAuthenticatedChunk(manyInput,manyPin,600);std::ostringstream manyReplay;
    writeChunk(manyReplay,decodedMany,600);require(manyReplay.str()==many&&decodedMany.faces.size()==600,"multi-block authenticated replay changed");
    // A rehashed expectation is never inferred from received bytes; a mismatched pin fails.
    auto altered=bytes;altered.back()^=1;
    bounded=rejectBounded("AUTH_DIGEST",std::move(altered),blockBytes,
        [&](std::istream& in){(void)readAuthenticatedChunk(in,pin,1);})&&bounded;
    // R166: complete records, valid terrain, and a correctly pinned chunk must
    // nevertheless be rejected when the underlying terminal probe reports failure.
    for(bool v2:{false,true}){
        auto sceneBytes=scene(v2,3,3,false);
        rejectTerminal(sceneBytes,[](std::istream& in){(void)r64::readScene(in);});
    }
    rejectTerminal(terrain,[](std::istream& in){(void)terrain64::Grid::read(in,4);});
    rejectTerminal(bytes,[](std::istream& in){(void)readChunk(in,42,std::string(64,'a'),1);});
    rejectTerminal(bytes,[&](std::istream& in){(void)readAuthenticatedChunk(in,pin,1);});
    std::cout<<"EXACT STREAM END INTEGRATION PASS: 10 real decoder rejection controls, 5 masked clean EOF controls\n";
    require(bounded,"speculative allocation from declared extent");
    std::cout<<"DECODED_STREAM_CAPACITY64 PASS: 9 rejection controls, nonseekable v1/v2/terrain/authenticated single/multi-block positives\n";
}
