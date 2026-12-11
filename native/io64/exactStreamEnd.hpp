// File: native/io64/exactStreamEnd.hpp — exact terminal stream admission.
// Shared L2/L3 IO boundary; owns no bytes, geometry, stream or publication.
// Depends <istream>, <stdexcept>; consumers terrain64/grid.cpp, renderer64/packet.cpp,
// persistence64/chunkGeometry.cpp and authenticatedChunk.cpp.
// Public requireExactStreamEnd: require a fresh, clean EOF probe; reject prior
// stream state, trailing data, failbit and badbit. Byte units; no seeks or retries.
// Does not authenticate content or guarantee a provider's truthful EOF report.
// May set eofbit; the caller retains its exception mask. Clean EOF is accepted
// even if the caller requests an eofbit exception; real IO failures propagate.
// Caller discards unpublished candidate on failure.
// Tests tests/native/exactStreamEnd64_test.cpp via scripts/testRenderer64.py;
// knowledge artifacts/r166-stream-end-audit.md and r167-stream-mask-audit.md.
// Experimental native reference.
#pragma once
#include <istream>
#include <stdexcept>
namespace io64 {
inline void requireExactStreamEnd(std::istream& in,const char* error){
    // An existing EOF flag is not evidence of a fresh successful extent probe.
    if(!in.good())throw std::runtime_error(error);
    // A callback may set failbit while returning EOF; require EOF without failure.
    std::istream::int_type next;
    try {
        next=in.peek();
    } catch(const std::ios_base::failure&) {
        // peek sets eofbit before throwing if the caller enabled that exception.
        // Accept only this clean terminal state, never badbit/failbit or other errors.
        if(in.eof()&&!in.fail()&&(in.exceptions()&std::ios::eofbit)!=0)return;
        throw;
    }
    if(next!=std::char_traits<char>::eof()||!in.eof()||in.fail())
        throw std::runtime_error(error);
}
} // namespace io64
