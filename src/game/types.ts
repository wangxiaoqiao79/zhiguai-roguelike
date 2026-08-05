export type CardType = 'attack' | 'skill' | 'power' | 'curse';
export type Rarity = 'starter' | 'common' | 'uncommon' | 'rare' | 'curse';
export type NodeType = 'battle' | 'elite' | 'event' | 'shop' | 'rest' | 'boss';
export type IntentType = 'attack' | 'block' | 'buff' | 'debuff' | 'mixed' | 'ritual';
export type Screen =
  | 'menu'
  | 'map'
  | 'combat'
  | 'reward'
  | 'shop'
  | 'event'
  | 'rest'
  | 'codex'
  | 'settings'
  | 'victory'
  | 'defeat';

export type StatusName =
  | 'strength'
  | 'dexterity'
  | 'weak'
  | 'vulnerable'
  | 'poison'
  | 'bleed'
  | 'burn'
  | 'ward'
  | 'ritual'
  | 'thorns'
  | 'frail'
  | 'sealed';

export type PotionType = 'heal' | 'damage' | 'buff' | 'cleanse' | 'draw' | 'energy';

export interface PotionDef {
  id: string;
  name: string;
  description: string;
  type: PotionType;
  potency: number;
  color: string;
}

export interface PotionInstance {
  uid: string;
  potionId: string;
}

export type StatusMap = Partial<Record<StatusName, number>>;

export type CardEffect =
  | { kind: 'damage'; amount: number; hits?: number }
  | { kind: 'damageAll'; amount: number }
  | { kind: 'block'; amount: number }
  | { kind: 'draw'; amount: number }
  | { kind: 'discard'; amount: number }
  | { kind: 'energy'; amount: number }
  | { kind: 'applyEnemyStatus'; status: StatusName; amount: number }
  | { kind: 'applyPlayerStatus'; status: StatusName; amount: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'loseHp'; amount: number }
  | { kind: 'gainGold'; amount: number }
  | { kind: 'cleanse'; amount: number }
  | { kind: 'createCard'; cardId: string; count: number; destination: 'hand' | 'discard' }
  | { kind: 'exhaustSelf' };

export interface CardDef {
  id: string;
  name: string;
  cost: number;
  type: CardType;
  rarity: Rarity;
  school: string;
  description: string;
  effects: CardEffect[];
  upgrade?: {
    name?: string;
    cost?: number;
    description?: string;
    effects?: CardEffect[];
  };
}

export interface CardInstance {
  uid: string;
  cardId: string;
  upgraded?: boolean;
}

export interface EnemyMoveDef {
  id: string;
  name: string;
  intent: IntentType;
  weight: number;
  damage?: number;
  hits?: number;
  block?: number;
  applyPlayerStatus?: { status: StatusName; amount: number };
  applySelfStatus?: { status: StatusName; amount: number };
}

export interface EnemyDef {
  id: string;
  name: string;
  act: number;
  tier: 'normal' | 'elite' | 'boss';
  maxHp: number;
  gold: [number, number];
  moves: EnemyMoveDef[];
}

export interface RelicEffect {
  trigger: 'combatStart' | 'turnStart' | 'cardPlayed' | 'victory' | 'rest' | 'shop' | 'damageDealt';
  kind:
    | 'block'
    | 'draw'
    | 'energy'
    | 'damageAll'
    | 'heal'
    | 'gold'
    | 'applyPlayerStatus'
    | 'applyEnemyStatus'
    | 'discount'
    | 'upgradeRandom';
  amount: number;
  cardType?: CardType;
  status?: StatusName;
  oncePerTurn?: boolean;
}

export interface RelicDef {
  id: string;
  name: string;
  rarity: Exclude<Rarity, 'starter' | 'curse'>;
  description: string;
  effects: RelicEffect[];
}

export interface TalismanDef {
  id: string;
  name: string;
  description: string;
  effect: {
    trigger: 'combatStart' | 'turnStart' | 'cardPlayed' | 'damageReceived';
    kind: string;
    amount?: number;
    status?: StatusName;
    cardType?: string;
  };
}

export type EventEffect =
  | { kind: 'loseHp'; amount: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'gainGold'; amount: number }
  | { kind: 'loseGold'; amount: number }
  | { kind: 'gainMaxHp'; amount: number }
  | { kind: 'gainCard'; cardId: string; count?: number }
  | { kind: 'gainRandomCard'; rarity?: Rarity }
  | { kind: 'gainRandomRelic'; rarity?: Rarity }
  | { kind: 'applyPlayerStatus'; status: StatusName; amount: number }
  | { kind: 'removeCard' }
  | { kind: 'upgradeRandom' }
  | { kind: 'gainCurse'; cardId: string };

export interface EventChoiceDef {
  id: string;
  label: string;
  description: string;
  effects: EventEffect[];
}

export interface EventDef {
  id: string;
  title: string;
  body: string;
  choices: EventChoiceDef[];
}

export interface MapNode {
  id: string;
  act: number;
  row: number;
  col: number;
  type: NodeType;
  connections: string[];
  completed?: boolean;
}

export interface ActMap {
  act: number;
  rows: MapNode[][];
}

export interface CombatEnemy {
  uid: string;
  enemyId: string;
  hp: number;
  maxHp: number;
  block: number;
  statuses: StatusMap;
  move: EnemyMoveDef;
}

export interface CombatState {
  id: string;
  nodeType: NodeType;
  turn: number;
  energy: number;
  maxEnergy: number;
  block: number;
  drawPile: CardInstance[];
  hand: CardInstance[];
  discardPile: CardInstance[];
  exhaustPile: CardInstance[];
  enemies: CombatEnemy[];
  playerStatuses: StatusMap;
  phase: 'player' | 'enemy' | 'victory' | 'defeat';
  log: string[];
  playedThisTurn: Partial<Record<CardType, number>>;
  relicOnce: Record<string, number>;
}

export interface RewardState {
  gold: number;
  cardChoices: string[];
  relicId?: string;
  cardTaken?: boolean;
  rerolls?: number;
}

export interface ShopState {
  cards: Array<{ cardId: string; price: number; sold?: boolean }>;
  relics: Array<{ relicId: string; price: number; sold?: boolean }>;
  potions: Array<{ potionId: string; price: number; sold?: boolean }>;
  removePrice: number;
  removed?: boolean;
}

export interface EventState {
  eventId: string;
  resolved?: boolean;
  result?: string;
}

export interface RunStats {
  battlesWon: number;
  elitesWon: number;
  bossesWon: number;
  goldSpent: number;
  cardsRemoved: number;
  eventsResolved: number;
  damageDealt: number;
  cardsPlayed: number;
  potionsUsed: number;
}

export interface DeckStats {
  character: CharacterClass;
  wins: number;
  losses: number;
  totalDamage: number;
  totalCardsPlayed: number;
  mostUsedCard?: string;
}

export type CharacterClass = 'taoist' | 'monk' | 'sorcerer' | 'alchemist';

export interface CharacterDef {
  id: CharacterClass;
  name: string;
  description: string;
  starterDeck: string[];
  starterRelic: string;
  bonusStartHp: number;
  bonusStartGold: number;
}

export interface RunState {
  version: number;
  seed: string;
  rngState: number;
  character: CharacterClass;
  ascensionLevel: number;
  screen: Screen;
  previousScreen?: Screen;
  act: number;
  floor: number;
  hp: number;
  maxHp: number;
  gold: number;
  deck: CardInstance[];
  relics: string[];
  equippedTalismans: string[];
  potions: PotionInstance[];
  maps: ActMap[];
  currentNodeId?: string;
  availableNodeIds: string[];
  completedNodeIds: string[];
  combat?: CombatState;
  reward?: RewardState;
  shop?: ShopState;
  event?: EventState;
  nextCardUid: number;
  stats: RunStats;
}

export interface SaveData {
  version: number;
  currentRun?: RunState;
  unlockedCardIds: string[];
  unlockedRelicIds: string[];
  unlockedPotionIds: string[];
  seenEnemyIds: string[];
  seenRelicIds: string[];
  completedRuns: number;
  completedRunSeeds: string[];
  unlockedAscension: number;
  deckStats: DeckStats[];
  settings: {
    reducedMotion: boolean;
    compactCards: boolean;
  };
}
