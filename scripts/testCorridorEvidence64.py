#!/usr/bin/env python3
"""File: scripts/testCorridorEvidence64.py — native source admission regression.
Engineering-only; consumes testCorridor64.fixture and its immutable archived pack,
native/civil64/corridorEvidence.cpp plus corridor/strip, geodesy, spatial and support
link units, tests/native/corridorEvidence64_test.cpp. Checks actual archived
records lack lane/width/height provenance; controlled fixture is not production
geometry. WGS84 degrees, ECEF chord metres; temporary outputs only. CXX and
--sanitize match existing native harness. Explicit fail on missing archive,
changed fixture contract, compiler or test error. See R129 register and
native-physical64.md. Experimental; no survey or external acquisition.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile
from testCorridor64 import fixture


def main():
    """Compile and run the new admission path against the archived-derived oracle."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sanitize', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    raw = json.loads((root / 'public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json').read_text())
    roads = raw['bz_r89_c57']['roads']
    for key in ('w_375406276', 'w_25981989'):
        road = next(r for r in roads if r['id'] == key)
        # The old source lacks these facts; do not promote its stored width to
        # a verified per-lane chord or its coordinates to a vertical survey.
        if road['width'] != 7 or any(k in road for k in ('lanes', 'widthEvidence', 'sidewalk', 'sidewalkLeft', 'sidewalkRight')) or any(len(p) != 2 for p in road['coords']):
            raise ValueError('archived evidence changed; review fixture')
        print(f'ARCHIVE QUALIFICATION {key} stored_width_m=7 width_basis=unknown lane_count=missing sidewalk_widths=missing heights=missing', flush=True)
    flags = ['-std=c++20', '-Wall', '-Wextra', '-Werror', '-Wconversion', '-Wdouble-promotion', '-pedantic', '-fno-fast-math', '-ffp-contract=off']
    flags += ['-O1', '-g', '-fsanitize=address,undefined', '-fno-sanitize-recover=all', '-fno-omit-frame-pointer', '-no-pie'] if args.sanitize else ['-O3']
    sources = ['native/civil64/corridorEvidence.cpp', 'native/civil64/corridor.cpp',
               'native/civil64/surfaceStrip.cpp', 'native/civil64/stripFootprint.cpp',
               'native/geodesy64/wgs84.cpp', 'native/spatial64/triangleIndex.cpp',
               'native/physics64/support.cpp', 'tests/native/corridorEvidence64_test.cpp']
    with tempfile.TemporaryDirectory(prefix='corridor-evidence64-') as temp:
        data, exe = Path(temp) / 'road.txt', Path(temp) / 'test'
        fixture(root, data)
        subprocess.run([os.environ.get('CXX', 'g++'), *flags, *sources, '-o', str(exe)], cwd=root, check=True)
        subprocess.run([str(exe), str(data)], cwd=root, check=True)


if __name__ == '__main__':
    main()
