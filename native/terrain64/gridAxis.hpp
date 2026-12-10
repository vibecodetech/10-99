// File: native/terrain64/gridAxis.hpp — canonical represented terrain axis.
// L2 immutable source-grid numerical helper. Owns coordinate evaluation,
// monotonic representability admission and lookup brackets, not elevation
// values, datum conversion, physical meshes, streaming or interpolation policy.
// Depends on C++20 stdlib; sole consumer grid.cpp. WGS84 degrees, uint64 indices.
// Preserve historical coordinate operation order, including exact endpoints.
// Owning grid.cpp enforces round-to-nearest before invoking these helpers.
// Lookup uses the same represented node coordinates as mesh construction; no
// coordinate snapping, epsilon or approximate inverse grid index. Bounded
// binary search and O(node count) admission; no allocations or persistent state.
// Reject collapsed represented axes; callers validate bounds and node counts.
// Tests tests/native/terrain64_test.cpp via scripts/testTerrain64.py;
// artifacts/native-terrain64.md, r136-terrain-axis-audit.md. Experimental.
#pragma once
#include <cstdint>
#include <stdexcept>

namespace terrain64::detail {
struct AxisBracket {std::uint64_t first,second;double fraction;};
struct GridAxis {
    double first,last;
    std::uint64_t count;
    bool descending;

    // Keep the pre-existing WGS84 coordinate arithmetic exactly, rather than
    // regenerating a different set of physical node positions at lookup time.
    double coordinate(std::uint64_t i) const {
        if(i==0)return first;
        if(i==count-1)return last;
        const auto fraction=static_cast<double>(i)/static_cast<double>(count-1);
        return descending?first-(first-last)*fraction:first+(last-first)*fraction;
    }
    // A finite bounding box alone cannot prove that each represented node
    // is distinct. Reject impossible geometry before allocating samples.
    void validate() const {
        double previous=first;
        for(std::uint64_t i=1;i<count;++i){
            const double current=coordinate(i);
            if(!(descending?current<previous:current>previous))
                throw std::runtime_error("collapsed NARE v3 represented grid axis");
            previous=current;
        }
    }
    // Exact node matches return a zero-width bracket. Otherwise interpolate
    // only between adjacent represented nodes; callers enforce domain bounds.
    AxisBracket bracket(double target) const {
        std::uint64_t lo=0,hi=count-1;
        while(hi-lo>1){
            const auto mid=lo+(hi-lo)/2;
            const double value=coordinate(mid);
            if(target==value)return {mid,mid,0};
            if(descending?target<value:target>value)lo=mid;
            else hi=mid;
        }
        const double a=coordinate(lo),b=coordinate(hi);
        if(target==a)return {lo,lo,0};
        if(target==b)return {hi,hi,0};
        const double fraction=(target-a)/(b-a);
        if(!(fraction>=0&&fraction<=1))throw std::runtime_error("invalid represented grid bracket");
        return {lo,hi,fraction};
    }
};
} // namespace terrain64::detail
