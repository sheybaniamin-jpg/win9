/** Core serialisable game types. Everything here must survive a JSON round-trip. */

import type { GoodId } from "../data/goods";
import type { CultureId } from "../data/cultures";
import type { GovernmentId, IdeologyId } from "../data/governments";
import type { PortfolioId } from "../data/names";

export interface CountryData {
  iso3: string;
  iso2: string;
  numeric: string;
  name: string;
  nameFa: string;
  official: string;
  pop: number;
  /** real GDP in USD (Natural Earth estimate), 0 when unknown */
  gdp: number;
  area: number;
  region: string;
  subregion: string;
  capital: string;
  currency: string;
  borders: string[];
  unMember: boolean;
  lonlat: [number, number];
  rings: number[][][][];
}

export interface ProvinceData {
  id: number;
  iso3: string;
  lon: number;
  lat: number;
  area: number;
  terrain: string;
  y: number;
  pop: number;
  r: number[][];
}

export type Terrain = "plains" | "hills" | "forest" | "rainforest" | "desert" | "mountain" | "tundra";

/* ------------------------------------------------------------------ economy */

export interface GoodState {
  /** local price, national currency units */
  price: number;
  /** price in USD for trade */
  priceUsd: number;
  supply: number;
  demand: number;
  stock: number;
  /** 60 weeks of world price history (USD) */
  history: number[];
  /** production and consumption of the last week */
  produced: number;
  consumed: number;
  imported: number;
  exported: number;
}

export interface CurrencyState {
  code: string;
  /** units per USD, current market rate */
  rate: number;
  rateYesterday: number;
  /** gold & FX reserves in USD */
  reserves: number;
  /** annual inflation (decimal) */
  inflation: number;
  /** policy interest rate */
  policyRate: number;
  /** 1 = fully convertible, 0 = total capital control */
  convertibility: number;
}

/** Employment by sector, in people */
export interface LabourState {
  primary: number;
  secondary: number;
  tertiary: number;
  unemployed: number;
  /** people of working age and able */
  workforce: number;
}

export interface ClassState {
  /** population in each social stratum */
  poor: number;
  middle: number;
  rich: number;
  /** 0..1 living standard per stratum */
  poorQoL: number;
  middleQoL: number;
  richQoL: number;
}

export interface EconomyState {
  gdp: number;
  gdpPerCapita: number;
  gdpHistory: number[];
  /** sector shares 0..1 */
  agricultureShare: number;
  industryShare: number;
  serviceShare: number;
  labour: LabourState;
  classes: ClassState;
  treasury: number;
  debt: number;
  /** interest rate paid on debt */
  debtRate: number;
  taxRate: number;
  tariff: number;
  spending: {
    military: number;
    welfare: number;
    infrastructure: number;
    research: number;
    administration: number;
  };
  taxRevenue: number;
  lastBudgetDeficit: number;
  /** inflation this year, decimal */
  inflation: number;
  unemploymentRate: number;
  goods: Record<string, GoodState>;
  /** total imports/exports in USD, last year */
  exports: number;
  imports: number;
  /** trade partners, iso3 → USD of trade */
  tradePartners: Record<string, number>;
  /** living standard index 0..1 */
  qualityOfLife: number;
  /** components of QoL for the breakdown */
  qolParts: {
    income: number;
    literacy: number;
    health: number;
    employment: number;
    food: number;
    security: number;
  };
  /** cumulative inflation index applied to price levels */
  inflationIndex: number;
  /** 0 = collapsed, 100 = thriving */
  creditRating: number;
  embargoes: string[];
}

/* ------------------------------------------------------------------ society */

export interface MinisterState {
  id: string;
  portfolio: PortfolioId;
  name: string;
  /** culture of the minister — always one of the country's own cultures */
  culture: CultureId;
  /** birth country, always the country itself */
  birthCountry: string;
  age: number;
  competence: number; // 0..1
  loyalty: number; // 0..1
  corruption: number; // 0..1
  ideology: IdeologyId;
  yearsInOffice: number;
}

export interface PartyState {
  ideology: IdeologyId;
  support: number;
  seats: number;
}

export interface PoliticsState {
  government: GovernmentId;
  legitimacy: number;
  stability: number;
  /** 0..1 how angry people are */
  unrest: number;
  /** 0..1 war exhaustion */
  warExhaustion: number;
  parties: PartyState[];
  ministers: MinisterState[];
  laws: string[];
  /** next election in days (0 = no elections) */
  electionIn: number;
  lastElectionResult: Record<string, number>;
  /** 0..1 popular support for the player government */
  approval: number;
  /** active crisis flags with days left */
  crises: { id: string; days: number; severity: number; titleFa: string }[];
}

export interface CultureState {
  culture: CultureId;
  /** share of the population */
  share: number;
  /** share of the territory's population */
  /** 0..1 integration — low values drive unrest */
  integration: number;
  /** provinces where this culture dominates */
  provinces: number[];
}

export interface SocialState {
  literacy: number;
  health: number;
  lifeExpectancy: number;
  happiness: number;
  educationSpendingShare: number;
  /** 0..1 how well women participate */
  femaleParticipation: number;
  cultures: CultureState[];
}

/* ------------------------------------------------------------------ research */

export interface ResearchState {
  points: number;
  /** daily research output */
  output: number;
  completed: string[];
  current: string | null;
  progress: number;
}

/* ------------------------------------------------------------------ military */

export type Stance = "defensive" | "offensive" | "reserve" | "retreating";

export interface UnitState {
  id: string;
  type: string;
  name: string;
  country: string;
  province: number;
  men: number;
  maxMen: number;
  organisation: number; // 0..1
  morale: number; // 0..1
  supplies: number; // 0..1
  experience: number; // 0..1
  entrenchment: number; // 0..1
  stance: Stance;
  /** path of province ids for a move order */
  path: number[];
  /** the full planned route, so the map can draw the arrow */
  route?: number[];
  moving: number; // 0..1 progress along path
  general: string;
  armyId: string;
  /** day it appeared */
  raisedOn: number;
  /** for air units: the airfield province */
  base?: number;
}

export interface ArmyState {
  id: string;
  name: string;
  country: string;
  units: string[];
  general: string;
  /** order: idle | move | attack | defend */
  order: "idle" | "move" | "attack" | "defend";
  target?: number;
}

export interface MilitaryState {
  units: Record<string, UnitState>;
  armies: Record<string, ArmyState>;
  /** troop totals by type, derived */
  mobilization: number; // 0..1
  manpower: number;
  maxManpower: number;
  equipment: number;
  equipmentRate: number;
  /** last battle log */
  battles: BattleLogEntry[];
  casualties: number;
  /** air superiority by province (0..1) */
  airSuperiority: Record<number, number>;
  /** naval fleets by sea region */
  fleets: Record<string, string[]>;
  supplyEfficiency: number;
}

export interface BattleLogEntry {
  id: string;
  day: number;
  province: number;
  attacker: string;
  defender: string;
  attackerStrength: number;
  defenderStrength: number;
  lossesA: number;
  lossesD: number;
  result: "attacker" | "defender" | "ongoing";
  summaryFa: string;
}

/* ------------------------------------------------------------------ diplomacy */

export type RelationLevel = "war" | "hostile" | "neutral" | "warm" | "friendly" | "allied";

export interface RelationState {
  value: number; // -100..100
  level: RelationLevel;
  /** day the level changed */
  since: number;
  truceUntil?: number;
}

export interface WarState {
  id: string;
  attacker: string;
  defender: string;
  alliesA: string[];
  alliesD: string[];
  startDay: number;
  warScore: number; // -100..100 from attacker's perspective
  casualtiesA: number;
  casualtiesD: number;
  /** occupied provinces, defender province id → attacker iso3 */
  occupation: Record<number, string>;
  /** battles in progress */
  activeBattles: number;
}

export interface DiplomaticState {
  relations: Record<string, RelationState>;
  wars: Record<string, WarState>;
  alliances: [string, string][];
  guarantees: [string, string][];
  nonAggression: [string, string][];
  tradeAgreements: [string, string][];
  militaryAccess: [string, string][];
  blocs: { id: string; name: string; members: string[] }[];
  /** pending proposals for the player */
  proposals: {
    id: string;
    from: string;
    type: "peace" | "alliance" | "trade" | "access" | "joinWar" | "nonAggression";
    createdAt: number;
    payload?: Record<string, unknown>;
  }[];
  /** world tension 0..1 */
  tension: number;
}

/* ------------------------------------------------------------------ country */

export interface CountryState {
  iso3: string;
  name: string;
  nameFa: string;
  flag: string;
  /** player or AI */
  isPlayer: boolean;
  aiPersonality?: "aggressive" | "cautious" | "opportunist" | "isolationist" | "trader" | "defender";
  aiSkill: number;
  population: number;
  popHistory: number[];
  capital: number; // province id
  provinces: number[];
  economy: EconomyState;
  currency: CurrencyState;
  politics: PoliticsState;
  social: SocialState;
  research: ResearchState;
  military: MilitaryState;
  /** culture composition */
  cultures: CultureState[];
  /** dominant culture */
  culture: CultureId;
  /** bordering country iso3 codes */
  borders: string[];
  /** infrastructure 0..100 */
  infrastructure: number;
  /** 0..100 development index */
  development: number;
  /** province → buildings */
  industry: Record<number, BuildingState[]>;
  /** construction queue */
  construction: ConstructionOrder[];
  /** tech level modifiers cached */
  modifiers: Modifiers;
}

export interface BuildingState {
  id: string;
  building: string;
  province: number;
  level: number;
  /** 0..1 staffing */
  staffing: number;
  /** 0..1 condition */
  condition: number;
  builtOn: number;
  enabled: boolean;
}

export interface ConstructionOrder {
  id: string;
  building: string;
  province: number;
  progress: number; // 0..1
  daysLeft: number;
  cost: number;
}

export interface Modifiers {
  productivity: number;
  foodYield: number;
  powerOutput: number;
  tradeCapacity: number;
  combat: number;
  health: number;
  research: number;
  mobilisation: number;
  growth: number;
}

/* ------------------------------------------------------------------ world */

export interface ProvinceState {
  id: number;
  owner: string;
  controller: string;
  /** culture share in this province */
  culture: CultureId;
  /** 0..1 integration into the owner state */
  integration: number;
  /** 0..1 unrest */
  unrest: number;
  /** 0..1 destruction from war */
  damage: number;
  /** 0..1 fortification */
  fort: number;
  /** building ids */
  buildings: string[];
  /** supply line quality 0..1 */
  supply: number;
  /** available resources */
  resources: Partial<Record<string, number>>;
  /** 0..1 how much of the resource is being extracted */
  extraction: number;
  /** population */
  pop: number;
  /** terrain */
  terrain: Terrain;
  /** 0..1 devastation from bombing */
  bombing: number;
  /** weather this week */
  weather: "clear" | "rain" | "storm" | "snow" | "blizzard" | "heat";
  /** centroid longitude (WGS84) */
  lon: number;
  /** centroid latitude (WGS84) */
  lat: number;
  /** km² */
  area: number;
}

export interface WorldState {
  day: number;
  date: string; // ISO
  speed: number; // 0=paused, 1..5
  countries: Record<string, CountryState>;
  provinces: ProvinceState[];
  /** world market prices in USD, good → USD */
  worldMarket: Record<string, WorldMarketEntry>;
  diplomacy: DiplomaticState;
  /** global supply/demand */
  events: ActiveEvent[];
  eventHistory: { id: string; day: number; titleFa: string; choiceFa: string }[];
  log: LogEntry[];
  /** seed for deterministic simulation */
  seed: number;
  scenario: string;
  /** player's country */
  player: string;
  /** campaign mode */
  mode: "historical" | "sandbox" | "custom";
  stats: {
    totalPop: number;
    totalGdp: number;
    wars: number;
    tension: number;
  };
}

export interface WorldMarketEntry {
  /** world price USD per unit */
  price: number;
  priceYesterday: number;
  supply: number;
  demand: number;
  /** 60-week history */
  history: number[];
  /** reference (long run) price */
  reference: number;
  /** 0..1 how far from reference */
  deviation: number;
  /**
   * Long-run productive capacity relative to the starting endowment (1 = the
   * world as it is in 2026). Capital moves into scarce goods and out of
   * abundant ones, so supply adapts to demand over months rather than years.
   */
  capacity?: number;
}

export interface ActiveEvent {
  id: string;
  eventId: string;
  country: string | null;
  day: number;
  expiresDay: number;
}

export interface LogEntry {
  id: number;
  day: number;
  kind: "economy" | "war" | "diplomacy" | "politics" | "research" | "event" | "system";
  textFa: string;
  country?: string;
}

/* ------------------------------------------------------------------ UI */

export type MapMode =
  | "political"
  | "terrain"
  | "economic"
  | "population"
  | "military"
  | "diplomatic"
  | "resource"
  | "supply"
  | "culture"
  | "quality";

export type Panel =
  | "none"
  | "economy"
  | "market"
  | "politics"
  | "research"
  | "diplomacy"
  | "military"
  | "events"
  | "help";

export interface Selection {
  province: number | null;
  country: string | null;
  unit: string | null;
}

export type Language = "fa" | "en";
