// File: tests/native/gridTerminal64_test.cpp — actual NARE v3 terminal probe fixture.
// Engineering test; owns independent synthetic NARE octets; no permanent geography.
// Depends native/terrain64/grid.hpp and grid.cpp; standalone evidence command in R166 audit.
// Units binary64 degrees/metres, byte stream; deterministic and nonseekable.
// Confirms clean sampling and failed terminal probe; no whole-engine acceptance.
#include "../../native/terrain64/grid.hpp"
#include <bit>
#include <iostream>
#include <sstream>
#include <streambuf>
#include <string>
#include <stdexcept>
namespace {
void word(std::string& b,std::uint64_t v){for(unsigned i=0;i<8;++i)b.push_back(static_cast<char>((v>>(8*i))&255));}
// Independently encode the complete 2x2 terrain grid and known elevations.
std::string terrain(){std::string b;word(b,0x000000034e415245ULL);word(b,2);word(b,2);for(double x:{17.,18.,-89.,-88.,1.,4.,1.,2.,3.,4.})word(b,std::bit_cast<std::uint64_t>(x));return b;}
class EndFailure final:public std::streambuf{
public:std::istream* owner=nullptr;explicit EndFailure(std::string& b){setg(b.data(),b.data(),b.data()+b.size());}
protected:int_type underflow() override{owner->setstate(std::ios::failbit);return traits_type::eof();}
};
}
int main(){
    auto bytes=terrain();std::istringstream normal(bytes);
    const auto g=terrain64::Grid::read(normal,4);
    if(g.at(0,0)!=1.||g.at(1,1)!=4.||g.sample(17.5,-88.5)!=2.5)throw std::runtime_error("positive terrain control failed");
    EndFailure buffer(bytes);std::istream bad(&buffer);buffer.owner=&bad;
    bool rejected=false;try{(void)terrain64::Grid::read(bad,4);}catch(const std::runtime_error&){rejected=true;}
    std::cout<<"ACTUAL NARE3: clean sample=2.5 m; failed terminal rejected="<<rejected<<'\n';
    return rejected?0:1;
}
