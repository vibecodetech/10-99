// File: tests/native/exactStreamEnd64_test.cpp — native exact EOF regression.
// Engineering fixture; owns local streams, no persistent or geographic data.
// Depends native/io64/exactStreamEnd.hpp and stdlib; scripts/testRenderer64.py invokes.
// Tests clean EOF, trailing bytes, prior state and injected terminal probe failures.
// Byte units; synchronous deterministic nonseekable stream, no external effects.
// Throws on unexpected acceptance/rejection; no claim of complete codec coverage.
// Knowledge artifacts/r166-stream-end-audit.md and r167-stream-mask-audit.md.
// Experimental reference validation.
#include "../../native/io64/exactStreamEnd.hpp"
#include <iostream>
#include <sstream>
#include <streambuf>
#include <stdexcept>
namespace {
// Simulate an IO adapter reporting a failed terminal probe instead of clean EOF.
class TerminalFailure final:public std::streambuf {
public:
    std::istream* owner=nullptr;
    bool throws=false;
protected:
    int_type underflow() override {
        if(throws)throw std::runtime_error("injected stream failure");
        owner->setstate(std::ios::failbit);
        return traits_type::eof();
    }
};
// Keep both rejection and positive controls active in optimized builds.
void require(bool ok){if(!ok)throw std::runtime_error("exact stream end regression");}
template<class F> void reject(F check){
    bool failed=false;
    try{check();}catch(const std::exception&){failed=true;}
    require(failed);
}
}
int main(){
    // Normal end after a complete byte succeeds without a seek.
    std::istringstream complete("x");char byte{};
    require(static_cast<bool>(complete.get(byte))&&byte=='x');
    io64::requireExactStreamEnd(complete,"extent mismatch");
    require(complete.eof()&&!complete.fail());
    // All eight legal exception-mask combinations must admit the same clean EOF.
    for(unsigned bits=0;bits<8;++bits){
        const auto mask=(bits&1U?std::ios::eofbit:std::ios::goodbit)|
            (bits&2U?std::ios::failbit:std::ios::goodbit)|
            (bits&4U?std::ios::badbit:std::ios::goodbit);
        std::istringstream masked("x");masked.exceptions(mask);
        require(static_cast<bool>(masked.get(byte))&&byte=='x');
        io64::requireExactStreamEnd(masked,"extent mismatch");
        require(masked.eof()&&!masked.fail()&&masked.exceptions()==mask);
        // Preserve the mask even when a trailing byte invalidates the packet.
        std::istringstream extra("xy");extra.exceptions(mask);extra.get(byte);
        reject([&]{io64::requireExactStreamEnd(extra,"extent mismatch");});
        require(extra.exceptions()==mask);
        // A failing or throwing streambuf must remain rejected under every mask.
        for(bool throws:{false,true}){
            TerminalFailure buffer;std::istream input(&buffer);input.exceptions(mask);
            buffer.owner=&input;buffer.throws=throws;
            reject([&]{io64::requireExactStreamEnd(input,"extent mismatch");});
            require(input.exceptions()==mask);
        }
    }
    // Trailing bytes and all three pre-existing error/EOF states are invalid.
    std::istringstream trailing("xy");trailing.get(byte);
    reject([&]{io64::requireExactStreamEnd(trailing,"extent mismatch");});
    for(auto state:{std::ios::eofbit,std::ios::failbit,std::ios::badbit}){
        std::istringstream prior("");prior.setstate(state);
        reject([&]{io64::requireExactStreamEnd(prior,"extent mismatch");});
    }
    // Both a returned EOF with explicit failbit and an exception must fail closed.
    for(bool throws:{false,true}){
        TerminalFailure buffer;std::istream input(&buffer);
        buffer.owner=&input;buffer.throws=throws;
        reject([&]{io64::requireExactStreamEnd(input,"extent mismatch");});
    }
    std::cout<<"EXACT STREAM END PASS: 9 positive, 30 negative controls; exception masks preserved\n";
}
