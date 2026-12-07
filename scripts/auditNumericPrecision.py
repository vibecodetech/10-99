#!/usr/bin/env python3
"""File: scripts/auditNumericPrecision.py — explicit numeric precision inventory.
L1/L2/L3 engineering audit; owns lexical findings and NARE header/payload census.
Reads authored src, scripts, tests, native; no writes to sources, assets or runtime.
Depends on Python stdlib; consumer: precision policy and R112 register.
CLI --output directory, --strict; degree/metre fields decoded in native units.
Deterministic sorted inventory; rejects malformed NARE; strict fails on explicit
lower-precision production candidates. Lexical scanner includes comments and
strings, cannot prove absence of implicit conversions or GPU/third-party use.
No automatic classification of a candidate as a measured physical defect.
Tests: R112 audit run, strict negative control, source/asset integrity checks.
Knowledge: artifacts/numeric-precision-audit.md. Implemented audit, not migration.
"""
import argparse
import csv
import json
import math
import re
import struct
from collections import Counter
from pathlib import Path

# Separate explicit floating conversions from integral storage and source
# rounding. Integers can be exact; the literal owner mandate still requires review.
PATTERNS = {
    'float32-or-lower': re.compile(r'\b(?:Float32Array|Float32BufferAttribute|Float16Array|Float16BufferAttribute|(?:get|set)Float32|(?:get|set)Float16|float32|float16|f32|f16)\b|Math\.fround\b|[\"\'](?:[<>]f[24])[\"\']'),
    'float64': re.compile(r'\b(?:Float64Array|Float64BufferAttribute|(?:get|set)Float64|float64|f64)\b|[\"\'](?:[<>]f8)[\"\']'),
    'integer-or-byte-storage': re.compile(r'\b(?:[Uu]int(?:8|16|32)(?:Clamped)?Array|Int(?:8|16|32)Array|(?:get|set)(?:U?Int|Uint)(?:8|16|32)|uint(?:8|16|32)|int(?:8|16|32))\b'),
    'shader-precision': re.compile(r'\b(?:lowp|mediump|highp)\b|\b(?:uniform|varying|attribute)\s+(?:float|vec[234]|mat[234])\b'),
    'rounding-review': re.compile(r'\b(?:Math\.(?:round|floor|ceil|trunc|imul)|round6|toFixed|np\.round)\b|>>>\s*0\b'),
}
EXTS={'.ts','.tsx','.js','.mjs','.cjs','.py','.glsl','.vert','.frag','.wgsl','.cpp','.hpp','.c','.h','.cc','.hh','.cxx','.hxx','.comp','.cu'}
NATIVE_EXTS={'.cpp','.hpp','.c','.h','.cc','.hh','.cxx','.hxx','.comp','.cu'}
NATIVE_FLOAT=re.compile(r'\b(?:float|__half|float[234]|f16vec[234]|f32vec[234])\b|(?<![\w.])(?:[0-9]+\.[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?[fF]\b')
NATIVE_DOUBLE=re.compile(r'\b(?:double|dvec[234]|dmat[234])\b')


def scan(root):
    """Inventory each matching line and category, retaining exact path and line."""
    rows=[]; files=Counter()
    for scope in ('src','scripts','tests','native'):
        for path in sorted((root/scope).rglob('*')):
            if not path.is_file() or path.suffix not in EXTS or path.name==Path(__file__).name:
                continue
            files[scope]+=1
            for lineno,line in enumerate(path.read_text(encoding='utf-8').splitlines(),1):
                for category,pattern in PATTERNS.items():
                    if pattern.search(line) or (path.suffix in NATIVE_EXTS and ((category=='float32-or-lower' and NATIVE_FLOAT.search(line)) or (category=='float64' and NATIVE_DOUBLE.search(line)))):
                        rows.append({'scope':scope,'path':path.relative_to(root).as_posix(),'line':lineno,'category':category,'text':line.strip()})
    return files,rows


def nare(root):
    """Read actual deployed-format assets, not the newer writer's nominal schema."""
    records=[]
    for path in sorted((root/'public').rglob('elevation_*.bin')):
        data=path.read_bytes()
        if len(data)<16:
            raise ValueError(f'Truncated NARE header: {path}')
        magic,version,w,h=struct.unpack_from('<4I',data)
        if magic!=0x4e415245 or version not in (1,2,3):
            raise ValueError(f'Unknown NARE format: {path}')
        header,fmt={1:(48,'h'),2:(64,'f'),3:(72,'d')}[version]
        if version==3:
            if len(data)<header:raise ValueError(f'Truncated NARE v3: {path}')
            w,h=struct.unpack_from('<2Q',data,8)
        if w<2 or h<2 or len(data)!=header+struct.calcsize(fmt)*w*h:
            raise ValueError(f'Invalid payload: {path}')
        if version==1:
            south,north,west,east,scale,lo,hi=struct.unpack_from('<7f',data,16)
        elif version==3:
            south,north,west,east,lo,hi=struct.unpack_from('<6d',data,24);scale=1
        else:
            south,north,west,east=struct.unpack_from('<4d',data,16)
            lo,hi=struct.unpack_from('<2f',data,48);scale=1
        # Match production header constraints, while retaining v1 saturation evidence.
        if (not all(math.isfinite(v) for v in (south,north,west,east,scale,lo,hi))
            or not -90<=south<north<=90 or not -180<=west<east<=180
            or scale<=0 or lo>hi):
            raise ValueError(f'Invalid NARE metadata: {path}')
        values=[v[0] for v in struct.iter_unpack('<'+fmt,data[header:])]
        if not all(math.isfinite(v) for v in values):
            raise ValueError(f'Nonfinite payload: {path}')
        if version in (2,3) and (min(values)!=lo or max(values)!=hi):
            raise ValueError(f'NARE stored extrema mismatch: {path}')
        records.append(dict(path=path.relative_to(root).as_posix(),version=version,width=w,height=h,samples=w*h,bytes=len(data),bounds=[south,north,west,east],bounds_bits=32 if version==1 else 64,payload={1:'int16',2:'float32',3:'float64'}[version],scale_m=scale,header_min_m=lo,header_max_m=hi,decoded_min_m=min(values)*scale,decoded_max_m=max(values)*scale,saturated_min_count=values.count(-32768) if version==1 else None,saturated_max_count=values.count(32767) if version==1 else None))
    return records


def main():
    """Report known blockers. Strict is deliberately red on the present stack."""
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--strict',action='store_true')
    args=parser.parse_args();root=Path(__file__).resolve().parents[1]
    files,rows=scan(root);assets=nare(root);args.output.mkdir(parents=True,exist_ok=True)
    with (args.output/'precision-sites.csv').open('w',newline='',encoding='utf-8') as f:
        writer=csv.DictWriter(f,fieldnames=['scope','path','line','category','text']);writer.writeheader();writer.writerows(rows)
    summary={'files_scanned':dict(files),'matching_lines_by_scope_category':{s:dict(Counter(r['category'] for r in rows if r['scope']==s)) for s in files},'runtime_float32_candidate_files':len({r['path'] for r in rows if r['scope'] in ('src','native') and r['category']=='float32-or-lower'}),'assets':assets,'limitations':'Lexical inventory, including comments/strings. Native C/C++ tokens included; no claim of full semantic or vendor coverage. Strict failure is evidence of unresolved candidates, not proof that every match is an error.'}
    (args.output/'precision-summary.json').write_text(json.dumps(summary,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(summary,indent=2))
    # Even an empty scan cannot certify the existing WebGL architecture.
    blockers=any(r['scope']!='tests' and r['category']=='float32-or-lower' for r in rows) or any(a['payload']!='float64' or a['bounds_bits']!=64 for a in assets)
    if args.strict:
        print('STRICT 64-BIT COMPLIANCE: FAIL/BLOCKED' if blockers else 'STRICT 64-BIT COMPLIANCE: NOT VERIFIED (semantic and renderer gates required)')
        return 1
    return 0


if __name__=='__main__':
    raise SystemExit(main())
