// File: native/terrain64/grid.cpp — NARE v3 decoding and source-node sampling.
// L2 immutable native terrain owner implementation; depends grid.hpp, stdlib.
// Consumers surface.cpp and native terrain tests; binary64 degrees and metres,
// uint64 counts; explicit little-endian decoding, no host endian assumption.
// Reject legacy versions, corrupt metadata/extrema, nonfinite samples, trailing
// bytes and extent above caller admission budget. Stream read may allocate
// up to that budget; no partial publication. No L1 write/datum/mesh/LOD work.
// Bilinear source sampling is NOT the piecewise triangular rendered surface.
// Tests scripts/testTerrain64.py; artifacts/native-terrain64.md. Experimental.
#include "grid.hpp"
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
    double lo=std::numeric_limits<double>::infinity(),hi=-lo;
    values.reserve(w*h);
    // Decode the entire admitted asset before handing ownership to the caller.
    for(std::uint64_t i=0;i<w*h;++i){
        const auto v=real(in);values.push_back(v);lo=std::min(lo,v);hi=std::max(hi,v);
    }
    if(lo!=minimum||hi!=maximum||in.peek()!=std::char_traits<char>::eof()||in.bad())
        throw std::runtime_error("NARE v3 extrema or extent mismatch");
    return Grid(w,h,b,std::move(values));
}
double Grid::at(std::uint64_t row,std::uint64_t col) const{
    if(row>=height_||col>=width_)throw std::out_of_range("NARE v3 node index");
    return samples_[row*width_+col];
}
Coordinate Grid::coordinates(std::uint64_t row,std::uint64_t col) const{
    if(row>=height_||col>=width_)throw std::out_of_range("NARE v3 node index");
    // Return exact endpoints; avoid a second rounding of the outer boundary.
    const auto lat=row==height_-1?bounds_.south:bounds_.north-(bounds_.north-bounds_.south)*(static_cast<double>(row)/static_cast<double>(height_-1));
    const auto lon=col==width_-1?bounds_.east:bounds_.west+(bounds_.east-bounds_.west)*(static_cast<double>(col)/static_cast<double>(width_-1));
    return {lat,lon};
}
std::optional<double> Grid::sample(double lat,double lon) const{
    if(!std::isfinite(lat)||!std::isfinite(lon))throw std::invalid_argument("invalid terrain sample coordinate");
    if(lat<bounds_.south||lat>bounds_.north||lon<bounds_.west||lon>bounds_.east)return std::nullopt;
    const auto gx=std::clamp((lon-bounds_.west)/(bounds_.east-bounds_.west)*static_cast<double>(width_-1),0.0,static_cast<double>(width_-1));
    const auto gy=std::clamp((bounds_.north-lat)/(bounds_.north-bounds_.south)*static_cast<double>(height_-1),0.0,static_cast<double>(height_-1));
    const auto x=static_cast<std::uint64_t>(gx),y=static_cast<std::uint64_t>(gy);
    const auto x1=std::min(x+1,width_-1),y1=std::min(y+1,height_-1);
    // std::lerp preserves endpoints and avoids overflow of opposite finite extremes.
    const double fx=gx-static_cast<double>(x),fy=gy-static_cast<double>(y);
    return std::lerp(std::lerp(at(y,x),at(y,x1),fx),std::lerp(at(y1,x),at(y1,x1),fx),fy);
}
}
