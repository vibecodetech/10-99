/**
 * File: src/world/coastlineSourcePolicy.ts — exact-source coastal ownership.
 * Purpose: replace a demonstrated inaccurate cold-start shoreline chord with
 * a construction-time copy of the persisted detailed coastline; prevent a
 * simplified overview from competing with the same detailed feature.
 * Layer L2 derived reference; immutable source remains in public/narco-world.
 * Depends on no runtime APIs. Consumer src/world/narcoHydrology.ts.
 * Public: COLD_DETAIL_COASTS, resolveCoastOwnership. WGS84 [lat,lon] degrees.
 * Deterministic, no IO; exact ordered endpoints and source ID identify coverage.
 * Unknown/reversed/different-endpoint features are not silently suppressed.
 * Limitation: one proven corridor; other conflicts require evidence, not blanket
 * nearest-source priority. New source endpoint drift requires re-review.
 * Tests: tests/coastal-building-ground.ts; knowledge world-reconstruction.md;
 * owner issue #1 MS1128-01; CHANGELOG.md. Status: implemented, CI pending.
 */
type Coord=readonly [number,number];
type CoastReference={sourceId:string;seedId:string;coords:readonly Coord[]};
export type CoastOwnership={key:string;priority:1|2|3};

// Verbatim L2 source c_1114744560, pack_r9_c5.json bz_r90_c58, blob
// dc05aef4fd097f9b568785d7488a57383639216a. Not an independent survey.
// The old seed chord cut 11 of 22 hotel vertices into the sea.
export const COLD_DETAIL_COASTS:readonly CoastReference[]=[{
 sourceId:'c_1114744560',seedId:'seed_detail_c_1114744560',
 coords:[
  [17.504222,-88.187877],
  [17.504344,-88.187866],
  [17.504565,-88.18787],
  [17.504584,-88.187868],
  [17.504594,-88.187866],
  [17.505147,-88.187783],
  [17.505903,-88.18768],
  [17.506079,-88.187658],
  [17.506205,-88.187642],
  [17.506379,-88.187512],
  [17.507049,-88.18732],
  [17.507084,-88.187312],
  [17.507111,-88.187307],
  [17.507163,-88.187285],
  [17.507216,-88.187269],
  [17.50724,-88.187261],
  [17.507286,-88.187246],
  [17.507324,-88.187232],
  [17.507368,-88.187214],
  [17.50742,-88.187201],
  [17.507499,-88.187182],
  [17.507757,-88.187113],
  [17.508007,-88.187032],
  [17.50806,-88.187023],
  [17.508098,-88.187016],
  [17.508395,-88.186933],
  [17.508427,-88.186925],
  [17.508796,-88.186847],
  [17.508837,-88.186839],
  [17.509197,-88.18673],
  [17.509291,-88.18672],
  [17.509412,-88.186697],
  [17.509501,-88.186664],
  [17.509592,-88.186638],
  [17.509698,-88.186637],
  [17.509805,-88.186663],
  [17.509865,-88.186681],
  [17.509946,-88.18669],
  [17.510179,-88.186704],
  [17.510346,-88.186704],
  [17.5105,-88.186696],
  [17.510564,-88.186721],
  [17.510617,-88.186725],
  [17.510706,-88.186706],
  [17.510775,-88.186716],
  [17.510788,-88.186718],
  [17.510867,-88.186725],
  [17.510978,-88.186715],
  [17.511069,-88.18669],
  [17.511115,-88.186697],
  [17.511153,-88.186738],
  [17.51121,-88.186796],
  [17.511247,-88.186831],
  [17.5113,-88.186861],
  [17.511353,-88.186903],
  [17.511401,-88.186942],
  [17.511664,-88.187234],
  [17.511734,-88.18732],
  [17.511583,-88.187604],
  [17.511956,-88.187937],
  [17.512129,-88.188091],
  [17.512283,-88.18823],
  [17.512424,-88.18839],
  [17.512532,-88.188541],
  [17.512653,-88.188711],
  [17.512828,-88.189027],
  [17.51293,-88.189223],
  [17.512972,-88.189304],
 ]
}];

function same(a:Coord|undefined,b:Coord|undefined):boolean{
 return Boolean(a&&b&&a[0]===b[0]&&a[1]===b[1]);
}

/** Match directed full-feature endpoints; never prefer a distant unrelated coast
 * merely because it has a more detailed source class. Source revision owns
 * updated intermediate points once its exact covered feature hydrates. */
export function resolveCoastOwnership(id:string,coords:readonly Coord[]):CoastOwnership|undefined{
 for(const ref of COLD_DETAIL_COASTS){
  if(!same(coords[0],ref.coords[0])||!same(coords.at(-1),ref.coords.at(-1)))continue;
  if(id===ref.sourceId)return {key:ref.sourceId,priority:3};
  if(id===ref.seedId)return {key:ref.sourceId,priority:2};
  if(id.startsWith('ov_c_'))return {key:ref.sourceId,priority:1};
 }
 return undefined;
}
