#!/usr/bin/env python3
"""File: tests/native/test_precision_inventory.py — R113 audit regression.
Engineering fixture, no runtime or world-data writes. Depends on scripts/
auditNumericPrecision.py via importlib, stdlib; consumer manual R113 gate.
Owns temp synthetic NARE and C++ source; bytes, WGS84 degrees, metres.
Assert native narrowing is detected, malformed headers fail explicitly, v1
legacy saturation remains reportable. No full semantic certification.
Knowledge artifacts/numeric-precision-audit.md, native-renderer64.md. Implemented.
"""
import importlib.util
from pathlib import Path
import struct
import tempfile

root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('audit',root/'scripts/auditNumericPrecision.py')
audit=importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)

# Negative native precision witness, not production code or a policy exception.
with tempfile.TemporaryDirectory() as temp:
    base=Path(temp);(base/'native').mkdir();(base/'public').mkdir()
    (base/'native/witness.cpp').write_text('float forbidden=1.0f;\ndouble allowed=1.0;\n')
    files,rows=audit.scan(base)
    assert files['native']==1
    assert {(r['line'],r['category']) for r in rows}=={(1,'float32-or-lower'),(2,'float64')}
    # V1 header may legitimately record pre-saturation extrema; do not suppress it.
    file=base/'public/elevation_fixture.bin'
    data=struct.pack('<4I7f4x4h',0x4e415245,1,2,2,0,1,0,1,.1,-4000,2,-32768,0,10,20)
    file.write_bytes(data)
    assert audit.nare(base)[0]['saturated_min_count']==1
    invalid=[data[:12],data[:-1],data[:32]+struct.pack('<f',float('nan'))+data[36:],
             data[:16]+struct.pack('<f',100)+data[20:]]
    for bad in invalid:
        file.write_bytes(bad)
        try:audit.nare(base)
        except ValueError:continue
        raise AssertionError('malformed NARE accepted')
    # V2 header extrema must describe actual stored values.
    file.write_bytes(struct.pack('<4I4d2f8x4f',0x4e415245,2,2,2,0,1,0,1,0,4,0,1,2,3))
    try:audit.nare(base)
    except ValueError:pass
    else:raise AssertionError('invalid v2 extrema accepted')
    # Independently encode v3 without the production writer; keep physical bytes exact.
    values=(-10984.125000000007,8848.860000000003,3276.900000000005,-3791.989746123456)
    v3=struct.pack('<2I2Q6d4d',0x4e415245,3,2,2,0,1,0,1,min(values),max(values),*values)
    file.write_bytes(v3)
    record=audit.nare(base)[0]
    assert record['payload']=='float64' and record['decoded_min_m']==min(values) and record['decoded_max_m']==max(values)
    for bad in (v3[:-1],v3+bytes(8),v3[:8]+struct.pack('<Q',2**63)+v3[16:],v3[:56]+struct.pack('<d',-999)+v3[64:],v3[:72]+struct.pack('<d',float('nan'))+v3[80:]):
        file.write_bytes(bad)
        try:audit.nare(base)
        except ValueError:continue
        raise AssertionError('invalid v3 accepted')
print('PRECISION INVENTORY PASS: native narrowing, legacy and v3 independent controls')
