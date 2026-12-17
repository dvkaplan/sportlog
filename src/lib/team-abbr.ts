// Short team codes for narrow screens (a phone shows "CLE" where a laptop shows the full name).
// Keyed by the team's name with everything but letters and digits removed, so "ST LOUIS RAMS",
// "St. Louis Rams" and "st-louis-rams" all find the same entry. Names not listed here (soccer
// clubs, very old franchises) return null and the caller shows the full name on two lines.
const CODES: Record<string, string> = {};
const add = (code: string, ...names: string[]) => { for (const n of names) CODES[key(n)] = code; };
function key(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

// NBA
add("ATL", "Atlanta Hawks", "Atlanta Braves", "Atlanta Falcons", "Atlanta Thrashers");
add("BOS", "Boston Celtics", "Boston Red Sox", "Boston Bruins", "Boston Patriots");
add("BKN", "Brooklyn Nets"); add("NJN", "New Jersey Nets");
add("CHA", "Charlotte Hornets", "Charlotte Bobcats");
add("CHI", "Chicago Bulls", "Chicago Bears", "Chicago Blackhawks");
add("CLE", "Cleveland Cavaliers", "Cleveland Browns", "Cleveland Guardians", "Cleveland Indians");
add("DAL", "Dallas Mavericks", "Dallas Cowboys", "Dallas Stars");
add("DEN", "Denver Nuggets", "Denver Broncos");
add("DET", "Detroit Pistons", "Detroit Lions", "Detroit Tigers", "Detroit Red Wings");
add("GSW", "Golden State Warriors");
add("HOU", "Houston Rockets", "Houston Texans", "Houston Astros", "Houston Oilers");
add("IND", "Indiana Pacers", "Indianapolis Colts");
add("LAC", "LA Clippers", "Los Angeles Clippers", "Los Angeles Chargers"); add("SDC", "San Diego Clippers");
add("LAL", "Los Angeles Lakers");
add("MEM", "Memphis Grizzlies"); add("VAN", "Vancouver Grizzlies", "Vancouver Canucks");
add("MIA", "Miami Heat", "Miami Dolphins", "Miami Marlins");
add("MIL", "Milwaukee Bucks", "Milwaukee Brewers", "Milwaukee Braves");
add("MIN", "Minnesota Timberwolves", "Minnesota Vikings", "Minnesota Twins", "Minnesota Wild");
add("NOP", "New Orleans Pelicans"); add("NOH", "New Orleans Hornets"); add("NOK", "New Orleans/Oklahoma City Hornets", "New Orleans Oklahoma City Hornets");
add("NYK", "New York Knicks");
add("OKC", "Oklahoma City Thunder"); add("SEA", "Seattle SuperSonics", "Seattle Seahawks", "Seattle Mariners", "Seattle Kraken");
add("ORL", "Orlando Magic");
add("PHI", "Philadelphia 76ers", "Philadelphia Eagles", "Philadelphia Phillies", "Philadelphia Flyers", "Philadelphia Athletics");
add("PHX", "Phoenix Suns", "Phoenix Cardinals", "Phoenix Coyotes");
add("POR", "Portland Trail Blazers");
add("SAC", "Sacramento Kings"); add("KCK", "Kansas City Kings");
add("SAS", "San Antonio Spurs");
add("TOR", "Toronto Raptors", "Toronto Blue Jays", "Toronto Maple Leafs");
add("UTA", "Utah Jazz", "Utah Hockey Club", "Utah Mammoth"); add("NOJ", "New Orleans Jazz");
add("WAS", "Washington Wizards"); add("WSB", "Washington Bullets");

// NFL
add("ARI", "Arizona Cardinals", "Arizona Diamondbacks", "Arizona Coyotes");
add("BAL", "Baltimore Ravens", "Baltimore Orioles", "Baltimore Colts");
add("BUF", "Buffalo Bills", "Buffalo Sabres");
add("CAR", "Carolina Panthers", "Carolina Hurricanes");
add("CIN", "Cincinnati Bengals", "Cincinnati Reds");
add("GB", "Green Bay Packers");
add("JAX", "Jacksonville Jaguars");
add("KC", "Kansas City Chiefs", "Kansas City Royals");
add("LV", "Las Vegas Raiders"); add("OAK", "Oakland Raiders", "Oakland Athletics"); add("LA", "Los Angeles Raiders");
add("LAR", "Los Angeles Rams"); add("STL", "St. Louis Rams", "St. Louis Cardinals", "St. Louis Blues");
add("SD", "San Diego Chargers", "San Diego Padres");
add("NE", "New England Patriots");
add("NO", "New Orleans Saints");
add("NYG", "New York Giants"); add("NYJ", "New York Jets");
add("PIT", "Pittsburgh Steelers", "Pittsburgh Pirates", "Pittsburgh Penguins");
add("SF", "San Francisco 49ers", "San Francisco Giants");
add("TB", "Tampa Bay Buccaneers", "Tampa Bay Rays", "Tampa Bay Devil Rays", "Tampa Bay Lightning");
add("TEN", "Tennessee Titans", "Tennessee Oilers");
add("WSH", "Washington Commanders", "Washington Football Team", "Washington Redskins", "Washington Nationals", "Washington Capitals", "Washington Senators");

// MLB
add("CHC", "Chicago Cubs"); add("CWS", "Chicago White Sox");
add("COL", "Colorado Rockies", "Colorado Avalanche");
add("LAA", "Los Angeles Angels", "Los Angeles Angels of Anaheim"); add("ANA", "Anaheim Angels", "Anaheim Ducks", "Mighty Ducks of Anaheim"); add("CAL", "California Angels");
add("LAD", "Los Angeles Dodgers"); add("BRO", "Brooklyn Dodgers");
add("FLA", "Florida Marlins", "Florida Panthers");
add("MON", "Montreal Expos");
add("NYM", "New York Mets"); add("NYY", "New York Yankees");
add("ATH", "Athletics");
add("TEX", "Texas Rangers");

// NHL
add("CGY", "Calgary Flames"); add("CBJ", "Columbus Blue Jackets"); add("EDM", "Edmonton Oilers");
add("LAK", "Los Angeles Kings"); add("MTL", "Montreal Canadiens"); add("NSH", "Nashville Predators");
add("NJD", "New Jersey Devils"); add("NYI", "New York Islanders"); add("NYR", "New York Rangers");
add("OTT", "Ottawa Senators"); add("SJS", "San Jose Sharks"); add("VGK", "Vegas Golden Knights");
add("WPG", "Winnipeg Jets"); add("HFD", "Hartford Whalers"); add("QUE", "Quebec Nordiques");
add("MNS", "Minnesota North Stars");

// Older names that still turn up in long careers
add("BAL", "Baltimore Bullets"); add("BUF", "Buffalo Braves"); add("CIN", "Cincinnati Royals");
add("KCO", "Kansas City-Omaha Kings"); add("MPL", "Minneapolis Lakers"); add("NYN", "New York Nets");
add("PHW", "Philadelphia Warriors"); add("SFW", "San Francisco Warriors"); add("ROC", "Rochester Royals");
add("SDR", "San Diego Rockets"); add("STL", "St. Louis Hawks"); add("SYR", "Syracuse Nationals");
add("ATL", "Atlanta Flames"); add("KCS", "Kansas City Scouts"); add("CGS", "California Golden Seals");
add("BSN", "Boston Braves"); add("KCA", "Kansas City Athletics"); add("SLB", "St. Louis Browns");
add("HOU", "Houston Colt 45's"); add("SEP", "Seattle Pilots");

export function teamAbbr(name: string): string | null {
  const n = (name ?? "").trim();
  if (!n) return null;
  if (/^[A-Z]{2,4}$/.test(n)) return n; // already a code
  return CODES[key(n)] ?? null;
}
