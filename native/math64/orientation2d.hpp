// File: native/math64/orientation2d.hpp — robust sign of a 2D orientation.
// Shared binary64 topology mathematics, no geographic projection, mesh ownership,
// tolerances, IO or state. Depends vec3.hpp (binary64 contract), C++20 stdlib;
// consumers native/civil64/stripFootprint.cpp, tests/native/orientation2d_test.cpp.
// Point2 coordinates use a caller-defined common chart (civil: metres). Exact
// sign of the represented coordinates within the explicit exponent range;
// not the exact sign of unrounded geographic source/projection coordinates.
// Enforces IEEE round-to-nearest at entry; never mutates the caller's FP mode.
// Requires no fast-math/reassociation or contraction.
// Rejects nonfinite/out-of-range nonzero coordinates; fixed-size stack expansion
// keeps uncertain cases bounded, with no arbitrary precision library or epsilon.
// Tests scripts/testOrientation2d.py and scripts/testCivil64.py;
// knowledge native-physical64.md, R126–R127 registers. Experimental native reference.
#pragma once
#include "vec3.hpp"
#include <array>
#include <cstddef>
#include <cfenv>

namespace r64 {
struct Point2 {double x,y;};
namespace orientation_detail {
// Restrict coordinate exponents so even their smallest nonzero product/residual
// is normal and all six products plus expansion sums remain finite. Binary64
// inputs in this interval are multiples of 2^-252; products of 2^-504.
inline bool admitted(double x){
    const double a=std::abs(x);
    return std::isfinite(x)&&(x==0||(a>=0x1p-200&&a<=0x1p200));
}
// Error-free two-sum, retaining the low component even when a+b rounds to a.
inline std::array<double,2> twoSum(double a,double b){
    const double sum=a+b,bVirtual=sum-a;
    const double error=(a-(sum-bVirtual))+(b-bVirtual);
    return {error,sum};
}
// Each of six products contributes at most two binary64 components. Grow the
// nonoverlapping expansion one scalar at a time; preserve increasing magnitude
// order and eliminate zero components. The highest surviving term gives sign.
struct Expansion {
    std::array<double,12> values{};
    std::size_t size{};
    void add(double value){
        if(value==0)return;
        std::size_t next=0;
        for(std::size_t i=0;i<size;++i){
            const auto pair=twoSum(value,values[i]);
            if(pair[0]!=0)values[next++]=pair[0];
            value=pair[1];
        }
        if(value!=0)values[next++]=value;
        size=next;
    }
    void product(double a,double b){
        // FMA residual recovers the exact product in the admitted range.
        const double p=a*b;
        add(std::fma(a,b,-p));add(p);
    }
    int sign() const {
        return size==0?0:values[size-1]>0?1:-1;
    }
};
} // namespace orientation_detail

inline int orientation2d(Point2 a,Point2 b,Point2 c){
    // Two-sum and the fast error bound assume nearest rounding. Reject a foreign
    // thread-local environment before arithmetic rather than changing it globally.
    if(std::fegetround()!=FE_TONEAREST)
        throw std::invalid_argument("orientation2d requires round-to-nearest");
    for(const auto p:{a,b,c}){
        if(!orientation_detail::admitted(p.x)||!orientation_detail::admitted(p.y))
            throw std::invalid_argument("orientation2d coordinate outside exact-sign range");
    }
    // A conservative roundoff filter for ordinary separated determinants;
    // accounts for subtraction and product rounding, not a geometry tolerance.
    // The near-cancellation case goes to the exact expansion, never to zero.
    const double p=(b.x-a.x)*(c.y-a.y),q=(b.y-a.y)*(c.x-a.x);
    const double det=p-q;
    const double error=8*std::numeric_limits<double>::epsilon()*(std::abs(p)+std::abs(q));
    if(std::abs(det)>error)return det>0?1:-1;
    // Expand the original-coordinate shoelace determinant. Avoid rounded edge
    // subtractions altogether; retain all six products with their residuals.
    orientation_detail::Expansion exact;
    exact.product(a.x,b.y);exact.product(b.x,c.y);exact.product(c.x,a.y);
    exact.product(-a.y,b.x);exact.product(-b.y,c.x);exact.product(-c.y,a.x);
    return exact.sign();
}
} // namespace r64
