// Places to choose from: [name, country, lat, lon, IANA time zone]. Used for the place picker and to guess a start place from the clock's time zone.
export const PLACES = [
  ["Amsterdam","Netherlands",52.3676,4.9041,"Europe/Amsterdam"],["Athens","Greece",37.9838,23.7275,"Europe/Athens"],
  ["Barcelona","Spain",41.3874,2.1686,"Europe/Madrid"],["Belgrade","Serbia",44.7866,20.4489,"Europe/Belgrade"],
  ["Berlin","Germany",52.52,13.405,"Europe/Berlin"],["Bern","Switzerland",46.948,7.4474,"Europe/Zurich"],
  ["Brussels","Belgium",50.8503,4.3517,"Europe/Brussels"],["Bucharest","Romania",44.4268,26.1025,"Europe/Bucharest"],
  ["Budapest","Hungary",47.4979,19.0402,"Europe/Budapest"],["Copenhagen","Denmark",55.6761,12.5683,"Europe/Copenhagen"],
  ["Dublin","Ireland",53.3498,-6.2603,"Europe/Dublin"],["Edinburgh","United Kingdom",55.9533,-3.1883,"Europe/London"],
  ["Florence","Italy",43.7696,11.2558,"Europe/Rome"],["Frankfurt","Germany",50.1109,8.6821,"Europe/Berlin"],
  ["Geneva","Switzerland",46.2044,6.1432,"Europe/Zurich"],["Hamburg","Germany",53.5511,9.9937,"Europe/Berlin"],
  ["Helsinki","Finland",60.1699,24.9384,"Europe/Helsinki"],["Istanbul","Türkiye",41.0082,28.9784,"Europe/Istanbul"],
  ["Kyiv","Ukraine",50.4501,30.5234,"Europe/Kyiv"],["Lisbon","Portugal",38.7223,-9.1393,"Europe/Lisbon"],
  ["Ljubljana","Slovenia",46.0569,14.5058,"Europe/Ljubljana"],["London","United Kingdom",51.5074,-0.1278,"Europe/London"],
  ["Luxembourg","Luxembourg",49.6116,6.1319,"Europe/Luxembourg"],["Lyon","France",45.764,4.8357,"Europe/Paris"],
  ["Madrid","Spain",40.4168,-3.7038,"Europe/Madrid"],["Malta","Malta",35.8989,14.5146,"Europe/Malta"],
  ["Manchester","United Kingdom",53.4808,-2.2426,"Europe/London"],["Marseille","France",43.2965,5.3698,"Europe/Paris"],
  ["Milan","Italy",45.4642,9.19,"Europe/Rome"],["Munich","Germany",48.1351,11.582,"Europe/Berlin"],
  ["Naples","Italy",40.8518,14.2681,"Europe/Rome"],["Nice","France",43.7102,7.262,"Europe/Paris"],
  ["Oslo","Norway",59.9139,10.7522,"Europe/Oslo"],["Palma","Spain",39.5696,2.6502,"Europe/Madrid"],
  ["Paris","France",48.8566,2.3522,"Europe/Paris"],["Porto","Portugal",41.1579,-8.6291,"Europe/Lisbon"],
  ["Prague","Czechia",50.0755,14.4378,"Europe/Prague"],["Reykjavík","Iceland",64.1466,-21.9426,"Atlantic/Reykjavik"],
  ["Riga","Latvia",56.9496,24.1052,"Europe/Riga"],["Rome","Italy",41.9028,12.4964,"Europe/Rome"],
  ["Seville","Spain",37.3891,-5.9845,"Europe/Madrid"],["Sofia","Bulgaria",42.6977,23.3219,"Europe/Sofia"],
  ["Stockholm","Sweden",59.3293,18.0686,"Europe/Stockholm"],["Tallinn","Estonia",59.437,24.7536,"Europe/Tallinn"],
  ["Tromsø","Norway",69.6492,18.9553,"Europe/Oslo"],["Valencia","Spain",39.4699,-0.3763,"Europe/Madrid"],
  ["Venice","Italy",45.4408,12.3155,"Europe/Rome"],["Vienna","Austria",48.2082,16.3738,"Europe/Vienna"],
  ["Vilnius","Lithuania",54.6872,25.2797,"Europe/Vilnius"],["Warsaw","Poland",52.2297,21.0122,"Europe/Warsaw"],
  ["Zagreb","Croatia",45.815,15.9819,"Europe/Zagreb"],["Zurich","Switzerland",47.3769,8.5417,"Europe/Zurich"],
  ["Moscow","Russia",55.7558,37.6173,"Europe/Moscow"],["Saint Petersburg","Russia",59.9311,30.3609,"Europe/Moscow"],
  ["Azores","Portugal",37.7412,-25.6756,"Atlantic/Azores"],["Madeira","Portugal",32.6669,-16.9241,"Atlantic/Madeira"],
  ["Las Palmas","Spain",28.1235,-15.4363,"Atlantic/Canary"],
  ["Atlanta","United States",33.749,-84.388,"America/New_York"],["Austin","United States",30.2672,-97.7431,"America/Chicago"],
  ["Boston","United States",42.3601,-71.0589,"America/New_York"],["Chicago","United States",41.8781,-87.6298,"America/Chicago"],
  ["Dallas","United States",32.7767,-96.797,"America/Chicago"],["Denver","United States",39.7392,-104.9903,"America/Denver"],
  ["Detroit","United States",42.3314,-83.0458,"America/Detroit"],["Honolulu","United States",21.3069,-157.8583,"Pacific/Honolulu"],
  ["Houston","United States",29.7604,-95.3698,"America/Chicago"],["Las Vegas","United States",36.1699,-115.1398,"America/Los_Angeles"],
  ["Los Angeles","United States",34.0522,-118.2437,"America/Los_Angeles"],["Miami","United States",25.7617,-80.1918,"America/New_York"],
  ["Minneapolis","United States",44.9778,-93.265,"America/Chicago"],["Nashville","United States",36.1627,-86.7816,"America/Chicago"],
  ["New Orleans","United States",29.9511,-90.0715,"America/Chicago"],["New York","United States",40.7128,-74.006,"America/New_York"],
  ["Philadelphia","United States",39.9526,-75.1652,"America/New_York"],["Phoenix","United States",33.4484,-112.074,"America/Phoenix"],
  ["Portland","United States",45.5152,-122.6784,"America/Los_Angeles"],["Salt Lake City","United States",40.7608,-111.891,"America/Denver"],
  ["San Diego","United States",32.7157,-117.1611,"America/Los_Angeles"],["San Francisco","United States",37.7749,-122.4194,"America/Los_Angeles"],
  ["Seattle","United States",47.6062,-122.3321,"America/Los_Angeles"],["Washington","United States",38.9072,-77.0369,"America/New_York"],
  ["Anchorage","United States",61.2181,-149.9003,"America/Anchorage"],["Calgary","Canada",51.0447,-114.0719,"America/Edmonton"],
  ["Halifax","Canada",44.6488,-63.5752,"America/Halifax"],["Montréal","Canada",45.5017,-73.5673,"America/Toronto"],
  ["Toronto","Canada",43.6532,-79.3832,"America/Toronto"],["Vancouver","Canada",49.2827,-123.1207,"America/Vancouver"],
  ["Winnipeg","Canada",49.8951,-97.1384,"America/Winnipeg"],["Mexico City","Mexico",19.4326,-99.1332,"America/Mexico_City"],
  ["Guadalajara","Mexico",20.6597,-103.3496,"America/Mexico_City"],["Cancún","Mexico",21.1619,-86.8515,"America/Cancun"],
  ["Havana","Cuba",23.1136,-82.3666,"America/Havana"],["San Juan","Puerto Rico",18.4655,-66.1057,"America/Puerto_Rico"],
  ["Panama City","Panama",8.9824,-79.5199,"America/Panama"],["San José","Costa Rica",9.9281,-84.0907,"America/Costa_Rica"],
  ["Bogotá","Colombia",4.711,-74.0721,"America/Bogota"],["Medellín","Colombia",6.2442,-75.5812,"America/Bogota"],
  ["Lima","Peru",-12.0464,-77.0428,"America/Lima"],["Quito","Ecuador",-0.1807,-78.4678,"America/Guayaquil"],
  ["Caracas","Venezuela",10.4806,-66.9036,"America/Caracas"],["Santiago","Chile",-33.4489,-70.6693,"America/Santiago"],
  ["Buenos Aires","Argentina",-34.6037,-58.3816,"America/Argentina/Buenos_Aires"],["Montevideo","Uruguay",-34.9011,-56.1645,"America/Montevideo"],
  ["Asunción","Paraguay",-25.2637,-57.5759,"America/Asuncion"],["La Paz","Bolivia",-16.4897,-68.1193,"America/La_Paz"],
  ["São Paulo","Brazil",-23.5505,-46.6333,"America/Sao_Paulo"],["Rio de Janeiro","Brazil",-22.9068,-43.1729,"America/Sao_Paulo"],
  ["Belo Horizonte","Brazil",-19.9167,-43.9345,"America/Sao_Paulo"],["Brasília","Brazil",-15.7975,-47.8919,"America/Sao_Paulo"],
  ["Curitiba","Brazil",-25.4284,-49.2733,"America/Sao_Paulo"],["Porto Alegre","Brazil",-30.0346,-51.2177,"America/Sao_Paulo"],
  ["Florianópolis","Brazil",-27.5954,-48.548,"America/Sao_Paulo"],["Salvador","Brazil",-12.9777,-38.5016,"America/Bahia"],
  ["Recife","Brazil",-8.0476,-34.877,"America/Recife"],["Fortaleza","Brazil",-3.7319,-38.5267,"America/Fortaleza"],
  ["Manaus","Brazil",-3.119,-60.0217,"America/Manaus"],["Belém","Brazil",-1.4558,-48.4902,"America/Belem"],
  ["Cairo","Egypt",30.0444,31.2357,"Africa/Cairo"],["Casablanca","Morocco",33.5731,-7.5898,"Africa/Casablanca"],
  ["Marrakesh","Morocco",31.6295,-7.9811,"Africa/Casablanca"],["Tunis","Tunisia",36.8065,10.1815,"Africa/Tunis"],
  ["Lagos","Nigeria",6.5244,3.3792,"Africa/Lagos"],["Accra","Ghana",5.6037,-0.187,"Africa/Accra"],
  ["Dakar","Senegal",14.7167,-17.4677,"Africa/Dakar"],["Nairobi","Kenya",-1.2921,36.8219,"Africa/Nairobi"],
  ["Addis Ababa","Ethiopia",8.9806,38.7578,"Africa/Addis_Ababa"],["Kigali","Rwanda",-1.9441,30.0619,"Africa/Kigali"],
  ["Luanda","Angola",-8.839,13.2894,"Africa/Luanda"],["Maputo","Mozambique",-25.9692,32.5732,"Africa/Maputo"],
  ["Johannesburg","South Africa",-26.2041,28.0473,"Africa/Johannesburg"],["Cape Town","South Africa",-33.9249,18.4241,"Africa/Johannesburg"],
  ["Zanzibar","Tanzania",-6.1659,39.2026,"Africa/Dar_es_Salaam"],["Praia","Cabo Verde",14.933,-23.5133,"Atlantic/Cape_Verde"],
  ["Dubai","United Arab Emirates",25.2048,55.2708,"Asia/Dubai"],["Abu Dhabi","United Arab Emirates",24.4539,54.3773,"Asia/Dubai"],
  ["Doha","Qatar",25.2854,51.531,"Asia/Qatar"],["Riyadh","Saudi Arabia",24.7136,46.6753,"Asia/Riyadh"],
  ["Tel Aviv","Israel",32.0853,34.7818,"Asia/Jerusalem"],["Jerusalem","Israel",31.7683,35.2137,"Asia/Jerusalem"],
  ["Beirut","Lebanon",33.8938,35.5018,"Asia/Beirut"],["Amman","Jordan",31.9454,35.9284,"Asia/Amman"],
  ["Tehran","Iran",35.6892,51.389,"Asia/Tehran"],["Tbilisi","Georgia",41.7151,44.8271,"Asia/Tbilisi"],
  ["Baku","Azerbaijan",40.4093,49.8671,"Asia/Baku"],["Yerevan","Armenia",40.1792,44.4991,"Asia/Yerevan"],
  ["Tashkent","Uzbekistan",41.2995,69.2401,"Asia/Tashkent"],["Almaty","Kazakhstan",43.222,76.8512,"Asia/Almaty"],
  ["Karachi","Pakistan",24.8607,67.0011,"Asia/Karachi"],["Lahore","Pakistan",31.5204,74.3587,"Asia/Karachi"],
  ["Mumbai","India",19.076,72.8777,"Asia/Kolkata"],["Delhi","India",28.7041,77.1025,"Asia/Kolkata"],
  ["Bengaluru","India",12.9716,77.5946,"Asia/Kolkata"],["Chennai","India",13.0827,80.2707,"Asia/Kolkata"],
  ["Kolkata","India",22.5726,88.3639,"Asia/Kolkata"],["Goa","India",15.2993,74.124,"Asia/Kolkata"],
  ["Colombo","Sri Lanka",6.9271,79.8612,"Asia/Colombo"],["Kathmandu","Nepal",27.7172,85.324,"Asia/Kathmandu"],
  ["Dhaka","Bangladesh",23.8103,90.4125,"Asia/Dhaka"],["Bangkok","Thailand",13.7563,100.5018,"Asia/Bangkok"],
  ["Chiang Mai","Thailand",18.7883,98.9853,"Asia/Bangkok"],["Hanoi","Vietnam",21.0278,105.8342,"Asia/Ho_Chi_Minh"],
  ["Ho Chi Minh City","Vietnam",10.8231,106.6297,"Asia/Ho_Chi_Minh"],["Phnom Penh","Cambodia",11.5564,104.9282,"Asia/Phnom_Penh"],
  ["Kuala Lumpur","Malaysia",3.139,101.6869,"Asia/Kuala_Lumpur"],["Singapore","Singapore",1.3521,103.8198,"Asia/Singapore"],
  ["Jakarta","Indonesia",-6.2088,106.8456,"Asia/Jakarta"],["Bali","Indonesia",-8.6705,115.2126,"Asia/Makassar"],
  ["Manila","Philippines",14.5995,120.9842,"Asia/Manila"],["Hong Kong","China",22.3193,114.1694,"Asia/Hong_Kong"],
  ["Shanghai","China",31.2304,121.4737,"Asia/Shanghai"],["Beijing","China",39.9042,116.4074,"Asia/Shanghai"],
  ["Shenzhen","China",22.5431,114.0579,"Asia/Shanghai"],["Chengdu","China",30.5728,104.0668,"Asia/Shanghai"],
  ["Taipei","Taiwan",25.033,121.5654,"Asia/Taipei"],["Seoul","South Korea",37.5665,126.978,"Asia/Seoul"],
  ["Busan","South Korea",35.1796,129.0756,"Asia/Seoul"],["Tokyo","Japan",35.6762,139.6503,"Asia/Tokyo"],
  ["Kyoto","Japan",35.0116,135.7681,"Asia/Tokyo"],["Osaka","Japan",34.6937,135.5023,"Asia/Tokyo"],
  ["Sapporo","Japan",43.0618,141.3545,"Asia/Tokyo"],["Ulaanbaatar","Mongolia",47.8864,106.9057,"Asia/Ulaanbaatar"],
  ["Sydney","Australia",-33.8688,151.2093,"Australia/Sydney"],["Melbourne","Australia",-37.8136,144.9631,"Australia/Melbourne"],
  ["Brisbane","Australia",-27.4698,153.0251,"Australia/Brisbane"],["Perth","Australia",-31.9505,115.8605,"Australia/Perth"],
  ["Adelaide","Australia",-34.9285,138.6007,"Australia/Adelaide"],["Darwin","Australia",-12.4634,130.8456,"Australia/Darwin"],
  ["Hobart","Australia",-42.8821,147.3272,"Australia/Hobart"],["Auckland","New Zealand",-36.8485,174.7633,"Pacific/Auckland"],
  ["Wellington","New Zealand",-41.2865,174.7762,"Pacific/Auckland"],["Queenstown","New Zealand",-45.0312,168.6626,"Pacific/Auckland"],
  ["Fiji","Fiji",-18.1248,178.4501,"Pacific/Fiji"],["Tahiti","French Polynesia",-17.6509,-149.426,"Pacific/Tahiti"]
].map(([name, country, lat, lon, tz]) => ({ name, country, lat, lon, tz }));

/** A start place from the clock's time zone: the same zone, else the zone's city name, else the same region. */
export function guessPlace(tz) {
  tz = tz || (typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "") || "";
  const city = (tz.split("/").pop() || "").replace(/_/g, " ").toLowerCase();
  const byName = PLACES.find(p => p.tz === tz && p.name.toLowerCase() === city);
  if (byName) return byName;
  const sameZone = PLACES.find(p => p.tz === tz);
  if (sameZone) return sameZone;
  const named = PLACES.find(p => p.name.toLowerCase() === city);
  if (named) return named;
  const region = tz.split("/")[0];
  // estimate longitude from the UTC offset when nothing matches
  const off = -new Date().getTimezoneOffset() / 60;
  const pool = PLACES.filter(p => p.tz.split("/")[0] === region);
  const list = pool.length ? pool : PLACES;
  return list.reduce((best, p) => Math.abs(p.lon / 15 - off) < Math.abs(best.lon / 15 - off) ? p : best, list[0]);
}

export function searchPlaces(q) {
  const s = q.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const n = p => (p.name + " " + p.country).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (!s) return PLACES.slice().sort((a, b) => a.name.localeCompare(b.name));
  return PLACES.filter(p => n(p).includes(s)).sort((a, b) => (n(a).startsWith(s) ? 0 : 1) - (n(b).startsWith(s) ? 0 : 1) || a.name.localeCompare(b.name));
}
