/**
 * File: scripts/narco/globalLandMaskConstruction.mjs — offline native coastline index.
 * L1 -> L2 construction; no acquisition, runtime, renderer or mutable world state.
 * Input: Natural Earth v5.1.1 CRS84 Polygon/MultiPolygon, closed rings; output
 * exact binary64 vertices, two-degree cell parity, indexed edge references.
 * Consumers: buildGlobalLandMask.mjs, tests/global-land-mask-source.mjs.
 * Degrees, integer indices, deterministic input order. Reject malformed rings,
 * unsupported geometries and unsplit seam edges. No topology invention.
 * Shared piece edges cancel exactly; source generalization/known errors retained.
 * Knowledge artifacts/r178-orbit-audit.md; CHANGELOG v0.1.141-alpha. Candidate.
 */
export function constructGlobalLandMaskIndex(source){
  // Use original CRS84 binary64 coordinates without rounding or projection.
  if(source?.type!=='FeatureCollection'||source.crs?.properties?.name!=='urn:ogc:def:crs:OGC:1.3:CRS84'||!Array.isArray(source.features))throw Error('Invalid Natural Earth source');
  const vertices=[],uniqueEdges=new Map();
  let polygonCount=0,ringCount=0,pairedEdges=0;
  for(const feature of source.features){
    const geometry=feature.geometry;
    const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.type==='MultiPolygon'?geometry.coordinates:null;
    if(!polygons)throw Error('Unsupported Natural Earth geometry');
    for(const polygon of polygons){
      polygonCount++;
      for(const ring of polygon){
        ringCount++;
        if(ring.length<4||ring[0][0]!==ring[ring.length-1][0]||ring[0][1]!==ring[ring.length-1][1])throw Error('Unclosed source ring');
        const start=vertices.length/2;
        for(const point of ring){
          const [x,y]=point;
          if(point.length!==2||!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>180||Math.abs(y)>90)throw Error('Invalid source coordinate');
          vertices.push(x,y);
        }
        // Shared coincident piece boundaries cancel in the polygon parity union.
        // Retain all original vertex coordinates; only identical edges are paired.
        for(let i=0;i<ring.length-1;i++){
          const [x,y]=ring[i],[a,b]=ring[i+1];
          if(Math.abs(a-x)>180)throw Error('Unsplit antimeridian source edge');
          if(x===a&&y===b)continue;
          const first=x+','+y,second=a+','+b,key=first<second?first+'|'+second:second+'|'+first;
          if(uniqueEdges.has(key)){uniqueEdges.delete(key);pairedEdges++;}
          else uniqueEdges.set(key,start+i);
        }
      }
    }
  }
  const cols=180,rows=90,step=2,buckets=Array.from({length:cols*rows},()=>[]);
  const col=x=>Math.max(0,Math.min(cols-1,Math.floor((x+180)/step)));
  const row=y=>Math.max(0,Math.min(rows-1,Math.floor((y+90)/step)));
  const segments=[...uniqueEdges.values()];
  // Associate each edge with every cell intersecting its conservative bbox.
  for(const edge of segments){
    const x=vertices[edge*2],y=vertices[edge*2+1],a=vertices[edge*2+2],b=vertices[edge*2+3];
    for(let j=row(Math.min(y,b));j<=row(Math.max(y,b));j++)
      for(let i=col(Math.min(x,a));i<=col(Math.max(x,a));i++)buckets[j*cols+i].push(edge);
  }
  // Compute parity at the centre of every cell by a full independent scanline.
  // Runtime queries then follow a two-leg path entirely inside one cell.
  let inside='';
  for(let j=0;j<rows;j++){
    const y=-90+(j+.5)*step,crossings=[];
    for(const edge of segments){
      const x=vertices[edge*2],v=vertices[edge*2+1],a=vertices[edge*2+2],b=vertices[edge*2+3];
      if((v>y)!==(b>y))crossings.push(x+(a-x)*(y-v)/(b-v));
    }
    crossings.sort((a,b)=>a-b);
    let at=0;
    for(let i=0;i<cols;i++){
      const x=-180+(i+.5)*step;
      while(at<crossings.length&&crossings[at]<=x)at++;
      inside+=((crossings.length-at)&1)?'1':'0';
    }
  }
  const offsets=[0],edges=[];
  for(const bucket of buckets){
    for(const edge of bucket)edges.push(edge);
    offsets.push(edges.length);
  }
  return {vertices,offsets,edges,inside,polygonCount,ringCount,pairedEdges,segmentCount:segments.length};
}
