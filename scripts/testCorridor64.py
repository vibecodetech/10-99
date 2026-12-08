#!/usr/bin/env python3
"""File: scripts/testCorridor64.py — archived paired-road native corridor fixture.
Engineering-only fixture, no IO beyond source read and temporary test files.
Depends on exact Belize pack public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json,
native/civil64/corridor.cpp, surfaceStrip.cpp, stripFootprint.cpp, geodesy64/wgs84.cpp,
spatial64/triangleIndex.cpp, physics64/support.cpp and tests/native/corridor64_test.cpp.
Interpolates archived paired centrelines at common latitudes; splits archived
7 m widths into two controlled lanes per side, adds controlled sidewalk widths,
heights and visual median role. These are NOT survey facts or production assets.
Independent WGS84 ECEF oracle; metres/degrees, digest provenance; CXX/--sanitize.
Fails on absent evidence, invalid fixture, compile or test error. Deterministic.
Knowledge native-physical64.md, unified-construction.md, R128 register. Experimental.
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
    """Preserve actual archived centreline association; derive test boundaries only."""
    path = root / 'public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json'
    raw = path.read_bytes()
    roads = json.loads(raw)['bz_r89_c57']['roads']
    west, east = (next(r for r in roads if r['id'] == key)
                  for key in ('w_375406276', 'w_25981989'))
    assert all(r['name'] == 'Central American Boulevard' and r['width'] == 7 for r in (west, east))
    assert west['coords'][0][0] > west['coords'][-1][0] and east['coords'][0][0] < east['coords'][-1][0]
    radius, f = 6378137., 1 / 298.257223563
    e2 = f * (2 - f)

    def longitude(road, lat):
        """Interpolate only within a represented source segment; no extrapolation."""
        for a, b in zip(road['coords'], road['coords'][1:]):
            if min(a[0], b[0]) <= lat <= max(a[0], b[0]) and a[0] != b[0]:
                return a[1] + (b[1] - a[1]) * (lat - a[0]) / (b[0] - a[0])
        raise ValueError('station outside archived centreline')

    def ecef(point):
        """Independent analytical WGS84 conversion for each supplied test vertex."""
        lat, lon, h = point
        lat, lon = math.radians(lat), math.radians(lon)
        n = radius / math.sqrt(1 - e2 * math.sin(lat)**2)
        return ((n + h) * math.cos(lat) * math.cos(lon),
                (n + h) * math.cos(lat) * math.sin(lon),
                (n * (1 - e2) + h) * math.sin(lat))

    digest = hashlib.sha256(raw).hexdigest()
    lines = [f'{west["id"]} {east["id"]} {digest}']
    for lat in (17.4984, 17.4985, 17.4986):
        # Controlled 1.5m sidewalks; lateral chart approximates archived widths,
        # not actual surveyed normal cross-sections of these curving roads.
        phi = math.radians(lat)
        lon_m = math.pi / 180 * radius * math.cos(phi) / math.sqrt(1-e2*math.sin(phi)**2)
        w, e = longitude(west, lat), longitude(east, lat)
        offsets = (w-5/lon_m, w-3.5/lon_m, w, w+3.5/lon_m,
                   e-3.5/lon_m, e, e+3.5/lon_m, e+5/lon_m)
        assert all(a < b for a,b in zip(offsets, offsets[1:]))
        points = [(lat, lon, 2.) for lon in offsets]
        lines.append(' '.join(format(v, '.17g') for p in points for v in (*p, *ecef(p))))
    output.write_text('\n'.join(lines)+'\n', encoding='ascii')
    print(f'ARCHIVED PAIRED CENTRELINES {west["id"]} {east["id"]} sha256={digest} widths=7,7 controlled_lanes_sidewalk_heights_median_role=YES', flush=True)


def main():
    """Build and execute under the same strict native compiler policy."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sanitize', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    flags = ['-std=c++20','-Wall','-Wextra','-Werror','-Wconversion', '-Wdouble-promotion','-pedantic','-fno-fast-math','-ffp-contract=off']
    flags += ['-O1','-g','-fsanitize=address,undefined','-fno-sanitize-recover=all','-fno-omit-frame-pointer','-no-pie'] if args.sanitize else ['-O3']
    sources = ['native/civil64/corridor.cpp','native/civil64/surfaceStrip.cpp','native/civil64/stripFootprint.cpp',
               'native/geodesy64/wgs84.cpp','native/spatial64/triangleIndex.cpp','native/physics64/support.cpp','tests/native/corridor64_test.cpp']
    with tempfile.TemporaryDirectory(prefix='corridor64-') as temp:
        data, exe = Path(temp)/'road.txt', Path(temp)/'corridor64-test'
        fixture(root, data)
        subprocess.run([os.environ.get('CXX','g++'),*flags,*sources,'-o',str(exe)],cwd=root,check=True)
        subprocess.run([str(exe),str(data)],cwd=root,check=True)


if __name__ == '__main__':
    main()
