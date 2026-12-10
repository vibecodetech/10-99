#!/usr/bin/env python3
"""File: tests/native/test_renderer64_packet.py — independent CLI packet fixture.
Engineering test; depends native/renderer64/main.cpp and Python struct/subprocess;
consumer scripts/testRenderer64.py. Owns synthetic binary packets only. No data
acquisition, GPU or production validation. LE binary64 physical values, uint64
IDs and dimensions. Reject malformed packets and compare exact decoded depth/
RGB/ID output against independent known planes. Deterministic; no source writes.
Knowledge artifacts/native-renderer64.md. Experimental test, not gameplay.
"""
import math
import json
from pathlib import Path
import struct
import subprocess
import sys


def packet(offset, separation):
    """Create two triangles in an Earth/Moon-scale translated coordinate frame."""
    header = b'R64SCN1\n' + struct.pack('<QQQ12d', 3, 3, 2, offset, offset, offset,
                                      0, 0, 1, 0, 1, 0, 0.8, 0.1, 400_000_000)
    def triangle(z, identity):
        # ID larger than the exact JS Number integer range proves uint64 transport.
        return struct.pack('<Q12d', identity, offset-2, offset-2, offset+z,
                           offset+2, offset-2, offset+z, offset, offset+2, offset+z,
                           0.123456789012345, 0.5, 0.8)
    return header + triangle(10+separation, 2**60+1) + triangle(10, 2**60)



def archived_triangle(executable):
    """Project one original West Canal footprint triangle independently to ECEF.

    Controlled 2m ellipsoid height, not a surveyed roof, complete footprint or
    production construction adapter. The source stays byte-for-byte unchanged.
    """
    pack=Path(__file__).resolve().parents[2]/'public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json'
    building=next(b for b in json.loads(pack.read_text())['bz_r89_c58']['buildings'] if b['id']=='b_375485568')
    def sub(a,b):return tuple(x-y for x,y in zip(a,b))
    def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
    def ecef(lat,lon):
        lat,lon=math.radians(lat),math.radians(lon)
        a=6378137.0; f=1/298.257223563; e2=f*(2-f)
        n=a/math.sqrt(1-e2*math.sin(lat)**2)
        return ((n+2)*math.cos(lat)*math.cos(lon),(n+2)*math.cos(lat)*math.sin(lon),(n*(1-e2)+2)*math.sin(lat))
    points=[ecef(*point) for point in building['footprint']]
    # Select a nondegenerate source triangle with an interior centroid.
    a=points[0]
    for i in range(1,len(points)-1):
        b,c=points[i:i+2]; n=cross(sub(b,a),sub(c,a)); length=math.hypot(*n)
        if length>1:break
    else:raise AssertionError('archived ring lacks test triangle')
    normal=tuple(v/length for v in n)
    centroid=tuple(x+(y-x)/3+(z-x)/3 for x,y,z in zip(a,b,c))
    origin=tuple(x+20*v for x,v in zip(centroid,normal)); direction=tuple(-v for v in normal)
    up=sub(b,a)
    header=b'R64SCN1\n'+struct.pack('<QQQ12d',3,3,1,*origin,*direction,*up,.8,.1,100)
    data=header+struct.pack('<Q12d',123,*a,*b,*c,.25,.5,.75)
    result=subprocess.run([executable],input=data,capture_output=True,check=True)
    identity,depth=struct.unpack_from('<Qd',result.stdout,24+4*40)
    assert identity==123 and abs(depth-20)<1e-7
    print(f'ARCHIVED TRIANGLE {building["id"]} depth_m={depth:.17g} expected_m=20')

def main(executable):
    """Verify independent parsing, output size, visible owner and malformed input."""
    for offset in (0, 6378137, 384400000):
        data = packet(offset, 0.001)
        result = subprocess.run([executable], input=data, capture_output=True, check=True)
        assert result.stdout[:24] == b'R64FRM1\n' + struct.pack('<QQ', 3, 3)
        assert len(result.stdout) == 24 + 9*40
        identity, depth, r, g, b = struct.unpack_from('<Q4d', result.stdout, 24+4*40)
        assert identity == 2**60 and depth == 10
        assert (r,g,b) == (0.123456789012345,0.5,0.8)
        # Remove the near plane and demand that the retained binary64 depth differs.
        far_only = bytearray(data[:-104]);struct.pack_into('<Q', far_only, 24, 1)
        farther = subprocess.run([executable], input=far_only, capture_output=True, check=True)
        far_id, far_depth = struct.unpack_from('<Qd', farther.stdout, 24+4*40)
        assert far_id == 2**60+1 and math.isclose(far_depth-depth,0.001,abs_tol=1e-7)
        print(f'PACKET offset={offset} delta_m={far_depth-depth:.17g} id={identity}')
    valid = packet(0,0.001)
    bad_count = bytearray(valid);struct.pack_into('<Q',bad_count,24,1_000_001)
    # R121: malformed camera orientations must fail before any frame is published.
    parallel = bytearray(valid)
    struct.pack_into('<6d', parallel, 56, 1, 2, 3, 11, 22, 33)
    zero_projection = bytearray(valid)
    struct.pack_into('<d', zero_projection, 104, math.ulp(0.0))
    invalid = [b'', valid[:-1], valid+b'x', b'X'+valid[1:], bad_count, parallel, zero_projection]
    for malformed in invalid:
        result = subprocess.run([executable],input=malformed,capture_output=True)
        assert result.returncode != 0 and not result.stdout and result.stderr
    archived_triangle(executable)
    print('PACKET PASS: three translated cases, archived source triangle, seven malformed controls')


if __name__ == '__main__':
    main(sys.argv[1])
