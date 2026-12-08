// File: native/terrain64/surface.hpp — source-node terrain patch assembly.
// L2/L3 native adapter; returned triangles own one local patch, no residency,
// collision publication, GPU, automatic datum authority or terrain mutation.
// Depends grid.hpp, spatial64/geometry.hpp; consumed surface.cpp, terrain64 tests.
// Patch ranges inclusive node indices; binary64 ECEF metres, RGB; uint64 IDs.
// Caller MUST supply source-height -> ellipsoid-height conversion, first unique
// ID and explicit triangle budget. Reject invalid/polar/degenerate patches.
// R137 requires round-to-nearest; datum callbacks must preserve the mode.
// R123 terrain bed explicitly solid; no water overlay generation.
// No downsampling. Bilinear Grid::sample is distinct from triangle visibility.
// Tests scripts/testTerrain64.py; artifacts/native-terrain64.md. Experimental.
#pragma once
#include "grid.hpp"
#include "../spatial64/geometry.hpp"
#include <functional>
namespace terrain64 {
struct Patch {std::uint64_t north_row,south_row,west_col,east_col;};
using EllipsoidHeight=std::function<double(Coordinate,double)>;
std::vector<r64::Triangle> buildPatch(const Grid&,Patch,const EllipsoidHeight&,
    std::uint64_t first_id,std::uint64_t max_triangles,r64::Vec3 rgb);
}
