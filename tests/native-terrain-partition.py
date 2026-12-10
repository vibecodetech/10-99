#!/usr/bin/env python3
"""File: tests/native-terrain-partition.py — native source split/lineage regression.
Offline construction test, depends on partitionMaskedTerrainSource.py,
nativeTerrainSourceWindows.py, auditNativeTerrainPartition.py, rasterio/numpy,
replayNativeTerrainPartition.mts and pinned Node/tsx. Synthetic source coordinates
and declared metre elevations, no survey or game authority. Independently check
coverage, exact masks, scaled native bytes, native cross-window interpolation,
invalid contracts, tampering and failure cleanup. Temporary files only.
R80/R81 registers; world-reconstruction.md; errors propagate.
"""
import hashlib
import json
from pathlib import Path
import subprocess
import struct
import copy
import sys
import tempfile
from types import SimpleNamespace
import numpy as np
import rasterio
from rasterio.transform import from_origin
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/narco'))
from partitionMaskedTerrainSource import partition_source
from nativeTerrainSourceWindows import plan_windows
from auditNativeTerrainPartition import audit
from importRegionalElevation import digest


def fixture(path,scaled=True,bad=False):
    """Build original source independently with an odd shape and holes across cuts."""
    values=np.arange(19*17,dtype='int32').reshape(17,19)-180
    if not scaled:values=values.astype('float32')/4
    mask=np.full(values.shape,255,dtype='uint8');mask[7:10,8:11]=0;mask[0,0]=0
    if bad:values[-1,-1]=np.inf
    with rasterio.Env(GDAL_TIFF_INTERNAL_MASK=True),rasterio.open(path,'w',driver='GTiff',width=19,height=17,count=1,dtype=values.dtype,crs='EPSG:4326',transform=from_origin(12,-33,.00025,.00025),nodata=-9999) as ds:
        ds.write(values,1);ds.write_mask(mask);ds.update_tags(AREA_OR_POINT='Area',VERTICAL_DATUM='EPSG:3855')
        if scaled:ds.scales=(.1,);ds.offsets=(-2.5,)
    return int((mask!=0).sum())


def arguments(root,src,output,scaled=True):
    """Bind exact source and optional review identity to one research import."""
    args=SimpleNamespace(source=str(src),output=str(output),archive=str(root/'l1'),source_sha256=digest(src),max_pack_nodes=100,
        product_id='synthetic-test',surface_kind='DTM',vertical_datum='EPSG:3855',source_uri='fixture:original',attribution='Synthetic independent fixture',tile_cells=16,max_error=.01,assume_metres=True,area_centres=True,encoding_review=None,encoding_review_sha256=None)
    if scaled:
        p=root/'review.json';p.write_text(json.dumps(dict(schema=1,sourceSha256=args.source_sha256,productId=args.product_id,surfaceKind='DTM',verticalDatum='EPSG:3855',rawDataType='int32',scaleToMetres=.1,offsetM=-2.5,reference='Synthetic encoding review')))
        args.encoding_review=p;args.encoding_review_sha256=digest(p)
    return args


def provenance_rejections(src, manifest, reject):
    """Re-hash changed artifacts to exercise semantic admission, not stale hashes."""
    original=json.loads(manifest.read_text());root=manifest.parent
    first=original['entries'][0];child=root/first['source'];pack=root/first['pack']
    child_raw=child.read_bytes();pack_raw=pack.read_bytes()
    n=struct.unpack('<I',pack_raw[4:8])[0];header=pack_raw[8:8+n];payload=pack_raw[8+n:]
    forged=root/'semantic-tamper.json'

    def verify_tampered(m, raw=None):
        """The caller supplies a new valid hash, so only semantic checks can reject."""
        forged.write_bytes(raw if raw is not None else json.dumps(m).encode())
        reject(lambda:audit(src,forged,digest(forged)))

    def replace_header(m, meta, raw=None):
        """Preserve all payload words while replacing only source provenance."""
        raw=raw if raw is not None else json.dumps(meta,sort_keys=True,separators=(',',':')).encode()
        pack.write_bytes(b'RHE2'+struct.pack('<I',len(raw))+raw+payload)
        e=m['entries'][0];e['packSha256']=digest(pack);e['packBytes']=pack.stat().st_size

    # Each mutation leaves every sample word intact. Only the contract changes.
    for mutate in (lambda ds:ds.update_tags(VERTICAL_DATUM='EPSG:5773'),
                   lambda ds:ds.set_band_unit(1,'feet'),
                   lambda ds:ds.update_tags(AREA_OR_POINT='Point'),
                   lambda ds:ds.update_tags(1,review='changed'),
                   lambda ds:setattr(ds,'nodata',-8888)):
        m=copy.deepcopy(original);meta=json.loads(header)
        with rasterio.open(child,'r+') as ds:mutate(ds)
        m['entries'][0]['sourceSha256']=meta['sourceSha256']=digest(child)
        replace_header(m,meta);verify_tampered(m)
        child.write_bytes(child_raw);pack.write_bytes(pack_raw)
    # Header changes previously escaped the independent byte oracle.
    for key,value in [('sourceName','other.tif'),('verticalUnitEvidence','band-tag'),
                      ('verticalDatumEvidence','product-declaration'),('attribution',''),('sourceUri','')]:
        m=copy.deepcopy(original);meta=json.loads(header);meta[key]=value
        assert meta[key]!=json.loads(header)[key]
        replace_header(m,meta);verify_tampered(m);pack.write_bytes(pack_raw)
    # Duplicate fields cannot disappear during JSON parsing after re-hashing.
    m=copy.deepcopy(original);meta=json.loads(header)
    replace_header(m,meta,b'{"version":99,'+header[1:]);verify_tampered(m);pack.write_bytes(pack_raw)
    verify_tampered(original,b'{"schema":99,'+manifest.read_bytes()[1:])
    verify_tampered(original,b'{"nonfinite":1e999,'+manifest.read_bytes()[1:])
    verify_tampered(original,b'{"nonfinite":NaN,'+manifest.read_bytes()[1:])
    # A sidecar is not part of the exact authenticated TIFF. Audit must not
    # hide it by disabling directory discovery before checking dependencies.
    sidecar=Path(str(child)+'.aux.xml')
    sidecar.write_text('<PAMDataset><Metadata><MDI key="R81">external</MDI></Metadata></PAMDataset>')
    verify_tampered(original);sidecar.unlink()
    assert audit(src,manifest,digest(manifest))['verifiedNodes']==323


def run(root):
    negatives=0
    def reject(fn):
        nonlocal negatives
        try:fn()
        except (ValueError,FileExistsError):negatives+=1
        else:raise AssertionError('Invalid native partition admitted')
    # Independent occupancy matrix catches both overlaps and uncovered nodes.
    for w,h,limit in [(19,17,100),(4,2,4),(7,9,30),(2,100,50)]:
        coverage=np.zeros((h,w),dtype='uint8')
        for r,c,hh,ww in plan_windows(w,h,limit):
            assert hh*ww<=limit and min(hh,ww)>=2;coverage[r:r+hh,c:c+ww]+=1
        assert (coverage==1).all()
    for w,h,limit in [(1,4,4),(3,3,4),(100,100,10),(4,4,100_000_001),(4,4,True)]:reject(lambda:plan_windows(w,h,limit))
    results=[]
    for scaled in (True,False):
        src=root/('integer.tif' if scaled else 'float.tif');out=root/('integer' if scaled else 'float')
        valid=fixture(src,scaled);args=arguments(root,src,out,scaled)
        reject(lambda:partition_source(SimpleNamespace(**(vars(args)|{'source_sha256':'0'*64}))))
        reject(lambda:partition_source(SimpleNamespace(**(vars(args)|{'max_pack_nodes':3}))))
        reject(lambda:partition_source(SimpleNamespace(**(vars(args)|{'archive':str(out/'archive')}))))
        if scaled:reject(lambda:partition_source(SimpleNamespace(**(vars(args)|{'encoding_review_sha256':'0'*64}))))
        assert not out.exists()
        result=partition_source(args);manifest=out/'partition.json';mh=digest(manifest)
        assert result['manifestSha256']==mh and result['packs']>1
        report=audit(src,manifest,mh);assert report['verifiedNodes']==323 and report['valid']==valid and report['missing']==323-valid
        assert report['controls'] and any(v[2] is None for v in report['controls'])
        evidence=out/'audit.json';evidence.write_text(json.dumps(report,allow_nan=False))
        # Exercise real native mosaic across two-dimensional boundaries, including
        # the four-owner cell at the central partition junction.
        replay=subprocess.run(['node','--import','tsx','scripts/narco/replayNativeTerrainPartition.mts',str(manifest),mh,str(evidence),digest(evidence)],check=True,capture_output=True,text=True)
        results.append(json.loads(replay.stdout));reject(lambda:partition_source(args));reject(lambda:audit(src,manifest,'0'*64))
        m=json.loads(manifest.read_text());entry=m['entries'][0]
        pack=out/entry['pack'];original=pack.read_bytes();damaged=bytearray(original);damaged[-4:]=b'\x00\x00\x00\x00';pack.write_bytes(damaged)
        reject(lambda:audit(src,manifest,mh))
        # Even re-hashing a corrupted payload cannot bypass the raw source oracle.
        entry['packSha256']=digest(pack);tampered=out/'tampered.json';tampered.write_text(json.dumps(m));reject(lambda:audit(src,tampered,digest(tampered)));pack.write_bytes(original)
        assert digest(manifest)==mh
        if not scaled:provenance_rejections(src,manifest,reject)
    # An already-bounded parent uses the same lineage and native replay contract.
    src=root/'float.tif';out=root/'single';args=arguments(root,src,out,False);args.max_pack_nodes=1000
    result=partition_source(args);assert result['packs']==1
    manifest=out/'partition.json';report=audit(src,manifest,digest(manifest));assert len(report['controls'])==5
    evidence=out/'audit.json';evidence.write_text(json.dumps(report,allow_nan=False))
    replay=subprocess.run(['node','--import','tsx','scripts/narco/replayNativeTerrainPartition.mts',str(manifest),digest(manifest),str(evidence),digest(evidence)],check=True,capture_output=True,text=True)
    results.append(json.loads(replay.stdout))
    # A late valid nonfinite sample fails the transaction; the immutable original
    # archive survives and no child manifest remains available for admission.
    bad=root/'bad.tif';fixture(bad,False,True);out=root/'bad';a=arguments(root,bad,out,False)
    reject(lambda:partition_source(a));assert not out.exists();assert (root/'l1'/digest(bad)/bad.name).exists()
    print(json.dumps(dict(negative=negatives,positiveFixtures=3,plannerCases=4,nativeReplays=results)))


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as temp:run(Path(temp))
