// File: native/io64/decodedCapacity.hpp — payload-backed bounded vector growth.
// Shared native IO policy; owns no decoded data, stream, source trust, geometry or publication.
// Depends C++20 vector/algorithm/cstddef/stdexcept; consumers persistence64/chunkGeometry.cpp,
// persistence64/authenticatedChunk.cpp, renderer64/packet.cpp, terrain64/grid.cpp.
// Public reserveDecodedCapacity; size/capacity/limit in elements (bytes for vector<char>).
// Call only after the next complete record/block has been read into bounded local storage.
// Bounds requested capacity by admitted count and vector max_size, avoids integer overflow,
// uses geometric growth to retain amortized linear decode. No mutation except reserve.
// Does not certify allocator overhead, total resident memory, input latency or source validity.
// Failure throws before append; allocation failures propagate; callers own unpublished data.
// Tests tests/native/chunkAllocation64_test.cpp and decodedStreamCapacity64_test.cpp via
// scripts/testRenderer64.py. Knowledge artifacts/r162-stream-capacity-audit.md. Experimental.
#pragma once
#include <algorithm>
#include <cstddef>
#include <stdexcept>
#include <vector>
namespace io64 {
// Reuse a single admission rule for native geometry, elevation and byte buffers.
// The caller must have already consumed the additional elements successfully.
template<class T> void reserveDecodedCapacity(std::vector<T>& values,std::size_t additional,std::size_t limit){
    // Check the subtraction before adding: the declared count is only a ceiling.
    if(limit>values.max_size()||values.size()>limit||additional>limit-values.size())
        throw std::length_error("decoded payload exceeds admitted extent");
    const auto needed=values.size()+additional;
    if(needed<=values.capacity())return;
    // A growth request cannot overflow or exceed the admitted logical capacity.
    const auto capacity=values.capacity();
    const auto growth=capacity==0?std::size_t{1}:capacity+std::min(capacity,limit-capacity);
    values.reserve(std::max(needed,growth));
}
} // namespace io64
