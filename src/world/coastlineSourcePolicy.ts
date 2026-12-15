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
 * Limitation: explicitly proven corridors; other conflicts require evidence, not blanket
 * nearest-source priority. New source endpoint drift requires re-review.
 * Tests: tests/coastal-building-ground.ts; knowledge world-reconstruction.md;
 * owner issue #1 MS1128-01; R213 candidate adds archived Marine Parade chain.
 * CHANGELOG.md (next cumulative release); r213-coast-audit.md. Full CI pending.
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
},
// R213: exact directed source chain from pack_r9_c5.json (same blob above).
// The legacy Marine Parade chord crossed source land and water. Each archived
// overview feature is an ordered vertex subsequence of its detailed source.
{
 sourceId:'c_947451690',seedId:'seed_detail_c_947451690',
 coords:[
  [17.495595,-88.181188],
  [17.496268,-88.181228],
  [17.497171,-88.18132],
  [17.497971,-88.181389],
  [17.499364,-88.181488],
  [17.499898,-88.181532],
  [17.500282,-88.181566],
  [17.500488,-88.181599],
  [17.500721,-88.181745],
  [17.500873,-88.181904],
  [17.501008,-88.182117],
  [17.501067,-88.182252],
  [17.501098,-88.182443],
  [17.501078,-88.182784],
  [17.501007,-88.182985],
  [17.500843,-88.183275],
  [17.500632,-88.183616],
  [17.500613,-88.183706],
  [17.500617,-88.183802],
  [17.500649,-88.18387],
  [17.500745,-88.18397],
  [17.501004,-88.184272],
  [17.501179,-88.184578],
  [17.501264,-88.184711],
  [17.501349,-88.184924],
  [17.501391,-88.185006],
  [17.501389,-88.185077],
  [17.501388,-88.185156],
  [17.501437,-88.185391],
  [17.501458,-88.185502],
  [17.501484,-88.185762],
 ]
},
{
 sourceId:'c_1267738331',seedId:'seed_detail_c_1267738331',
 coords:[
  [17.501484,-88.185762],
  [17.501486,-88.185777],
 ]
},
{
 sourceId:'c_1267719106',seedId:'seed_detail_c_1267719106',
 coords:[
  [17.501486,-88.185777],
  [17.501545,-88.185972],
  [17.501601,-88.186113],
  [17.501688,-88.186228],
  [17.501809,-88.186389],
  [17.501831,-88.186369],
  [17.501844,-88.186386],
  [17.501862,-88.186371],
  [17.50191,-88.186413],
  [17.501895,-88.186433],
  [17.501912,-88.186452],
  [17.501901,-88.186469],
  [17.501965,-88.186504],
 ]
},
{
 sourceId:'c_1157344981',seedId:'seed_detail_c_1157344981',
 coords:[
  [17.501965,-88.186504],
  [17.502046,-88.186591],
  [17.502498,-88.187004],
  [17.502519,-88.186988],
  [17.502537,-88.187005],
  [17.502553,-88.186984],
  [17.5026,-88.187028],
  [17.502587,-88.187049],
  [17.502607,-88.187068],
  [17.50259,-88.187087],
  [17.502827,-88.187289],
  [17.503086,-88.187517],
  [17.5031,-88.187494],
  [17.503119,-88.187513],
  [17.503136,-88.18749],
  [17.503181,-88.187532],
  [17.503167,-88.187554],
  [17.503185,-88.18757],
  [17.503172,-88.187592],
  [17.503237,-88.187634],
  [17.503318,-88.187677],
  [17.503401,-88.187707],
  [17.503547,-88.187749],
  [17.503619,-88.18777],
  [17.503793,-88.187797],
  [17.503846,-88.187803],
  [17.503871,-88.187785],
  [17.503899,-88.187768],
  [17.503925,-88.18776],
  [17.503945,-88.187762],
  [17.503966,-88.187776],
  [17.503989,-88.187805],
  [17.503999,-88.18783],
  [17.504008,-88.187855],
  [17.504041,-88.187873],
  [17.50407,-88.187878],
  [17.504088,-88.187881],
  [17.504134,-88.187887],
  [17.504222,-88.187877],
 ]
}];

function same(a:Coord|undefined,b:Coord|undefined):boolean{
 return Boolean(a&&b&&a[0]===b[0]&&a[1]===b[1]);
}

// An overview may retire only if its exact ordered vertices occur in the
// trusted full feature. Shared endpoints alone do not prove the same coast.
function isOrderedSubsequence(coords:readonly Coord[],full:readonly Coord[]):boolean{
 if(coords.length<2)return false;
 let i=0;
 for(const point of full){
  if(i<coords.length&&same(point,coords[i]))i++;
 }
 return i===coords.length;
}

/** Match directed full-feature endpoints; never prefer a distant unrelated coast
 * merely because it has a more detailed source class. Source revision owns
 * updated intermediate points once its exact covered feature hydrates. */
export function resolveCoastOwnership(id:string,coords:readonly Coord[]):CoastOwnership|undefined{
 for(const ref of COLD_DETAIL_COASTS){
  if(!same(coords[0],ref.coords[0])||!same(coords.at(-1),ref.coords.at(-1)))continue;
  if(id===ref.sourceId)return {key:ref.sourceId,priority:3};
  if(id===ref.seedId)return {key:ref.sourceId,priority:2};
  if(id.startsWith('ov_c_')&&isOrderedSubsequence(coords,ref.coords))return {key:ref.sourceId,priority:1};
 }
 return undefined;
}
