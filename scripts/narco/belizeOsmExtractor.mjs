import {isBuriedSourceWaterway,waterwayOverviewRecord} from './surfaceWaterwayOverview.mjs';
import {rememberBuildingEntrance,buildingEntranceEvidence} from './buildingEntranceEvidence.mjs';
import {sourceMilepost} from './sourceMilepost.mjs';
import {buildingHeight} from './buildingHeight.mjs';
import {waterwayWidth} from './waterwayWidth.mjs';
import {roadSemantics} from './roadSemantics.mjs';
import {captureCivilNode,captureCivilWay,roadSourceGeometry} from './civilSourceEvidence.mjs';
import {sourceCoverageCells} from './civilSourceCoverage.mjs';
import {createCivilRelationCollector,relationCoverage} from './civilRelationEvidence.mjs';
import {captureSiteNode,captureSiteWay,siteCoverage,siteTags} from './siteSourceEvidence.mjs';
import {createSiteRelationCollector} from './siteRelationEvidence.mjs';
import {fallbackRoadWidthM} from '../../src/world/roadWidthDefaults.mjs';
import {namedFacilityKind} from './namedFacilityKind.mjs';
import {validSiteRing} from './siteRingGeometry.mjs';
/**
 * NARCO System A — Belize OpenStreetMap Feature Extractor & Chunker
 *
 * Purpose:
 *   Reads Layer 1 `belize-latest.osm.pbf` in two streaming passes and converts
 *   every mapped Belize settlement, peak, road, bridge, building footprint,
 *   waterway, coastline, reef, and natural/landuse area into deterministic
 *   0.02 deg x 0.02 deg NARCO chunk buckets, overview vectors, and search index.
 * Responsibilities:
 *   - Classify OSM nodes and ways into NARCO-native geographical structures.
 *   - Preserve native PBF node coordinates in detailed records; round only
 *     existing presentation/metadata coordinates where explicitly requested.
 *   - Assign road segments to every actually intersected chunk, not only
 *     chunks containing a vertex. Civil area coverage is conservative.
 *   - Retain crossing/kerb/refuge/island/area tags and native source refs.
 *   - Preserve local land-cover rings and finite waterway coverage; only
 *     overview vectors are simplified. Cycleways retain actual path class.
 *     Reject incomplete areas; tests/osm-pbf-extraction.mjs exercises import.
 *     Incomplete civil evidence is not geometry; no inferred source detail.
 * Dependencies:
 *   - ./osmPbfDecoder.mjs, ./sourceArchive.mjs, ./roadSemantics.mjs.
 *   - Road widths retain provenance, lane count, service subtype and direction.
 *   - v0.1.50 uses src/world/roadWidthDefaults.mjs for missing source widths.
 *     Existing persisted packages require a reviewed reconstruction run.
 * File: scripts/narco/belizeOsmExtractor.mjs; L1 -> L2 data extraction.
 * Depends also on namedFacilityKind.mjs, civilSourceEvidence.mjs and
 * civilSourceCoverage.mjs, civilRelationEvidence.mjs, siteSourceEvidence.mjs
 * and siteRelationEvidence.mjs; consumer belizeWorldBuilder.mjs.
 * Native architecture/water evidence is preserved separately; incomplete
 * building outlines cannot become solid geometry. Tests site-source-evidence.mjs.
 * Tests civil-source-evidence.mjs; world-reconstruction.md. Uncommitted
 * acquisition/schema repair; source packs not regenerated.
 * New named facility/milepost metadata is preserved; no guessed identities.
 * Building footprints retain every source vertex in new imports.
 * Tests: urban-detail-repair.ts; CHANGELOG.md (0.1.11-alpha).
 * Invariants:
 *   - Build/import-time Node.js tool only; zero runtime browser dependency.
 *   - Output ordering is deterministic across identical source inputs.
 * Limitations:
 *   - Processes nodes and ways within `BELIZE_BOUNDS`.
  * surfaceWaterwayOverview.mjs excludes explicit buried culverts from exposed overview; detailed source retained.
 */

import {decodeOsmPbfFile} from './osmPbfDecoder.mjs';
import {BELIZE_BOUNDS} from './sourceArchive.mjs';

export const CHUNK_DEG = 0.02;

const VALID_HIGHWAYS = new Set([
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified',
  'residential', 'living_street', 'service', 'pedestrian', 'footway', 'track',
  'path', 'cycleway', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link',
]);
const OVERVIEW_HIGHWAYS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
const VALID_PLACES = new Set([
  'city', 'town', 'village', 'hamlet', 'suburb', 'neighbourhood', 'quarter',
  'island', 'islet', 'archipelago', 'locality',
]);
const VALID_WATERWAYS = new Set(['river', 'stream', 'canal', 'creek', 'drain', 'waterfall']);
const VALID_NATURAL = new Set([
  'wood', 'forest', 'wetland', 'scrub', 'grassland', 'beach', 'sand',
  'mangrove', 'water', 'reef', 'shoal', 'bay', 'lagoon', 'glacier', 'valley',
]);
const VALID_LANDUSE = new Set([
  'forest', 'farmland', 'orchard', 'meadow', 'residential', 'commercial',
  'industrial', 'retail', 'recreation_ground', 'cemetery', 'grass', 'harbour',
]);

function round6(n) {
  return Math.round(n * 1e6) / 1e6;
}

function inBelize(lat, lon) {
  return (
    lat >= BELIZE_BOUNDS.minLat &&
    lat <= BELIZE_BOUNDS.maxLat &&
    lon >= BELIZE_BOUNDS.minLon &&
    lon <= BELIZE_BOUNDS.maxLon
  );
}

function ensureChunk(chunkMap, lat, lon) {
  const row = Math.floor((lat - BELIZE_BOUNDS.minLat) / CHUNK_DEG);
  const col = Math.floor((lon - BELIZE_BOUNDS.minLon) / CHUNK_DEG);
  return ensureChunkAtCell(chunkMap,row,col);
}

/** Source coverage already resolves exact indices; do not re-round a grid
 * edge through a geographic midpoint and accidentally select another cell. */
function ensureChunkAtCell(chunkMap,row,col) {
  const id = `bz_r${row}_c${col}`;
  let bucket = chunkMap.get(id);
  if (!bucket) {
    bucket = {
      id,
      row,
      col,
      bounds: {
        minLat: round6(BELIZE_BOUNDS.minLat + row * CHUNK_DEG),
        maxLat: round6(BELIZE_BOUNDS.minLat + (row + 1) * CHUNK_DEG),
        minLon: round6(BELIZE_BOUNDS.minLon + col * CHUNK_DEG),
        maxLon: round6(BELIZE_BOUNDS.minLon + (col + 1) * CHUNK_DEG),
      },
      roads: [],
      buildings: [],
      waterways: [],
      naturalAreas: [],
      pois: [],
      civilFeatures: [],
      siteFeatures: [],
    };
    chunkMap.set(id, bucket);
  }
  return bucket;
}

const sourceGrid={...BELIZE_BOUNDS,size:CHUNK_DEG};

/** Source identities stay unique across chunk copies. Missing references
 * remain explicit and unlocated source records are counted, not invented. */
function recordCivilEvidence(record,chunkMap,stats) {
  if(!record)return;
  const cells=record.sourceType==='relation'?relationCoverage(record,sourceGrid):sourceCoverageCells(record.coordinates,sourceGrid,record.geometryKind);
  if(!cells.length){stats.civilUnlocatedRecords++;return;}
  stats.civilSourceRecords++;
  if(record.geometryKind==='incomplete')stats.civilIncompleteRecords++;
  for(const [row,col] of cells)ensureChunkAtCell(chunkMap,row,col).civilFeatures.push(record);
}

/** Preserve native buildings, entrances, interior tags and water-area
 * records independently of legacy solid proxies and generalized land cover. */
function recordSiteEvidence(record,chunkMap,stats){
  if(!record)return;
  const cells=siteCoverage(record,sourceGrid);
  if(!cells.length){stats.siteUnlocatedRecords++;return;}
  stats.siteSourceRecords++;
  if(record.geometryKind==='incomplete'||record.relation?.issue)stats.siteIncompleteRecords++;
  for(const [row,col] of cells)ensureChunkAtCell(chunkMap,row,col).siteFeatures.push(record);
}

/** Overview simplification is presentation only; detailed source records
 * must never pass through this function. */
function simplifyPolyline(pts, minDistDeg) {
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  let last = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= minDistDeg) {
      out.push(p);
      last = p;
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}


export function extractBelizeOsm(pbfPath) {
  const nodeCoords = new Map();
  const entranceNodes = new Map();
  const civilRelations=createCivilRelationCollector();
  const siteRelations=createSiteRelationCollector();
  const searchEntries = [];
  const overviewPeaks = [];
  const chunkMap = new Map();
  const stats = {
    nodesParsed: 0,
    waysParsed: 0,
    roads: 0,
    bridges: 0,
    buildings: 0,
    waterways: 0,
    naturalAreas: 0,
    coastlines: 0,
    pois: 0,
    places: 0,
    peaks: 0,
    civilSourceRecords: 0,
    civilIncompleteRecords: 0,
    civilUnlocatedRecords: 0,
    roadPartialWays: 0,
    siteSourceRecords: 0,
    siteIncompleteRecords: 0,
    siteUnlocatedRecords: 0,
    buildingIncompleteOutlines: 0,
    naturalIncompleteAreas: 0,
  };

  decodeOsmPbfFile(pbfPath, {
    onRelation(id,members,tags){civilRelations.onRelation(id,members,tags);siteRelations.onRelation(id,members,tags);},
    onNode(id, lat, lon, tags) {
      stats.nodesParsed++;
      if (!inBelize(lat, lon)) return;
      // Native PBF precision is construction evidence, not map zoom.
      nodeCoords.set(id, [lat, lon]);
      if (!tags) return;
      // Shared boundary nodes persist with their owning building across chunk boundaries.
      rememberBuildingEntrance(entranceNodes,id,lat,lon,tags);
      recordCivilEvidence(captureCivilNode(id,lat,lon,tags),chunkMap,stats);
      recordSiteEvidence(captureSiteNode(id,lat,lon,tags),chunkMap,stats);

      const name = tags.name || tags['name:en'] || '';
      const {place, natural, aeroway, amenity, tourism, historic} = tags;

      const milestone=sourceMilepost(tags);
      if(milestone){
        // Retain actual source point; never interpolate mileposts along a road.
        const marker={id:`n_${id}`,name:`Mile ${milestone.mile}`,kind:'highway_milepost',lat:round6(lat),lon:round6(lon)};
        ensureChunk(chunkMap,lat,lon).pois.push({...marker,milepost:milestone});
        searchEntries.push({...marker,category:'road',region:'Belize'});
        stats.pois++;
        return;
      }
      if (place && VALID_PLACES.has(place) && name) {
        stats.places++;
        const pop = tags.population ? parseInt(tags.population.replace(/[^0-9]/g, ''), 10) : 0;
        searchEntries.push({
          id: `n_${id}`,
          name,
          kind: place,
          category: 'settlement',
          lat: round6(lat),
          lon: round6(lon),
          population: Number.isFinite(pop) ? pop : 0,
          region: tags['is_in:district'] || tags['addr:district'] || 'Belize',
        });
        ensureChunk(chunkMap, lat, lon).pois.push({
          id: `n_${id}`,
          name,
          kind: place,
          lat: round6(lat),
          lon: round6(lon),
        });
      } else if (
        (natural === 'peak' || natural === 'volcano' || natural === 'cave_entrance' || natural === 'waterfall') &&
        name
      ) {
        stats.peaks++;
        const ele = tags.ele ? parseFloat(tags.ele) : null;
        const entry = {
          id: `n_${id}`,
          name,
          kind: natural,
          category: 'landform',
          lat: round6(lat),
          lon: round6(lon),
          eleMeters: Number.isFinite(ele) ? ele : undefined,
          region: 'Belize',
        };
        searchEntries.push(entry);
        overviewPeaks.push(entry);
        ensureChunk(chunkMap, lat, lon).pois.push({
          id: `n_${id}`,
          name,
          kind: natural,
          lat: round6(lat),
          lon: round6(lon),
          eleMeters: entry.eleMeters,
        });
      } else if (
        name &&
        (namedFacilityKind(tags) || aeroway === 'aerodrome' ||
          aeroway === 'helipad' ||
          amenity === 'ferry_terminal' ||
          amenity === 'hospital' ||
          amenity === 'university' ||
          amenity === 'marketplace' ||
          tourism === 'attraction' ||
          tourism === 'viewpoint' ||
          historic === 'archaeological_site' ||
          historic === 'monument' ||
          tags.man_made === 'lighthouse')
      ) {
        stats.pois++;
        const kind = namedFacilityKind(tags) || aeroway || amenity || tourism || historic || tags.man_made || 'landmark';
        searchEntries.push({
          id: `n_${id}`,
          name,
          kind,
          category: aeroway ? 'transport' : 'landmark',
          lat: round6(lat),
          lon: round6(lon),
          region: 'Belize',
        });
        ensureChunk(chunkMap, lat, lon).pois.push({
          id: `n_${id}`,
          name,
          kind,
          lat: round6(lat),
          lon: round6(lon),
        });
      }
    },
  });

  const overviewHighways = [];
  const overviewWaterways = [];
  const overviewCoastlines = [];
  const overviewReefs = [];
  const namedRoadsSeen = new Set();

  decodeOsmPbfFile(pbfPath, {
    includeUntaggedWays:true,
    onWay(id, refs, tags) {
      civilRelations.onWay(id,refs,tags,nodeCoords);
      siteRelations.onWay(id,refs,tags,nodeCoords);
      // Untagged member ways supply geometry, not independent road records.
      if(!Object.keys(tags).length)return;
      stats.waysParsed++;
      // Capture explicit semantics even if the source way cannot yet form
      // a complete shape. Never turn missing refs into a connecting chord.
      const civil=captureCivilWay(id,refs,nodeCoords,tags);
      recordCivilEvidence(civil,chunkMap,stats);
      const site=captureSiteWay(id,refs,nodeCoords,tags);
      recordSiteEvidence(site,chunkMap,stats);
      // A missing/invalid outline remains source evidence, not a closed solid.
      if(site?.roles.includes('building_outline')&&site.geometryKind!=='area')stats.buildingIncompleteOutlines++;
      const pts = [];
      for (const ref of refs) {
        const c = nodeCoords.get(ref);
        if (c) pts.push(c);
      }
      if (pts.length < 2) return;

      const {highway, building, waterway, natural, landuse, aeroway} = tags;
      const name = tags.name || tags['name:en'] || '';

      const explicitArea=civil?.roles.some(role=>role==='island_area'||role==='pavement_area');
      if (!explicitArea && ((highway && VALID_HIGHWAYS.has(highway)) || aeroway === 'runway' || aeroway === 'taxiway')) {
        // Explicit mapped areas are retained above, not extruded as a
        // closed centerline ribbon. The future area planner owns surfaces.
        const sourceGeometry=roadSourceGeometry(id,refs,nodeCoords);
        if(!sourceGeometry.sourceGeometryComplete)stats.roadPartialWays++;
        const cls = highway || aeroway;
        const isBridge = Boolean(tags.bridge && tags.bridge !== 'no');
        const roadRecord = {
          id: `w_${id}`,
          name,
          ref: tags.ref || '',
          highway: cls,
          // Preserve raw lane/direction evidence before runtime geometry generation.
          ...roadSemantics(tags,fallbackRoadWidthM(cls,tags.service,tags.oneway)),
          bridge: isBridge,
          surface: tags.surface || '',
          ...sourceGeometry,
          sourceTags:siteTags(tags),
        };
        stats.roads++;
        if (isBridge) stats.bridges++;

        // Long straight source ways may cross a chunk without a vertex.
        // Persist the same source identity in every intersected cell.
        for(const [row,col] of sourceCoverageCells(roadRecord.coords,sourceGrid)) {
          ensureChunkAtCell(chunkMap,row,col).roads.push(roadRecord);
        }
        if (OVERVIEW_HIGHWAYS.has(cls) || aeroway === 'runway') {
          overviewHighways.push({
            name,
            ref: tags.ref || '',
            highway: cls,
            coords: simplifyPolyline(pts, 0.0018),
          });
        }
        if (name && (OVERVIEW_HIGHWAYS.has(cls) || cls === 'residential' || isBridge)) {
          const key = `${name.toLowerCase()}_${Math.round(pts[0][0] * 10)}_${Math.round(pts[0][1] * 10)}`;
          if (!namedRoadsSeen.has(key) && namedRoadsSeen.size < 2800) {
            namedRoadsSeen.add(key);
            const mid = pts[Math.floor(pts.length / 2)];
            searchEntries.push({
              id: `w_${id}`,
              name,
              kind: isBridge ? 'bridge' : cls,
              category: 'road',
              lat: mid[0],
              lon: mid[1],
              region: 'Belize',
            });
          }
        }
        return;
      }

      if (building && building !== 'no') {
        // Keep the prior incomplete record for repair; never bridge missing
        // vertices, or close an unclosed source outline into a phantom wall.
        if(site?.geometryKind!=='area')return;
        let sumLat = 0;
        let sumLon = 0;
        for (const p of pts) {
          sumLat += p[0];
          sumLon += p[1];
        }
        const cLat = round6(sumLat / pts.length);
        const cLon = round6(sumLon / pts.length);
        ensureChunk(chunkMap, cLat, cLon).buildings.push({
          id: `b_${id}`,
          name,
          kind: building,
          ...(namedFacilityKind(tags)?{facilityKind:namedFacilityKind(tags)}:{}),
          ...buildingHeight(tags),
          roofShape: tags['roof:shape'] || '',
          center: [cLat, cLon],
          // Preserve mapped architecture vertices, not overview simplification.
          footprint: pts,
          mappedEntrances: buildingEntranceEvidence(refs,entranceNodes),
        });
        stats.buildings++;
        // Named building ways participate in the internal Atlas immediately.
        if(name)searchEntries.push({id:`b_${id}`,name,kind:namedFacilityKind(tags)||building,category:'landmark',lat:cLat,lon:cLon,region:'Belize'});
        return;
      }

      if (natural === 'coastline') {
        stats.coastlines++;
        const geometry=roadSourceGeometry(id,refs,nodeCoords);
        overviewCoastlines.push(simplifyPolyline(geometry.coords, 0.0007));
        // Retain full coastline chords in every intersected cell, including
        // cells with no original coastline vertex. Overview stays generalized.
        const record={id:`c_${id}`,name:name||'Coastline',kind:'coastline',width:3,coords:geometry.coords};
        for(const [row,col] of sourceCoverageCells(record.coords,sourceGrid))ensureChunkAtCell(chunkMap,row,col).waterways.push(record);
        return;
      }

      if (waterway && VALID_WATERWAYS.has(waterway)) {
        stats.waterways++;
        const geometry=roadSourceGeometry(id,refs,nodeCoords);
        const wRec = {
          id: `rw_${id}`,
          name,
          kind: waterway,
          ...waterwayWidth(tags),
          // Preserve explicit enclosure evidence; unknown is not an open/closed assertion.
          ...(tags.covered==='yes'||tags.covered==='no'?{enclosure:{kind:tags.covered==='yes'?'covered':'open',source:'osm_covered',value:tags.covered}}:tags.tunnel==='culvert'?{enclosure:{kind:'covered',source:'osm_tunnel',value:tags.tunnel}}:{}),
          coords: geometry.coords,
        };
        // The physical channel uses the complete finite source run, never a
        // synthetic chord over missing interior nodes or vertex-only coverage.
        for(const [row,col] of sourceCoverageCells(wRec.coords,sourceGrid))ensureChunkAtCell(chunkMap,row,col).waterways.push(wRec);
        if ((waterway === 'river' || waterway === 'canal')&&!isBuriedSourceWaterway(wRec)) {
          overviewWaterways.push(waterwayOverviewRecord(wRec));
        }
        return;
      }

      const areaKind =
        (natural && VALID_NATURAL.has(natural) && natural) ||
        (landuse && VALID_LANDUSE.has(landuse) && landuse) ||
        '';
      if (areaKind) {
        // Local land cover is physical input. The former 0.00035-degree
        // simplification dropped features spaced ~39 m apart in Belize City.
        // Reject incomplete rings before constructing a false closing chord.
        const native=refs.map(ref=>nodeCoords.get(ref)??null);
        if(!validSiteRing(refs,native)){stats.naturalIncompleteAreas++;return;}
        stats.naturalAreas++;
        if (areaKind === 'reef' || areaKind === 'shoal') overviewReefs.push(simplifyPolyline(pts, 0.0015));
        const mid = native[Math.floor(native.length / 2)];
        // Single owner preserves existing vegetation ownership. Exact area
        // clipping/props across multiple chunks remains a separate task.
        ensureChunk(chunkMap, mid[0], mid[1]).naturalAreas.push({id:`na_${id}`,name,kind:areaKind,coords:native});
      }
    },
  });

  // Resolve selected relations only after all member ways have arrived.
  // No member is treated as an independent surface simply because it closes.
  for(const relation of civilRelations.records())recordCivilEvidence(relation,chunkMap,stats);
  for(const relation of siteRelations.records(nodeCoords))recordSiteEvidence(relation,chunkMap,stats);

  const rankKind = (e) => {
    if (e.kind === 'city') return 0;
    if (e.kind === 'town') return 1;
    if (e.kind === 'peak' || e.kind === 'island') return 2;
    if (e.kind === 'village') return 3;
    if (e.category === 'transport' || e.category === 'landmark') return 4;
    if (e.kind === 'hamlet' || e.kind === 'suburb') return 5;
    if (e.kind === 'bridge') return 6;
    return 7;
  };
  searchEntries.sort((a, b) => rankKind(a) - rankKind(b) || a.name.localeCompare(b.name));

  return {
    stats,
    chunkMap,
    searchEntries,
    overview: {
      bounds: BELIZE_BOUNDS,
      highways: overviewHighways,
      waterways: overviewWaterways,
      coastlines: overviewCoastlines,
      reefs: overviewReefs,
      peaks: overviewPeaks,
      settlements: searchEntries.filter(
        (e) =>
          e.category === 'settlement' &&
          (e.kind === 'city' || e.kind === 'town' || e.kind === 'village' || e.kind === 'island')
      ),
    },
  };
}
