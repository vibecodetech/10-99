/**
 * File: src/geospatial/americasAtlas.ts — embedded gazetteer and legacy layouts.
 * Purpose: offline source anchors, fallback layouts and location context.
 * Layer/state: immutable reference atlas; no mesh, collision or source ownership.
 * Responsibilities: gazetteer, labels, provisional settlement layout, HUD context.
 * Non-responsibilities: surveyed boundaries, terrain, road geometry or routing.
 * Depends on ../types.ts, ./worldVectorData.ts, ./atlasSpatialMetric.ts.
 * Consumers: ../planet/settlementBuilder.ts and ../planet/earthSceneScript.ts;
 * remaining static consumers require full checkout inventory regeneration.
 * Public: existing atlas, layout and location query contracts.
 * Units: WGS84 degrees, ellipsoid distances, local ENU metres.
 * Deterministic; no runtime network or persistent mutation.
 * Failures: invalid spatial queries throw; antipodal distance fallback inherited.
 * Limits: source anchors and fallback layouts are provisional; country polygon
 * and surveyed terrain are outside this module's remit.
 * Tests: tests/atlas-national-scale.ts; geodesy-physics.md; R33 register.
 * Status: uncommitted query extraction; legacy data decomposition outstanding.
 */
import {createAtlasSpatialFrame,projectAtlasPoint,measureAtlasPoint,nearestAtlasPoint,atlasPointsInRadius} from './atlasSpatialMetric.ts';
import {
  ArchitecturalStyle,
  LandmarkSpec,
  LocationContext,
  LocationPreset,
  SettlementKind,
  SettlementRecord,
  StreetSegmentSpec,
} from '../types.ts';
import {findNearestHighway} from './worldVectorData.ts';


/**
 * Compact tuple format to keep the embedded offline Americas & Global Gazetteer
 * readable, deterministic, and lightweight with zero external network calls.
 */
type RawSettlement = readonly [
  id: string,
  name: string,
  kind: SettlementKind,
  country: string,
  region: string,
  continent: string,
  latDeg: number,
  lonDeg: number,
  population: number,
  elevationDesc: string,
  style: ArchitecturalStyle,
  isPrimaryRegion: boolean,
  summary: string,
  streets: readonly string[],
  landmarks: readonly string[],
];

/**
 * Belize City surveyed coastal waterfront street network in local ENU metres
 * relative to DEFAULT_SPAWN_BELIZE (17.4958°N, -88.1862°W).
 * Shared identically by SettlementBuilder (3D roads + corner signs),
 * MinimapView (street vectors + labels), and resolveLocationContext().
 */
export const BELIZE_CITY_STREETS: readonly StreetSegmentSpec[] = [
  // Historic Southside Downtown Core (strictly dry land, stopping cleanly at Haulover Creek ramps)
  {name: 'Regent St', e1: -20, n1: -165, e2: -20, n2: 70, width: 9.6, tier: 'primary'},
  {name: 'Belize Swing Bridge', e1: -20, n1: 70, e2: -20, n2: 164, width: 10.0, tier: 'primary', isBridge: true},
  {name: 'Albert St', e1: -95, n1: -168, e2: -95, n2: 70, width: 10.2, tier: 'primary'},
  {name: 'Southern Foreshore', e1: 65, n1: -148, e2: 65, n2: 68, width: 8.8, tier: 'waterfront'},
  {name: 'Bishop St', e1: -158, n1: -12, e2: 108, n2: -12, width: 7.4, tier: 'secondary'},
  {name: 'King St', e1: -170, n1: -48, e2: 112, n2: -48, width: 8.4, tier: 'secondary'},
  {name: 'Church St', e1: -168, n1: 24, e2: 118, n2: 24, width: 8.4, tier: 'secondary'},
  {name: 'Water Lane', e1: -164, n1: -112, e2: 92, n2: -112, width: 7.4, tier: 'secondary'},
  {name: 'South St', e1: -162, n1: -150, e2: 65, n2: -150, width: 7.6, tier: 'secondary'},
  {name: 'Orange St', e1: -158, n1: -155, e2: -158, n2: 68, width: 8.6, tier: 'secondary'},
  // Southside Outbound Arterials & National Highway Connections
  {name: 'Cemetery Rd', e1: -95, n1: -48, e2: -360, n2: -135, width: 10.4, tier: 'primary'},
  {name: 'George Price Highway', e1: -360, n1: -135, e2: -760, n2: -220, width: 12.0, tier: 'highway'},
  {name: 'Central American Blvd', e1: -340, n1: -320, e2: -340, n2: 240, width: 11.4, tier: 'highway'},
  // Historic Northside & Fort George District
  {name: 'North Front St', e1: -185, n1: 164, e2: 176, n2: 164, width: 9.8, tier: 'primary'},
  {name: 'Queen St', e1: -20, n1: 164, e2: -20, n2: 335, width: 9.8, tier: 'primary'},
  {name: 'Marine Parade', e1: 72, n1: 164, e2: 230, n2: 218, width: 8.8, tier: 'waterfront'},
  {name: 'Cork St', e1: 88, n1: 164, e2: 88, n2: 282, width: 7.8, tier: 'secondary'},
  {name: 'Fort St', e1: 88, n1: 222, e2: 226, n2: 222, width: 7.6, tier: 'secondary'},
  {name: 'New Rd', e1: -20, n1: 232, e2: -175, n2: 318, width: 8.4, tier: 'secondary'},
  {name: 'Freetown Rd', e1: -20, n1: 232, e2: -340, n2: 340, width: 10.4, tier: 'primary'},
  {name: 'Philip Goldson Highway', e1: -340, n1: 340, e2: -720, n2: 560, width: 12.0, tier: 'highway'},
];

/**
 * Belize City real-world coastal landmarks anchored in local ENU metres.
 */
export const BELIZE_CITY_LANDMARKS: readonly LandmarkSpec[] = [
  {
    name: 'Belize Swing Bridge',
    subtitle: 'Haulover Creek · Built 1923',
    kind: 'bridge',
    eastM: -20,
    northM: 119,
    description: 'Historic manually operated steel swing bridge linking Northside and Southside Belize City.',
  },
  {
    name: 'Baron Bliss Lighthouse',
    subtitle: 'Fort George Point · Est. 1885',
    kind: 'lighthouse',
    eastM: 245,
    northM: 215,
    description: 'Iconic white-and-red harbor beacon and tomb overlooking the Caribbean channel.',
  },
  {
    name: "St. John's Cathedral",
    subtitle: 'Regent St & Albert St · Est. 1812',
    kind: 'cathedral',
    eastM: -56,
    northM: -102,
    description: 'Oldest Anglican cathedral in Central America, built from London ship-ballast brick.',
  },
  {
    name: 'Supreme Court of Belize',
    subtitle: 'Regent St · Colonial Courthouse',
    kind: 'civic',
    eastM: 26,
    northM: 48,
    description: 'White colonnaded neoclassical courthouse facing Battlefield Park and Haulover Creek.',
  },
  {
    name: 'Government House',
    subtitle: 'House of Culture · Regent St · 1814',
    kind: 'civic',
    eastM: 105,
    northM: -76,
    description: 'Historic waterfront colonial residence along Southern Foreshore and Regent Street.',
  },
  {
    name: 'Bliss Center',
    subtitle: 'Southern Foreshore · Waterfront Arts',
    kind: 'civic',
    eastM: 106,
    northM: 48,
    description: 'Coastal performing arts institute and museum beside the Caribbean Sea promenade.',
  },
  {
    name: 'Battlefield Park',
    subtitle: 'Regent St & Albert St · Civic Square',
    kind: 'plaza',
    eastM: -55,
    northM: 48,
    description: 'Central shaded civic plaza framed by mahogany palms and historic downtown storefronts.',
  },
  {
    name: 'Fort George Tourism Village',
    subtitle: 'North Front St & Marine Parade',
    kind: 'harbor',
    eastM: 152,
    northM: 238,
    description: 'Northside waterfront piers and colonial pastel pavilions along the harbor entrance.',
  },
];

const RAW_SETTLEMENTS: readonly RawSettlement[] = [
  // =========================================================================
  // BELIZE — Dense Capital, Cities, Towns, Villages & Natural Landmarks
  // =========================================================================
  [
    'belize-city', 'Belize City', 'city', 'Belize', 'Belize District', 'North America',
    17.4958, -88.1862, 67_000, '~2 m ASL (Coastal)', 'caribbean_colonial', true,
    'Historic Caribbean port at the mouth of Haulover Creek; primary coastal waterfront district.',
    ['Regent St', 'Albert St', 'Southern Foreshore', 'North Front St', 'Queen St', 'Marine Parade', 'King St', 'Church St'],
    ['Belize Swing Bridge', 'Baron Bliss Lighthouse', "St. John's Cathedral", 'Supreme Court of Belize', 'Government House', 'Battlefield Park'],
  ],
  [
    'belmopan', 'Belmopan', 'capital', 'Belize', 'Cayo District', 'North America',
    17.251, -88.759, 26_000, '~76 m ASL', 'caribbean_colonial', true,
    'Planned inland national capital of Belize ringed by Maya Mountain foothills.',
    ['Ring Rd', 'Independence Plaza', 'Constitution Dr', 'Hummingbird Ave', 'Forest Dr', 'Market Square'],
    ['National Assembly Building', 'Independence Plaza', 'Guanacaste National Park', 'Belmopan Market'],
  ],
  [
    'san-ignacio', 'San Ignacio', 'town', 'Belize', 'Cayo District', 'North America',
    17.1588, -89.0696, 23_000, '~82 m ASL', 'caribbean_colonial', true,
    'Vibrant Macal River valley town near Cahal Pech and the Maya Highlands.',
    ['Burns Ave', 'Joseph Andrews Dr', 'Hudson St', 'West St', 'Buena Vista St', 'Savannah St'],
    ['Hawkesworth Suspension Bridge', 'Cahal Pech Maya Site', 'San Ignacio Market', 'Macal Riverfront'],
  ],
  [
    'santa-elena-bz', 'Santa Elena', 'town', 'Belize', 'Cayo District', 'North America',
    17.1636, -89.0619, 10_500, '~88 m ASL', 'caribbean_colonial', true,
    'Twin hillside town across the Hawkesworth Bridge from San Ignacio.',
    ['George Price Hwy', 'La Loma Luz Blvd', 'Carillo Puerto Ave', 'Perez St', 'Hillview St'],
    ['Hawkesworth Bridge East Approach', 'La Loma Luz Ridge', 'Macal River Overlook'],
  ],
  [
    'san-pedro-bz', 'San Pedro', 'town', 'Belize', 'Ambergris Caye, Belize', 'North America',
    17.9214, -87.9611, 21_000, '~2 m ASL (Island)', 'coastal_village', true,
    'Barrier-reef island town on Ambergris Caye lined with sandy coral lanes and piers.',
    ['Barrier Reef Dr', 'Pescador Dr', 'Coconut Dr', 'Caribena St', 'Buccaneer St', 'Tarpon St'],
    ['Central Park & Pier', 'San Pedro Catholic Church', 'Boca del Rio Channel', 'Hol Chan Reef Approach'],
  ],
  [
    'caye-caulker', 'Caye Caulker Village', 'village', 'Belize', 'Belize District', 'North America',
    17.7438, -88.0258, 2_200, '~1 m ASL (Caye)', 'coastal_village', true,
    'Laid-back limestone coral island village famous for The Split channel.',
    ['Front St', 'Avenida Hicaco', 'Avenida Langosta', 'Calle del Sol', 'Luciano Reyes St'],
    ['The Split Channel', 'Caye Caulker Pier', 'Tarpon Feeding Dock'],
  ],
  [
    'orange-walk', 'Orange Walk Town', 'town', 'Belize', 'Orange Walk District', 'North America',
    18.0812, -88.5633, 15_500, '~14 m ASL', 'caribbean_colonial', true,
    'Sugar-cane capital on the New River leading upstream to Lamanai.',
    ['Queen Victoria Ave', 'Belize-Corozal Rd', 'Main St', 'Park St', 'St. Peter St', 'Lovers Ln'],
    ['Central Park Clock Tower', 'New River Boat Landing', 'Fort Cairns Historic Site'],
  ],
  [
    'corozal-town', 'Corozal Town', 'town', 'Belize', 'Corozal District', 'North America',
    18.3938, -88.3885, 13_500, '~5 m ASL (Bay)', 'caribbean_colonial', true,
    'Northern Belize bayfront town overlooking Chetumal Bay near Santa Rita.',
    ['1st Ave (Bayfront)', '4th Ave', '5th Ave', '7th Ave', 'College Rd', 'Santa Rita Rd'],
    ['Corozal Bay Seawall', 'Fort Barlee Ruins', 'Santa Rita Maya Site', 'Town Hall Plaza'],
  ],
  [
    'dangriga', 'Dangriga', 'town', 'Belize', 'Stann Creek District', 'North America',
    16.9692, -88.2321, 11_000, '~3 m ASL (Coastal)', 'caribbean_colonial', true,
    'Cultural heart of Belizean Garifuna heritage along North Stann Creek.',
    ['St. Vincent St', 'Commerce St', 'Ecumenical Dr', 'Havana St', 'Front St', 'Riverside St'],
    ['Drums of Our Fathers Monument', 'North Stann Creek Bridge', 'Gulisi Garifuna Museum'],
  ],
  [
    'placencia', 'Placencia Village', 'village', 'Belize', 'Stann Creek District', 'North America',
    16.5142, -88.3665, 2_100, '~2 m ASL (Peninsula)', 'coastal_village', true,
    'Narrow Caribbean peninsula fishing village anchored by its pedestrian sidewalk.',
    ['Placencia Sidewalk', 'Main Peninsula Rd', 'Sunset Pointe Rd', 'Harbor Walk'],
    ['Placencia Municipal Pier', 'Placencia Sidewalk', 'Placencia Lagoon Marina'],
  ],
  [
    'hopkins', 'Hopkins Village', 'village', 'Belize', 'Stann Creek District', 'North America',
    16.8669, -88.2836, 1_800, '~2 m ASL (Beach)', 'coastal_village', true,
    'Garifuna coastal village stretching along palm-lined Commerce Bight.',
    ['Hopkins Main Rd', 'Northside Beach Rd', 'Southside Beach Rd', 'Sittee River Rd'],
    ['Hopkins Beachfront', 'Lebeha Drumming Center', 'Commerce Bight Pier'],
  ],
  [
    'punta-gorda', 'Punta Gorda', 'town', 'Belize', 'Toledo District', 'North America',
    16.0984, -88.8097, 6_200, '~8 m ASL (Gulf of Honduras)', 'caribbean_colonial', true,
    'Southernmost Belizean coastal port looking across the Gulf of Honduras.',
    ['Front St', 'Main St', 'Prince St', 'Queen St', 'Jose Maria Nunez St', 'West St'],
    ['Punta Gorda Clock Tower', 'Central Wharf', 'Toledo Market Square'],
  ],
  [
    'ladyville', 'Ladyville', 'village', 'Belize', 'Belize District', 'North America',
    17.5562, -88.2906, 6_500, '~6 m ASL', 'caribbean_colonial', true,
    'Growing Belize River valley village home to Philip S. W. Goldson International Airport.',
    ['Philip Goldson Hwy', 'Airport Rd', 'Marage Rd', 'Perez Rd', 'Vista del Mar Dr'],
    ['Goldson International Terminal', 'Belize River Haulover Crossing'],
  ],
  [
    'hattieville', 'Hattieville', 'village', 'Belize', 'Belize District', 'North America',
    17.4508, -88.3917, 2_600, '~12 m ASL', 'coastal_village', true,
    'Inland pine-savanna settlement along the George Price Highway founded after Hurricane Hattie.',
    ['George Price Hwy', 'Boom-Hattieville Rd', 'Central Village Ln', 'Windmill Rd'],
    ['Hattieville Community Center', 'Pine Ridge Savanna Overlook'],
  ],
  [
    'burrell-boom', 'Burrell Boom', 'village', 'Belize', 'Belize District', 'North America',
    17.5681, -88.4239, 2_400, '~10 m ASL', 'coastal_village', true,
    'Historic logwood-boom river village curving along the Belize Old River.',
    ['Burrell Boom Rd', 'Riverbend Ln', 'Bermudian Landing Rd', 'Old Boom Crossing'],
    ['Belize River Bridge', 'Community Baboon Sanctuary Trailhead'],
  ],
  [
    'sarteneja', 'Sarteneja Village', 'village', 'Belize', 'Corozal District', 'North America',
    18.3556, -88.1419, 2_000, '~2 m ASL (Bay)', 'coastal_village', true,
    'Shipbuilding and lobster-fishing village on the northeast tip of the Sarteneja Peninsula.',
    ['Bayfront Rd', 'Main Village St', 'Shipstern Rd', 'Sunset Pier Ln'],
    ['Sarteneja Sailboat Wharf', 'Shipstern Lagoon Reserve'],
  ],
  [
    'benque-viejo', 'Benque Viejo del Carmen', 'town', 'Belize', 'Cayo District', 'North America',
    17.075, -89.1392, 7_100, '~105 m ASL', 'latin_colonial', true,
    'Western border town on the Mopan River beside Xunantunich Maya ruins.',
    ['Church St', 'George St', 'St. Joseph St', 'Riverside St', 'Arenal Rd'],
    ['Centennial Park', 'Mopan River Footbridge', 'Xunantunich Ferry Approach'],
  ],
  [
    'independence-bz', 'Independence / Mango Creek', 'village', 'Belize', 'Stann Creek District', 'North America',
    16.5356, -88.4148, 4_500, '~9 m ASL', 'coastal_village', true,
    'Mainland port village opposite Placencia Lagoon serving southern banana & shrimp trade.',
    ['Main St', 'Savannah Rd', 'Port Big Creek Rd', 'Lagoon St'],
    ['Big Creek Deepwater Port', 'Independence Ferry Wharf'],
  ],
  [
    'crooked-tree', 'Crooked Tree Village', 'village', 'Belize', 'Belize District', 'North America',
    17.775, -88.5322, 950, '~6 m ASL (Lagoon Island)', 'coastal_village', true,
    'Inland island village linked by a 5 km causeway across a wetland bird sanctuary.',
    ['Causeway Rd', 'Cashew Grove Ln', 'Lagoon Shore Rd'],
    ['Crooked Tree Causeway', 'Wildlife Sanctuary Visitor Center'],
  ],
  [
    'gales-point', 'Gales Point Manatee', 'village', 'Belize', 'Belize District', 'North America',
    17.2097, -88.3289, 350, '~2 m ASL (Peninsula)', 'coastal_village', true,
    'Remote Creole peninsula village jutting into the Southern Lagoon manatee sanctuary.',
    ['Peninsula Trail', 'Lagoon Point Rd', 'Bar River Landing'],
    ['Southern Lagoon Manatee Sanctuary', 'Gales Point Wharf'],
  ],
  [
    'monkey-river', 'Monkey River Town', 'village', 'Belize', 'Toledo District', 'North America',
    16.3647, -88.4872, 240, '~2 m ASL (Estuary)', 'coastal_village', true,
    'Boat-access river-mouth village framed by mangroves and howler-monkey jungle.',
    ['Riverfront Walk', 'Beachfront Path', 'Estuary Dock'],
    ['Monkey River Estuary', 'Howler Monkey Sanctuary Trail'],
  ],
  [
    'belize-barrier-reef', 'Mesoamerican Barrier Reef & Blue Hole', 'natural_landmark', 'Belize', 'Lighthouse Reef Atoll', 'North America',
    17.316, -87.535, 0, '-2 m to -124 m (Reef & Sinkhole)', 'coastal_village', true,
    'UNESCO marine sinkhole (318 m across, 124 m deep) ringed by living coral atolls.',
    [],
    ['Great Blue Hole Rim', 'Lighthouse Reef Coral Wall', 'Half Moon Caye'],
  ],
  [
    'maya-mountains', 'Victoria Peak (Maya Mountains)', 'natural_landmark', 'Belize', 'Stann Creek / Cayo', 'North America',
    16.812, -88.621, 0, '~1,120 m ASL', 'coastal_village', true,
    'Granite cloud-forest massif rising above the Cockscomb Basin jaguar reserve.',
    [],
    ['Victoria Peak Summit', 'Cockscomb Basin Cloud Forest'],
  ],

  // =========================================================================
  // CENTRAL AMERICA — Capitals, Cities, Towns & Coastal Villages
  // =========================================================================
  [
    'guatemala-city', 'Guatemala City', 'capital', 'Guatemala', 'Guatemala Department', 'North America',
    14.6349, -90.5069, 1_220_000, '~1,500 m ASL', 'latin_colonial', true,
    'Highland valley capital framed by Agua, Fuego, and Pacaya volcanoes.',
    ['Avenida La Reforma', '6a Avenida', '7a Avenida', 'Calzada Roosevelt', 'Bulevar Liberacion', '8a Calle'],
    ['Palacio Nacional de la Cultura', 'Plaza de la Constitucion', 'Torre del Reformador', 'Catedral Metropolitana'],
  ],
  [
    'antigua-guatemala', 'Antigua Guatemala', 'town', 'Guatemala', 'Sacatepequez', 'North America',
    14.5586, -90.7295, 46_000, '~1,530 m ASL', 'latin_colonial', true,
    'Cobblestone Spanish Baroque colonial town beneath Volcan de Agua.',
    ['5a Avenida Norte', 'Calle del Arco', '4a Calle Oriente', 'Calzada Santa Lucia', '6a Avenida Sur'],
    ['Arco de Santa Catalina', 'Parque Central', 'Catedral de San Jose Ruins', 'Cerro de la Cruz'],
  ],
  [
    'flores-peten', 'Flores', 'town', 'Guatemala', 'Peten', 'North America',
    16.9296, -89.8926, 22_000, '~127 m ASL (Lake Island)', 'latin_colonial', true,
    'Red-roofed colonial island town in Lake Peten Itza, gateway to Tikal.',
    ['Calle Centroamerica', 'Calle 30 de Junio', 'Avenida Barrios', 'Malecon de Flores'],
    ['Parque Central de Flores', 'Causeway to Santa Elena', 'Lake Peten Itza Promenade'],
  ],
  [
    'puerto-barrios', 'Puerto Barrios', 'city', 'Guatemala', 'Izabal', 'North America',
    15.7278, -88.5944, 105_000, '~4 m ASL (Bay of Amatique)', 'caribbean_colonial', true,
    'Primary Caribbean seaport of Guatemala on Amatique Bay.',
    ['7a Avenida', '9a Calle', 'Calzada Justo Rufino Barrios', '12a Avenida', 'Malecon'],
    ['Santo Tomas Port Approach', 'Parque Reyna Barrios', 'Amatique Bay Pier'],
  ],
  [
    'livingston-gt', 'Livingston', 'village', 'Guatemala', 'Izabal', 'North America',
    15.8283, -88.7503, 18_000, '~12 m ASL (Rio Dulce)', 'coastal_village', true,
    'Boat-only Garifuna and Qeqchi town guarding the jungle canyon mouth of Rio Dulce.',
    ['Calle Principal', 'Calle Marcos Sanchez Diaz', 'Bario Paris', 'Muelle Municipal'],
    ['Rio Dulce Canyon Mouth', 'Livingston Municipal Pier', 'Playa Blanca Approach'],
  ],
  [
    'quetzaltenango', 'Quetzaltenango (Xela)', 'city', 'Guatemala', 'Quetzaltenango', 'North America',
    14.8347, -91.5181, 180_000, '~2,333 m ASL', 'latin_colonial', true,
    'High-altitude western Guatemalan city below Volcan Santa Maria.',
    ['12a Avenida', '4a Calle', 'Avenida Las Americas', '14a Avenida', 'Calzada Independencia'],
    ['Parque Centro America', 'Teatro Municipal', 'Catedral del Espiritu Santo'],
  ],
  [
    'san-salvador', 'San Salvador', 'capital', 'El Salvador', 'San Salvador', 'North America',
    13.6929, -89.2182, 525_000, '~658 m ASL', 'latin_colonial', true,
    'Volcanic-valley capital centered around Plaza Barrios and the Historic Center.',
    ['Alameda Juan Pablo II', 'Avenida Espana', 'Calle Ruben Dario', 'Paseo General Escalon', 'Bulevar Los Proceres'],
    ['Palacio Nacional', 'Catedral Metropolitana', 'Monumento al Divino Salvador del Mundo'],
  ],
  [
    'la-libertad-sv', 'La Libertad', 'town', 'El Salvador', 'La Libertad', 'North America',
    13.4883, -89.3222, 36_000, '~10 m ASL (Pacific)', 'coastal_village', true,
    'Pacific surf port town with an iconic timber-and-steel fishing pier.',
    ['Calle El Obispo', 'Avenida 2a Norte', 'Malecon Turistico', 'Carretera del Litoral'],
    ['Muelle de La Libertad', 'Malecon Pacific Promenade', 'Punta Roca Surf Point'],
  ],
  [
    'tegucigalpa', 'Tegucigalpa', 'capital', 'Honduras', 'Francisco Morazan', 'North America',
    14.0723, -87.1921, 1_190_000, '~990 m ASL', 'latin_colonial', true,
    'Mountain-bowl capital of Honduras straddling the Choluteca River.',
    ['Bulevar Morazan', 'Avenida Cervantes', 'Bulevar Suyapa', 'Calle Peatonal', 'Anillo Periferico'],
    ['Parque Central', 'Catedral de San Miguel', 'El Picacho Overlook', 'Puente Mallol'],
  ],
  [
    'san-pedro-sula', 'San Pedro Sula', 'city', 'Honduras', 'Cortes', 'North America',
    15.5042, -88.025, 801_000, '~83 m ASL', 'latin_colonial', true,
    'Commercial valley metropolis beneath the Merendon mountain range.',
    ['Avenida Circunvalacion', '3a Avenida', '1a Calle', 'Bulevar Morazan', 'Bulevar del Norte'],
    ['Parque Central Luis Alonso Barahona', 'Catedral de San Pedro Apostol', 'Museo de Antropologia'],
  ],
  [
    'la-ceiba', 'La Ceiba', 'city', 'Honduras', 'Atlantida', 'North America',
    15.775, -86.7822, 222_000, '~5 m ASL (Caribbean)', 'caribbean_colonial', true,
    'Caribbean port city backed by the steep rainforest peaks of Pico Bonito.',
    ['Avenida San Isidro', 'Avenida 14 de Julio', 'Calle 1a (Malecon)', 'Bulevar 15 de Septiembre'],
    ['Muelle Fiscal', 'Parque Central La Ceiba', 'Pico Bonito Foothills'],
  ],
  [
    'roatan', 'Coxen Hole (Roatan)', 'town', 'Honduras', 'Bay Islands', 'North America',
    16.3175, -86.5378, 12_500, '~6 m ASL (Island)', 'coastal_village', true,
    'Bay Islands port town along the southern fringe of the Mesoamerican Barrier Reef.',
    ['Main Rd', 'West End Rd', 'Harbor Front St', 'Airport Rd'],
    ['Coxen Hole Cruise Pier', 'Roatan Reef Channel', 'Carambola Ridge'],
  ],
  [
    'trujillo-hn', 'Trujillo', 'town', 'Honduras', 'Colon', 'North America',
    15.9167, -85.9542, 16_000, '~18 m ASL (Bay)', 'latin_colonial', true,
    '16th-century Caribbean bay town crowned by Fortress Santa Barbara.',
    ['Calle Principal', 'Avenida 14 de Agosto', 'Paseo Santa Barbara', 'Playa Bay Rd'],
    ['Fortaleza de Santa Barbara', 'Parque Central Trujillo', 'Trujillo Bay'],
  ],
  [
    'managua', 'Managua', 'capital', 'Nicaragua', 'Managua', 'North America',
    12.1149, -86.2362, 1_055_000, '~83 m ASL', 'latin_colonial', true,
    'Lakeside national capital along the southern shore of Lake Xolotlan.',
    ['Avenida Bolivar', 'Carretera a Masaya', 'Pista Jean Paul Genie', 'Paseo Xolotlan'],
    ['Plaza de la Revolucion', 'Old Cathedral of Managua', 'Puerto Salvador Allende', 'Tiscapa Lagoon'],
  ],
  [
    'granada-ni', 'Granada', 'city', 'Nicaragua', 'Granada', 'North America',
    11.9344, -85.956, 105_000, '~60 m ASL (Lake Nicaragua)', 'latin_colonial', true,
    'Vibrant colonial city on Lake Cocibolca beneath Volcan Mombacho.',
    ['Calle La Calzada', 'Calle Real Xalteva', 'Calle Atravesada', 'Avenida Elena Arellano'],
    ['Catedral de Granada', 'Parque Central Colon', 'Convento San Francisco', 'Isletas Wharf'],
  ],
  [
    'leon-ni', 'Leon', 'city', 'Nicaragua', 'Leon', 'North America',
    12.4379, -86.878, 175_000, '~109 m ASL', 'latin_colonial', true,
    'Historic university city famous for its white baroque cathedral rooftops.',
    ['Calle Real (Ruben Dario)', 'Avenida Central', '1a Calle Norte', 'Calle de la Concepcion'],
    ['Basilica Catedral de la Asuncion', 'Parque Central', 'Iglesia La Recoleccion'],
  ],
  [
    'bluefields', 'Bluefields', 'town', 'Nicaragua', 'South Caribbean Coast', 'North America',
    12.0137, -83.7635, 57_000, '~18 m ASL (Bay)', 'caribbean_colonial', true,
    'Caribbean lagoon port town blending Creole, Miskito, and Nicaraguan timber architecture.',
    ['Avenida Reyes', 'Calle Central', 'Barrio Pointeen Rd', 'Muelle Municipal'],
    ['Bluefields Bay Wharf', 'Parque Reyes', 'Moravian Central Church'],
  ],
  [
    'san-juan-del-sur', 'San Juan del Sur', 'village', 'Nicaragua', 'Rivas', 'North America',
    11.2529, -85.8705, 16_000, '~6 m ASL (Crescent Bay)', 'coastal_village', true,
    'Horseshoe Pacific harbor town watched over by the hilltop Cristo de la Misericordia.',
    ['Avenida Costanera', 'Calle Central', 'Calle Mercado', 'Paseo del Rey'],
    ['Cristo de la Misericordia Hill', 'San Juan Bay Promenade', 'Harbor Pier'],
  ],
  [
    'san-jose-cr', 'San Jose', 'capital', 'Costa Rica', 'San Jose Province', 'North America',
    9.9281, -84.0907, 342_000, '~1,172 m ASL', 'latin_colonial', true,
    'Central Valley capital surrounded by cloud-forested cordilleras.',
    ['Avenida Central', 'Paseo Colon', 'Avenida Segunda', 'Calle 5', 'Bulevar Rohrmoser'],
    ['Teatro Nacional de Costa Rica', 'Plaza de la Cultura', 'Parque La Sabana', 'Museo Nacional'],
  ],
  [
    'puerto-limon', 'Puerto Limon', 'city', 'Costa Rica', 'Limon', 'North America',
    9.9907, -83.036, 62_000, '~3 m ASL (Caribbean)', 'caribbean_colonial', true,
    'Caribbean seaport city with timber arcade balconies and Parque Vargas palms.',
    ['Avenida 2', 'Calle 2', 'Avenida 1 (Tajamar)', 'Calle 4', 'Ruta 32'],
    ['Parque Vargas', 'Muelle de Limon', 'Black Star Line Historic Building'],
  ],
  [
    'puntarenas', 'Puntarenas', 'town', 'Costa Rica', 'Puntarenas', 'North America',
    9.9763, -84.8384, 34_000, '~4 m ASL (Peninsula)', 'coastal_village', true,
    'Long sandy Pacific spit jutting into the Gulf of Nicoya.',
    ['Paseo de los Turistas', 'Avenida Central', 'Calle 1', 'Avenida 3'],
    ['Muelle de Puntarenas', 'Faro de Puntarenas', 'Paseo de los Turistas'],
  ],
  [
    'panama-city', 'Panama City', 'capital', 'Panama', 'Panama Province', 'North America',
    8.9824, -79.5199, 880_000, '~20 m ASL (Pacific / Canal)', 'north_american_metro', true,
    'Skyscraper metropolis and historic Casco Viejo guarding the Pacific entrance to the Panama Canal.',
    ['Avenida Balboa', 'Calle 50', 'Via Espana', 'Avenida Central', 'Cinta Costera', 'Paseo Esteban Huertas'],
    ['Casco Viejo Plaza Independencia', 'Bridge of the Americas', 'Miraflores Locks', 'Cinta Costera Waterfront'],
  ],
  [
    'colon-pa', 'Colon', 'city', 'Panama', 'Colon Province', 'North America',
    9.359, -79.901, 78_000, '~6 m ASL (Caribbean / Canal)', 'caribbean_colonial', true,
    'Caribbean gateway city at the northern mouth of the Panama Canal.',
    ['Avenida Central', 'Avenida Bolivar', 'Paseo Gorgas', 'Calle 11', 'Avenida Amador Guerrero'],
    ['Gatun Locks Approach', 'Cristobal Harbor Piers', 'Catedral de la Inmaculada Concepcion'],
  ],
  [
    'bocas-del-toro', 'Bocas Town', 'town', 'Panama', 'Bocas del Toro', 'North America',
    9.3403, -82.242, 7_400, '~2 m ASL (Isla Colon)', 'coastal_village', true,
    'Caribbean archipelago town of bright clapboard stilt houses over turquoise water.',
    ['Calle 3ra (Main St)', 'Calle 1ra (Waterfront)', 'Avenida Norte', 'Avenida Sur'],
    ['Parque Simon Bolivar', 'Water Taxi Docks', 'Isla Colon Seawall'],
  ],

  // =========================================================================
  // CARIBBEAN — Capitals, Port Cities, Historic Towns & Island Villages
  // =========================================================================
  [
    'havana', 'Havana', 'capital', 'Cuba', 'La Habana', 'North America',
    23.1367, -82.3589, 2_130_000, '~15 m ASL', 'latin_colonial', true,
    'Grand Caribbean harbor capital anchored by Habana Vieja, El Morro, and the Malecon seawall.',
    ['El Malecon', 'Paseo del Prado', 'Calle Obispo', 'Avenida 23 (La Rampa)', 'Calle Mercaderes', 'Calle O Reilly'],
    ['Castillo de los Tres Reyes del Morro', 'El Capitolio', 'Plaza Vieja', 'Catedral de La Habana'],
  ],
  [
    'santiago-de-cuba', 'Santiago de Cuba', 'city', 'Cuba', 'Santiago de Cuba', 'North America',
    20.0247, -75.8219, 433_000, '~42 m ASL (Sierra Maestra)', 'latin_colonial', true,
    'Steep Caribbean bay city beneath the Sierra Maestra mountains.',
    ['Calle Enramadas', 'Calle Heredia', 'Avenida Garzon', 'Alameda Michaelsen', 'Padre Pico'],
    ['Parque Cespedes', 'Castillo de San Pedro de la Roca', 'Catedral de Nuestra Senora'],
  ],
  [
    'trinidad-cu', 'Trinidad', 'town', 'Cuba', 'Sancti Spiritus', 'North America',
    21.8022, -79.9847, 52_000, '~60 m ASL', 'latin_colonial', true,
    'Preserved colonial sugar-era town of pastel mansions and cobblestone streets.',
    ['Calle Simon Bolivar', 'Calle Jose Marti', 'Calle Cristo', 'Calle Real del Jigüe'],
    ['Plaza Mayor', 'Convento de San Francisco Bell Tower', 'Palacio Brunet'],
  ],
  [
    'kingston', 'Kingston', 'capital', 'Jamaica', 'Surrey County', 'North America',
    17.9712, -76.7936, 670_000, '~35 m ASL (Harbor / Blue Mtns)', 'caribbean_colonial', true,
    'Natural deepwater harbor capital rising steeply toward the Blue Mountains.',
    ['Ocean Blvd', 'King St', 'Harbour St', 'Knutsford Blvd', 'Hope Rd', 'Constant Spring Rd'],
    ['Kingston Waterfront', 'Port Royal Palisadoes Spit', 'Emancipation Park', 'Devon House'],
  ],
  [
    'montego-bay', 'Montego Bay', 'city', 'Jamaica', 'St. James Parish', 'North America',
    18.4762, -77.8939, 110_000, '~12 m ASL', 'caribbean_colonial', true,
    'North-coast Jamaican port city flanking Montego Bay Marine Park.',
    ['Gloucester Ave (Hip Strip)', 'St. James St', 'Howard Cooke Blvd', 'Barnett St'],
    ['Sam Sharpe Square', "Doctor's Cave Beach", 'Montego Bay Craft Market'],
  ],
  [
    'nassau', 'Nassau', 'capital', 'Bahamas', 'New Providence', 'North America',
    25.0479, -77.3554, 274_000, '~7 m ASL', 'caribbean_colonial', true,
    'Pastel Georgian-colonial island capital across the harbor from Paradise Island.',
    ['Bay St', 'Shirley St', 'East St', 'West Bay St', 'George St', 'Parliament St'],
    ['Parliament Square', 'Queen Victoria Staircase', 'Fort Fincastle', 'Prince George Wharf'],
  ],
  [
    'santo-domingo', 'Santo Domingo', 'capital', 'Dominican Republic', 'Distrito Nacional', 'North America',
    18.473, -69.8835, 1_029_000, '~14 m ASL', 'latin_colonial', true,
    'Oldest continuously inhabited European settlement in the Americas along the Ozama River.',
    ['Calle El Conde', 'Avenida George Washington (Malecon)', 'Calle Las Damas', 'Avenida Winston Churchill', 'Avenida 27 de Febrero'],
    ['Alcazar de Colon', 'Catedral Primada de America', 'Fortaleza Ozama', 'Parque Colon'],
  ],
  [
    'punta-cana', 'Punta Cana', 'town', 'Dominican Republic', 'La Altagracia', 'North America',
    18.582, -68.4055, 45_000, '~8 m ASL (Coral Coast)', 'coastal_village', true,
    'Eastern tip of Hispaniola where the Caribbean Sea meets the Atlantic Ocean.',
    ['Boulevard Turistico del Este', 'Avenida Barcelo', 'Avenida Alemania', 'Calle Coral'],
    ['Bavaro Reef Coast', 'Cap Cana Marina', 'Indigenous Eyes Lagoon'],
  ],
  [
    'port-au-prince', 'Port-au-Prince', 'capital', 'Haiti', 'Ouest', 'North America',
    18.5392, -72.3364, 987_000, '~38 m ASL (Gulf of Gonave)', 'caribbean_colonial', true,
    'Amphitheater-like capital rising from the Gulf of Gonave toward Petion-Ville.',
    ['Boulevard Jean-Jacques Dessalines', 'Rue Capois', 'Avenue John Brown', 'Rue Pavee', 'Boulevard Harry Truman'],
    ['Champ de Mars', 'Marche en Fer (Iron Market)', 'Port-au-Prince Harbor'],
  ],
  [
    'san-juan-pr', 'San Juan', 'capital', 'Puerto Rico', 'San Juan', 'North America',
    18.4663, -66.1057, 342_000, '~18 m ASL', 'latin_colonial', true,
    'Walled Atlantic fortress city of blue adoquines and coastal bastions.',
    ['Calle Fortaleza', 'Calle San Sebastian', 'Paseo de la Princesa', 'Avenida Ponce de Leon', 'Avenida Ashford'],
    ['Castillo San Felipe del Morro', 'Castillo San Cristobal', 'La Fortaleza', 'Plaza de Armas'],
  ],
  [
    'george-town-ky', 'George Town', 'capital', 'Cayman Islands', 'Grand Cayman', 'North America',
    19.295, -81.381, 35_000, '~3 m ASL', 'caribbean_colonial', true,
    'Low-lying limestone harbor town flanking Seven Mile Beach.',
    ['Harbour Dr', 'Fort St', 'Cardinal Ave', 'Shedden Rd', 'West Bay Rd'],
    ['George Town Cruise Terminal', 'Heroes Square', 'Fort George Ruins'],
  ],
  [
    'bridgetown', 'Bridgetown', 'capital', 'Barbados', 'Saint Michael', 'North America',
    13.0975, -59.6167, 110_000, '~4 m ASL', 'caribbean_colonial', true,
    'UNESCO colonial port built around the Careenage inlet on Carlisle Bay.',
    ['Broad St', 'Swan St', 'Bay St', 'Roebuck St', 'Wharf Rd'],
    ['Parliament Buildings', 'Chamberlain Bridge', 'National Heroes Square', 'Carlisle Bay'],
  ],
  [
    'port-of-spain', 'Port of Spain', 'capital', 'Trinidad & Tobago', 'Trinidad', 'North America',
    10.6596, -61.5086, 49_000, '~12 m ASL', 'caribbean_colonial', true,
    'Gulf of Paria capital framed by the Queen Park Savannah and Northern Range.',
    ['Independence Square', 'Frederick St', 'Wrightson Rd', 'Maraval Rd', 'Ariadne Ave'],
    ["Queen's Park Savannah", 'The Red House', 'Magnificent Seven Mansions', 'Waterfront Towers'],
  ],
  [
    'willemstad', 'Willemstad', 'capital', 'Curacao', 'Southern Caribbean', 'North America',
    12.1084, -68.9335, 136_000, '~5 m ASL', 'caribbean_colonial', true,
    'Dutch-Caribbean harbor city split by St. Anna Bay and joined by a floating pontoon bridge.',
    ['Handelskade', 'Breedestraat', 'Heerenstraat', 'De Rouvilleweg'],
    ['Queen Emma Pontoon Bridge', 'Handelskade Pastel Facades', 'Fort Amsterdam'],
  ],
  [
    'castries', 'Castries', 'capital', 'Saint Lucia', 'Castries Quarter', 'North America',
    14.0101, -60.9875, 22_000, '~5 m ASL (Sheltered Harbor)', 'caribbean_colonial', true,
    'Deep natural volcanic harbor capital backed by Morne Fortune.',
    ['Jeremie St', 'Bridge St', 'Micoud St', 'Brazil St', 'John Compton Hwy'],
    ['Derek Walcott Square', 'Castries Central Market', 'Vigie Lighthouse'],
  ],

  // =========================================================================
  // NORTH AMERICA — Mexico, United States, Canada, Greenland
  // =========================================================================
  [
    'mexico-city', 'Mexico City', 'capital', 'Mexico', 'CDMX', 'North America',
    19.4326, -99.1332, 9_210_000, '~2,240 m ASL', 'latin_colonial', true,
    'High-plateau megacity built over ancient Tenochtitlan in the Valley of Mexico.',
    ['Paseo de la Reforma', 'Avenida Juarez', 'Calle Francisco I. Madero', 'Avenida Insurgentes', 'Eje Central', 'Calle 5 de Mayo'],
    ['Zocalo (Plaza de la Constitucion)', 'Palacio de Bellas Artes', 'Angel de la Independencia', 'Castillo de Chapultepec'],
  ],
  [
    'cancun', 'Cancun', 'city', 'Mexico', 'Quintana Roo', 'North America',
    21.1619, -86.8515, 888_000, '~10 m ASL (Caribbean)', 'north_american_metro', true,
    'Turquoise Yucatan barrier-island resort city and mainland urban hub.',
    ['Boulevard Kukulcan', 'Avenida Tulum', 'Avenida Bonampak', 'Avenida Coba', 'Avenida Nader'],
    ['Playa Delfines Overlook', 'Nichupte Lagoon Bridge', 'Parque Las Palapas', 'El Rey Ruins'],
  ],
  [
    'playa-del-carmen', 'Playa del Carmen', 'city', 'Mexico', 'Quintana Roo', 'North America',
    20.6296, -87.0739, 304_000, '~6 m ASL (Riviera Maya)', 'coastal_village', true,
    'Riviera Maya coastal city facing Cozumel across a turquoise channel.',
    ['Quinta Avenida (5th Ave)', 'Avenida Constituyentes', 'Avenida Juarez', 'Calle 12 Norte', 'Carretera Federal 307'],
    ['Portal Maya Arch', 'Cozumel Ferry Pier', 'Parque Fundadores'],
  ],
  [
    'tulum', 'Tulum', 'town', 'Mexico', 'Quintana Roo', 'North America',
    20.2114, -87.4654, 46_000, '~12 m ASL', 'coastal_village', true,
    'Jungle-and-cliffside Riviera Maya town beside walled Maya sea temples.',
    ['Avenida Tulum', 'Avenida Coba', 'Carretera Tulum-Boca Paila', 'Calle Centauro Sur'],
    ['El Castillo Maya Cliff Ruins', 'Parque Dos Aguas', 'Playa Paraiso'],
  ],
  [
    'chetumal', 'Chetumal', 'city', 'Mexico', 'Quintana Roo', 'North America',
    18.5001, -88.2961, 169_000, '~9 m ASL (Chetumal Bay)', 'latin_colonial', true,
    'Border capital of Quintana Roo at the mouth of the Hondo River facing northern Belize.',
    ['Boulevard Bahia', 'Avenida Heroes', 'Avenida Alvaro Obregon', 'Avenida Efrain Aguilar', 'Calzada Veracruz'],
    ['Boulevard Bahia Waterfront', 'Museo de la Cultura Maya', 'Faro de Chetumal'],
  ],
  [
    'merida-mx', 'Merida', 'city', 'Mexico', 'Yucatan', 'North America',
    20.9674, -89.5926, 921_000, '~10 m ASL', 'latin_colonial', true,
    'White limestone colonial capital of Yucatan anchored by Paseo de Montejo.',
    ['Paseo de Montejo', 'Calle 60', 'Calle 62', 'Calle 59', 'Avenida Colon', 'Calle 63'],
    ['Plaza Grande', 'Catedral de San Ildefonso', 'Monumento a la Patria', 'Casa de Montejo'],
  ],
  [
    'campeche', 'Campeche', 'city', 'Mexico', 'Campeche', 'North America',
    19.8454, -90.5237, 249_000, '~8 m ASL (Gulf of Mexico)', 'latin_colonial', true,
    'Fortified UNESCO Gulf port with star-shaped sea bastions and pastel facades.',
    ['Calle 59', 'Avenida Ruiz Cortines (Malecon)', 'Calle 10', 'Calle 8', 'Avenida Miguel Aleman'],
    ['Puerta de Mar', 'Baluarte de San Carlos', 'Catedral de Campeche', 'Parque Principal'],
  ],
  [
    'veracruz', 'Veracruz', 'city', 'Mexico', 'Veracruz', 'North America',
    19.1738, -96.1342, 607_000, '~10 m ASL (Gulf of Mexico)', 'latin_colonial', true,
    'Historic Gulf of Mexico seaport guarded by the island fortress of San Juan de Ulua.',
    ['Boulevard Manuel Avila Camacho', 'Avenida Independencia', 'Avenida 5 de Mayo', 'Malecon de Veracruz', 'Calle Zamora'],
    ['Fortaleza de San Juan de Ulua', 'Zocalo & Los Portales', 'Faro Venustiano Carranza'],
  ],
  [
    'oaxaca', 'Oaxaca de Juarez', 'city', 'Mexico', 'Oaxaca', 'North America',
    17.0732, -96.7266, 270_000, '~1,555 m ASL', 'latin_colonial', true,
    'Sierra Madre highland valley city built from green cantera stone.',
    ['Calle Macedonio Alcala', 'Avenida Independencia', 'Calle Garcia Vigil', 'Calzada Porfirio Diaz'],
    ['Templo de Santo Domingo', 'Zocalo de Oaxaca', 'Monte Alban Overlook'],
  ],
  [
    'acapulco', 'Acapulco', 'city', 'Mexico', 'Guerrero', 'North America',
    16.8531, -99.8237, 658_000, '~18 m ASL (Pacific Bay)', 'latin_colonial', true,
    'Deep semicircular Pacific bay city ringed by Sierra Madre del Sur cliffs.',
    ['Avenida Costera Miguel Aleman', 'Avenida Cuauhtemoc', 'Calzada Pie de la Cuesta', 'Calle Quebrada'],
    ['La Quebrada Cliffs', 'Fuerte de San Diego', 'Bahia de Santa Lucia'],
  ],
  [
    'guadalajara', 'Guadalajara', 'city', 'Mexico', 'Jalisco', 'North America',
    20.6597, -103.3496, 1_385_000, '~1,566 m ASL', 'latin_colonial', true,
    'Western Mexican highland metropolis of grand plazas and twin cathedral spires.',
    ['Avenida Juarez', 'Avenida Vallarta', 'Avenida Chapultepec', 'Calzada Independencia', 'Avenida Hidalgo'],
    ['Catedral de Guadalajara', 'Hospicio Cabanas', 'Teatro Degollado', 'Minerva Roundabout'],
  ],
  [
    'monterrey', 'Monterrey', 'city', 'Mexico', 'Nuevo Leon', 'North America',
    25.6866, -100.3161, 1_142_000, '~540 m ASL', 'north_american_metro', true,
    'Industrial northern metropolis beneath the jagged saddle silhouette of Cerro de la Silla.',
    ['Avenida Constitucion', 'Avenida Ignacio Zaragoza', 'Calzada Madero', 'Paseo Santa Lucia', 'Avenida Garza Sada'],
    ['Macroplaza & Faro del Comercio', 'Cerro de la Silla', 'Parque Fundidora'],
  ],
  [
    'culiacan', 'Culiacan', 'city', 'Mexico', 'Sinaloa', 'North America',
    24.8091, -107.394, 808_000, '~54 m ASL', 'latin_colonial', true,
    'Sinaloan valley city where the Humaya and Tamazula rivers join to form the Culiacan River.',
    ['Avenida Alvaro Obregon', 'Boulevard Francisco I. Madero', 'Malecon Nuevo', 'Boulevard Emiliano Zapata'],
    ['Catedral Basilica de Nuestra Senora', 'Puente Negro', 'Parque Las Riberas'],
  ],
  [
    'mazatlan', 'Mazatlan', 'city', 'Mexico', 'Sinaloa', 'North America',
    23.2494, -106.4111, 441_000, '~8 m ASL (Pacific)', 'latin_colonial', true,
    'Pacific port city boasting one of the longest oceanfront malecons in the Americas.',
    ['Avenida del Mar (Malecon)', 'Paseo Olas Altas', 'Calle Carnaval', 'Avenida Gabriel Leyva'],
    ['Faro de Mazatlan (Creston Hill)', 'Plazuela Machado', 'Catedral de la Inmaculada Concepcion'],
  ],
  [
    'tijuana', 'Tijuana', 'city', 'Mexico', 'Baja California', 'North America',
    32.5149, -117.0382, 1_810_000, '~28 m ASL', 'north_american_metro', true,
    'Baja California border metropolis overlooking the Pacific coast and San Diego Bay.',
    ['Avenida Revolucion', 'Paseo de los Heroes', 'Boulevard Agua Caliente', 'Paseo Playas'],
    ['Arco Monumental de Tijuana', 'Centro Cultural Tijuana (CECUT)', 'Playas de Tijuana Lighthouse'],
  ],
  [
    'ciudad-juarez', 'Ciudad Juarez', 'city', 'Mexico', 'Chihuahua', 'North America',
    31.6904, -106.4245, 1_501_000, '~1,137 m ASL (Chihuahuan Desert)', 'north_american_metro', true,
    'Rio Grande desert border metropolis across from El Paso beneath the Franklin Mountains.',
    ['Avenida Juarez', 'Avenida 16 de Septiembre', 'Paseo Triunfo de la Republica', 'Avenida Tecnologico'],
    ['Paso del Norte Bridge', 'Plaza de Armas', 'Monumento a Benito Juarez'],
  ],
  [
    'cabo-san-lucas', 'Cabo San Lucas', 'town', 'Mexico', 'Baja California Sur', 'North America',
    22.8905, -109.9167, 202_000, '~15 m ASL (Land End)', 'coastal_village', true,
    'Granite-arch peninsula tip where the Sea of Cortez meets the open Pacific.',
    ['Boulevard Lazaro Cardenas', 'Boulevard Marina', 'Calle Miguel Hidalgo', 'Avenida Morelos'],
    ['El Arco de Cabo San Lucas', 'Cabo Marina Promenade', 'Medano Beach'],
  ],
  [
    'miami', 'Miami', 'city', 'United States', 'Florida', 'North America',
    25.7617, -80.1918, 455_000, '~3 m ASL (Biscayne Bay)', 'north_american_metro', true,
    'Subtropical Atlantic financial and maritime gateway overlooking Biscayne Bay.',
    ['Brickell Ave', 'Biscayne Blvd', 'Flagler St', 'SW 8th St (Calle Ocho)', 'MacArthur Causeway', 'Ocean Dr'],
    ['Bayfront Park', 'PortMiami Causeway', 'Freedom Tower', 'Brickell Key'],
  ],
  [
    'key-west', 'Key West', 'town', 'United States', 'Florida Keys', 'North America',
    24.5551, -81.78, 26_000, '~2 m ASL (Coral Island)', 'caribbean_colonial', true,
    'Southernmost town of the continental United States at the end of the Overseas Highway.',
    ['Duval St', 'Whitehead St', 'Front St', 'Truman Ave', 'Simonton St'],
    ['Southernmost Point Buoy', 'Mallory Square Pier', 'Key West Lighthouse'],
  ],
  [
    'new-orleans', 'New Orleans', 'city', 'United States', 'Louisiana', 'North America',
    29.9511, -90.0715, 369_000, '~2 m ASL (Mississippi Crescent)', 'caribbean_colonial', true,
    'Historic Mississippi Delta port famous for French Quarter ironwork balconies.',
    ['Canal St', 'Bourbon St', 'Royal St', 'Decatur St', 'St. Charles Ave', 'Esplanade Ave'],
    ['Jackson Square & St. Louis Cathedral', 'Mississippi Riverfront', 'Crescent City Connection'],
  ],
  [
    'houston', 'Houston', 'city', 'United States', 'Texas', 'North America',
    29.7604, -95.3698, 2_314_000, '~15 m ASL', 'north_american_metro', true,
    'Gulf Coast energy, port, and aerospace metropolis along Buffalo Bayou.',
    ['Main St', 'Texas Ave', 'Louisiana St', 'Westheimer Rd', 'Allen Pkwy'],
    ['Discovery Green', 'Buffalo Bayou Promenade', 'JPMorgan Chase Tower'],
  ],
  [
    'el-paso', 'El Paso', 'city', 'United States', 'Texas', 'North America',
    31.7619, -106.485, 678_000, '~1,140 m ASL', 'north_american_metro', true,
    'Chihuahuan Desert pass city flanking the Rio Grande and Franklin Mountains.',
    ['Mesa St', 'El Paso St', 'San Antonio Ave', 'Paisano Dr', 'Montana Ave'],
    ['San Jacinto Plaza', 'Plaza Theatre', 'Franklin Mountains Rim'],
  ],
  [
    'los-angeles', 'Los Angeles', 'city', 'United States', 'California', 'North America',
    34.0522, -118.2437, 3_820_000, '~89 m ASL', 'north_american_metro', true,
    'Pacific basin megacity spanning from downtown towers to Santa Monica Bay and the San Gabriels.',
    ['Figueroa St', 'Grand Ave', 'Wilshire Blvd', 'Sunset Blvd', 'Broadway', 'Santa Monica Blvd'],
    ['Walt Disney Concert Hall', 'Los Angeles City Hall', 'Griffith Observatory', 'US Bank Tower'],
  ],
  [
    'san-diego', 'San Diego', 'city', 'United States', 'California', 'North America',
    32.7157, -117.1611, 1_386_000, '~19 m ASL (San Diego Bay)', 'north_american_metro', true,
    'Natural deepwater Pacific harbor city north of the Tijuana border.',
    ['Harbor Dr', 'Broadway', 'Fifth Ave (Gaslamp)', 'Pacific Hwy', 'Coronado Bridge'],
    ['Embarcadero & USS Midway Pier', 'Gaslamp Quarter Arch', 'Coronado Bay Bridge'],
  ],
  [
    'san-francisco', 'San Francisco', 'city', 'United States', 'California', 'North America',
    37.7749, -122.4194, 808_000, '~16 m ASL (Peninsula Hills)', 'north_american_metro', true,
    'Steep hilly Pacific peninsula framing the Golden Gate strait and bay.',
    ['Market St', 'The Embarcadero', 'California St', 'Columbus Ave', 'Lombard St', 'Van Ness Ave'],
    ['Ferry Building', 'Transamerica Pyramid', 'Coit Tower', 'Golden Gate Strait'],
  ],
  [
    'seattle', 'Seattle', 'city', 'United States', 'Washington', 'North America',
    47.6062, -122.3321, 749_000, '~56 m ASL (Puget Sound)', 'north_american_metro', true,
    'Emerald Puget Sound port backed by Mount Rainier and the Olympic Range.',
    ['1st Ave', 'Alaskan Way', 'Pike St', '5th Ave', 'Denny Way'],
    ['Pike Place Market', 'Space Needle', 'Elliott Bay Ferry Terminal'],
  ],
  [
    'denver', 'Denver', 'city', 'United States', 'Colorado', 'North America',
    39.7392, -104.9903, 713_000, '~1,609 m ASL (Mile High)', 'north_american_metro', true,
    'High-plains Front Range metropolis gazing west at the Rocky Mountain Wall.',
    ['16th St Mall', 'Colfax Ave', 'Broadway', 'Larimer St', 'Speer Blvd'],
    ['Colorado State Capitol', 'Union Station', 'Civic Center Park'],
  ],
  [
    'chicago', 'Chicago', 'city', 'United States', 'Illinois', 'North America',
    41.8781, -87.6298, 2_665_000, '~181 m ASL (Lake Michigan)', 'north_american_metro', true,
    'Lakefront architectural birthplace of the modern skyscraper along the Chicago River.',
    ['Michigan Ave', 'State St', 'Wacker Dr', 'LaSalle St', 'Lake Shore Dr'],
    ['Millennium Park', 'Willis Tower', 'Chicago Riverwalk', 'Navy Pier'],
  ],
  [
    'washington-dc', 'Washington, D.C.', 'capital', 'United States', 'District of Columbia', 'North America',
    38.8977, -77.0365, 678_000, '~15 m ASL (Potomac River)', 'north_american_metro', true,
    'Radial neoclassical U.S. capital centered on the National Mall and Potomac Basin.',
    ['Pennsylvania Ave', 'Constitution Ave', 'Independence Ave', 'Connecticut Ave', 'K St'],
    ['United States Capitol', 'Washington Monument', 'Lincoln Memorial', 'White House'],
  ],
  [
    'new-york', 'New York City', 'city', 'United States', 'New York', 'North America',
    40.7128, -74.006, 8_335_000, '~10 m ASL (Harbor)', 'north_american_metro', true,
    'Lower Manhattan and Upper Bay maritime megacity spanning Hudson and East Rivers.',
    ['Broadway', 'Wall St', 'Water St', 'Fulton St', 'West St', '5th Ave'],
    ['One World Trade Center', 'Brooklyn Bridge', 'Battery Park', 'Statue of Liberty Harbor'],
  ],
  [
    'boston', 'Boston', 'city', 'United States', 'Massachusetts', 'North America',
    42.3601, -71.0589, 650_000, '~14 m ASL (Boston Harbor)', 'north_american_metro', true,
    'Historic red-brick New England harbor peninsula around the Charles River.',
    ['Tremont St', 'Boylston St', 'Atlantic Ave', 'State St', 'Newbury St'],
    ['Boston Common', 'Faneuil Hall', 'Long Wharf', 'Massachusetts State House'],
  ],
  [
    'anchorage', 'Anchorage', 'city', 'United States', 'Alaska', 'North America',
    61.2181, -149.9003, 287_000, '~31 m ASL (Cook Inlet)', 'north_american_metro', true,
    'Subarctic port city on Cook Inlet framed by the Chugach Mountains and Denali north.',
    ['4th Ave', '5th Ave', 'C St', 'L St', 'Coastal Trail'],
    ['Resolution Park', 'Cook Inlet Waterfront', 'Chugach Front'],
  ],
  [
    'honolulu', 'Honolulu', 'city', 'United States', 'Hawaii', 'North America',
    21.3069, -157.8583, 350_000, '~6 m ASL (Oahu)', 'north_american_metro', true,
    'Mid-Pacific volcanic island harbor beneath Diamond Head crater.',
    ['Kalakaua Ave', 'Ala Moana Blvd', 'King St', 'Bishop St', 'Fort Street Mall'],
    ['Aloha Tower', 'Iolani Palace', 'Diamond Head Crater', 'Waikiki Shore'],
  ],
  [
    'toronto', 'Toronto', 'city', 'Canada', 'Ontario', 'North America',
    43.6532, -79.3832, 2_794_000, '~76 m ASL (Lake Ontario)', 'north_american_metro', true,
    'Lake Ontario financial capital crowned by the CN Tower skyline.',
    ['Yonge St', 'Bay St', 'Queen St', 'King St', 'Front St', 'Queens Quay'],
    ['CN Tower', 'Union Station', 'Harbourfront Centre', 'Nathan Phillips Square'],
  ],
  [
    'montreal', 'Montreal', 'city', 'Canada', 'Quebec', 'North America',
    45.5017, -73.5673, 1_762_000, '~36 m ASL (St. Lawrence)', 'north_american_metro', true,
    'Francophone island metropolis on the St. Lawrence River beneath Mount Royal.',
    ['Rue Saint-Paul', 'Rue Sainte-Catherine', 'Boulevard Saint-Laurent', 'Rue Notre-Dame', 'Rue Peel'],
    ['Notre-Dame Basilica', 'Old Port of Montreal', 'Mount Royal Summit', 'Place Jacques-Cartier'],
  ],
  [
    'vancouver', 'Vancouver', 'city', 'Canada', 'British Columbia', 'North America',
    49.2827, -123.1207, 662_000, '~18 m ASL (Burrard Inlet)', 'north_american_metro', true,
    'Glass-tower Pacific seaport embraced by Stanley Park evergreens and Coast Mountains.',
    ['Robson St', 'Granville St', 'West Georgia St', 'Water St (Gastown)', 'Burrard St'],
    ['Canada Place Sails', 'Gastown Steam Clock', 'Stanley Park Seawall'],
  ],
  [
    'ottawa', 'Ottawa', 'capital', 'Canada', 'Ontario', 'North America',
    45.4215, -75.6972, 1_017_000, '~70 m ASL (Ottawa River)', 'north_american_metro', true,
    'Gothic-revival national capital flanking the Rideau Canal locks.',
    ['Wellington St', 'Sussex Dr', 'Sparks St', 'Rideau St', 'Bank St'],
    ['Parliament Hill & Peace Tower', 'Rideau Canal Locks', 'Chateau Laurier'],
  ],
  [
    'halifax', 'Halifax', 'city', 'Canada', 'Nova Scotia', 'North America',
    44.6488, -63.5752, 440_000, '~20 m ASL (Atlantic Harbor)', 'north_american_metro', true,
    'North Atlantic ice-free harbor city crowned by star-shaped Citadel Hill.',
    ['Lower Water St', 'Barrington St', 'Spring Garden Rd', 'Argyle St'],
    ['Halifax Citadel', 'Waterfront Boardwalk', 'Old Town Clock'],
  ],
  [
    'nuuk', 'Nuuk', 'capital', 'Greenland', 'Sermersooq', 'North America',
    64.1814, -51.7216, 19_600, '~15 m ASL (Arctic Fjord)', 'coastal_village', true,
    'Colorful Arctic fjord capital flanked by Sermitsiaq mountain and Davis Strait icebergs.',
    ['Aqqusinersuaq', 'Imaneq', 'Hans Egedes Vej', 'Kolonihavnen'],
    ['Colonial Harbour (Kolonihavnen)', 'Nuuk Cathedral', 'Sermitsiaq Fjord'],
  ],

  // =========================================================================
  // SOUTH AMERICA — Capitals, Cities, Towns, Villages & Natural Wonders
  // =========================================================================
  [
    'bogota', 'Bogota', 'capital', 'Colombia', 'Cundinamarca', 'South America',
    4.711, -74.0721, 7_900_000, '~2,640 m ASL (Andean Savanna)', 'andean_highland', true,
    'High Andean plateau capital backed by the emerald peaks of Monserrate and Guadalupe.',
    ['Carrera 7 (Septima)', 'Avenida Jimenez', 'Calle 26 (El Dorado)', 'Calle 11', 'Carrera 10'],
    ['Plaza de Bolivar', 'Cerro de Monserrate', 'Museo del Oro', 'La Candelaria'],
  ],
  [
    'medellin', 'Medellin', 'city', 'Colombia', 'Antioquia', 'South America',
    6.2442, -75.5812, 2_569_000, '~1,495 m ASL (Aburra Valley)', 'andean_highland', true,
    'Red-brick Andean valley city of eternal spring linked by hillside metrocables.',
    ['Avenida El Poblado', 'Carrera 52 (Carabobo)', 'Avenida Oriental', 'Calle 10', 'Avenida San Juan'],
    ['Plaza Botero', 'Parque Berrio', 'Cerro Nutibara', 'Medellin River Corridor'],
  ],
  [
    'cali', 'Cali', 'city', 'Colombia', 'Valle del Cauca', 'South America',
    3.4516, -76.532, 2_280_000, '~1,018 m ASL', 'latin_colonial', true,
    'Cauca Valley metropolis flanked by the Farallones de Cali mountains.',
    ['Avenida Sexta', 'Calle 5a', 'Bulevar del Rio', 'Carrera 1a', 'Avenida Colombia'],
    ['Iglesia La Ermita', 'Plaza de Cayzedo', 'Cristo Rey Ridge', 'Bulevar del Rio Cali'],
  ],
  [
    'cartagena', 'Cartagena de Indias', 'city', 'Colombia', 'Bolivar', 'South America',
    10.4236, -75.5478, 1_055_000, '~3 m ASL (Caribbean)', 'latin_colonial', true,
    'Walled colonial Caribbean fortress city beside Bocagrande high-rises.',
    ['Avenida San Martin', 'Calle de la Factoria', 'Calle del Arsenal', 'Avenida Santander', 'Calle Santo Domingo'],
    ['Castillo San Felipe de Barajas', 'Torre del Reloj', 'Plaza Santo Domingo', 'Ciudad Amurallada'],
  ],
  [
    'barranquilla', 'Barranquilla', 'city', 'Colombia', 'Atlantico', 'South America',
    10.9685, -74.7813, 1_274_000, '~18 m ASL (Magdalena Mouth)', 'caribbean_colonial', true,
    'Major Colombian Caribbean river-port near Bocas de Ceniza.',
    ['Via 40', 'Carrera 53', 'Calle 72', 'Paseo Bolivar', 'Gran Malecon del Rio'],
    ['Gran Malecon del Rio', 'Puente Pumarejo', 'Plaza de la Paz'],
  ],
  [
    'santa-marta', 'Santa Marta', 'city', 'Colombia', 'Magdalena', 'South America',
    11.2408, -74.199, 538_000, '~6 m ASL (Sierra Nevada Coast)', 'latin_colonial', true,
    'Oldest surviving Colombian city where Caribbean bays meet the snow-capped Sierra Nevada.',
    ['Carrera 1 (Malecon)', 'Calle 19', 'Carrera 5', 'Avenida del Libertador'],
    ['Catedral Basilica de Santa Marta', 'Parque de los Novios', 'Bahia de Santa Marta'],
  ],
  [
    'leticia-co', 'Leticia', 'town', 'Colombia', 'Amazonas', 'South America',
    -4.2153, -69.9406, 48_000, '~82 m ASL (Amazon River)', 'amazon_riverfront', true,
    'Remote tri-border Amazon river town meeting Tabatinga (Brazil) and Santa Rosa (Peru).',
    ['Carrera 11', 'Calle 8', 'Avenida Internacional', 'Malecon Turistico'],
    ['Parque Santander', 'Amazon River Pier', 'Tres Fronteras Crossing'],
  ],
  [
    'caracas', 'Caracas', 'capital', 'Venezuela', 'Capital District', 'South America',
    10.4806, -66.9036, 2_082_000, '~900 m ASL (Avila Valley)', 'latin_colonial', true,
    'Coastal-cordillera valley capital framed by the soaring green wall of El Avila.',
    ['Avenida Bolivar', 'Avenida Francisco de Miranda', 'Avenida Libertador', 'Paseo Los Proceres'],
    ['Plaza Bolivar', 'Cerro El Avila', 'Parque Central Towers'],
  ],
  [
    'maracaibo', 'Maracaibo', 'city', 'Venezuela', 'Zulia', 'South America',
    10.6427, -71.6125, 1_653_000, '~6 m ASL (Lake Maracaibo)', 'caribbean_colonial', true,
    'Western Venezuelan port on the narrow strait of Lake Maracaibo.',
    ['Avenida Bella Vista', 'Avenida 5 de Julio', 'Calle Carabobo', 'Avenida El Milagro'],
    ['General Rafael Urdaneta Bridge', 'Basilica de la Chinita', 'Vereda del Lago'],
  ],
  [
    'quito', 'Quito', 'capital', 'Ecuador', 'Pichincha', 'South America',
    -0.1807, -78.4678, 1_763_000, '~2,850 m ASL (Equator Andes)', 'andean_highland', true,
    'Equatorial Andean capital nestled on the eastern slopes of Pichincha volcano.',
    ['Avenida Amazonas', 'Calle Garcia Moreno', 'Avenida 10 de Agosto', 'Calle La Ronda', 'Avenida Patria'],
    ['Plaza Grande (Independencia)', 'El Panecillo Winged Virgin', 'Basilica del Voto Nacional'],
  ],
  [
    'guayaquil', 'Guayaquil', 'city', 'Ecuador', 'Guayas', 'South America',
    -2.1709, -79.9224, 2_698_000, '~4 m ASL (Guayas River)', 'caribbean_colonial', true,
    'Ecuadorian Pacific river-port lined by Malecon 2000 and Cerro Santa Ana.',
    ['Malecon Simon Bolivar (2000)', 'Avenida 9 de Octubre', 'Calle Panama', 'Avenida Francisco de Orellana'],
    ['La Rotonda Monument', 'Cerro Santa Ana Lighthouse', 'Las Penas Hillside'],
  ],
  [
    'cuenca-ec', 'Cuenca', 'city', 'Ecuador', 'Azuay', 'South America',
    -2.9001, -79.0059, 361_000, '~2,560 m ASL', 'andean_highland', true,
    'Blue-domed southern Andean heritage city along the Tomebamba River.',
    ['Calle Larga', 'Calle Simon Bolivar', 'Avenida 12 de Abril', 'Calle Gran Colombia'],
    ['New Cathedral Blue Domes', 'Parque Calderon', 'Puente Roto'],
  ],
  [
    'lima', 'Lima', 'capital', 'Peru', 'Lima Province', 'South America',
    -12.0464, -77.0428, 9_751_000, '~154 m ASL (Pacific Cliffs)', 'latin_colonial', true,
    'Pacific desert cliffside capital connecting colonial Centro Historico to Miraflores.',
    ['Jiron de la Union', 'Avenida Arequipa', 'Malecon de Miraflores', 'Avenida Javier Prado', 'Avenida Abancay'],
    ['Plaza Mayor de Lima', 'Parque del Amor Cliffs', 'Catedral de Lima', 'Costa Verde'],
  ],
  [
    'cusco', 'Cusco', 'city', 'Peru', 'Cusco Region', 'South America',
    -13.5319, -71.9675, 428_000, '~3,399 m ASL (Andes)', 'andean_highland', true,
    'Ancient Inca imperial capital of interlocking stone walls and terracotta roofs.',
    ['Avenida El Sol', 'Calle Hatun Rumiyoc', 'Calle Plateros', 'Calle Palacio', 'Cuesta San Blas'],
    ['Plaza de Armas', 'Qorikancha Temple', 'Sacsayhuaman Fortress'],
  ],
  [
    'iquitos', 'Iquitos', 'city', 'Peru', 'Loreto', 'South America',
    -3.7437, -73.2516, 479_000, '~106 m ASL (Amazon River)', 'amazon_riverfront', true,
    'Largest roadless rainforest city on Earth along the upper Amazon River.',
    ['Malecon Tarapaca', 'Jiron Prospero', 'Avenida Abelardo Quinones', 'Jiron Putumayo'],
    ['Casa de Fierro', 'Plaza de Armas Iquitos', 'Belen Floating Riverfront'],
  ],
  [
    'la-paz', 'La Paz', 'capital', 'Bolivia', 'La Paz Department', 'South America',
    -16.4897, -68.1193, 816_000, '~3,640 m ASL (Andean Canyon)', 'andean_highland', true,
    'Dramatic high-altitude canyon capital beneath snow-crowned Mount Illimani.',
    ['Avenida 16 de Julio (El Prado)', 'Avenida Mariscal Santa Cruz', 'Calle Sagarnaga', 'Calle Jaen'],
    ['Plaza Murillo', 'Basilica de San Francisco', 'Illimani Panorama', 'Mi Teleferico Hub'],
  ],
  [
    'santa-cruz-bo', 'Santa Cruz de la Sierra', 'city', 'Bolivia', 'Santa Cruz', 'South America',
    -17.7833, -63.1821, 1_614_000, '~416 m ASL (Lowlands)', 'latin_colonial', true,
    'Concentric-ring tropical lowland hub east of the Bolivian Andes.',
    ['Calle 24 de Septiembre', 'Avenida Monseñor Rivero', 'Primer Anillo', 'Segundo Anillo', 'Avenida Cristo Redentor'],
    ['Plaza 24 de Septiembre', 'Basilica Menor de San Lorenzo', 'Cristo Redentor Monument'],
  ],
  [
    'santiago-cl', 'Santiago', 'capital', 'Chile', 'Metropolitan Region', 'South America',
    -33.4489, -70.6693, 6_257_000, '~570 m ASL (Andes Wall)', 'north_american_metro', true,
    'Central Valley capital framed dramatically by the 5,000 m snow wall of the Andes.',
    ['Alameda Bernardo O Higgins', 'Avenida Providencia', 'Avenida Apoquindo', 'Paseo Ahumada', 'Avenida Costanera'],
    ['Palacio de La Moneda', 'Cerro San Cristobal', 'Gran Torre Santiago', 'Plaza de Armas'],
  ],
  [
    'valparaiso', 'Valparaiso', 'city', 'Chile', 'Valparaiso Region', 'South America',
    -33.0472, -71.6127, 296_000, '~15 m to 280 m ASL (Hills)', 'latin_colonial', true,
    'Colorful hillside Pacific seaport laced with historic funicular ascensores.',
    ['Avenida Errazuriz', 'Calle Prat', 'Paseo Gervasoni', 'Avenida Pedro Montt', 'Paseo Atkinson'],
    ['Plaza Sotomayor', 'Cerro Alegre & Concepcion', 'Muelle Prat Harbor'],
  ],
  [
    'punta-arenas', 'Punta Arenas', 'city', 'Chile', 'Magallanes', 'South America',
    -53.1638, -70.9171, 131_000, '~34 m ASL (Strait of Magellan)', 'coastal_village', true,
    'Sub-Antarctic Patagonian port gazing across the windy Strait of Magellan.',
    ['Avenida Costanera del Estrecho', 'Calle Bories', 'Avenida Colon', 'Calle Magallanes'],
    ['Plaza Munoz Gamero', 'Strait of Magellan Pier', 'Mirador Cerro de la Cruz'],
  ],
  [
    'buenos-aires', 'Buenos Aires', 'capital', 'Argentina', 'CABA', 'South America',
    -34.6037, -58.3816, 3_120_000, '~25 m ASL (Rio de la Plata)', 'north_american_metro', true,
    'Grand Rio de la Plata port metropolis of broad Parisian boulevards and Puerto Madero docks.',
    ['Avenida 9 de Julio', 'Avenida de Mayo', 'Avenida Corrientes', 'Avenida del Libertador', 'Calle Florida', 'Avenida Alicia Moreau de Justo'],
    ['Obelisco de Buenos Aires', 'Casa Rosada & Plaza de Mayo', 'Puente de la Mujer', 'Teatro Colon'],
  ],
  [
    'cordoba-ar', 'Cordoba', 'city', 'Argentina', 'Cordoba Province', 'South America',
    -31.4201, -64.1888, 1_565_000, '~390 m ASL', 'latin_colonial', true,
    'Historic university city at the foothills of the Sierras Chicas.',
    ['Avenida Hipolito Yrigoyen', 'Avenida Colon', 'Avenida Velez Sarsfield', 'Calle San Martin'],
    ['Manzana Jesuitica', 'Plaza San Martin', 'Catedral de Cordoba'],
  ],
  [
    'mendoza', 'Mendoza', 'city', 'Argentina', 'Mendoza Province', 'South America',
    -32.8895, -68.8458, 125_000, '~746 m ASL (Andes Foothills)', 'latin_colonial', true,
    'Tree-shaded wine-oasis city guarding the eastern road toward Mount Aconcagua.',
    ['Avenida San Martin', 'Avenida Aristides Villanueva', 'Avenida Emilio Civit', 'Peatonal Sarmiento'],
    ['Plaza Independencia', 'Parque General San Martin', 'Andes Cordillera Skyline'],
  ],
  [
    'ushuaia', 'Ushuaia', 'town', 'Argentina', 'Tierra del Fuego', 'South America',
    -54.8019, -68.303, 82_000, '~23 m ASL (Beagle Channel)', 'coastal_village', true,
    'End-of-the-world port on the Beagle Channel framed by snow-capped Martial Mountains.',
    ['Avenida San Martin', 'Avenida Maipu (Costanera)', 'Calle Gobernador Paz', 'Calle Fadul'],
    ['Beagle Channel Port Pier', 'Les Eclaireurs Approach', 'Fin del Mundo Sign'],
  ],
  [
    'montevideo', 'Montevideo', 'capital', 'Uruguay', 'Montevideo', 'South America',
    -34.9011, -56.1645, 1_319_000, '~43 m ASL (Rio de la Plata)', 'north_american_metro', true,
    'Atlantic-estuary capital traced by a 22 km coastal Rambla promenade.',
    ['Avenida 18 de Julio', 'Rambla Republica Argentina', 'Peatonal Sarandi', 'Bulevar Artigas'],
    ['Plaza Independencia', 'Palacio Salvo', 'Ciudad Vieja Port Market'],
  ],
  [
    'asuncion', 'Asuncion', 'capital', 'Paraguay', 'Capital District', 'South America',
    -25.2637, -57.5759, 524_000, '~54 m ASL (Paraguay River)', 'latin_colonial', true,
    'Riverfront national capital overlooking the Bay of Asuncion.',
    ['Avenida Costanera', 'Calle Palma', 'Avenida Mariscal Lopez', 'Avenida Espana'],
    ['Palacio de Lopez', 'Panteon Nacional de los Heroes', 'Costanera Bayfront'],
  ],
  [
    'brasilia', 'Brasilia', 'capital', 'Brazil', 'Distrito Federal', 'South America',
    -15.7975, -47.8919, 2_817_000, '~1,172 m ASL (Central Plateau)', 'north_american_metro', true,
    'Airplane-shaped modernist capital designed by Niemeyer and Costa along Lake Paranoa.',
    ['Eixo Monumental', 'Eixo Rodoviario (Eixao)', 'Esplanada dos Ministerios', 'Setor Comercial Sul'],
    ['National Congress Twin Towers', 'Cathedral of Brasilia', 'JK Bridge'],
  ],
  [
    'sao-paulo', 'Sao Paulo', 'city', 'Brazil', 'Sao Paulo State', 'South America',
    -23.5505, -46.6333, 11_451_000, '~760 m ASL', 'north_american_metro', true,
    'Largest metropolis in the Southern Hemisphere anchored by Avenida Paulista.',
    ['Avenida Paulista', 'Avenida 23 de Maio', 'Avenida Ipiranga', 'Rua Augusta', 'Marginal Pinheiros'],
    ['Praca da Se Cathedral', 'MASP Paulista', 'Parque Ibirapuera', 'Edificio Italia'],
  ],
  [
    'rio-de-janeiro', 'Rio de Janeiro', 'city', 'Brazil', 'Rio de Janeiro State', 'South America',
    -22.9068, -43.1729, 6_211_000, '~11 m ASL (Guanabara Bay)', 'north_american_metro', true,
    'Granite-monolith Atlantic bay city of Sugarloaf, Corcovado, and Copacabana.',
    ['Avenida Atlantica', 'Avenida Rio Branco', 'Avenida Presidente Vargas', 'Avenida Vieira Souto', 'Aterro do Flamengo'],
    ['Cristo Redentor (Corcovado)', 'Sugarloaf Mountain', 'Copacabana Promenade', 'Guanabara Bay'],
  ],
  [
    'salvador-br', 'Salvador', 'city', 'Brazil', 'Bahia', 'South America',
    -12.9777, -38.5016, 2_418_000, '~8 m to 70 m ASL (Bay)', 'latin_colonial', true,
    'Two-tier Bahian coastal metropolis linked by the Lacerda Elevator above All Saints Bay.',
    ['Avenida Sete de Setembro', 'Avenida Oceanica', 'Largo do Pelourinho', 'Avenida Contorno'],
    ['Elevador Lacerda', 'Pelourinho Historic Center', 'Farol da Barra'],
  ],
  [
    'recife', 'Recife', 'city', 'Brazil', 'Pernambuco', 'South America',
    -8.0578, -34.8829, 1_488_000, '~4 m ASL (Reef Bridges)', 'caribbean_colonial', true,
    'Atlantic reef-sheltered delta city of bridges across the Capibaribe River.',
    ['Avenida Boa Viagem', 'Avenida Guararapes', 'Rua do Bom Jesus', 'Cais da Alfandega'],
    ['Marco Zero Plaza', 'Recife Antigo', 'Boa Viagem Reef Shore'],
  ],
  [
    'manaus', 'Manaus', 'city', 'Brazil', 'Amazonas', 'South America',
    -3.119, -60.0217, 2_063_000, '~92 m ASL (Rio Negro / Amazon)', 'amazon_riverfront', true,
    'Heart of the Amazon Basin where the dark Rio Negro meets the sandy Solimoes River.',
    ['Avenida Eduardo Ribeiro', 'Avenida Sete de Setembro', 'Avenida Constantino Nery', 'Orla da Ponta Negra'],
    ['Teatro Amazonas', 'Port of Manaus Floating Docks', 'Meeting of the Waters', 'Largo Sao Sebastiao'],
  ],
  [
    'belem-br', 'Belem', 'city', 'Brazil', 'Para', 'South America',
    -1.4558, -48.4902, 1_303_000, '~10 m ASL (Amazon Estuary)', 'amazon_riverfront', true,
    'Mango-tree-shaded estuary port at the Atlantic gateway to the Amazon.',
    ['Avenida Presidente Vargas', 'Boulevard Castilhos Franca', 'Avenida Nazare', 'Estacao das Docas'],
    ['Mercado Ver-o-Peso', 'Forte do Presepio', 'Estacao das Docas'],
  ],
  [
    'georgetown-gy', 'Georgetown', 'capital', 'Guyana', 'Demerara-Mahaica', 'South America',
    6.8013, -58.1551, 235_000, '~1 m ASL (Seawall)', 'caribbean_colonial', true,
    'Dutch-and-British timber-colonial capital protected by its Atlantic seawall.',
    ['Main St', 'Water St', 'Regent St', 'Brickdam', 'Seawall Rd'],
    ["St. George's Timber Cathedral", 'Stabroek Market Clock Tower', 'Georgetown Lighthouse'],
  ],
  [
    'paramaribo', 'Paramaribo', 'capital', 'Suriname', 'Paramaribo', 'South America',
    5.852, -55.2038, 241_000, '~3 m ASL (Suriname River)', 'caribbean_colonial', true,
    'UNESCO white-timber Dutch colonial riverfront city.',
    ['Waterkant', 'Domineestraat', 'Heerenstraat', 'Jodenbreestraat'],
    ['Fort Zeelandia', 'Independence Square', 'Saint Peter & Paul Timber Basilica'],
  ],
  [
    'cayenne', 'Cayenne', 'capital', 'French Guiana', 'Cayenne', 'South America',
    4.9372, -52.326, 65_000, '~8 m ASL (Atlantic)', 'caribbean_colonial', true,
    'Creole-French Atlantic river-mouth town framed by palm-lined Place des Palmistes.',
    ['Avenue du General de Gaulle', 'Rue Lallouette', 'Boulevard Jubelin', 'Route de Montabo'],
    ['Place des Palmistes', 'Fort Ceperou', 'Cayenne Old Port'],
  ],

  // =========================================================================
  // MAJOR AMERICAS NATURAL LANDMARKS
  // =========================================================================
  [
    'andes-aconcagua', 'Mount Aconcagua (Andes)', 'natural_landmark', 'Argentina', 'Mendoza Andes', 'South America',
    -32.6532, -70.0109, 0, '~6,961 m ASL', 'andean_highland', true,
    'Highest mountain in the Americas and the Western Hemisphere.',
    [],
    ['Aconcagua Summit Ridge', 'Horcones Valley', 'Plaza de Mulas'],
  ],
  [
    'atacama', 'Atacama Desert Plateau', 'natural_landmark', 'Chile', 'Antofagasta', 'South America',
    -23.8634, -69.1328, 0, '~2,400 m ASL', 'andean_highland', true,
    'Hyper-arid Andean rain-shadow desert plateau of salt flats and red mesas.',
    [],
    ['Salar de Atacama', 'Valle de la Luna', 'Cordillera Domeyko'],
  ],
  [
    'lake-titicaca', 'Lake Titicaca', 'natural_landmark', 'Peru / Bolivia', 'Altiplano', 'South America',
    -15.8402, -69.3354, 0, '~3,812 m ASL', 'andean_highland', true,
    'Highest navigable lake on Earth nestled on the Andean Altiplano.',
    [],
    ['Isla del Sol', 'Uros Floating Islands', 'Puno Bay'],
  ],
  [
    'iguazu-falls', 'Iguazu Falls', 'natural_landmark', 'Argentina / Brazil', 'Misiones / Parana', 'South America',
    -25.6953, -54.4367, 0, '~195 m ASL', 'amazon_riverfront', true,
    'Monumental subtropical rainforest cataract system spanning 2.7 km of basalt cliffs.',
    [],
    ["Devil's Throat (Garganta del Diablo)", 'Upper Iguazu Circuit'],
  ],
  [
    'torres-del-paine', 'Torres del Paine (Patagonia)', 'natural_landmark', 'Chile', 'Magallanes', 'South America',
    -50.9423, -73.4068, 0, '~2,500 m ASL (Granite Spires)', 'andean_highland', true,
    'Glacial Patagonian granite towers rising above turquoise steppe lakes.',
    [],
    ['Granite Horns (Cuernos)', 'Grey Glacier', 'Lake Pehoe'],
  ],
  [
    'rocky-mountains', 'Rocky Mountains (Mount Elbert)', 'natural_landmark', 'United States', 'Colorado', 'North America',
    39.1178, -106.4454, 0, '~4,401 m ASL', 'north_american_metro', true,
    'Highest summit of the North American Rocky Mountains along the Continental Divide.',
    [],
    ['Mount Elbert Summit', 'Sawatch Range', 'Twin Lakes Valley'],
  ],
  [
    'grand-canyon', 'Grand Canyon (South Rim)', 'natural_landmark', 'United States', 'Arizona', 'North America',
    36.0544, -112.1401, 0, '~2,100 m Rim / 730 m River', 'north_american_metro', true,
    'Mile-deep Colorado Plateau gorge exposing two billion years of Earth geology.',
    [],
    ['Mather Point', 'Bright Angel Trailhead', 'Colorado River Gorge'],
  ],
  [
    'denali', 'Denali (Alaska Range)', 'natural_landmark', 'United States', 'Alaska', 'North America',
    63.0692, -151.007, 0, '~6,190 m ASL', 'north_american_metro', true,
    'Tallest mountain in North America rising dramatically over subarctic tundra.',
    [],
    ['Denali South Peak', 'Kahiltna Glacier'],
  ],

  // =========================================================================
  // GLOBAL REFERENCE ANCHORS (Remaining 5 Continents & Ocean Depths)
  // =========================================================================
  [
    'mount-everest', 'Mount Everest (Himalayas)', 'natural_landmark', 'Nepal / China', 'Himalayas', 'Asia',
    27.9881, 86.925, 0, '~8,849 m ASL', 'andean_highland', false,
    'Highest mountain on Planet Earth along the Himalayan crest.',
    [],
    ['Everest Summit (8,849 m)', 'Khumbu Icefall'],
  ],
  [
    'mariana-trench', 'Mariana Trench (Challenger Deep)', 'natural_landmark', 'Pacific Ocean', 'Western Pacific', 'Oceania',
    11.3733, 142.5917, 0, '~-10,984 m (Bathymetry)', 'coastal_village', false,
    'Deepest surveyed oceanic trench in Earth crust.',
    [],
    ['Challenger Deep Abyss'],
  ],
  [
    'sahara-desert', 'Sahara Desert (Hoggar)', 'natural_landmark', 'Algeria', 'Tamanrasset', 'Africa',
    23.29, 5.53, 0, '~1,400 m ASL', 'latin_colonial', false,
    'Volcanic massif rising from the central Sahara desert.',
    [],
    ['Assekrem Plateau', 'Hoggar Spires'],
  ],
  [
    'london', 'London', 'capital', 'United Kingdom', 'Greater London', 'Europe',
    51.5074, -0.1278, 8_982_000, '~15 m ASL (Thames)', 'north_american_metro', false,
    'Historic Thames estuary metropolis anchored at the Prime Meridian.',
    ['The Mall', 'Whitehall', 'Victoria Embankment', 'Fleet St', 'Oxford St'],
    ['Palace of Westminster', 'Tower Bridge', 'Trafalgar Square'],
  ],
  [
    'tokyo', 'Tokyo & Mount Fuji', 'capital', 'Japan', 'Kanto / Honshu', 'Asia',
    35.3606, 138.7274, 13_960_000, '~3,776 m ASL (Fuji)', 'north_american_metro', false,
    'Iconic stratovolcano overlooking Tokyo Bay and Honshu.',
    ['Chuo-dori', 'Ginza', 'Shinjuku-dori'],
    ['Mount Fuji Summit', 'Lake Kawaguchi'],
  ],
  [
    'paris', 'Paris', 'capital', 'France', 'Île-de-France', 'Europe',
    48.8566, 2.3522, 2_161_000, '~35 m ASL (Seine)', 'north_american_metro', false,
    'Historic Seine River capital of grand boulevards and stone embankments.',
    ['Rue de Rivoli', 'Avenue des Champs-Élysées', 'Boulevard Saint-Germain', 'Quai de la Seine', 'Boulevard Haussmann', 'Rue Saint-Honoré'],
    ['Notre-Dame Cathedral', 'Eiffel Tower', 'Place de la Concorde'],
  ],
  [
    'madrid', 'Madrid', 'capital', 'Spain', 'Community of Madrid', 'Europe',
    40.4168, -3.7038, 3_223_000, '~667 m ASL', 'latin_colonial', false,
    'High Meseta plateau capital radiating from Puerta del Sol and Paseo del Prado.',
    ['Gran Vía', 'Calle de Alcalá', 'Paseo del Prado', 'Calle Mayor', 'Paseo de la Castellana', 'Calle de Atocha'],
    ['Puerta del Sol', 'Plaza Mayor', 'Museo del Prado'],
  ],
  [
    'berlin', 'Berlin', 'capital', 'Germany', 'Berlin', 'Europe',
    52.52, 13.405, 3_645_000, '~34 m ASL (Spree)', 'north_american_metro', false,
    'Spree River capital framed by Unter den Linden and Alexanderplatz.',
    ['Unter den Linden', 'Friedrichstraße', 'Karl-Liebknecht-Straße', 'Leipziger Straße', 'Torstraße', 'Kurfürstendamm'],
    ['Brandenburg Gate', 'Fernsehturm', 'Museum Island'],
  ],
  [
    'rome', 'Rome', 'capital', 'Italy', 'Lazio', 'Europe',
    41.9028, 12.4964, 2_873_000, '~21 m ASL (Tiber)', 'latin_colonial', false,
    'Eternal City straddling the Tiber and Seven Hills along Via del Corso.',
    ['Via del Corso', 'Via dei Fori Imperiali', 'Via Nazionale', 'Via Veneto', 'Corso Vittorio Emanuele II', 'Via Cavour'],
    ['Colosseum', 'Roman Forum', 'Piazza Venezia'],
  ],
  [
    'istanbul', 'Istanbul', 'city', 'Turkey', 'Marmara', 'Europe',
    41.0082, 28.9784, 15_460_000, '~40 m ASL (Bosphorus)', 'latin_colonial', false,
    'Transcontinental Bosphorus metropolis bridging Europe and Asia.',
    ['İstiklal Caddesi', 'Divan Yolu Caddesi', 'Kennedy Caddesi', 'Meclis-i Mebusan Cd', 'Barbaros Bulvarı', 'Vatan Caddesi'],
    ['Hagia Sophia', 'Galata Tower', 'Bosphorus Bridge'],
  ],
  [
    'cairo', 'Cairo', 'capital', 'Egypt', 'Cairo Governorate', 'Africa',
    30.0444, 31.2357, 9_540_000, '~23 m ASL (Nile)', 'latin_colonial', false,
    'Nile delta capital anchored by Tahrir Square and historic Islamic Cairo.',
    ['Corniche El Nil', 'Talaat Harb St', 'Qasr El Nil St', 'Salah Salem Rd', 'Al-Muizz St', 'Ramses St'],
    ['Tahrir Square', 'Cairo Tower', 'Citadel of Saladin'],
  ],
  [
    'lagos', 'Lagos', 'city', 'Nigeria', 'Lagos State', 'Africa',
    6.4541, 3.3947, 15_388_000, '~8 m ASL (Lagoon)', 'coastal_village', false,
    'Atlantic lagoon megacity spanning Lagos Island, Victoria Island, and Lekki.',
    ['Marina Rd', 'Broad St', 'Ahmadu Bello Way', 'Adeola Odeku St', 'Ikorodu Rd', 'Admiralty Way'],
    ['Third Mainland Bridge', 'Tafawa Balewa Square', 'National Theatre'],
  ],
  [
    'nairobi', 'Nairobi', 'capital', 'Kenya', 'Nairobi County', 'Africa',
    -1.2921, 36.8219, 4_397_000, '~1,795 m ASL', 'north_american_metro', false,
    'Highland East African capital bordered by Nairobi National Park.',
    ['Kenyatta Ave', 'Moi Ave', 'Uhuru Hwy', 'Kimathi St', 'Haile Selassie Ave', 'Waiyaki Way'],
    ['Kenyatta International Convention Centre', 'Uhuru Park', 'Nairobi Railway Station'],
  ],
  [
    'cape-town', 'Cape Town', 'capital', 'South Africa', 'Western Cape', 'Africa',
    -33.9249, 18.4241, 4_618_000, '~25 m ASL (Table Bay)', 'north_american_metro', false,
    'Cape Peninsula port beneath the sheer sandstone massif of Table Mountain.',
    ['Adderley St', 'Long St', 'Strand St', 'Buitengracht St', 'Victoria Rd', 'Heerengracht St'],
    ['Table Mountain', 'V&A Waterfront', 'Castle of Good Hope'],
  ],
  [
    'dubai', 'Dubai', 'city', 'United Arab Emirates', 'Dubai', 'Asia',
    25.2048, 55.2708, 3_478_000, '~5 m ASL (Persian Gulf)', 'north_american_metro', false,
    'Persian Gulf skyscraper corridor aligned along Sheikh Zayed Road.',
    ['Sheikh Zayed Rd', 'Jumeirah Beach Rd', 'Al Wasl Rd', 'Financial Centre Rd', 'Al Khail Rd', 'Al Rigga Rd'],
    ['Burj Khalifa', 'Dubai Creek', 'Palm Jumeirah'],
  ],
  [
    'new-delhi', 'New Delhi', 'capital', 'India', 'Delhi', 'Asia',
    28.6139, 77.209, 16_787_000, '~216 m ASL', 'latin_colonial', false,
    'Monumental capital of India centered on Kartavya Path and Connaught Place.',
    ['Kartavya Path', 'Janpath', 'Sansad Marg', 'Connaught Circus', 'Ring Rd', 'Akbar Rd'],
    ['India Gate', 'Rashtrapati Bhavan', 'Connaught Place'],
  ],
  [
    'beijing', 'Beijing', 'capital', 'China', 'Beijing Municipality', 'Asia',
    39.9042, 116.4074, 21_540_000, '~43 m ASL', 'north_american_metro', false,
    'Imperial and modern Chinese capital organized around concentric ring roads and Chang An Avenue.',
    ['East Chang An Ave', 'Wangfujing St', 'Qianmen St', 'Xidan North St', '2nd Ring Rd', 'Jianguomen Outer St'],
    ['Forbidden City', 'Tiananmen Square', 'Temple of Heaven'],
  ],
  [
    'seoul', 'Seoul', 'capital', 'South Korea', 'Seoul', 'Asia',
    37.5665, 126.978, 9_776_000, '~38 m ASL (Han River)', 'north_american_metro', false,
    'Mountain-ringed Han River metropolis anchored by Sejong-daero and Gangnam.',
    ['Sejong-daero', 'Jong-ro', 'Eulji-ro', 'Teheran-ro', 'Gangnam-daero', 'Toegye-ro'],
    ['Gyeongbokgung Palace', 'N Seoul Tower', 'Cheonggyecheon Stream'],
  ],
  [
    'singapore', 'Singapore', 'capital', 'Singapore', 'Central Region', 'Asia',
    1.2834, 103.8607, 5_686_000, '~15 m ASL (Strait)', 'north_american_metro', false,
    'Equatorial maritime city-state overlooking Marina Bay and the Singapore Strait.',
    ['Marina Blvd', 'Raffles Blvd', 'Orchard Rd', 'Shenton Way', 'Robinson Rd', 'Beach Rd'],
    ['Marina Bay Sands', 'Merlion Park', 'Gardens by the Bay'],
  ],
  [
    'sydney', 'Sydney', 'city', 'Australia', 'New South Wales', 'Australia & Oceania',
    -33.8688, 151.2093, 5_312_000, '~15 m ASL (Harbour)', 'north_american_metro', false,
    'Southern Hemisphere natural harbor city of headlands and ferry wharves.',
    ['George St', 'Pitt St', 'Macquarie St', 'Circular Quay', 'Elizabeth St', 'York St'],
    ['Sydney Opera House', 'Sydney Harbour Bridge', 'Circular Quay'],
  ],
  [
    'melbourne', 'Melbourne', 'city', 'Australia', 'Victoria', 'Australia & Oceania',
    -37.8136, 144.9631, 5_078_000, '~31 m ASL (Yarra)', 'north_american_metro', false,
    'Port Phillip bayfront city centered on the Hoddle Grid along the Yarra River.',
    ['Swanston St', 'Collins St', 'Bourke St', 'Flinders St', 'Elizabeth St', 'La Trobe St'],
    ['Flinders Street Station', 'Federation Square', 'Yarra River Promenade'],
  ],
  [
    'antarctica', 'Antarctic Plateau', 'natural_landmark', 'Antarctica', 'East Antarctica', 'Antarctica',
    -82.0, 20.0, 0, '~2,800 m Ice Sheet', 'coastal_village', false,
    'High polar ice sheet covering the East Antarctic craton.',
    [],
    ['East Antarctic Ice Divide'],
  ],
];

function computeViewAlt(kind: SettlementKind, elevationDesc: string): number {
  if (kind === 'natural_landmark') {
    const match = elevationDesc.match(/([\d,]+)\s*m/);
    const est = match ? parseInt(match[1].replace(/,/g, ''), 10) : 600;
    return Math.max(900, Math.min(11_500, est + 1_600));
  }
  if (kind === 'capital' || kind === 'city') return 420;
  if (kind === 'town') return 260;
  return 180;
}

export const AMERICAS_ATLAS: readonly SettlementRecord[] = RAW_SETTLEMENTS.map(
  ([
    id,
    name,
    kind,
    country,
    region,
    continent,
    latDeg,
    lonDeg,
    population,
    elevationDesc,
    style,
    isPrimaryRegion,
    summary,
    streets,
    landmarks,
  ]) => ({
    id,
    name,
    kind,
    country,
    region,
    continent,
    latDeg,
    lonDeg,
    population,
    elevationDesc,
    viewAltMeters: id === 'belize-city' ? 120 : computeViewAlt(kind, elevationDesc),
    style,
    isPrimaryRegion,
    isSurveyedDistrict: id === 'belize-city',
    summary,
    streets,
    landmarks,
  }),
);

/** All searchable locations including orbital view preset for Developer Mode. */
export const ALL_LOCATION_PRESETS: readonly LocationPreset[] = [
  ...AMERICAS_ATLAS.map((s) => ({
    id: s.id,
    name: s.name,
    kind: s.kind,
    country: s.country,
    region: `${s.region}, ${s.country}`,
    continent: s.continent,
    latDeg: s.latDeg,
    lonDeg: s.lonDeg,
    viewAltMeters: s.viewAltMeters,
    expectedElevationDesc: s.elevationDesc,
    isPrimaryRegion: s.isPrimaryRegion,
  })),
  {
    id: 'orbit-americas',
    name: 'Low Earth Orbit — Americas & Caribbean',
    kind: 'orbit',
    country: 'Space',
    region: 'Orbital View (1,850 km)',
    continent: 'Orbit',
    latDeg: 17.5,
    lonDeg: -84.0,
    viewAltMeters: 1_850_000,
    expectedElevationDesc: 'Orbital Curvature & Atmosphere',
    isPrimaryRegion: true,
  },
];

/**
 * Additional global metropolitan night-light anchors (Europe, Africa, Asia, Oceania)
 * combined with all Americas Atlas settlements to bake physically authentic night-side
 * city lights onto the offline Earth texture.
 */
export interface CityLightAnchor {
  readonly latDeg: number;
  readonly lonDeg: number;
  /** Normalized luminosity radius/intensity [0.15 .. 1.0]. */
  readonly intensity: number;
}

const EXTRA_GLOBAL_LIGHT_HUBS: readonly [number, number, number][] = [
  // Europe
  [48.8566, 2.3522, 0.95], [40.4168, -3.7038, 0.85], [41.9028, 12.4964, 0.8],
  [52.52, 13.405, 0.85], [52.3676, 4.9041, 0.88], [50.8503, 4.3517, 0.85],
  [45.4642, 9.19, 0.9], [48.2082, 16.3738, 0.72], [55.7558, 37.6173, 0.96],
  [59.9343, 30.3351, 0.78], [52.2297, 21.0122, 0.75], [41.0082, 28.9784, 0.92],
  [37.9838, 23.7275, 0.68], [38.7223, -9.1393, 0.68], [59.3293, 18.0686, 0.62],
  [53.3498, -6.2603, 0.64], [50.0755, 14.4378, 0.66], [47.4979, 19.0402, 0.68],
  // Middle East & Africa
  [30.0444, 31.2357, 0.96], [31.2001, 29.9187, 0.82], [25.2048, 55.2708, 0.92],
  [24.7136, 46.6753, 0.85], [32.0853, 34.7818, 0.78], [33.5731, -7.5898, 0.72],
  [36.7538, 3.0588, 0.72], [6.5244, 3.3792, 0.85], [-26.2041, 28.0473, 0.88],
  [-33.9249, 18.4241, 0.68], [-1.2921, 36.8219, 0.65], [9.032, 38.7469, 0.58],
  [35.6892, 51.389, 0.86], [33.3152, 44.3661, 0.78],
  // Asia
  [31.2304, 121.4737, 1.0], [39.9042, 116.4074, 0.98], [22.3193, 114.1694, 0.98],
  [23.1291, 113.2644, 0.98], [30.5728, 104.0668, 0.86], [30.5928, 114.3055, 0.85],
  [37.5665, 126.978, 0.96], [35.6762, 139.6503, 1.0], [34.6937, 135.5023, 0.94],
  [25.033, 121.5654, 0.88], [28.6139, 77.209, 1.0], [19.076, 72.8777, 0.96],
  [12.9716, 77.5946, 0.88], [22.5726, 88.3639, 0.92], [13.0827, 80.2707, 0.84],
  [24.8607, 67.0011, 0.86], [31.5204, 74.3587, 0.86], [23.8103, 90.4125, 0.85],
  [13.7563, 100.5018, 0.92], [1.3521, 103.8198, 0.94], [3.139, 101.6869, 0.86],
  [-6.2088, 106.8456, 0.94], [14.5995, 120.9842, 0.9], [10.8231, 106.6297, 0.86],
  [21.0285, 105.8542, 0.8],
  // Australia & Oceania
  [-37.8136, 144.9631, 0.82], [-27.4698, 153.0251, 0.72], [-31.9505, 115.8605, 0.65],
  [-36.8485, 174.7633, 0.64],
  // Extra US/Canada/Mexico corridors for authentic Americas orbital constellations
  [33.749, -84.388, 0.88], [32.7767, -96.797, 0.9], [30.2672, -97.7431, 0.78],
  [29.4241, -98.4936, 0.76], [33.4484, -112.074, 0.88], [36.1699, -115.1398, 0.82],
  [27.9506, -82.4572, 0.82], [28.5383, -81.3792, 0.82], [39.9526, -75.1652, 0.9],
  [42.3314, -83.0458, 0.82], [44.9778, -93.265, 0.78], [38.627, -90.1994, 0.74],
  [39.0997, -94.5786, 0.72], [45.5152, -122.6784, 0.78], [51.0447, -114.0719, 0.72],
  [53.5461, -113.4938, 0.68], [49.8951, -97.1384, 0.62], [-30.0346, -51.2177, 0.82],
  [-25.4284, -49.2733, 0.8], [-3.7319, -38.5267, 0.8], [-19.9167, -43.9345, 0.86],
];

export function getGlobalCityLightAnchors(): CityLightAnchor[] {
  const anchors: CityLightAnchor[] = [];
  for (const s of AMERICAS_ATLAS) {
    if (s.kind === 'natural_landmark' || s.population <= 0) continue;
    const popLog = Math.log10(Math.max(500, s.population));
    // Map log10(500)=2.7 .. log10(10M)=7.0 into [0.22 .. 1.0]
    const intensity = Math.max(0.22, Math.min(1.0, (popLog - 2.2) / 4.8));
    anchors.push({latDeg: s.latDeg, lonDeg: s.lonDeg, intensity});
  }
  for (const [latDeg, lonDeg, intensity] of EXTRA_GLOBAL_LIGHT_HUBS) {
    anchors.push({latDeg, lonDeg, intensity});
  }
  return anchors;
}

/**
 * Returns the nearest settlement record to any WGS84 coordinate along with
 * ellipsoid surface distance and local tangent compass bearing.
 */
export function findNearestSettlement(
  latDeg: number,
  lonDeg: number,
  includeLandmarks = true,
): {settlement: SettlementRecord; distanceMeters: number; bearingDeg: number} {
  // Use finite ellipsoid distance for ranking and a common tangent compass.
  const frame=createAtlasSpatialFrame({latDeg,lonDeg});
  const {point,measurement}=nearestAtlasPoint(frame,AMERICAS_ATLAS,
    s=>includeLandmarks||s.kind!=='natural_landmark');
  return {settlement:point,distanceMeters:measurement.distanceMeters,bearingDeg:measurement.bearingDeg};
}

/**
 * Returns settlements & landmarks within `radiusMeters` of a geodetic center,
 * sorted by priority (capital > city > town > village > landmark) and distance.
 */
export function getSettlementsInRadius(
  latDeg: number,
  lonDeg: number,
  radiusMeters: number,
  maxCount = 24,
): Array<{settlement: SettlementRecord; eastM: number; northM: number; distM: number}> {
  const frame=createAtlasSpatialFrame({latDeg,lonDeg});
  if(!Number.isSafeInteger(maxCount)||maxCount<0)throw new RangeError('Invalid atlas result count');
  // Preserve source order and the existing settlement priority contract.
  const results=atlasPointsInRadius(frame,AMERICAS_ATLAS,radiusMeters).map(({point:s,measurement:m})=>{
    const rank=s.kind==='capital'?0:s.kind==='city'?1:s.kind==='town'?2:s.kind==='village'?3:4;
    return {settlement:s,eastM:m.eastM,northM:m.northM,distM:m.distanceMeters,rank};
  });
  results.sort((a,b)=>a.rank-b.rank||a.distM-b.distM);
  return results.slice(0,maxCount);
}

/** Distance from point (px, py) to segment (x1, y1)-(x2, y2). */
function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 1e-6) {
    t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  }
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Deterministic real-named multi-block street grid for ANY settlement across all countries
 * in the offline atlas. Shared identically between 3D SettlementBuilder, MinimapView,
 * FullMapView, and resolveLocationContext() so street names and road alignments always match 1:1.
 */
export function getDeterministicStreetGridForSettlement(
  settlement: SettlementRecord,
): StreetSegmentSpec[] {
  if (settlement.id === 'belize-city') {
    return [...BELIZE_CITY_STREETS];
  }
  if (settlement.kind === 'natural_landmark') {
    return [];
  }

  const streets: StreetSegmentSpec[] = [];
  const names =
    settlement.streets.length > 0
      ? settlement.streets
      : ['Main St', 'Central Ave', 'Market St', 'Plaza Rd', 'Harbor Blvd', 'Station Rd'];

  const isMetro = settlement.kind === 'capital' || settlement.kind === 'city';
  const isTown = settlement.kind === 'town';

  const span = isMetro ? 280 : isTown ? 190 : 120;
  const nsOffsets = isMetro ? [-152, -76, 0, 76, 152] : isTown ? [-96, -32, 32, 96] : [-44, 44];
  const ewOffsets = isMetro ? [-152, -76, 0, 76, 152] : isTown ? [-96, -32, 32, 96] : [-44, 44];
  const mainWidth = isMetro ? 11.4 : isTown ? 9.0 : 7.0;
  const secWidth = isMetro ? 8.6 : isTown ? 7.2 : 5.8;

  let nameIdx = 0;
  const nsMid = Math.floor(nsOffsets.length / 2);
  for (let i = 0; i < nsOffsets.length; i++) {
    const e = nsOffsets[i];
    const isMain = i === nsMid;
    streets.push({
      name: names[nameIdx % names.length],
      e1: e,
      n1: -span,
      e2: e,
      n2: span,
      width: isMain ? mainWidth : secWidth,
      tier: isMain ? 'primary' : 'secondary',
    });
    nameIdx++;
  }
  const ewMid = Math.floor(ewOffsets.length / 2);
  for (let j = 0; j < ewOffsets.length; j++) {
    const n = ewOffsets[j];
    const isMain = j === ewMid;
    streets.push({
      name: names[nameIdx % names.length],
      e1: -span,
      n1: n,
      e2: span,
      n2: n,
      width: isMain ? mainWidth : secWidth,
      tier: isMain ? 'waterfront' : 'secondary',
    });
    nameIdx++;
  }

  return streets;
}

/**
 * Resolves live human-readable location context:
 * - Current street name & nearest cross street when inside a streamed settlement
 * - Active highway name & route shield when near a real national/international highway
 * - Nearest 3D landmark & distance
 * - Nearest city / town / village / natural landmark across the planet
 * - Honest provenance tag distinguishing surveyed anchors from offline approximations
 */
export function resolveLocationContext(
  latDeg: number,
  lonDeg: number,
  activeSettlement: SettlementRecord | null,
  activeStreets: readonly StreetSegmentSpec[],
  activeLandmarks: readonly LandmarkSpec[],
  altitudeAglMeters = 0,
): LocationContext {
  const nearest = findNearestSettlement(latDeg, lonDeg, false);
  // Distance, direction and local layout must belong to the same settlement.
  const queryFrame=createAtlasSpatialFrame({latDeg,lonDeg});
  const activeMeasurement=activeSettlement?measureAtlasPoint(queryFrame,activeSettlement):null;
  const useActive=activeMeasurement!==null&&activeMeasurement.distanceMeters<=nearest.distanceMeters+250;
  const settlement=useActive&&activeSettlement?activeSettlement:nearest.settlement;
  const distToSettlement=useActive&&activeMeasurement?activeMeasurement.distanceMeters:nearest.distanceMeters;
  const bearingToSettlement=useActive&&activeMeasurement?activeMeasurement.bearingDeg:nearest.bearingDeg;

  const boundsRadius =
    settlement.kind === 'capital' || settlement.kind === 'city'
      ? 5_500
      : settlement.kind === 'town'
        ? 2_200
        : 1_200;
  const inSettlementBounds = distToSettlement <= boundsRadius;

  let activeStreet: string | null = null;
  let crossStreet: string | null = null;
  let activeHighway: string | null = null;
  let activeHighwayRef: string | null = null;
  let nearestLandmark: string | null = null;
  let nearestLandmarkDistM: number | null = null;

  // Match real national & international highways within 450 m (ground & low aerial altitudes)
  if (altitudeAglMeters <= 450) {
    const hwHit = findNearestHighway(latDeg, lonDeg, 450);
    if (hwHit) {
      activeHighway = hwHit.highway.name;
      activeHighwayRef = hwHit.highway.ref;
    }
  }

  const streetsToCheck =
    useActive && activeStreets.length > 0
      ? activeStreets
      : inSettlementBounds
        ? getDeterministicStreetGridForSettlement(settlement)
        : [];

  if (streetsToCheck.length > 0 && distToSettlement < 2_200) {
    // Match settlementBuilder's reference ellipsoid ENU chart, including seam.
    const local=projectAtlasPoint(createAtlasSpatialFrame(settlement),{latDeg,lonDeg});
    const localEast=local.eastM,localNorth=local.northM;

    // Report street-level road & intersection names near ground level (<= 110 m AGL)
    if (altitudeAglMeters <= 110) {
      let bestStreetDist = Infinity;
      let secondStreetDist = Infinity;
      let bestName: string | null = null;
      let secondName: string | null = null;

      for (let i = 0; i < streetsToCheck.length; i++) {
        const seg = streetsToCheck[i];
        const d = pointToSegmentDist(localEast, localNorth, seg.e1, seg.n1, seg.e2, seg.n2);
        if (d < bestStreetDist) {
          if (bestName && bestName !== seg.name) {
            secondStreetDist = bestStreetDist;
            secondName = bestName;
          }
          bestStreetDist = d;
          bestName = seg.name;
        } else if (d < secondStreetDist && seg.name !== bestName) {
          secondStreetDist = d;
          secondName = seg.name;
        }
      }

      if (bestName && bestStreetDist <= 42) {
        activeStreet = bestName;
        if (secondName && secondStreetDist <= 46) {
          crossStreet = secondName;
        }
      }

      // Check Belize Swing Bridge specifically (ramps + steel truss span n = 70..164)
      if (
        settlement.id === 'belize-city' &&
        localEast >= -28 &&
        localEast <= -12 &&
        localNorth >= 70 &&
        localNorth <= 164
      ) {
        activeStreet = 'Belize Swing Bridge';
        crossStreet = 'Haulover Creek';
      }
    }

    // Active landmark coordinates belong to the active settlement's chart only.
    for (let i = 0; useActive && i < activeLandmarks.length; i++) {
      const lm = activeLandmarks[i];
      const d = Math.hypot(localEast - lm.eastM, localNorth - lm.northM);
      if (nearestLandmarkDistM === null || d < nearestLandmarkDistM) {
        nearestLandmarkDistM = d;
        nearestLandmark = lm.name;
      }
    }
  }

  // If on an open highway outside town streets, surface highway as active road too
  if (!activeStreet && activeHighway && altitudeAglMeters <= 250) {
    activeStreet = activeHighwayRef
      ? `${activeHighway} (${activeHighwayRef})`
      : activeHighway;
  }

  let provenanceLabel = 'Embedded Offline Earth Model';
  if (settlement.isSurveyedDistrict && inSettlementBounds) {
    provenanceLabel = 'Surveyed Coastal Anchors + Offline Architecture';
  } else if (inSettlementBounds && settlement.kind !== 'natural_landmark') {
    provenanceLabel = 'Real Gazetteer Anchor + Offline Regional Layout';
  } else if (activeHighway) {
    provenanceLabel = 'Offline Regional Highway Vector Atlas';
  }

  return {
    activeStreet,
    crossStreet,
    activeHighway,
    activeHighwayRef,
    nearestLandmark,
    nearestLandmarkDistM,
    settlement,
    distanceToSettlementM: distToSettlement,
    bearingToSettlementDeg: bearingToSettlement,
    inSettlementBounds,
    provenanceLabel,
  };
}
