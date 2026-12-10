#!/usr/bin/env python3
"""File: scripts/testCivil64.py — native civil construction integration fixture.
Engineering CLI; consumes exact archived Craig Street record from the existing
Belize pack, WGS84 analytic oracle and native civil/spatial/geodesy/renderer/
physics, persistence64/chunkGeometry.cpp, persistence64/authenticatedChunk.cpp,
io64/sha256.cpp and residency64/residentGeometry.cpp, including native/civil64/stripFootprint.cpp, and
tests/native/civil64_test.cpp. Consumer native engineering audit.
Builds temporary explicit boundary stations using archived width (unverified
source dimension) and controlled 2 m ellipsoid heights. Persists only controlled temporary test geometry, does not
claim a survey, infer production widths, fetch sources or change permanent data.
Degrees/metres, exact source SHA-256. Independent ECEF oracle. CXX and --sanitize;
fail on fixture, compiler or assertion failure. Knowledge native-physical64.md.
Status: experimental native reference validation, not live gameplay.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess
import tempfile


def fixture(root, output):
    """Derive controlled finite edges from an actual archived source record."""
    path = root / 'public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json'
    raw = path.read_bytes()
    roads = json.loads(raw)['bz_r89_c58']['roads']
    road = next(row for row in roads if row['id'] == 'w_25977202')
    assert road['name'] == 'Craig Street' and road['width'] == 7 and len(road['coords']) == 2
    a, b = road['coords']
    # Use an independent differential chart solely to define the test input.
    # This is not a surveyed edge, actual grade or production lane policy.
    lat0 = math.radians((a[0] + b[0]) / 2)
    radius, f = 6378137., 1 / 298.257223563
    e2 = f * (2 - f)
    q = 1 - e2 * math.sin(lat0)**2
    lat_m = math.pi / 180 * radius * (1 - e2) / q**1.5
    lon_m = math.pi / 180 * radius * math.cos(lat0) / math.sqrt(q)
    east, north = (b[1] - a[1]) * lon_m, (b[0] - a[0]) * lat_m
    length = math.hypot(east, north)
    dlat = east / length * road['width'] / 2 / lat_m
    dlon = -north / length * road['width'] / 2 / lon_m

    def ecef(point):
        """Independent WGS84 projection of explicit geographic boundary input."""
        lat, lon, height = point
        lat, lon = math.radians(lat), math.radians(lon)
        n = radius / math.sqrt(1 - e2 * math.sin(lat)**2)
        return ((n + height) * math.cos(lat) * math.cos(lon),
                (n + height) * math.cos(lat) * math.sin(lon),
                (n * (1 - e2) + height) * math.sin(lat))

    digest = hashlib.sha256(raw).hexdigest()
    lines = [f'{road["id"]} {digest} {road["width"]}']
    for t in (0., .5, 1.):
        lat, lon = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        left, right = (lat + dlat, lon + dlon, 2.), (lat - dlat, lon - dlon, 2.)
        lines.append(' '.join(format(x, '.17g') for p in (left, right, ecef(left), ecef(right)) for x in p))
    output.write_text('\n'.join(lines) + '\n', encoding='ascii')
    print(f'ARCHIVED ROAD {road["name"]} {road["id"]} source_sha256={digest} width_m={road["width"]} derived_edges_and_heights=CONTROLLED', flush=True)


def main():
    """Compile native sources and run positive and negative admission controls."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sanitize', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    flags = ['-std=c++20', '-Wall', '-Wextra', '-Werror', '-Wconversion',
             '-Wdouble-promotion', '-pedantic', '-fno-fast-math', '-ffp-contract=off']
    flags += ['-O1', '-g', '-fsanitize=address,undefined', '-fno-sanitize-recover=all',
              '-fno-omit-frame-pointer', '-no-pie'] if args.sanitize else ['-O3']
    sources = ['native/civil64/surfaceStrip.cpp', 'native/civil64/stripFootprint.cpp', 'native/geodesy64/wgs84.cpp',
               'native/spatial64/triangleIndex.cpp', 'native/physics64/support.cpp',
               'native/renderer64/render.cpp', 'native/persistence64/chunkGeometry.cpp','native/persistence64/authenticatedChunk.cpp','native/io64/sha256.cpp',
               'native/residency64/residentGeometry.cpp', 'tests/native/civil64_test.cpp']
    with tempfile.TemporaryDirectory(prefix='civil64-') as temp:
        data, exe = Path(temp) / 'road.txt', Path(temp) / 'civil64-test'
        fixture(root, data)
        subprocess.run([os.environ.get('CXX', 'g++'), *flags, *sources, '-o', str(exe)], cwd=root, check=True)
        # Bind the temporary L2 fixture to an independently written evidence manifest.
        # This records the controlled input assumptions, not a surveyed width or datum.
        evidence = Path(temp) / 'construction.json'
        evidence.write_text(json.dumps({'fixture_sha256': hashlib.sha256(data.read_bytes()).hexdigest(),
                                        'source_feature': 'w_25977202', 'boundary_policy': 'controlled-derived',
                                        'ellipsoid_height_m': 2, 'visual_overlay_offset_m': .025},
                                       sort_keys=True, separators=(',', ':')), encoding='ascii')
        digest = hashlib.sha256(evidence.read_bytes()).hexdigest()
        subprocess.run([str(exe), str(data), str(Path(temp) / 'road.r64chk'), digest], cwd=root, check=True)


if __name__ == '__main__':
    main()
