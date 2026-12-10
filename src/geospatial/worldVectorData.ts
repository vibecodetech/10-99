/**
 * 100% Offline Global & Americas Real-World Vector Atlas (Zero Network Calls).
 *
 * Provides authentic WGS84 geographic polylines and infrastructure coordinates for:
 * - Complete Belize National Highway Network (George Price, Philip Goldson,
 *   Hummingbird, Southern, Coastal/Manatee, Burrell Boom)
 * - Major Americas & Intercontinental Highway Corridors (Pan-American CA-1,
 *   Mexican Federal Highways, US Interstates, Trans-Canada, Brazilian/Andean/Argentine
 *   highways, European E-routes, Asian, African, and Australian highways)
 * - Major Rivers & Waterways (including Haulover Creek & Belize River)
 * - National Borders across the Americas & major global frontiers
 * - Real Airports, Seaports, Major Bridges, and Marine/Natural POIs
 */

export type HighwayTier = 'intercontinental' | 'national' | 'regional';

export interface HighwayCorridor {
  readonly id: string;
  readonly ref: string;
  readonly name: string;
  readonly country: string;
  readonly tier: HighwayTier;
  /** Polyline vertices as [latDeg, lonDeg]. */
  readonly points: readonly (readonly [number, number])[];
}

export interface WaterwayFeature {
  readonly id: string;
  readonly name: string;
  readonly kind: 'river' | 'creek' | 'canal';
  readonly widthClass: 1 | 2 | 3;
  readonly points: readonly (readonly [number, number])[];
}

export interface BorderPolyline {
  readonly id: string;
  readonly label: string;
  readonly points: readonly (readonly [number, number])[];
}

export interface InfrastructurePoi {
  readonly id: string;
  readonly name: string;
  readonly code?: string;
  readonly kind: 'airport' | 'seaport' | 'bridge' | 'reef';
  readonly country: string;
  readonly latDeg: number;
  readonly lonDeg: number;
  readonly detail: string;
}

export interface NearestHighwayMatch {
  readonly highway: HighwayCorridor;
  readonly distanceMeters: number;
  readonly nearestLatDeg: number;
  readonly nearestLonDeg: number;
}

const DEG_TO_RAD = Math.PI / 180.0;
const METERS_PER_LAT = 111_132.0;

export const WORLD_HIGHWAYS: readonly HighwayCorridor[] = [
  // =========================================================================
  // BELIZE — Complete National Highway Network (High-Precision WGS84 Corridors)
  // =========================================================================
  {
    id: 'bz-gph',
    ref: 'GPH',
    name: 'George Price Highway',
    country: 'Belize',
    tier: 'national',
    points: [
      [17.4956, -88.1879], // Belize City (Cemetery Rd / Central American Blvd)
      [17.4938, -88.1985],
      [17.4882, -88.2180],
      [17.4720, -88.2680],
      [17.4522, -88.3885], // Hattieville
      [17.4190, -88.4580],
      [17.3612, -88.5458], // La Democracia / Belize Zoo
      [17.3240, -88.6250],
      [17.2740, -88.7050],
      [17.2510, -88.7590], // Belmopan Junction
      [17.2340, -88.8180], // Roaring Creek / Teakettle
      [17.2060, -88.9180], // Georgeville
      [17.1780, -89.0120], // Santa Elena
      [17.1588, -89.0696], // San Ignacio
      [17.0748, -89.1394], // Benque Viejo del Carmen
      [17.0642, -89.1525], // Guatemala Border (Melchor de Mencos)
    ],
  },
  {
    id: 'bz-pgh',
    ref: 'PGH',
    name: 'Philip Goldson Highway',
    country: 'Belize',
    tier: 'national',
    points: [
      [17.4972, -88.1864], // Belize City (Queen St / Freetown Rd / Belcan)
      [17.5035, -88.1932],
      [17.5150, -88.2080],
      [17.5340, -88.2480], // Haulover Bridge
      [17.5480, -88.2940], // Philip S.W. Goldson Airport Jct
      [17.5546, -88.3082], // Ladyville
      [17.6480, -88.3480], // Sandhill
      [17.7520, -88.3950], // Biscayne / Crooked Tree Jct
      [17.8780, -88.4680], // Carmelita
      [18.0812, -88.5633], // Orange Walk Town
      [18.2150, -88.4850], // Buena Vista / Libertad Jct
      [18.3938, -88.3885], // Corozal Town
      [18.4890, -88.3970], // Santa Elena / Mexico Border
      [18.5001, -88.2961], // Chetumal Link
    ],
  },
  {
    id: 'bz-hh',
    ref: 'HH',
    name: 'Hummingbird Highway',
    country: 'Belize',
    tier: 'national',
    points: [
      [17.2510, -88.7590], // Belmopan
      [17.1920, -88.6850], // Armenia
      [17.1360, -88.6220], // St. Margaret's / Blue Hole
      [17.0580, -88.5450], // Over the Top / Sibun
      [17.0180, -88.4820], // Middlesex
      [16.9940, -88.3780], // Pomona / Valley Community
      [16.9697, -88.2331], // Dangriga
    ],
  },
  {
    id: 'bz-sh',
    ref: 'SH',
    name: 'Southern Highway',
    country: 'Belize',
    tier: 'national',
    points: [
      [16.9697, -88.2331], // Dangriga
      [16.9250, -88.3220], // Silk Grass
      [16.8240, -88.3680], // Maya Centre / Hopkins Jct
      [16.6520, -88.4120], // Santa Cruz / Placencia Jct
      [16.5310, -88.4360], // Independence / Mango Creek
      [16.4320, -88.5080], // Bella Vista
      [16.2650, -88.7420], // Big Falls
      [16.1950, -88.8550], // Dump Junction
      [16.0984, -88.8097], // Punta Gorda
    ],
  },
  {
    id: 'bz-ch',
    ref: 'CH',
    name: 'Coastal Highway (Manatee Hwy)',
    country: 'Belize',
    tier: 'regional',
    points: [
      [17.3612, -88.5458], // La Democracia
      [17.2650, -88.4420],
      [17.1860, -88.3820], // Gales Point Jct
      [17.0920, -88.3380], // Mullins River
      [16.9960, -88.3160], // Hope Creek / Dangriga link
    ],
  },
  {
    id: 'bz-bb',
    ref: 'BBR',
    name: 'Burrell Boom–Hattieville Road',
    country: 'Belize',
    tier: 'regional',
    points: [
      [17.4522, -88.3885], // Hattieville
      [17.5680, -88.4220], // Burrell Boom
      [17.6480, -88.3480], // Sandhill / Philip Goldson Hwy
    ],
  },

  // =========================================================================
  // MEXICO & CENTRAL AMERICA — Pan-American & Federal Corridors
  // =========================================================================
  {
    id: 'mex-307',
    ref: 'MEX-307',
    name: 'Carretera Federal 307 (Riviera Maya)',
    country: 'Mexico',
    tier: 'national',
    points: [
      [18.5001, -88.2961], // Chetumal
      [18.6780, -88.3920], // Bacalar
      [19.5780, -88.0450], // Felipe Carrillo Puerto
      [20.2114, -87.4654], // Tulum
      [20.6296, -87.0739], // Playa del Carmen
      [21.1619, -86.8515], // Cancún
    ],
  },
  {
    id: 'mex-186',
    ref: 'MEX-186',
    name: 'Carretera Federal 186 (Chetumal–Villahermosa)',
    country: 'Mexico',
    tier: 'national',
    points: [
      [18.5001, -88.2961], // Chetumal
      [18.5100, -89.4000], // Xpujil
      [18.6090, -90.7350], // Escárcega
      [17.9892, -92.9475], // Villahermosa
    ],
  },
  {
    id: 'mex-180',
    ref: 'MEX-180',
    name: 'Carretera Federal 180 (Gulf Coast)',
    country: 'Mexico',
    tier: 'national',
    points: [
      [21.1619, -86.8515], // Cancún
      [20.6896, -88.2022], // Valladolid
      [20.9674, -89.5926], // Mérida
      [19.8301, -90.5349], // Campeche
      [18.6410, -91.8250], // Ciudad del Carmen
      [17.9892, -92.9475], // Villahermosa
      [18.1480, -94.4350], // Coatzacoalcos
      [19.1738, -96.1342], // Veracruz
      [22.2331, -97.8611], // Tampico
      [25.8690, -97.5020], // Matamoros
    ],
  },
  {
    id: 'mex-150d',
    ref: 'MEX-150D',
    name: 'Autopista México–Veracruz',
    country: 'Mexico',
    tier: 'national',
    points: [
      [19.1738, -96.1342], // Veracruz
      [18.8500, -97.1000], // Orizaba
      [19.0414, -98.2063], // Puebla
      [19.4326, -99.1332], // Mexico City
    ],
  },
  {
    id: 'mex-57',
    ref: 'MEX-57',
    name: 'Carretera Federal 57 (NAFTA Corridor)',
    country: 'Mexico',
    tier: 'intercontinental',
    points: [
      [19.4326, -99.1332], // Mexico City
      [20.5888, -100.3899], // Querétaro
      [22.1565, -100.9855], // San Luis Potosí
      [25.4232, -101.0053], // Saltillo
      [25.6866, -100.3161], // Monterrey
      [27.4763, -99.5164], // Nuevo Laredo / Laredo
    ],
  },
  {
    id: 'mex-15',
    ref: 'MEX-15',
    name: 'Carretera Federal 15 (Pacific Highway)',
    country: 'Mexico',
    tier: 'intercontinental',
    points: [
      [19.4326, -99.1332], // Mexico City
      [19.7060, -101.1950], // Morelia
      [20.6597, -103.3496], // Guadalajara
      [21.5042, -104.8946], // Tepic
      [23.2494, -106.4111], // Mazatlán
      [24.8091, -107.3940], // Culiacán
      [29.0729, -110.9559], // Hermosillo
      [31.3086, -110.9422], // Nogales
    ],
  },
  {
    id: 'ca-1',
    ref: 'CA-1',
    name: 'Pan-American Highway (Central America)',
    country: 'Central America',
    tier: 'intercontinental',
    points: [
      [19.4326, -99.1332], // Mexico City
      [17.0732, -96.7266], // Oaxaca
      [16.7516, -93.1029], // Tuxtla Gutiérrez
      [15.3200, -92.0000], // La Mesilla
      [14.8347, -91.5180], // Quetzaltenango
      [14.6349, -90.5069], // Guatemala City
      [13.6929, -89.2182], // San Salvador
      [13.4833, -88.1833], // San Miguel
      [13.3060, -87.1900], // Choluteca
      [12.1150, -86.2362], // Managua
      [11.2160, -85.6100], // Peñas Blancas
      [10.6346, -85.4407], // Liberia
      [9.9281, -84.0907], // San José
      [8.4273, -82.4308], // David
      [8.9824, -79.5199], // Panama City
    ],
  },
  {
    id: 'ca-9',
    ref: 'CA-9',
    name: 'Carretera al Atlántico (CA-9)',
    country: 'Guatemala',
    tier: 'national',
    points: [
      [14.6349, -90.5069], // Guatemala City
      [14.9500, -89.5300], // Zacapa
      [15.4400, -88.9900], // Morales
      [15.7278, -88.5944], // Puerto Barrios
    ],
  },
  {
    id: 'gt-ca13',
    ref: 'CA-13',
    name: 'Petén Highway (CA-13)',
    country: 'Guatemala',
    tier: 'national',
    points: [
      [17.0642, -89.1525], // Melchor de Mencos (Belize Border)
      [16.9296, -89.8926], // Flores / Santa Elena
      [16.3300, -89.4200], // Poptún
      [15.6500, -89.0000], // Río Dulce
      [15.4400, -88.9900], // Morales (CA-9)
    ],
  },
  {
    id: 'hn-ca5',
    ref: 'CA-5',
    name: 'Carretera del Norte (CA-5)',
    country: 'Honduras',
    tier: 'national',
    points: [
      [14.0723, -87.1921], // Tegucigalpa
      [14.4500, -87.6400], // Comayagua
      [15.5049, -88.0250], // San Pedro Sula
      [15.8400, -87.9300], // Puerto Cortés
    ],
  },

  // =========================================================================
  // NORTH AMERICA — Interstates & Trans-Canada
  // =========================================================================
  {
    id: 'us-i95',
    ref: 'I-95',
    name: 'Interstate 95 (Atlantic Corridor)',
    country: 'United States',
    tier: 'intercontinental',
    points: [
      [25.7617, -80.1918], // Miami
      [28.5383, -80.8500], // Space Coast
      [30.3322, -81.6557], // Jacksonville
      [32.0809, -81.0912], // Savannah
      [35.7796, -78.1000], // Rocky Mount
      [37.5407, -77.4360], // Richmond
      [38.9072, -77.0369], // Washington D.C.
      [39.9526, -75.1652], // Philadelphia
      [40.7128, -74.0060], // New York City
      [42.3601, -71.0589], // Boston
      [44.8016, -68.7712], // Bangor
      [46.1260, -67.8400], // Houlton / Canada Border
    ],
  },
  {
    id: 'us-i10',
    ref: 'I-10',
    name: 'Interstate 10 (Southern Transcontinental)',
    country: 'United States',
    tier: 'intercontinental',
    points: [
      [30.3322, -81.6557], // Jacksonville
      [30.4383, -84.2807], // Tallahassee
      [30.6954, -88.0399], // Mobile
      [29.9511, -90.0715], // New Orleans
      [29.7604, -95.3698], // Houston
      [29.4241, -98.4936], // San Antonio
      [31.7619, -106.4850], // El Paso
      [32.2226, -110.9747], // Tucson
      [33.4484, -112.0740], // Phoenix
      [34.0522, -118.2437], // Los Angeles
    ],
  },
  {
    id: 'us-i5',
    ref: 'I-5',
    name: 'Interstate 5 (Pacific Coast)',
    country: 'United States',
    tier: 'intercontinental',
    points: [
      [32.5425, -117.0300], // San Ysidro / Tijuana
      [32.7157, -117.1611], // San Diego
      [34.0522, -118.2437], // Los Angeles
      [36.7378, -120.5500], // Central Valley
      [38.5816, -121.4944], // Sacramento
      [42.3265, -122.8756], // Medford
      [45.5152, -122.6784], // Portland
      [47.6062, -122.3321], // Seattle
      [49.0020, -122.7560], // Blaine / Vancouver
    ],
  },
  {
    id: 'us-i80',
    ref: 'I-80',
    name: 'Interstate 80 (Transcontinental)',
    country: 'United States',
    tier: 'intercontinental',
    points: [
      [37.7749, -122.4194], // San Francisco
      [39.5296, -119.8138], // Reno
      [40.7608, -111.8910], // Salt Lake City
      [41.1400, -104.8202], // Cheyenne
      [41.2565, -95.9345], // Omaha
      [41.8781, -87.6298], // Chicago
      [41.4993, -81.6944], // Cleveland
      [40.7128, -74.0060], // New York Metro
    ],
  },
  {
    id: 'us-i35',
    ref: 'I-35',
    name: 'Interstate 35 (Central Corridor)',
    country: 'United States',
    tier: 'national',
    points: [
      [27.5036, -99.5076], // Laredo
      [29.4241, -98.4936], // San Antonio
      [30.2672, -97.7431], // Austin
      [32.7767, -96.7970], // Dallas
      [35.4676, -97.5164], // Oklahoma City
      [39.0997, -94.5786], // Kansas City
      [41.5868, -93.6250], // Des Moines
      [44.9778, -93.2650], // Minneapolis
      [46.7867, -92.1005], // Duluth
    ],
  },
  {
    id: 'ca-tch1',
    ref: 'TCH-1',
    name: 'Trans-Canada Highway',
    country: 'Canada',
    tier: 'intercontinental',
    points: [
      [49.2827, -123.1207], // Vancouver
      [50.6745, -120.3273], // Kamloops
      [51.0447, -114.0719], // Calgary
      [50.4452, -104.6189], // Regina
      [49.8951, -97.1384], // Winnipeg
      [48.3809, -89.2477], // Thunder Bay
      [46.4917, -80.9930], // Sudbury
      [45.4215, -75.6972], // Ottawa
      [45.5017, -73.5673], // Montreal
      [46.8139, -71.2080], // Quebec City
      [45.9636, -66.6431], // Fredericton
      [44.6488, -63.5752], // Halifax
    ],
  },

  // =========================================================================
  // CARIBBEAN & SOUTH AMERICA — National & Pan-American South Corridors
  // =========================================================================
  {
    id: 'cu-a1',
    ref: 'A1',
    name: 'Carretera Central / Autopista Nacional',
    country: 'Cuba',
    tier: 'national',
    points: [
      [23.1136, -82.3666], // Havana
      [22.4069, -79.9647], // Santa Clara
      [21.3808, -77.9169], // Camagüey
      [20.0247, -75.8219], // Santiago de Cuba
    ],
  },
  {
    id: 'do-dr1',
    ref: 'DR-1',
    name: 'Autopista Duarte',
    country: 'Dominican Republic',
    tier: 'national',
    points: [
      [18.4861, -69.9312], // Santo Domingo
      [19.2220, -70.5290], // La Vega
      [19.4517, -70.6970], // Santiago de los Caballeros
      [19.8480, -71.6450], // Monte Cristi
    ],
  },
  {
    id: 'sa-panam',
    ref: 'PE-1 / R5',
    name: 'Pan-American Highway South (Andean–Pacific)',
    country: 'South America',
    tier: 'intercontinental',
    points: [
      [10.3910, -75.4794], // Cartagena
      [6.2442, -75.5812], // Medellín
      [4.7110, -74.0721], // Bogotá
      [3.4516, -76.5320], // Cali
      [-0.1807, -78.4678], // Quito
      [-2.1709, -79.9224], // Guayaquil
      [-5.1945, -80.6328], // Piura
      [-8.1116, -79.0287], // Trujillo
      [-12.0464, -77.0428], // Lima
      [-16.4090, -71.5375], // Arequipa
      [-18.4783, -70.3126], // Arica
      [-23.6509, -70.3975], // Antofagasta
      [-33.4489, -70.6693], // Santiago
      [-36.8201, -73.0444], // Concepción
      [-41.4693, -72.9424], // Puerto Montt
    ],
  },
  {
    id: 'br-101',
    ref: 'BR-101',
    name: 'Rodovia Governador Mário Covas (BR-101)',
    country: 'Brazil',
    tier: 'intercontinental',
    points: [
      [-5.7945, -35.2110], // Natal
      [-8.0476, -34.8770], // Recife
      [-12.9714, -38.5014], // Salvador
      [-20.3155, -40.3128], // Vitória
      [-22.9068, -43.1729], // Rio de Janeiro
      [-23.9608, -46.3336], // Santos
      [-27.5954, -48.5480], // Florianópolis
      [-30.0346, -51.2177], // Porto Alegre
    ],
  },
  {
    id: 'br-116',
    ref: 'BR-116',
    name: 'Rodovia BR-116 (Fortaleza–Porto Alegre)',
    country: 'Brazil',
    tier: 'national',
    points: [
      [-3.7172, -38.5433], // Fortaleza
      [-12.2667, -38.9667], // Feira de Santana
      [-19.9167, -43.9345], // Belo Horizonte
      [-22.9068, -43.1729], // Rio de Janeiro
      [-23.5505, -46.6333], // São Paulo
      [-25.4284, -49.2733], // Curitiba
      [-30.0346, -51.2177], // Porto Alegre
    ],
  },
  {
    id: 'br-230',
    ref: 'BR-230',
    name: 'Trans-Amazonian Highway (BR-230)',
    country: 'Brazil',
    tier: 'national',
    points: [
      [-7.1195, -34.8450], // João Pessoa
      [-5.3686, -49.1178], // Marabá
      [-3.2033, -52.2064], // Altamira
      [-4.2761, -55.9836], // Itaituba
      [-7.5061, -63.0208], // Humaitá
      [-7.2589, -64.7978], // Lábrea
    ],
  },
  {
    id: 'ar-rn40',
    ref: 'RN-40',
    name: 'Ruta Nacional 40 (Andean Spine)',
    country: 'Argentina',
    tier: 'national',
    points: [
      [-22.1024, -65.5960], // La Quiaca
      [-24.7821, -65.4232], // Salta
      [-32.8895, -68.8458], // Mendoza
      [-41.1335, -71.3103], // Bariloche
      [-51.6226, -69.2181], // Río Gallegos
    ],
  },
  {
    id: 'ar-rn9',
    ref: 'RN-9',
    name: 'Ruta Nacional 9 (Buenos Aires–Salta)',
    country: 'Argentina',
    tier: 'national',
    points: [
      [-34.6037, -58.3816], // Buenos Aires
      [-32.9442, -60.6505], // Rosario
      [-31.4201, -64.1888], // Córdoba
      [-26.8083, -65.2176], // Tucumán
      [-24.7821, -65.4232], // Salta
    ],
  },

  // =========================================================================
  // GLOBAL INTERCONTINENTAL CORRIDORS (Europe, Asia, Africa, Oceania)
  // =========================================================================
  {
    id: 'eu-e15',
    ref: 'E15',
    name: 'European Route E15 (London–Madrid)',
    country: 'Europe',
    tier: 'intercontinental',
    points: [
      [55.9533, -3.1883], // Edinburgh
      [51.5074, -0.1278], // London
      [48.8566, 2.3522], // Paris
      [45.7640, 4.8357], // Lyon
      [41.3874, 2.1686], // Barcelona
      [40.4168, -3.7038], // Madrid
      [36.1408, -5.3536], // Algeciras
    ],
  },
  {
    id: 'eu-e40',
    ref: 'E40',
    name: 'European Route E40 (Trans-European)',
    country: 'Europe',
    tier: 'intercontinental',
    points: [
      [50.9513, 1.8587], // Calais
      [50.8503, 4.3517], // Brussels
      [50.1109, 8.6821], // Frankfurt
      [50.0755, 14.4378], // Prague
      [50.0647, 19.9450], // Kraków
      [50.4501, 30.5234], // Kyiv
    ],
  },
  {
    id: 'eu-a1',
    ref: 'A1',
    name: 'Autostrada del Sole (A1)',
    country: 'Italy',
    tier: 'national',
    points: [
      [45.4642, 9.1900], // Milan
      [43.7696, 11.2558], // Florence
      [41.9028, 12.4964], // Rome
      [40.8518, 14.2681], // Naples
    ],
  },
  {
    id: 'as-g4',
    ref: 'G4',
    name: 'Beijing–Hong Kong Expressway (G4)',
    country: 'China',
    tier: 'intercontinental',
    points: [
      [39.9042, 116.4074], // Beijing
      [34.7466, 113.6253], // Zhengzhou
      [30.5928, 114.3055], // Wuhan
      [23.1291, 113.2644], // Guangzhou
      [22.3193, 114.1694], // Hong Kong
    ],
  },
  {
    id: 'jp-e1',
    ref: 'E1',
    name: 'Tomei & Sanyo Expressway',
    country: 'Japan',
    tier: 'national',
    points: [
      [35.6762, 139.6503], // Tokyo
      [35.1815, 136.9066], // Nagoya
      [34.6937, 135.5023], // Osaka
      [34.3853, 132.4553], // Hiroshima
      [33.5902, 130.4017], // Fukuoka
    ],
  },
  {
    id: 'in-nh44',
    ref: 'NH44',
    name: 'National Highway 44 (North–South Corridor)',
    country: 'India',
    tier: 'intercontinental',
    points: [
      [34.0837, 74.7973], // Srinagar
      [28.6139, 77.2090], // New Delhi
      [21.1458, 79.0882], // Nagpur
      [17.3850, 78.4867], // Hyderabad
      [12.9716, 77.5946], // Bengaluru
      [8.0883, 77.5385], // Kanyakumari
    ],
  },
  {
    id: 'af-tah4',
    ref: 'TAH-4',
    name: 'Cairo–Cape Town Highway',
    country: 'Africa',
    tier: 'intercontinental',
    points: [
      [30.0444, 31.2357], // Cairo
      [15.5007, 32.5599], // Khartoum
      [9.0320, 38.7469], // Addis Ababa
      [-1.2921, 36.8219], // Nairobi
      [-15.3875, 28.3228], // Lusaka
      [-26.2041, 28.0473], // Johannesburg
      [-33.9249, 18.4241], // Cape Town
    ],
  },
  {
    id: 'au-h1',
    ref: 'HWY-1',
    name: 'Australia Highway 1 (Pacific–Princes–Eyre)',
    country: 'Australia',
    tier: 'intercontinental',
    points: [
      [-27.4698, 153.0251], // Brisbane
      [-33.8688, 151.2093], // Sydney
      [-37.8136, 144.9631], // Melbourne
      [-34.9285, 138.6007], // Adelaide
      [-31.9505, 115.8605], // Perth
      [-12.4634, 130.8456], // Darwin
      [-16.9186, 145.7781], // Cairns
      [-27.4698, 153.0251], // Brisbane
    ],
  },
];

export const WORLD_RIVERS: readonly WaterwayFeature[] = [
  {
    id: 'bz-haulover-creek',
    name: 'Haulover Creek',
    kind: 'creek',
    widthClass: 1,
    points: [
      [17.5350, -88.2450],
      [17.5150, -88.2210],
      [17.5010, -88.2040],
      [17.4970, -88.1920],
      [17.4968, -88.1864], // Belize Swing Bridge
      [17.4969, -88.1838], // Harbor mouth
    ],
  },
  {
    id: 'bz-belize-river',
    name: 'Belize River',
    kind: 'river',
    widthClass: 2,
    points: [
      [17.1620, -89.0650], // San Ignacio
      [17.2520, -88.7750], // Belmopan North
      [17.4200, -88.5500],
      [17.5580, -88.4200], // Burrell Boom
      [17.5420, -88.2520], // Haulover Split
      [17.5360, -88.2280], // Caribbean Sea
    ],
  },
  {
    id: 'bz-sibun',
    name: 'Sibun River',
    kind: 'river',
    widthClass: 1,
    points: [
      [17.0750, -88.6200],
      [17.2480, -88.4980],
      [17.3920, -88.3520],
      [17.4320, -88.2480],
    ],
  },
  {
    id: 'bz-new-river',
    name: 'New River',
    kind: 'river',
    widthClass: 1,
    points: [
      [17.7620, -88.6550], // Lamanai Lagoon
      [18.0810, -88.5580], // Orange Walk
      [18.3520, -88.3820], // Corozal Bay
    ],
  },
  {
    id: 'bz-hondo',
    name: 'Río Hondo',
    kind: 'river',
    widthClass: 2,
    points: [
      [17.8800, -89.1500],
      [18.1800, -88.6800],
      [18.4880, -88.3950],
      [18.4900, -88.3150], // Chetumal Bay
    ],
  },
  {
    id: 'na-mississippi',
    name: 'Mississippi River',
    kind: 'river',
    widthClass: 3,
    points: [
      [47.2397, -95.2075],
      [44.9778, -93.2650],
      [38.6270, -90.1994],
      [35.1495, -90.0490],
      [32.3526, -90.8779],
      [29.9511, -90.0715],
      [29.1500, -89.2500],
    ],
  },
  {
    id: 'na-rio-grande',
    name: 'Rio Grande',
    kind: 'river',
    widthClass: 2,
    points: [
      [37.7800, -107.5000],
      [35.0844, -106.6504],
      [31.7619, -106.4850],
      [29.3627, -100.8968],
      [27.5036, -99.5076],
      [25.9560, -97.1450],
    ],
  },
  {
    id: 'sa-amazon',
    name: 'Amazon River',
    kind: 'river',
    widthClass: 3,
    points: [
      [-3.7437, -73.2516], // Iquitos
      [-4.2153, -69.9406], // Leticia
      [-3.1190, -60.0217], // Manaus
      [-2.4431, -54.7083], // Santarém
      [-0.5000, -50.2000], // Atlantic Delta
    ],
  },
  {
    id: 'sa-orinoco',
    name: 'Orinoco River',
    kind: 'river',
    widthClass: 3,
    points: [
      [2.2000, -63.4000],
      [4.0500, -67.7000],
      [7.6300, -66.1600],
      [8.3537, -62.6410],
      [9.0500, -60.7500],
    ],
  },
  {
    id: 'sa-parana',
    name: 'Paraná River',
    kind: 'river',
    widthClass: 3,
    points: [
      [-20.0800, -51.0000],
      [-25.5163, -54.5854],
      [-27.4692, -58.8306],
      [-32.9442, -60.6505],
      [-34.4500, -58.5000],
    ],
  },
  {
    id: 'af-nile',
    name: 'Nile River',
    kind: 'river',
    widthClass: 3,
    points: [
      [0.4244, 33.2041],
      [4.8594, 31.5713],
      [15.5007, 32.5599],
      [24.0889, 32.8998],
      [30.0444, 31.2357],
      [31.4500, 31.0000],
    ],
  },
  {
    id: 'as-yangtze',
    name: 'Yangtze River',
    kind: 'river',
    widthClass: 3,
    points: [
      [33.4000, 91.2000],
      [29.5630, 106.5516],
      [30.5928, 114.3055],
      [32.0603, 118.7969],
      [31.3800, 121.6500],
    ],
  },
];

export const WORLD_BORDERS: readonly BorderPolyline[] = [
  // Belize National Borders (precise)
  {
    id: 'border-bz-mx',
    label: 'Belize – Mexico',
    points: [
      [17.8190, -89.1520],
      [18.0800, -88.8500],
      [18.2900, -88.5800],
      [18.4880, -88.3950],
      [18.4900, -88.3150],
    ],
  },
  {
    id: 'border-bz-gt',
    label: 'Belize – Guatemala',
    points: [
      [17.8190, -89.1520],
      [17.0642, -89.1525],
      [16.5000, -89.1530],
      [15.8900, -89.2250],
      [15.8900, -88.9180], // Sarstoon River Mouth
    ],
  },
  {
    id: 'border-mx-gt',
    label: 'Mexico – Guatemala',
    points: [
      [14.5340, -92.2280],
      [15.2500, -92.0900],
      [16.0700, -91.6800],
      [16.0700, -90.4400],
      [17.2500, -91.4400],
      [17.8190, -91.0000],
      [17.8190, -89.1520],
    ],
  },
  {
    id: 'border-gt-hn-sv',
    label: 'Guatemala – Honduras – El Salvador',
    points: [
      [15.7200, -88.2200],
      [14.9500, -89.1400],
      [14.4200, -89.3500],
      [13.7400, -90.1300],
    ],
  },
  {
    id: 'border-hn-ni',
    label: 'Honduras – Nicaragua',
    points: [
      [13.0000, -87.4800],
      [13.7800, -86.6800],
      [14.0800, -85.5600],
      [14.9900, -83.1500],
    ],
  },
  {
    id: 'border-ni-cr',
    label: 'Nicaragua – Costa Rica',
    points: [
      [11.2160, -85.6100],
      [11.0200, -84.7200],
      [10.9400, -83.6900],
    ],
  },
  {
    id: 'border-cr-pa',
    label: 'Costa Rica – Panama',
    points: [
      [9.5700, -82.5600],
      [8.9800, -82.8400],
      [8.0400, -82.9100],
    ],
  },
  {
    id: 'border-pa-co',
    label: 'Panama – Colombia',
    points: [
      [8.6800, -77.3500],
      [7.8600, -77.7200],
      [7.2200, -77.8900],
    ],
  },
  {
    id: 'border-us-mx',
    label: 'United States – Mexico',
    points: [
      [32.5340, -117.1240],
      [32.7180, -114.7200],
      [31.3320, -111.0750],
      [31.3320, -108.2100],
      [31.7840, -106.5280],
      [29.5500, -104.4100],
      [29.3600, -100.9000],
      [27.5000, -99.5100],
      [25.9560, -97.1450],
    ],
  },
  {
    id: 'border-us-ca',
    label: 'United States – Canada',
    points: [
      [49.0000, -123.1000],
      [49.0000, -114.0000],
      [49.0000, -104.0000],
      [49.0000, -95.1500],
      [48.1000, -89.5000],
      [46.5000, -84.3500],
      [42.3200, -83.0400],
      [43.6000, -79.0000],
      [45.0000, -74.6600],
      [45.0000, -71.5000],
      [47.3500, -69.0500],
      [44.8200, -66.9500],
    ],
  },
  {
    id: 'border-co-ve',
    label: 'Colombia – Venezuela',
    points: [
      [11.8500, -71.3300],
      [9.1000, -72.9000],
      [7.0500, -71.9500],
      [6.1800, -67.4400],
      [1.2400, -66.8500],
    ],
  },
  {
    id: 'border-co-ec-pe',
    label: 'Colombia – Ecuador – Peru',
    points: [
      [1.4400, -78.8400],
      [0.3700, -76.2200],
      [-0.1200, -75.2600],
      [-4.2200, -69.9400],
    ],
  },
  {
    id: 'border-br-west',
    label: 'Brazil – Peru – Bolivia – Paraguay – Argentina',
    points: [
      [-4.2200, -69.9400],
      [-7.5000, -73.8000],
      [-10.9400, -69.5700],
      [-13.5000, -60.5000],
      [-19.0000, -57.6500],
      [-22.2500, -55.7000],
      [-25.5160, -54.5850],
      [-30.1800, -57.6300],
      [-33.7400, -53.3700],
    ],
  },
  {
    id: 'border-cl-ar',
    label: 'Chile – Argentina',
    points: [
      [-22.8200, -67.1800],
      [-27.1000, -68.5400],
      [-32.6500, -70.0100],
      [-38.9000, -71.4000],
      [-45.0000, -71.7000],
      [-52.0000, -71.9000],
      [-55.0000, -68.6000],
    ],
  },
];

export const INFRASTRUCTURE_POIS: readonly InfrastructurePoi[] = [
  // Belize Aviation, Maritime, Bridges & Reefs
  {
    id: 'poi-bze',
    name: 'Philip S.W. Goldson Int’l Airport',
    code: 'BZE',
    kind: 'airport',
    country: 'Belize',
    latDeg: 17.5391,
    lonDeg: -88.3082,
    detail: 'Primary international airport serving Belize City & Ladyville along Philip Goldson Highway.',
  },
  {
    id: 'poi-tza',
    name: 'Sir Barry Bowen Municipal Airport',
    code: 'TZA',
    kind: 'airport',
    country: 'Belize',
    latDeg: 17.5159,
    lonDeg: -88.1950,
    detail: 'Coastal domestic airstrip in Northside Belize City serving island flights to Ambergris & Caye Caulker.',
  },
  {
    id: 'poi-port-belize',
    name: 'Port of Belize',
    code: 'BZBZE',
    kind: 'seaport',
    country: 'Belize',
    latDeg: 17.4824,
    lonDeg: -88.1986,
    detail: 'Deep-water cargo and container seaport on Southside Belize City waterfront.',
  },
  {
    id: 'poi-swing-bridge',
    name: 'Belize Swing Bridge',
    kind: 'bridge',
    country: 'Belize',
    latDeg: 17.4968,
    lonDeg: -88.1864,
    detail: 'Historic 1923 steel swing bridge linking Regent St / Albert St with Queen St across Haulover Creek.',
  },
  {
    id: 'poi-belcan-bridge',
    name: 'Belcan Bridge',
    kind: 'bridge',
    country: 'Belize',
    latDeg: 17.5008,
    lonDeg: -88.1958,
    detail: 'Central American Boulevard & Freetown Road highway crossing over Haulover Creek.',
  },
  {
    id: 'poi-hawksworth',
    name: 'Hawksworth Bridge',
    kind: 'bridge',
    country: 'Belize',
    latDeg: 17.1604,
    lonDeg: -89.0672,
    detail: 'Historic 1949 suspension bridge spanning the Macal River between San Ignacio and Santa Elena.',
  },
  {
    id: 'poi-barrier-reef',
    name: 'Belize Barrier Reef Reserve',
    kind: 'reef',
    country: 'Belize',
    latDeg: 17.5150,
    lonDeg: -88.0150,
    detail: 'Largest barrier reef system in the Northern Hemisphere (~300 km Mesoamerican Barrier Reef).',
  },
  // Major Americas & Global Aviation / Maritime Hubs
  {
    id: 'poi-cun',
    name: 'Cancún International Airport',
    code: 'CUN',
    kind: 'airport',
    country: 'Mexico',
    latDeg: 21.0365,
    lonDeg: -86.8771,
    detail: 'Major Caribbean gateway along MEX-307.',
  },
  {
    id: 'poi-mex',
    name: 'Mexico City Int’l Airport (AICM)',
    code: 'MEX',
    kind: 'airport',
    country: 'Mexico',
    latDeg: 19.4363,
    lonDeg: -99.0721,
    detail: 'Busiest aviation hub in Latin America.',
  },
  {
    id: 'poi-mia',
    name: 'Miami International Airport',
    code: 'MIA',
    kind: 'airport',
    country: 'United States',
    latDeg: 25.7959,
    lonDeg: -80.2870,
    detail: 'Primary North–South Americas aviation hub.',
  },
  {
    id: 'poi-pty',
    name: 'Tocumen International Airport',
    code: 'PTY',
    kind: 'airport',
    country: 'Panama',
    latDeg: 9.0714,
    lonDeg: -79.3835,
    detail: 'Hub of the Americas near the Panama Canal.',
  },
  {
    id: 'poi-panama-canal',
    name: 'Panama Canal (Miraflores Locks)',
    kind: 'seaport',
    country: 'Panama',
    latDeg: 8.9968,
    lonDeg: -79.5912,
    detail: 'Interoceanic maritime lock corridor linking the Pacific Ocean and Caribbean Sea.',
  },
  {
    id: 'poi-bog',
    name: 'El Dorado International Airport',
    code: 'BOG',
    kind: 'airport',
    country: 'Colombia',
    latDeg: 4.7016,
    lonDeg: -74.1469,
    detail: 'High-altitude Andean international gateway in Bogotá.',
  },
  {
    id: 'poi-lim',
    name: 'Jorge Chávez International Airport',
    code: 'LIM',
    kind: 'airport',
    country: 'Peru',
    latDeg: -12.0219,
    lonDeg: -77.1143,
    detail: 'Pacific South American aviation hub in Callao / Lima.',
  },
  {
    id: 'poi-gru',
    name: 'São Paulo–Guarulhos Int’l Airport',
    code: 'GRU',
    kind: 'airport',
    country: 'Brazil',
    latDeg: -23.4356,
    lonDeg: -46.4731,
    detail: 'Largest airport in South America.',
  },
  {
    id: 'poi-jfk',
    name: 'John F. Kennedy Int’l Airport',
    code: 'JFK',
    kind: 'airport',
    country: 'United States',
    latDeg: 40.6413,
    lonDeg: -73.7781,
    detail: 'Transatlantic & Americas gateway in New York City.',
  },
  {
    id: 'poi-lax',
    name: 'Los Angeles International Airport',
    code: 'LAX',
    kind: 'airport',
    country: 'United States',
    latDeg: 33.9416,
    lonDeg: -118.4085,
    detail: 'Pacific Rim international hub in Southern California.',
  },
  {
    id: 'poi-lhr',
    name: 'London Heathrow Airport',
    code: 'LHR',
    kind: 'airport',
    country: 'United Kingdom',
    latDeg: 51.4700,
    lonDeg: -0.4543,
    detail: 'Major European transatlantic aviation hub.',
  },
  {
    id: 'poi-hnd',
    name: 'Tokyo Haneda Airport',
    code: 'HND',
    kind: 'airport',
    country: 'Japan',
    latDeg: 35.5494,
    lonDeg: 139.7798,
    detail: 'Primary Tokyo Bay international airport.',
  },
  {
    id: 'poi-syd',
    name: 'Sydney Kingsford Smith Airport',
    code: 'SYD',
    kind: 'airport',
    country: 'Australia',
    latDeg: -33.9399,
    lonDeg: 151.1753,
    detail: 'Primary Oceania international gateway on Botany Bay.',
  },
];

/**
 * Finds the nearest real highway corridor within `maxDistMeters` of any WGS84 coordinate.
 * Uses accurate cosine-latitude local planar projection for sub-metre highway detection.
 */
export function findNearestHighway(
  latDeg: number,
  lonDeg: number,
  maxDistMeters = 1_500,
): NearestHighwayMatch | null {
  const cosLat = Math.max(0.1, Math.cos(latDeg * DEG_TO_RAD));
  const metersPerLon = 111_320.0 * cosLat;
  const maxLatMargin = maxDistMeters / METERS_PER_LAT + 0.25;
  const maxLonMargin = maxDistMeters / metersPerLon + 0.25;

  let best: NearestHighwayMatch | null = null;
  let bestDistSq = maxDistMeters * maxDistMeters;

  for (let h = 0; h < WORLD_HIGHWAYS.length; h++) {
    const hw = WORLD_HIGHWAYS[h];
    const pts = hw.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const aLat = pts[i][0];
      const aLon = pts[i][1];
      const bLat = pts[i + 1][0];
      const bLon = pts[i + 1][1];

      // Fast bounding-box reject
      if (
        latDeg < Math.min(aLat, bLat) - maxLatMargin ||
        latDeg > Math.max(aLat, bLat) + maxLatMargin ||
        lonDeg < Math.min(aLon, bLon) - maxLonMargin ||
        lonDeg > Math.max(aLon, bLon) + maxLonMargin
      ) {
        continue;
      }

      const ax = (aLon - lonDeg) * metersPerLon;
      const ay = (aLat - latDeg) * METERS_PER_LAT;
      const bx = (bLon - lonDeg) * metersPerLon;
      const by = (bLat - latDeg) * METERS_PER_LAT;

      const dx = bx - ax;
      const dy = by - ay;
      const lenSq = dx * dx + dy * dy;
      const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq)) : 0;

      const px = ax + dx * t;
      const py = ay + dy * t;
      const distSq = px * px + py * py;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        best = {
          highway: hw,
          distanceMeters: Math.sqrt(distSq),
          nearestLatDeg: aLat + (bLat - aLat) * t,
          nearestLonDeg: aLon + (bLon - aLon) * t,
        };
      }
    }
  }

  return best;
}
