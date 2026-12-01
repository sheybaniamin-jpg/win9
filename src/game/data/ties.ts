/**
 * Starting diplomatic ties. Real alliances and real rivalries of the modern
 * world (sandbox) — the 1936 scenario swaps in its own table.
 */

export const DIPLOMATIC_TIES: {
  alliances: [string, string][];
  friendly: [string, string][];
  hostile: [string, string][];
  trade: [string, string][];
  blocs: { id: string; name: string; members: string[] }[];
} = {
  alliances: [
    // NATO core
    ["USA", "GBR"], ["USA", "FRA"], ["USA", "DEU"], ["USA", "CAN"], ["USA", "ITA"],
    ["USA", "NOR"], ["USA", "DNK"], ["USA", "NLD"], ["USA", "BEL"], ["USA", "PRT"],
    ["USA", "POL"], ["USA", "ESP"], ["USA", "GRC"], ["USA", "TUR"], ["USA", "CZE"],
    ["USA", "HUN"], ["USA", "ROU"], ["USA", "BGR"], ["USA", "EST"], ["USA", "LVA"],
    ["USA", "LTU"], ["USA", "SVK"], ["USA", "SVN"], ["USA", "HRV"], ["USA", "ALB"],
    ["USA", "MNE"], ["USA", "MKD"], ["USA", "ISL"], ["USA", "LUX"],
    // Collective Security Treaty
    ["RUS", "BLR"], ["RUS", "ARM"], ["RUS", "KAZ"], ["RUS", "KGZ"], ["RUS", "TJK"],
    // Gulf Cooperation Council
    ["SAU", "ARE"], ["SAU", "KWT"], ["SAU", "QAT"], ["SAU", "BHR"], ["SAU", "OMN"],
    ["ARE", "OMN"], ["QAT", "KWT"],
    // regional
    ["AUS", "NZL"], ["BRA", "ARG"], ["BRA", "URY"], ["ARG", "URY"],
    ["CHN", "PRK"], ["CHN", "PAK"], ["CHN", "LAO"], ["CHN", "KHM"],
    ["IRN", "SYR"], ["IRN", "IRQ"], ["IRN", "RUS"], ["IRN", "CHN"],
    ["IND", "BGD"], ["IND", "BTN"], ["IND", "NPL"], ["IND", "LKA"],
    ["ISR", "USA"], ["JPN", "USA"], ["KOR", "USA"], ["PHL", "USA"], ["THA", "USA"],
    ["MEX", "USA"], ["COL", "USA"], ["CHL", "USA"], ["PER", "USA"],
    ["EGY", "SAU"], ["EGY", "ARE"], ["JOR", "SAU"], ["MAR", "FRA"], ["TUN", "FRA"],
    ["DZA", "RUS"], ["LBY", "TUR"], ["AZE", "TUR"], ["GEO", "USA"], ["MDA", "ROU"],
    ["SRB", "RUS"], ["BIH", "TUR"], ["XKX", "USA"],
    ["KEN", "UGA"], ["NGA", "GHA"], ["ZAF", "NAM"], ["ZAF", "BWA"],
    ["IDN", "MYS"], ["VNM", "RUS"], ["MNG", "RUS"], ["CUB", "RUS"], ["VEN", "RUS"],
    ["VEN", "CUB"], ["VEN", "NIC"], ["BOL", "RUS"], ["NIC", "RUS"],
  ],
  friendly: [
    ["DEU", "FRA"], ["DEU", "NLD"], ["DEU", "AUT"], ["DEU", "CHE"], ["FRA", "BEL"],
    ["FRA", "ESP"], ["FRA", "ITA"], ["GBR", "IRL"], ["GBR", "NLD"], ["GBR", "NOR"],
    ["SWE", "FIN"], ["SWE", "NOR"], ["DNK", "NOR"], ["FIN", "EST"],
    ["CHN", "RUS"], ["CHN", "IRN"], ["IND", "RUS"], ["IND", "FRA"], ["IND", "JPN"],
    ["JPN", "AUS"], ["JPN", "KOR"], ["TUR", "AZE"], ["TUR", "QAT"],
    ["SAU", "EGY"], ["SAU", "PAK"], ["BRA", "PRT"], ["BRA", "CHN"],
    ["ARG", "CHN"], ["CHL", "CHN"], ["PER", "CHN"], ["IDN", "CHN"],
    ["NGA", "GBR"], ["ZAF", "GBR"], ["KEN", "GBR"], ["EGY", "FRA"],
    ["IRN", "TUR"], ["IRN", "ARM"], ["IRN", "AFG"], ["IRN", "TJK"],
    ["PAK", "TUR"], ["PAK", "SAU"], ["BGD", "CHN"], ["LKA", "IND"],
    ["MYS", "CHN"], ["THA", "CHN"], ["PHL", "JPN"], ["VNM", "CHN"],
    ["MEX", "ESP"], ["COL", "ESP"], ["CUB", "CHN"], ["VEN", "CHN"],
    ["DZA", "CHN"], ["ETH", "CHN"], ["SSD", "CHN"],
  ],
  hostile: [
    ["USA", "IRN"], ["USA", "RUS"], ["USA", "CHN"], ["USA", "PRK"], ["USA", "SYR"],
    ["USA", "VEN"], ["USA", "CUB"], ["USA", "BLR"],
    ["ISR", "IRN"], ["SAU", "IRN"], ["ARE", "IRN"], ["BHR", "IRN"],
    ["TUR", "GRC"], ["TUR", "ARM"], ["TUR", "SYR"], ["GRC", "ALB"],
    ["IND", "PAK"], ["IND", "CHN"], ["PAK", "AFG"], ["PAK", "IND"],
    ["CHN", "TWN"], ["CHN", "JPN"], ["CHN", "PHL"], ["CHN", "VNM"],
    ["JPN", "KOR"], ["JPN", "RUS"], ["KOR", "PRK"], ["PRK", "JPN"],
    ["RUS", "UKR"], ["RUS", "GEO"], ["RUS", "POL"], ["RUS", "EST"],
    ["RUS", "LVA"], ["RUS", "LTU"], ["RUS", "MDA"], ["RUS", "AZE"],
    ["ARM", "AZE"], ["SRB", "XKX"], ["SRB", "HRV"], ["SRB", "BIH"],
    ["EGY", "ETH"], ["EGY", "SDN"], ["MAR", "DZA"], ["DZA", "MAR"],
    ["LBY", "EGY"], ["SAU", "YEM"], ["SAU", "QAT"], ["ARE", "QAT"],
    ["ETH", "ERI"], ["KEN", "SOM"], ["NGA", "CMR"], ["RWA", "COD"],
    ["COD", "RWA"], ["SUD", "SSD"], ["SDN", "SSD"], ["ZAF", "ZWE"],
    ["VEN", "COL"], ["VEN", "GUY"], ["COL", "ECU"], ["CHL", "BOL"],
    ["ARG", "GBR"], ["CUB", "USA"], ["MEX", "USA"], ["BLR", "POL"],
    ["MKD", "GRC"], ["BGR", "MKD"], ["HUN", "ROU"], ["HUN", "SVK"],
    ["ALB", "SRB"], ["ARM", "TUR"], ["AZE", "ARM"], ["CYP", "TUR"],
  ],
  trade: [
    ["USA", "CHN"], ["USA", "MEX"], ["USA", "CAN"], ["USA", "JPN"], ["USA", "DEU"],
    ["USA", "KOR"], ["USA", "GBR"], ["USA", "VNM"], ["USA", "IND"], ["USA", "BRA"],
    ["CHN", "DEU"], ["CHN", "JPN"], ["CHN", "KOR"], ["CHN", "AUS"], ["CHN", "BRA"],
    ["CHN", "SAU"], ["CHN", "RUS"], ["CHN", "IDN"], ["CHN", "MYS"], ["CHN", "THA"],
    ["CHN", "NLD"], ["CHN", "GBR"], ["CHN", "FRA"], ["CHN", "ITA"],
    ["DEU", "FRA"], ["DEU", "NLD"], ["DEU", "ITA"], ["DEU", "POL"], ["DEU", "CZE"],
    ["DEU", "AUT"], ["DEU", "CHE"], ["DEU", "BEL"], ["DEU", "ESP"], ["DEU", "TUR"],
    ["JPN", "KOR"], ["JPN", "AUS"], ["JPN", "THA"], ["JPN", "IDN"],
    ["IRN", "CHN"], ["IRN", "TUR"], ["IRN", "IND"], ["IRN", "IRQ"], ["IRN", "AFG"],
    ["IRN", "ARE"], ["IRN", "OMN"], ["IRN", "RUS"], ["IRN", "KOR"], ["IRN", "JPN"],
    ["SAU", "JPN"], ["SAU", "KOR"], ["SAU", "IND"], ["SAU", "CHN"],
    ["RUS", "TUR"], ["RUS", "IND"], ["RUS", "EGY"], ["RUS", "BRA"],
    ["IND", "ARE"], ["IND", "SAU"], ["IND", "USA"], ["IND", "GBR"],
    ["BRA", "ARG"], ["BRA", "CHN"], ["BRA", "USA"], ["BRA", "NLD"],
    ["AUS", "JPN"], ["AUS", "KOR"], ["AUS", "CHN"], ["AUS", "IND"],
    ["CAN", "USA"], ["CAN", "CHN"], ["CAN", "JPN"], ["CAN", "GBR"],
    ["MEX", "USA"], ["MEX", "CAN"], ["MEX", "CHN"],
  ],
  blocs: [
    { id: "nato", name: "NATO", members: ["USA", "GBR", "FRA", "DEU", "CAN", "ITA", "ESP", "POL", "NLD", "BEL", "NOR", "DNK", "PRT", "GRC", "TUR", "CZE", "HUN", "ROU", "BGR", "EST", "LVA", "LTU", "SVK", "SVN", "HRV", "ALB", "MNE", "MKD", "ISL", "LUX", "FIN", "SWE"] },
    { id: "csto", name: "CSTO", members: ["RUS", "BLR", "ARM", "KAZ", "KGZ", "TJK"] },
    { id: "gcc", name: "GCC", members: ["SAU", "ARE", "KWT", "QAT", "BHR", "OMN"] },
    { id: "brics", name: "BRICS+", members: ["BRA", "RUS", "IND", "CHN", "ZAF", "IRN", "EGY", "ETH", "ARE", "SAU"] },
    { id: "eu", name: "European Union", members: ["DEU", "FRA", "ITA", "ESP", "POL", "NLD", "BEL", "AUT", "SWE", "DNK", "FIN", "IRL", "PRT", "GRC", "CZE", "HUN", "ROU", "BGR", "HRV", "SVN", "SVK", "EST", "LVA", "LTU", "CYP", "MLT", "LUX"] },
    { id: "asean", name: "ASEAN", members: ["IDN", "MYS", "SGP", "THA", "PHL", "VNM", "MMR", "KHM", "LAO", "BRN"] },
    { id: "mercosur", name: "Mercosur", members: ["BRA", "ARG", "PRY", "URY", "BOL"] },
    { id: "au", name: "African Union", members: ["NGA", "ETH", "EGY", "ZAF", "KEN", "DZA", "MAR", "GHA", "TZA", "UGA", "SEN", "CIV", "CMR", "AGO", "MOZ", "ZMB", "ZWE", "SDN", "TUN", "LBY", "NER", "MLI", "BFA", "TCD", "SOM", "RWA", "BDI", "COD", "COG", "GAB", "GNQ", "CAF", "MRT", "GIN", "GMB", "GNB", "SLE", "LBR", "TGO", "BEN", "NAM", "BWA", "LSO", "SWZ", "MWI", "MDG", "MUS", "SYC", "COM", "ERI", "DJI", "SSD", "CPV", "STP"] },
  ],
};
