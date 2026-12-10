// File: tests/native/chunkAllocation64_test.cpp — native L2 decoded-face allocation regression.
// Owns synthetic stream fixtures and allocation observation only; no world data or network.
// Depends native/persistence64/chunkGeometry.hpp and linked native/spatial64/triangleIndex.cpp.
// Consumer scripts/testRenderer64.py, standalone native test executable.
// Units bytes, ECEF metres, uint64 IDs. Independent little-endian header oracle.
// Single-threaded fixture; records ordinary operator new requests during readChunk only.
// Rejects premature EOF and excessive speculative face allocation; checks valid exact replay.
// Knowledge 10-99/knowledge/project_engineering_reference/artifacts/r161-chunk-allocation-audit.md.
// Status Experimental regression; not a production memory benchmark.
#include "../../native/persistence64/chunkGeometry.hpp"
#include <algorithm>
#include <cstdlib>
#include <iostream>
#include <new>
#include <sstream>
namespace {
bool observing=false;
std::size_t largest=0;
void require(bool ok,const char* message){if(!ok)throw std::runtime_error(message);}
// Header bytes constructed without the production serialization helper.
void word(std::string& bytes,std::uint64_t n){for(unsigned i=0;i<8;++i)bytes.push_back(static_cast<char>((n>>(8*i))&255));}
}
// Observe request sizes without touching the contents of reserved storage.
[[gnu::noinline]] void* operator new(std::size_t size){
    if(observing)largest=std::max(largest,size);
    if(void* p=std::malloc(size?size:1))return p;
    throw std::bad_alloc();
}
[[gnu::noinline]] void operator delete(void* p) noexcept{std::free(p);}
[[gnu::noinline]] void operator delete(void* p,std::size_t) noexcept{std::free(p);}
int main(){
    using namespace persistence64;
    const std::string digest(64,'a');
    // A valid two-face asset controls format stability and role preservation.
    const ChunkAsset asset{42,digest,{{"solid",{{-2,-2,0},{2,-2,0},{0,2,0},{.2,.3,.4},1,r64::SurfaceRole::solid}},
        {"overlay",{{-2,-2,2},{2,-2,2},{0,2,2},{.2,.3,.4},2,r64::SurfaceRole::visual_only}}}};
    std::ostringstream out;writeChunk(out,asset,2);const auto bytes=out.str();
    std::istringstream good(bytes);const auto decoded=readChunk(good,42,digest,2);
    std::ostringstream replay;writeChunk(replay,decoded,2);
    require(replay.str()==bytes&&decoded.faces.size()==2&&decoded.faces[1].triangle.role==r64::SurfaceRole::visual_only,"valid replay changed");
    // Declared count is legal under the format/caller cap, but physical records are absent or incomplete.
    // Exercise both an 88-byte header-only stream and a stream with two complete faces.
    bool bounded=true;
    for(const auto prefix:{std::size_t{88},bytes.size()}){
        auto truncated=bytes.substr(0,prefix);std::string count;word(count,1'000'000);truncated.replace(16,8,count);
        std::istringstream in(truncated);largest=0;observing=true;bool rejected=false;
        try{(void)readChunk(in,42,digest,1'000'000);}catch(const std::runtime_error&){rejected=true;}catch(...){observing=false;throw;}
        observing=false;
        require(rejected,"truncated chunk accepted");
        std::cout<<"TRUNCATED bytes="<<prefix<<" largest ordinary new="<<largest<<'\n';
        bounded=bounded&&largest<64*1024;
    }
    require(bounded,"speculative allocation from declared face count");
    std::cout<<"CHUNK_ALLOCATION64 PASS: two bounded rejection controls and exact replay\n";
}
