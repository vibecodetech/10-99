// File: native/io64/sha256.hpp — exact byte SHA-256 digest interface.
// Owns no state outside invocation; no key management, signatures, trust or source qualification.
// Depends standard library; implementation sha256.cpp; consumer authenticatedChunk.cpp.
// Public sha256Hex; input octets, output 64 lowercase hexadecimal characters, deterministic.
// No IO or mutation; rejects inputs exceeding SHA-256's 64-bit bit-length domain.
// Tests tests/native/chunkDigest64_test.cpp, scripts/testRenderer64.py (Python hashlib oracle).
// Knowledge artifacts/r141-asset-admission-audit.md, persistence.md. Experimental integrity reference.
#pragma once
#include <string>
#include <string_view>
namespace io64 {
std::string sha256Hex(std::string_view bytes);
}
