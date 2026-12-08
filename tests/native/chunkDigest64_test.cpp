// File: tests/native/chunkDigest64_test.cpp — independent SHA-256 oracle comparisons.
// Depends native/io64/sha256.hpp and runner scripts/testRenderer64.py (Python hashlib fixture).
// Owns temporary test strings only; no production assets or trust registry. Octets/hex digests.
// Deterministic pattern includes NUL/high-bit bytes and SHA padding boundaries; fail on mismatch.
// Evidence artifacts/r141-asset-admission-audit.md. Experimental native integrity regression.
#include "../../native/io64/sha256.hpp"
#include <fstream>
#include <iostream>
#include <stdexcept>
int main(int argc,char** argv){
    if(argc!=2)throw std::invalid_argument("digest oracle path required");
    std::ifstream oracle(argv[1]);if(!oracle)throw std::runtime_error("digest oracle open");
    std::size_t n=0,count=0;std::string expected;
    // Each independent oracle record supplies the expected digest of a deterministic byte pattern.
    while(oracle>>n>>expected){
        if(n>1'000'000)throw std::runtime_error("oracle exceeds fixture bound");
        std::string bytes(n,'\0');
        for(std::size_t i=0;i<n;++i)bytes[i]=static_cast<char>((i*131+i/7+19)%256);
        if(io64::sha256Hex(bytes)!=expected)throw std::runtime_error("SHA-256 oracle mismatch");
        ++count;
    }
    // Truncated/malformed oracle must not silently reduce coverage.
    if(!oracle.eof()||count!=262)throw std::runtime_error("incomplete SHA-256 oracle");
    if(io64::sha256Hex("abc")!="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")throw std::runtime_error("abc SHA-256 mismatch");
    std::cout<<"SHA256 PASS "<<count+1<<" independent digest controls\n";
}
