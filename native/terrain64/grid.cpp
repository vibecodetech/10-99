// File: native/terrain64/grid.cpp — NARE v3 decoding and source-node sampling.
// L2 immutable native terrain owner implementation; depends grid.hpp, gridAxis.hpp,
// ../math64/roundingMode.hpp, ../io64/decodedCapacity.hpp, stdlib.
// Consumers surface.cpp and native terrain tests; binary64 degrees and metres,
// uint64 counts; explicit little-endian decoding, no host endian assumption.
// Reject legacy versions, corrupt metadata/extrema, nonfinite samples, trailing
// bytes and extent above caller admission budget. Stream read may allocate
// up to that budget; no partial publication. No L1 write/datum/mesh/LOD work.
// R136: exact represented-node sampling and monotonic axis admission.
// R137 rejects non-nearest FP mode before coordinate admission or evaluation.
// R162 samples grow only after complete finite words, without speculative header-sized reserve.
// Bilinear source sampling is NOT the piecewise triangular rendered surface.
// Tests scripts/testTerrain64.py and decodedStreamCapacity64_test.cpp via testRenderer64.py;
// artifacts/native-terrain64.md, r162-stream-capacity-audit.md. Experimental.
// R166: exactStreamEnd.hpp owns fresh clean EOF admission; no failbit acceptance.
// Regression: tests/native/exactStreamEnd64_test.cpp, artifacts/r166-stream-end-audit.md.
#include "grid.hpp"
#include "gridAxis.hpp"
#include "../math64/roundingMode.hpp"
#include "../io64/decodedCapacity.hpp"
#include "../io64/exactStreamEnd.hpp"
#include <algorithm>
#include <array>
#include <bit>
#include <climits>
#include <cmath>
#include <limits>
#include <stdexcept>
#include <utility>
namespace terrain64 {
namespace {
static_assert(CHAR_BIT==8&&sizeof(double)==8&&std::numeric_limits<double>::is_iec559&&std::numeric_limits<double>::digits==53);
// An exact octet encoding is not a lower-precision physical value.
std::uint64_t word(std::istream& in){
    std::array<unsigned char,8> bytes{};
    if(!in.read(reinterpret_cast<char*>(bytes.data()),8))throw std::runtime_error("truncated NARE v3 word");
    std::uint64_t value=0;
    for(std::uint64_t i=0;i<8;++i)value|=static_cast<std::uint64_t>(bytes[i])<<(8*i);
    return value;
}
double real(std::istream& in){
    const double value=std::bit_cast<double>(word(in));
    if(!std::isfinite(value))throw std::runtime_error("nonfinite NARE v3 value");
    return value;
}
}
Grid::Grid(std::uint64_t w,std::uint64_t h,Bounds b,std::vector<double> samples)
    :width_(w),height_(h),bounds_(b),samples_(std::move(samples)){}
Grid Grid::read(std::istream& in,std::uint64_t max_samples){
    // The axis lattice must be admitted under the same arithmetic as lookup.
    math64::requireNearestRounding();
    // Exact legacy-compatible tag and version, with no widening fallback.
    if(word(in)!=0x000000034e415245ULL)throw std::runtime_error("NARE v3 required");
    const auto w=word(in),h=word(in);
    std::vector<double> values;
    // Check multiplication via division before reserve; explicit caller budget.
    if(w<2||h<2||w>max_samples/h||w>values.max_size()/h)
        throw std::runtime_error("NARE v3 dimensions exceed sample admission");
    const Bounds b{real(in),real(in),real(in),real(in)};
    const double minimum=real(in),maximum=real(in);
    if(b.south< -90||b.north>90||b.west< -180||b.east>180||b.south>=b.north||b.west>=b.east||minimum>maximum)
        throw std::runtime_error("invalid NARE v3 bounds or extrema");
    // The same represented axes serve lookup and geometry; reject collapsed
    // coordinates before reading or allocating the elevation payload.
    detail::GridAxis{b.north,b.south,h,true}.validate();
    detail::GridAxis{b.west,b.east,w,false}.validate();
    double lo=std::numeric_limits<double>::infinity(),hi=-lo;
    // Decode the entire admitted asset before handing ownership to the caller.
    for(std::uint64_t i=0;i<w*h;++i){
        // Complete finite sample required before allocating its decoded storage.
        const auto v=real(in);
        io64::reserveDecodedCapacity(values,1,static_cast<std::size_t>(w*h));
        values.push_back(v);lo=std::min(lo,v);hi=std::max(hi,v);
    }
    if(lo!=minimum||hi!=maximum)throw std::runtime_error("NARE v3 extrema mismatch");
    io64::requireExactStreamEnd(in,"NARE v3 extent mismatch");
    return Grid(w,h,b,std::move(values));
}
double Grid::at(std::uint64_t row,std::uint64_t col) const{
    if(row>=height_||col>=width_)throw std::out_of_range("NARE v3 node index");
    return samples_[row*width_+col];
}
Coordinate Grid::coordinates(std::uint64_t row,std::uint64_t col) const{
    // Do not regenerate a different lattice after the grid has been admitted.
    math64::requireNearestRounding();
    if(row>=height_||col>=width_)throw std::out_of_range("NARE v3 node index");
    // Shared canonical axes keep lookup and geometry on identical coordinates.
    return {detail::GridAxis{bounds_.north,bounds_.south,height_,true}.coordinate(row),
            detail::GridAxis{bounds_.west,bounds_.east,width_,false}.coordinate(col)};
}
std::optional<double> Grid::sample(double lat,double lon) const{
    // The bracket and interpolant require the admitted arithmetic contract.
    math64::requireNearestRounding();
    if(!std::isfinite(lat)||!std::isfinite(lon))throw std::invalid_argument("invalid terrain sample coordinate");
    if(lat<bounds_.south||lat>bounds_.north||lon<bounds_.west||lon>bounds_.east)return std::nullopt;
    // Binary search represented coordinates instead of inverting rounded
    // affine arithmetic. Exact source nodes recover the stored value exactly.
    const auto x=detail::GridAxis{bounds_.west,bounds_.east,width_,false}.bracket(lon);
    const auto y=detail::GridAxis{bounds_.north,bounds_.south,height_,true}.bracket(lat);
    // std::lerp preserves endpoints and avoids overflow of opposite finite extremes.
    if(x.first==x.second&&y.first==y.second)return at(y.first,x.first);
    return std::lerp(std::lerp(at(y.first,x.first),at(y.first,x.second),x.fraction),
                     std::lerp(at(y.second,x.first),at(y.second,x.second),x.fraction),y.fraction);
}
}
