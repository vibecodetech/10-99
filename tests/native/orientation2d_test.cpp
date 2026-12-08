// File: tests/native/orientation2d_test.cpp — independent oracle transport.
// Engineering test CLI, depends ../../native/math64/orientation2d.hpp, stdlib;
// invoked by scripts/testOrientation2d.py. Reads represented binary64 chart
// points plus independently calculated integer signs, checks all six permutations
// and rejects out-of-range/nonfinite values and unsupported rounding modes. No production geometry or IO beyond
// stdin/stdout. Deterministic; explicit exceptions on mismatches. R126 register.
// Status: experimental reference regression, not surveyed geometry acceptance.
#include "../../native/math64/orientation2d.hpp"
#include <cfenv>
#include <iostream>
#include <limits>
#include <stdexcept>

int main(){
    using r64::Point2;
    std::uint64_t count=0;Point2 a{},b{},c{};int sign{};
    // The Python oracle calculates an exact rational determinant on the actual
    // represented input coordinates. All cyclic/reversed permutations must agree.
    while(std::cin>>a.x>>a.y>>b.x>>b.y>>c.x>>c.y>>sign){
        if(r64::orientation2d(a,b,c)!=sign||r64::orientation2d(b,c,a)!=sign||
           r64::orientation2d(c,a,b)!=sign||r64::orientation2d(a,c,b)!=-sign||
           r64::orientation2d(c,b,a)!=-sign||r64::orientation2d(b,a,c)!=-sign)
            throw std::runtime_error("orientation oracle mismatch at row "+std::to_string(count));
        ++count;
    }
    if(!std::cin.eof()||count==0)throw std::runtime_error("invalid oracle transport");
    // Unsupported values must throw before performing any sign arithmetic.
    for(double x:{0x1p-201,0x1p201,std::numeric_limits<double>::infinity(),
                   std::numeric_limits<double>::quiet_NaN()}){
        bool rejected=false;
        try{(void)r64::orientation2d({x,0},{0,1},{1,0});}
        catch(const std::invalid_argument&){rejected=true;}
        if(!rejected)throw std::runtime_error("out-of-domain coordinate accepted");
    }
    // The exact expansion requires round-to-nearest. Reproduce a duplicate-point
    // zero determinant that R126 misclassified under FE_TOWARDZERO. The API must
    // reject *each* unsupported mode and preserve the caller's rounding state.
    const Point2 duplicate{-1.,-0x1p-55}, third{-0x1p-55,-1.};
    if(r64::orientation2d(duplicate,duplicate,third)!=0)
        throw std::runtime_error("duplicate-point nearest control failed");
    for(int mode:{FE_UPWARD,FE_DOWNWARD,FE_TOWARDZERO}){
        if(std::fesetround(mode)!=0)throw std::runtime_error("cannot set rounding control");
        bool rejected=false;
        try{(void)r64::orientation2d(duplicate,duplicate,third);}
        catch(const std::invalid_argument&){rejected=true;}
        const bool unchanged=std::fegetround()==mode;
        if(std::fesetround(FE_TONEAREST)!=0)throw std::runtime_error("cannot restore rounding control");
        if(!rejected||!unchanged)throw std::runtime_error("unsupported rounding mode not rejected or caller mode changed");
    }
    std::cout<<"ORIENTATION64 PASS oracle_rows="<<count<<" permutations="<<count*6<<" domain_rejections=4 rounding_rejections=3\n";
}
