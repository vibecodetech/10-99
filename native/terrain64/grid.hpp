// File: native/terrain64/grid.hpp — validated NARE v3 binary64 elevation owner.
// L2 read-only source adapter; owns parsed metre samples and degree bounds.
// Depends C++20 stdlib; consumed by grid.cpp, surface.cpp and terrain64_test.cpp.
// Public Grid::read, at, coordinates, sample; exact uint64 indices, binary64
// degrees/metres; row zero north; inclusive endpoints. Immutable after read.
// Reject invalid version, extent, metadata, data, or caller budget; out-of-range
// queries return nullopt, malformed queries throw. R136 rejects collapsed axes;
// sample at a represented node returns its exact stored elevation. R137 read,
// coordinates and sample reject unsupported rounding mode; at is pure indexing.
// No datum conversion, source
// acquisition, rendering or physical admission. NARE v1/v2 deliberately rejected.
// Tests scripts/testTerrain64.py; knowledge artifacts/native-terrain64.md. Experimental.
#pragma once
#include <cstdint>
#include <istream>
#include <optional>
#include <vector>
namespace terrain64 {
struct Bounds {double south,north,west,east;};
struct Coordinate {double lat,lon;};
class Grid {
public:
    static Grid read(std::istream& input,std::uint64_t max_samples);
    std::uint64_t width() const noexcept{return width_;}
    std::uint64_t height() const noexcept{return height_;}
    Bounds bounds() const noexcept{return bounds_;}
    double at(std::uint64_t row,std::uint64_t col) const;
    Coordinate coordinates(std::uint64_t row,std::uint64_t col) const;
    std::optional<double> sample(double lat,double lon) const;
private:
    Grid(std::uint64_t w,std::uint64_t h,Bounds b,std::vector<double> samples);
    std::uint64_t width_,height_;
    Bounds bounds_;
    std::vector<double> samples_;
};
}
