/**
 * File: scripts/narco/namedFacilityKind.mjs
 * Purpose: retain named public-service/commercial OSM source tags during acquisition.
 * Layer L1 -> L2 import; pure classification, no state, no IO.
 * Depends on: none. Consumer: belizeOsmExtractor.mjs; tests/urban-detail-repair.ts.
 * Public: namedFacilityKind. Units: source tag strings.
 * Contract: only named features; preserve explicit facility/shop/office type, no inferred name.
 * Non-responsibilities: source retrieval, occupancy inference, operator verification.
 * Limits: excludes unlisted amenity values; relations and multi-tenant sites require review.
 * Tests: tests/urban-detail-repair.ts; CHANGELOG.md; world-reconstruction.md.
 * Status: implemented, not yet used to rebuild legacy packages.
 */
const AMENITIES=new Set(['bank','atm','hospital','clinic','doctors','dentist','pharmacy','police','fire_station','school','college','university','kindergarten','marketplace','restaurant','cafe','fuel','library','post_office','townhall','community_centre','place_of_worship']);
export function namedFacilityKind(tags){
 if(!(tags.name||tags['name:en']||'').trim())return '';
 if(AMENITIES.has(tags.amenity))return tags.amenity;
 if(tags.shop&&tags.shop!=='no'&&tags.shop!=='vacant')return 'shop:'+tags.shop;
 if(tags.office&&tags.office!=='no'&&tags.office!=='vacant')return 'office:'+tags.office;
 if(['hotel','guest_house'].includes(tags.tourism))return tags.tourism;
 return '';
}
