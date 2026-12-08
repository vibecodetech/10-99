#!/usr/bin/env python3
"""File: scripts/testOrientation2d.py — independent represented-coordinate oracle.
Engineering CLI, depends tests/native/orientation2d_test.cpp, native/math64/
orientation2d.hpp, Python stdlib and C++ compiler (CXX). Generates deterministic
binary64 fixtures and exact Fraction sign (test oracle only; runtime stays double).
Common chart units, no source acquisition, persistent assets or geometry changes.
Tests broad exponent range, near cancellation, exact collinearity and mixed
scales; C++ checks all permutations and explicit domain errors. Temp files only;
compiler or mismatch fails. Knowledge native-physical64.md; R126 register.
Status: experimental reference validation, not gameplay acceptance.
"""
import argparse
from fractions import Fraction
import itertools
import math
import os
from pathlib import Path
import random
import subprocess
import tempfile


def cases():
    """Generate finite exact-sign inputs, including R125's lost subtraction."""
    t = 2.0**-55
    yield (-1., -1.), (-.5, -1.), (t, 0.)
    yield (-.5, -1.), (t, 0.), (0., 0.)
    # Lattice points with extreme scale disparity and exact collinearity.
    grid = (-1., -t, 0., t, 1.)
    points = list(itertools.product(grid, repeat=2))
    yield from itertools.product(points, repeat=3)
    rng = random.Random(126)
    # General orientations spanning the explicit coordinate domain.
    for _ in range(4000):
        yield tuple(tuple(math.ldexp(rng.uniform(1., 1.999), rng.randint(-200, 199)) * rng.choice((-1, 1))
                          for _ in range(2)) for _ in range(3))
    # Near cancellation by perturbing a line by one represented ULP. Include
    # exact zero signs, one-ULP positive and negative variants, and wide scaling.
    for exp in (-150, -75, 0, 75, 150):
        for _ in range(200):
            x, y = (math.ldexp(rng.randint(1, 1000), exp) for _ in range(2))
            a, b = (x, y), (2*x, 2*y)
            for cy in (3*y, math.nextafter(3*y, math.inf), math.nextafter(3*y, -math.inf)):
                yield a, b, (3*x, cy)
    yield (2.0**200, 0.), (0., 2.0**-200), (0., 0.)


def oracle(points):
    """Use exact rational representations of the binary64 inputs, not decimals."""
    a, b, c = (tuple(Fraction(v) for v in p) for p in points)
    det = (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])
    return int(det > 0) - int(det < 0)


def main():
    """Build with the same strict FP/compiler policy as the native suites."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sanitize', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    flags = ['-std=c++20', '-Wall', '-Wextra', '-Werror', '-Wconversion',
             '-Wdouble-promotion', '-pedantic', '-fno-fast-math', '-ffp-contract=off']
    flags += ['-O1', '-g', '-fsanitize=address,undefined', '-fno-sanitize-recover=all',
              '-fno-omit-frame-pointer', '-no-pie'] if args.sanitize else ['-O3']
    with tempfile.TemporaryDirectory(prefix='orientation64-') as temp:
        exe = Path(temp) / 'orientation64-test'
        data = Path(temp) / 'oracle.txt'
        counts = {-1: 0, 0: 0, 1: 0}
        with data.open('w', encoding='ascii') as out:
            for row in cases():
                sign = oracle(row)
                counts[sign] += 1
                out.write(' '.join(format(x, '.17g') for p in row for x in p) + f' {sign}\n')
        print(f'Independent exact-sign oracle: {counts}', flush=True)
        subprocess.run([os.environ.get('CXX', 'g++'), *flags,
                        'tests/native/orientation2d_test.cpp', '-o', str(exe)], cwd=root, check=True)
        with data.open('r', encoding='ascii') as inp:
            subprocess.run([str(exe)], stdin=inp, cwd=root, check=True)


if __name__ == '__main__':
    main()
