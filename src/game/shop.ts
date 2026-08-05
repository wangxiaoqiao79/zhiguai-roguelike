
import { CARD_BY_ID, POTION_BY_ID, POTION_DEFS, RELIC_BY_ID, RELIC_DEFS } from './content';
import { cloneRun } from './utils';
import { createCard } from './combat';
import { completeCurrentNode } from './reward';
import { mutatePick, pickCardRewards, pickRandomRelic } from './mutators';
import type { Rarity, RunState } from './types';

const POTION_PRICE = 50;
const MAX_POTIONS_IN_SHOP = 3;

function shopDiscount(run: RunState): number {
  return run.relics.reduce((discount, relicId) => {
    const relic = RELIC_BY_ID[relicId];
    return discount + (relic?.effects.filter((effect) => effect.trigger === 'shop' && effect.kind === 'discount').reduce((sum, effect) => sum + effect.amount, 0) ?? 0);
  }, 0);
}

function discountedPrice(price: number, discount: number): number {
  return Math.max(1, Math.floor(price * (1 - discount / 100)));
}

function baseCardPrice(rarity: Rarity): number {
  if (rarity === 'rare') return 120;
  if (rarity === 'uncommon') return 75;
  return 45;
}

function baseRelicPrice(rarity: Rarity): number {
  if (rarity === 'rare') return 240;
  if (rarity === 'uncommon') return 190;
  return 150;
}

export function generateShop(run: RunState) {
  const discount = shopDiscount(run);
  const cardCount = 5;
  const relicCount = 3;
  return {
    cards: pickCardRewards(run, cardCount).map((cardId) => {
      const card = CARD_BY_ID[cardId];
      return { cardId, price: discountedPrice(baseCardPrice(card.rarity), discount) };
    }),
    relics: Array.from({ length: relicCount }, () => pickRandomRelic(run))
      .filter((relicId): relicId is string => Boolean(relicId))
      .map((relicId) => ({ relicId, price: discountedPrice(baseRelicPrice(RELIC_BY_ID[relicId].rarity), discount) })),
    potions: Array.from({ length: MAX_POTIONS_IN_SHOP }, () => mutatePick(run, POTION_DEFS.map(p => p.id)))
      .filter((potionId): potionId is string => Boolean(potionId))
      .map((potionId) => ({ potionId, price: POTION_PRICE })),
    removePrice: discountedPrice(75 + run.stats.cardsRemoved * 25, discount)
  };
}

export function buyShopCard(input: RunState, index: number): RunState {
  const run = cloneRun(input);
  const item = run.shop?.cards[index];
  if (!item || item.sold || run.gold < item.price) return run;
  run.gold -= item.price;
  run.stats.goldSpent += item.price;
  run.deck.push(createCard(run, item.cardId));
  item.sold = true;
  return run;
}

export function buyShopRelic(input: RunState, index: number): RunState {
  const run = cloneRun(input);
  const item = run.shop?.relics[index];
  if (!item || item.sold || run.gold < item.price || run.relics.includes(item.relicId)) return run;
  run.gold -= item.price;
  run.stats.goldSpent += item.price;
  run.relics.push(item.relicId);
  item.sold = true;
  return run;
}

export function removeShopCard(input: RunState, cardUid: string): RunState {
  const run = cloneRun(input);
  if (!run.shop || run.shop.removed || run.gold < run.shop.removePrice || run.deck.length <= 1) return run;
  const index = run.deck.findIndex((card) => card.uid === cardUid);
  if (index < 0) return run;
  run.gold -= run.shop.removePrice;
  run.stats.goldSpent += run.shop.removePrice;
  run.stats.cardsRemoved += 1;
  run.deck.splice(index, 1);
  run.shop.removed = true;
  return run;
}

export function buyShopPotion(input: RunState, index: number): RunState {
  const run = cloneRun(input);
  const item = run.shop?.potions[index];
  if (!item || item.sold || run.gold < item.price) return run;
  const maxPotions = 3;
  if (run.potions.length >= maxPotions) return run;
  run.gold -= item.price;
  run.stats.goldSpent += item.price;
  run.potions.push({ uid: `p${run.nextCardUid++}`, potionId: item.potionId });
  item.sold = true;
  return run;
}

export function leaveShop(input: RunState): RunState {
  const run = cloneRun(input);
  run.shop = undefined;
  return completeCurrentNode(run);
}
