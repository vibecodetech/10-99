/**
 * File: tests/fixtures/terrarium64Fixture.mjs — deterministic synthetic terrain source.
 * Test-only factory; owns generated PNGs under caller-owned temp directory.
 * Depends on scripts/narco/{sourceArchive,elevationDetailPolicy,pngCodec}.mjs;
 * consumed by elevation-baker-staging.mjs and scripts/testTerrain64.py via Node.
 * WGS84 degrees, explicit zoom/halo, exact encoded -4096 m samples. No real
 * acquisition, source alteration, survey authority or runtime dependency.
 * No silent fallback; errors propagate. Tests native-terrain64.md; R115 fixture.
 */
import fs from 'node:fs';
import path from 'node:path';
import {encodePngRgba} from '../../scripts/narco/pngCodec.mjs';
import {listTilesForBounds,BELIZE_BOUNDS,BELIZE_CITY_INSET_BOUNDS} from '../../scripts/narco/sourceArchive.mjs';
import {withTileHalo,NATIONAL_TERRARIUM_ZOOM,CITY_TERRARIUM_ZOOM} from '../../scripts/narco/elevationDetailPolicy.mjs';
export function constantTerrarium64Fixture(temp){
 // Every requested archive key uses the same losslessly encoded test tile.
 const rgba=new Uint8Array(256*256*4);
 for(let i=0;i<rgba.length;i+=4){rgba[i]=112;rgba[i+3]=255;}
 const filePath=path.join(temp,'tile.png');fs.writeFileSync(filePath,encodePngRgba(256,256,rgba));
 return [[BELIZE_BOUNDS,NATIONAL_TERRARIUM_ZOOM],[BELIZE_CITY_INSET_BOUNDS,CITY_TERRARIUM_ZOOM]]
  .flatMap(([bounds,z])=>withTileHalo(listTilesForBounds(bounds,z)).map(tile=>({...tile,filePath})));
}
