import {
  DEFAULT_SPAWN_BELIZE,
  WGS84_A,
  WGS84_B,
  WGS84_INV_F,
} from '../constants.ts';
import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {
  ecefToGeodetic,
  geodesicDistanceMeters,
  geodeticToEcef,
  getEnuBasis,
  getGeodeticNormal,
} from '../geodesy/wgs84.ts';
import {
  AMERICAS_ATLAS,
  BELIZE_CITY_LANDMARKS,
  BELIZE_CITY_STREETS,
  resolveLocationContext,
} from '../geospatial/americasAtlas.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {WorldCollisionSystem} from '../planet/worldCollisionSystem.ts';
import {
  StreamingDiagnostics,
  SurfaceCollisionSample,
  VerificationResult,
} from '../types.ts';
import {verifySurfaceParity} from './surfaceParity.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import {runtimeNetworkGuard} from '../world/runtimeNetworkGuard.ts';

/**
 * Executable In-Engine Scientific & Acceptance Verification Suite.
 * Evaluates live numerical accuracy against WGS84 geodetic benchmarks,
 * real-world city distances, elevation/bathymetry anchors, floating-origin
 * float stability, antipodal planetary gravity normals, Americas street/settlement
 * coverage, 10-99 Layer 2 Belize persistence, physical collision integrity,
 * and zero external geo calls.
 */
export function runPlanetVerificationSuite(
  pipeline: GeospatialPipeline,
  origin: FloatingOrigin,
  streaming: StreamingDiagnostics,
  collision?: WorldCollisionSystem,
  surfaceSample?: SurfaceCollisionSample | null,
  renderedElevM?: number | null,
): VerificationResult[] {
  const results: VerificationResult[] = [];

  // 1. WGS84 Oblate Spheroid Dimensions
  const eqDiamKm = (WGS84_A * 2) / 1000;
  const polDiamKm = (WGS84_B * 2) / 1000;
  const wgsPass =
    Math.abs(eqDiamKm - 12756.274) < 0.001 &&
    Math.abs(polDiamKm - 12713.505) < 0.001;
  results.push({
    id: 'wgs84-ellipsoid',
    title: 'WGS84 Oblate Spheroid Scale (1:1)',
    status: wgsPass ? 'PASS' : 'FAIL',
    measured: `Eq ${eqDiamKm.toFixed(3)} km · Pol ${polDiamKm.toFixed(3)} km · 1/f=${WGS84_INV_F.toFixed(3)}`,
    expected: 'Eq 12,756.274 km · Pol 12,713.505 km',
  });

  // 2. Geodetic <-> ECEF 64-Bit Round-Trip Accuracy across 7 Continents + Poles
  const testCoords = [
    {latDeg: 17.4958, lonDeg: -88.1862, altMeters: 2.1},
    {latDeg: 0, lonDeg: 0, altMeters: 0},
    {latDeg: 27.9881, lonDeg: 86.925, altMeters: 8848.86},
    {latDeg: -33.8688, lonDeg: 151.2093, altMeters: 42},
    {latDeg: -89.5, lonDeg: 25.0, altMeters: 2800},
    {latDeg: 89.5, lonDeg: -140.0, altMeters: 15},
  ];
  let maxRoundTripErrMeters = 0;
  for (const pt of testCoords) {
    const ecef = geodeticToEcef(pt.latDeg, pt.lonDeg, pt.altMeters);
    const back = ecefToGeodetic(ecef.x, ecef.y, ecef.z);
    const ecef2 = geodeticToEcef(back.latDeg, back.lonDeg, back.altMeters);
    const err = Math.hypot(
      ecef2.x - ecef.x,
      ecef2.y - ecef.y,
      ecef2.z - ecef.z,
    );
    if (err > maxRoundTripErrMeters) maxRoundTripErrMeters = err;
  }
  results.push({
    id: 'ecef-roundtrip',
    title: 'Geodetic ↔ ECEF Round-Trip Precision',
    status: maxRoundTripErrMeters < 1e-4 ? 'PASS' : 'FAIL',
    measured: `Max error ${maxRoundTripErrMeters.toExponential(2)} m`,
    expected: '< 1.0e-4 m across global poles & equator',
  });

  // 3. Real-World Geodesic Distances (Belize City <-> Miami & NYC <-> London)
  const belizeMiamiKm =
    geodesicDistanceMeters(
      {latDeg: 17.4958, lonDeg: -88.1862},
      {latDeg: 25.7617, lonDeg: -80.1918},
    ) / 1000;
  const nycLondonKm =
    geodesicDistanceMeters(
      {latDeg: 40.7128, lonDeg: -74.006},
      {latDeg: 51.5074, lonDeg: -0.1278},
    ) / 1000;
  const distPass =
    Math.abs(belizeMiamiKm - 1236.5) < 12 && Math.abs(nycLondonKm - 5585.2) < 15;
  results.push({
    id: 'real-distances',
    title: 'Real-World Geodesic Distances',
    status: distPass ? 'PASS' : 'FAIL',
    measured: `Belize–Miami ${belizeMiamiKm.toFixed(1)} km · NYC–London ${nycLondonKm.toFixed(1)} km`,
    expected: 'Belize–Miami ~1,236.5 km · NYC–London ~5,585.2 km',
  });

  // 4. Calibrated Global Elevation & Bathymetry Anchors
  const everestM = pipeline.sampleElevation(27.9881, 86.925);
  const belizeM = pipeline.sampleElevation(
    DEFAULT_SPAWN_BELIZE.latDeg,
    DEFAULT_SPAWN_BELIZE.lonDeg,
  );
  const marianaM = pipeline.sampleElevation(11.3733, 142.5917);
  const elevPass =
    everestM > 8200 &&
    everestM < 9500 &&
    belizeM > -1.0 &&
    belizeM < 12.0 &&
    marianaM < -9800;
  results.push({
    id: 'elevation-anchors',
    title: 'Global Topography & Bathymetry Anchors',
    status: elevPass ? 'PASS' : 'FAIL',
    measured: `Everest ${Math.round(everestM)}m · Belize ${belizeM.toFixed(1)}m · Mariana ${Math.round(marianaM)}m`,
    expected: 'Everest ~8,849m · Belize coastal · Mariana ~-10,984m',
  });

  // 5. Floating-Origin Sub-Millimetre Precision
  const testPointA = geodeticToEcef(17.4958, -88.1862, 2.0);
  const testPointB = geodeticToEcef(17.49581, -88.1862, 2.0);
  const trueDelta = Math.hypot(
    testPointB.x - testPointA.x,
    testPointB.y - testPointA.y,
    testPointB.z - testPointA.z,
  );
  const testOrigin = new FloatingOrigin();
  testOrigin.setOrigin(testPointA);
  const localA = testOrigin.ecefToLocal(testPointA);
  const localB = testOrigin.ecefToLocal(testPointB);
  const float32Delta = Math.hypot(
    Math.fround(localB.x) - Math.fround(localA.x),
    Math.fround(localB.y) - Math.fround(localA.y),
    Math.fround(localB.z) - Math.fround(localA.z),
  );
  const precisionErr = Math.abs(float32Delta - trueDelta);
  results.push({
    id: 'floating-origin',
    title: 'Floating-Origin 32-bit GPU Stability',
    status: precisionErr < 1e-4 ? 'PASS' : 'FAIL',
    measured: `Err ${precisionErr.toExponential(2)} m · Shifts ${origin.getShiftCount()}`,
    expected: '< 1.0e-4 m street-level precision',
  });

  // 6. Planetary Gravity & ENU Orthonormality (North & South Hemispheres)
  const belizeBasis = getEnuBasis(17.4958, -88.1862);
  const sydneyNormal = getGeodeticNormal(-33.8688, 151.2093);
  const antNormal = getGeodeticNormal(-82.0, 20.0);
  const dotEN =
    belizeBasis.east.x * belizeBasis.north.x +
    belizeBasis.east.y * belizeBasis.north.y +
    belizeBasis.east.z * belizeBasis.north.z;
  const dotNU =
    belizeBasis.north.x * belizeBasis.up.x +
    belizeBasis.north.y * belizeBasis.up.y +
    belizeBasis.north.z * belizeBasis.up.z;
  const gravPass =
    Math.abs(dotEN) < 1e-9 &&
    Math.abs(dotNU) < 1e-9 &&
    sydneyNormal.z < -0.5 &&
    antNormal.z < -0.98;
  results.push({
    id: 'gravity-orientation',
    title: 'Radial Planetary Gravity & Hemisphere Up-Vectors',
    status: gravPass ? 'PASS' : 'FAIL',
    measured: `ENU ortho ${Math.max(Math.abs(dotEN), Math.abs(dotNU)).toExponential(1)} · Syd.z=${sydneyNormal.z.toFixed(2)}`,
    expected: 'Orthonormal ENU (<1e-9), negative Z normal in S. Hemisphere',
  });

  // 7. Dynamic Cube-Sphere Streaming Health
  const streamPass = streaming.activeTiles >= 6 && streaming.visibleTriangles > 1000;
  results.push({
    id: 'quadtree-streaming',
    title: 'Dynamic Cube-Sphere Quadtree Streaming',
    status: streamPass ? 'PASS' : 'FAIL',
    measured: `${streaming.activeTiles} active · ${streaming.cachedTiles} cached · max LOD ${streaming.maxLodLevel}`,
    expected: '>= 6 active WGS84 quadtree patches streaming',
  });

  // 8. Americas Gazetteer & Belize City Street Resolution
  const belizeRec = AMERICAS_ATLAS.find((s) => s.id === 'belize-city') ?? null;
  const spawnCtx = resolveLocationContext(
    DEFAULT_SPAWN_BELIZE.latDeg,
    DEFAULT_SPAWN_BELIZE.lonDeg,
    belizeRec,
    BELIZE_CITY_STREETS,
    BELIZE_CITY_LANDMARKS,
  );
  const americasCountries = new Set(
    AMERICAS_ATLAS.filter((s) => s.isPrimaryRegion).map((s) => s.country),
  );
  const atlasPass =
    AMERICAS_ATLAS.length >= 85 &&
    americasCountries.size >= 25 &&
    Boolean(spawnCtx.activeStreet);
  results.push({
    id: 'americas-gazetteer-streets',
    title: 'Americas Gazetteer & Belize Street Resolution',
    status: atlasPass ? 'PASS' : 'FAIL',
    measured: `${AMERICAS_ATLAS.length} places · ${americasCountries.size} Americas countries · Spawn: ${spawnCtx.activeStreet ?? 'None'}`,
    expected: '>= 85 settlements/landmarks + valid Belize City street resolved',
  });

  // 9. Runtime Network Independence (Zero External Geographical Calls)
  const netStats = runtimeNetworkGuard.getStats();
  results.push({
    id: 'runtime-independence',
    title: 'Runtime External Geographical Independence',
    status: netStats.externalGeoAttempts > 0 ? 'FAIL' : 'NOT_VERIFIED',
    measured: `${netStats.externalGeoAttempts} external geo attempts · ${netStats.sameOriginNarcoLoads} 10-99 Layer 2 loads`,
    expected: '0 external requests; browser-level network trace required for PASS',
  });

  // 10. 10-99 Layer 2 Persistent Belize Repository & Binary DEM
  const belizeRegion = narcoWorldRepo.getBelizeRegion();
  const demGrids = pipeline.getPersistentDemGridCount();
  const repoPass =
    Boolean(belizeRegion) &&
    belizeRegion!.constructionStatus === 'READY' &&
    belizeRegion!.counts.chunks > 0 &&
    belizeRegion!.counts.roads > 0 &&
    belizeRegion!.counts.buildings > 0 &&
    demGrids >= 1;
  results.push({
    id: 'narco-layer2-belize',
    title: '10-99 Layer 2 Persistent Belize World & Binary DEM',
    status: repoPass ? 'PASS' : 'FAIL',
    measured: belizeRegion
      ? `${belizeRegion.counts.chunks} chunks · ${belizeRegion.counts.roads} roads · ${belizeRegion.counts.buildings} bldgs · ${demGrids} binary DEMs`
      : `Manifest loading · ${demGrids} DEMs`,
    expected: 'READY Belize manifest, >0 chunks/roads/buildings, >=1 binary DEM',
  });

  // A coastline dataset is not evidence that all global terrain elevations are measured.
  results.push({id:'orbital-source-coverage',title:'Global physical terrain source coverage',status:'NOT_VERIFIED',measured:'Natural Earth 5.1.1 coastline; global DEM incomplete; no orbital texture',expected:'Measured, datum-qualified terrain and validated geometry at every LOD'});

  // 11. Physical Infrastructure, Solid Building Colliders & Visual/Collider Parity
  if (collision) {
    const cStats = collision.getActiveStats();
    results.push(verifySurfaceParity(renderedElevM ?? null, surfaceSample ?? null));
    results.push({
      id: 'physical-collision-coverage',
      title: 'Regional Physical Collision Coverage',
      status: 'NOT_VERIFIED',
      measured: `${cStats.stripCount} strips · ${cStats.buildingCount} solid bldgs · ${cStats.barrierCount} rails`,
      expected: 'Independent traversal and regional geometry verification required',
    });
  }

  return results;
}
