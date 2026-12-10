#!/usr/bin/env python3
"""File: scripts/testTerrain64.py — native NARE writer/reader/renderer integration.
Engineering CLI; owns temporary binary64 fixture/executable, no source writes.
Depends Node, C++20 compiler, actual elevationBinaryCodec.mjs, native terrain64,
geodesy64, spatial64/triangleIndex.cpp and physics64/support.cpp, tests/native/terrain64_test.cpp. Consumer
native validation and R115 register. Binary64 degrees/metres, uint64 identity.
Independent WGS84 formula validates returned ECEF node. Synthetic source and
explicit synthetic datum offset only; no GPU, gameplay or survey claim.
--sanitize enables nonrecovering ASan/UBSan, CXX selects compiler. Fail on any gate failure.
Knowledge artifacts/native-terrain64.md. Experimental native integration test.
"""
import argparse
import math
import os
from pathlib import Path
import subprocess
import tempfile


def main():
    """Compile the actual adapter and execute independent interoperability checks."""
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sanitize',action='store_true')
    args=parser.parse_args()
    root=Path(__file__).resolve().parents[1]
    compiler=os.environ.get('CXX','g++')
    flags=['-std=c++20','-Wall','-Wextra','-Werror','-Wconversion','-Wdouble-promotion','-pedantic','-fno-fast-math','-ffp-contract=off']
    flags+=['-O1','-g','-fsanitize=address,undefined','-fno-sanitize-recover=all','-fno-omit-frame-pointer','-no-pie'] if args.sanitize else ['-O3']
    with tempfile.TemporaryDirectory(prefix='terrain64-') as temp:
        fixture=Path(temp)/'grid.bin'; executable=Path(temp)/'terrain64-test'
        # Use the actual construction writer, not an imitation of the new reader.
        script="""import fs from 'node:fs';import {encodeElevationBinary} from './scripts/narco/elevationBinaryCodec.mjs';
const samples=new Float64Array([-3791.989746123456,-3276.900000000005,-10.125000000007,1.000000000001,2.000000000002,3.000000000003,4.000000000004,5.000000000005,6.000000000006]);
fs.writeFileSync(process.argv[1],encodeElevationBinary({width:3,height:3,bounds:{minLat:17.4998,maxLat:17.5,minLon:-88.19,maxLon:-88.1898},samples}));"""
        subprocess.run(['node','--input-type=module','-e',script,str(fixture)],cwd=root,check=True)
        # Exercise the actual regional baker, retaining all generated files only
        # inside the temporary fixture directory. No real L1/L2 source writes.
        bake="""import {constantTerrarium64Fixture} from './tests/fixtures/terrarium64Fixture.mjs';
import {bakeBelizeElevationAndRasters} from './scripts/narco/elevationBaker.mjs';
bakeBelizeElevationAndRasters(constantTerrarium64Fixture(process.argv[1]),[],process.argv[1]);"""
        subprocess.run(['node','--input-type=module','-e',bake,temp],cwd=root,check=True)
        legacy=root/'public/narco-world/regions/belize'
        sources=['native/terrain64/grid.cpp','native/terrain64/surface.cpp','native/geodesy64/wgs84.cpp','native/spatial64/triangleIndex.cpp','native/physics64/support.cpp','tests/native/terrain64_test.cpp']
        subprocess.run([compiler,'--version'],check=True)
        subprocess.run([compiler,*flags,*sources,'-o',str(executable)],cwd=root,check=True)
        result=subprocess.run([str(executable),str(fixture),str(Path(temp)/'elevation_belize.bin'),str(Path(temp)/'elevation_belize_city.bin'),str(legacy/'elevation_belize.bin'),str(legacy/'elevation_belize_city.bin')],cwd=root,capture_output=True,text=True)
        output=result.stdout
        print(output,end='',flush=True)
        if result.returncode:
            print(result.stderr,end='',flush=True)
            result.check_returncode()
        # Independent reference from WGS84 axis constants and controlled height.
        phi=math.radians(17.5);lam=math.radians(-88.19);h=-3791.989746123456+25.125
        a=6378137.;f=1/298.257223563;e2=2*f-f*f;n=a/math.sqrt(1-e2*math.sin(phi)**2)
        expected=((n+h)*math.cos(phi)*math.cos(lam),(n+h)*math.cos(phi)*math.sin(lam),(n*(1-e2)+h)*math.sin(phi))
        actual=tuple(map(float,next(line for line in output.splitlines() if line.startswith('NW ')).split()[1:]))
        error=math.dist(expected,actual)
        assert error<1e-8,error
        print(f'INDEPENDENT_WGS84_PASS error_m={error:.17g}')


if __name__=='__main__':
    main()
