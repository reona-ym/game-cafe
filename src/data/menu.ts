export type DrinkId = 'blend' | 'latte' | 'earlgrey' | 'milktea';
export type SizeId = 'M' | 'L';
export type OptionId = 'sugar' | 'milk' | 'honey';
export type SideId = 'sandwich' | 'toast' | 'cheesecake' | 'shortcake';

export interface MenuDrink {
  id: DrinkId;
  name: string;
  shortName: string;
  priceM: number;
  priceL: number;
}

export interface MenuOption {
  id: OptionId;
  name: string;
}

export interface MenuSide {
  id: SideId;
  name: string;
  shortName: string;
  category: 'meal' | 'cake';
  price: number;
}

export const MENU_DRINKS: MenuDrink[] = [
  { id: 'blend', name: 'ブレンドコーヒー', shortName: 'ブレンド', priceM: 480, priceL: 580 },
  { id: 'latte', name: 'カフェラテ', shortName: 'ラテ', priceM: 550, priceL: 650 },
  { id: 'earlgrey', name: 'アールグレイ', shortName: 'アールグレイ', priceM: 500, priceL: 600 },
  { id: 'milktea', name: 'ミルクティー', shortName: 'ミルクティー', priceM: 540, priceL: 640 },
];

export const MENU_SIZES: Array<{ id: SizeId; name: string }> = [
  { id: 'M', name: 'Mサイズ' },
  { id: 'L', name: 'Lサイズ' },
];

export const MENU_OPTIONS: MenuOption[] = [
  { id: 'sugar', name: '砂糖' },
  { id: 'milk', name: 'ミルク' },
  { id: 'honey', name: 'はちみつ' },
];

export const MENU_SIDES: MenuSide[] = [
  { id: 'sandwich', name: 'サンドイッチ', shortName: 'サンド', category: 'meal', price: 580 },
  { id: 'toast', name: 'トースト', shortName: 'トースト', category: 'meal', price: 420 },
  { id: 'cheesecake', name: 'チーズケーキ', shortName: 'チーズケーキ', category: 'cake', price: 520 },
  { id: 'shortcake', name: 'ショートケーキ', shortName: '苺ケーキ', category: 'cake', price: 560 },
];

export interface MemberOrder {
  memberIndex: number;
  drinkId: DrinkId;
  size: SizeId;
  options: OptionId[];
  sideId: SideId | null;
  sentence: string;
  summary: string;
}

const DRINK_BY_ID = new Map(MENU_DRINKS.map((d) => [d.id, d]));
const OPTION_BY_ID = new Map(MENU_OPTIONS.map((o) => [o.id, o]));
const SIDE_BY_ID = new Map(MENU_SIDES.map((s) => [s.id, s]));

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function buildOptions(drinkId: DrinkId): OptionId[] {
  const roll = Math.random();
  if (roll < 0.32) return [];

  // Prefer natural cafe option pairings while still mixing all 3 options
  const candidates: OptionId[] =
    drinkId === 'latte' || drinkId === 'milktea'
      ? ['sugar', 'honey', 'milk']
      : ['sugar', 'milk', 'honey'];

  if (roll < 0.78) {
    return [pickRandom(candidates)];
  }

  // Two options
  const first = pickRandom(candidates);
  const rest = candidates.filter((o) => o !== first);
  const second = pickRandom(rest);
  // Keep canonical menu order
  return MENU_OPTIONS.map((o) => o.id).filter((id) => id === first || id === second);
}

function formatOptionPhrase(options: OptionId[]): string {
  if (options.length === 0) return '';
  const names = options.map((id) => OPTION_BY_ID.get(id)!.name);
  return names.join('と');
}

function buildOrderSentence(
  drink: MenuDrink,
  size: SizeId,
  options: OptionId[],
  side: MenuSide | null,
): string {
  const sizePhrases: Record<SizeId, string[]> = {
    M: ['のMサイズ', 'をMで', '（M）'],
    L: ['のLサイズ', 'をLで', '（L）'],
  };

  const optText = formatOptionPhrase(options);

  const endings = ['お願いします。', 'でください。', 'にします。', 'をもらえますか？'];
  const sideConnectors = ['あと', 'それと', '一緒に', '追加で'];

  const sizePhrase = pickRandom(sizePhrases[size]);
  let main = `${drink.name}${sizePhrase}`;

  if (optText) {
    const optPatterns = [
      `、${optText}入りで`,
      `に${optText}を付けて`,
      `（${optText}あり）`,
    ];
    main += pickRandom(optPatterns);
  }

  if (!side) {
    return `${main}${pickRandom(endings)}`;
  }

  const connector = pickRandom(sideConnectors);
  const sideEndings = ['も一つお願いします。', 'もください。', 'も付けます。'];
  return `${main}。${connector}${side.name}${pickRandom(sideEndings)}`;
}

function buildOrderSummary(
  drink: MenuDrink,
  size: SizeId,
  options: OptionId[],
  side: MenuSide | null,
): string {
  const optPart =
    options.length > 0
      ? `(${options.map((id) => OPTION_BY_ID.get(id)!.name).join('・')})`
      : '';
  const drinkPart = `${drink.shortName}${size}${optPart}`;
  if (!side) return drinkPart;
  return `${drinkPart} + ${side.shortName}`;
}

export function generateGroupOrder(
  partySize: number,
  period: 'morning' | 'lunch' | 'transition' | 'cafe' | 'evening' | 'closed',
): MemberOrder[] {
  const orders: MemberOrder[] = [];
  const sideChance =
    period === 'cafe' ? 0.68 : period === 'morning' ? 0.45 : period === 'lunch' ? 0.52 : 0.48;

  for (let i = 0; i < partySize; i++) {
    const drink = pickRandom(MENU_DRINKS);
    const size: SizeId = Math.random() < 0.6 ? 'M' : 'L';
    const options = buildOptions(drink.id);

    let side: MenuSide | null = null;
    if (Math.random() < sideChance) {
      if (period === 'cafe') {
        // Favor cakes in cafe time
        const pool =
          Math.random() < 0.68
            ? MENU_SIDES.filter((s) => s.category === 'cake')
            : MENU_SIDES.filter((s) => s.category === 'meal');
        side = pickRandom(pool);
      } else if (period === 'morning' || period === 'lunch') {
        // Favor light meals in morning/lunch
        const pool =
          Math.random() < 0.72
            ? MENU_SIDES.filter((s) => s.category === 'meal')
            : MENU_SIDES.filter((s) => s.category === 'cake');
        side = pickRandom(pool);
      } else {
        side = pickRandom(MENU_SIDES);
      }
    }

    orders.push({
      memberIndex: i + 1,
      drinkId: drink.id,
      size,
      options,
      sideId: side ? side.id : null,
      sentence: buildOrderSentence(drink, size, options, side),
      summary: buildOrderSummary(drink, size, options, side),
    });
  }

  return orders;
}

export function getShortGroupOrderSummary(orders: MemberOrder[]): string {
  if (orders.length === 0) return '';
  if (orders.length === 1) return orders[0].summary;
  const firstDrink = DRINK_BY_ID.get(orders[0].drinkId)?.shortName ?? '';
  const sideCount = orders.filter((o) => o.sideId !== null).length;
  const sideNote = sideCount > 0 ? `・サイド${sideCount}品` : '';
  return `${firstDrink}${orders[0].size} ほか計${orders.length}名分${sideNote}`;
}

export function countOrderSelections(orders: MemberOrder[]) {
  const drinks: Record<DrinkId, number> = { blend: 0, latte: 0, earlgrey: 0, milktea: 0 };
  const sizes: Record<SizeId, number> = { M: 0, L: 0 };
  const options: Record<OptionId, number> = { sugar: 0, milk: 0, honey: 0 };
  const sides: Record<SideId, number> = {
    sandwich: 0,
    toast: 0,
    cheesecake: 0,
    shortcake: 0,
  };

  for (const order of orders) {
    drinks[order.drinkId] += 1;
    sizes[order.size] += 1;
    for (const opt of order.options) {
      options[opt] += 1;
    }
    if (order.sideId) {
      sides[order.sideId] += 1;
    }
  }

  return { drinks, sizes, options, sides };
}

export function getSideName(sideId: SideId): string {
  return SIDE_BY_ID.get(sideId)?.name ?? sideId;
}
