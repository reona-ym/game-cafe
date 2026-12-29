export type DrinkId = 'blend' | 'latte' | 'earlgrey' | 'milktea';
export type SizeId = 'S' | 'M' | 'L';
export type OptionId = 'sugar' | 'milk' | 'honey';
export type SideId = 'sandwich' | 'toast' | 'cheesecake';
export type ServiceType = 'dine_in' | 'takeout';

export interface MenuDrink {
  id: DrinkId;
  name: string;
  shortName: string;
  price: Record<SizeId, number>;
}

export interface MenuOption {
  id: OptionId;
  name: string;
}

export interface MenuSide {
  id: SideId;
  name: string;
  shortName: string;
  price: number;
}

export const MENU_DRINKS: MenuDrink[] = [
  { id: 'blend', name: 'ブレンドコーヒー', shortName: 'ブレンド', price: { S: 420, M: 480, L: 560 } },
  { id: 'latte', name: 'カフェラテ', shortName: 'ラテ', price: { S: 480, M: 550, L: 640 } },
  { id: 'earlgrey', name: 'アールグレイ', shortName: 'アールグレイ', price: { S: 440, M: 500, L: 580 } },
  { id: 'milktea', name: 'ミルクティー', shortName: 'ミルクティー', price: { S: 470, M: 540, L: 620 } },
];

export const MENU_SIZES: Array<{ id: SizeId; name: string }> = [
  { id: 'S', name: 'S' },
  { id: 'M', name: 'M' },
  { id: 'L', name: 'L' },
];

export const MENU_OPTIONS: MenuOption[] = [
  { id: 'sugar', name: '砂糖' },
  { id: 'milk', name: 'ミルク' },
  { id: 'honey', name: 'はちみつ' },
];

export const MENU_SIDES: MenuSide[] = [
  { id: 'sandwich', name: 'サンドイッチ', shortName: 'サンド', price: 580 },
  { id: 'toast', name: 'トースト', shortName: 'トースト', price: 420 },
  { id: 'cheesecake', name: 'チーズケーキ', shortName: 'チーズケーキ', price: 520 },
];

export interface MemberOrder {
  memberIndex: number;
  drinkId: DrinkId;
  size: SizeId;
  options: Record<OptionId, number>;
  sideId: SideId | null;
  sentence: string;
}

export interface GroupedOrderInput {
  drinkSizes: Record<DrinkId, Record<SizeId, number>>;
  options: Record<OptionId, number>;
  sides: Record<SideId, number>;
}

export type DialectId = 'standard' | 'kansai' | 'hakata' | 'hokkaido_tohoku' | 'nagoya';

const DRINK_BY_ID = new Map(MENU_DRINKS.map((d) => [d.id, d]));
const OPTION_BY_ID = new Map(MENU_OPTIONS.map((o) => [o.id, o]));
const SIDE_BY_ID = new Map(MENU_SIDES.map((s) => [s.id, s]));

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function createEmptyGroupedOrder(): GroupedOrderInput {
  return {
    drinkSizes: {
      blend: { S: 0, M: 0, L: 0 },
      latte: { S: 0, M: 0, L: 0 },
      earlgrey: { S: 0, M: 0, L: 0 },
      milktea: { S: 0, M: 0, L: 0 },
    },
    options: {
      sugar: 0,
      milk: 0,
      honey: 0,
    },
    sides: {
      sandwich: 0,
      toast: 0,
      cheesecake: 0,
    },
  };
}

function pickDialect(): DialectId {
  const r = Math.random();
  // 60% standard Japanese, 40% dialects (10% each)
  if (r < 0.6) return 'standard';
  if (r < 0.7) return 'kansai';
  if (r < 0.8) return 'hakata';
  if (r < 0.9) return 'hokkaido_tohoku';
  return 'nagoya';
}

function buildOptions(): Record<OptionId, number> {
  const counts: Record<OptionId, number> = {
    sugar: 0,
    milk: 0,
    honey: 0,
  };
  const roll = Math.random();
  if (roll < 0.3) return counts;

  const allOpts: OptionId[] = ['sugar', 'milk', 'honey'];
  if (roll < 0.72) {
    const chosen = pickRandom(allOpts);
    const qtyRoll = Math.random();
    counts[chosen] = qtyRoll < 0.58 ? 1 : qtyRoll < 0.9 ? 2 : 3;
    return counts;
  }

  // Two distinct option types (each 1 or 2)
  const first = pickRandom(allOpts);
  const rest = allOpts.filter((o) => o !== first);
  const second = pickRandom(rest);
  counts[first] = Math.random() < 0.68 ? 1 : 2;
  counts[second] = Math.random() < 0.74 ? 1 : 2;
  return counts;
}

function formatOptionCountPhrase(name: string, count: number): string {
  if (count <= 1) {
    return pickRandom([name, `${name}1つ`, `${name}1個`]);
  }
  if (count === 2) {
    return pickRandom([`${name}2つ`, `${name}2個`, `${name}ダブル`, `${name}ふたつ`]);
  }
  if (count === 3) {
    return pickRandom([`${name}3つ`, `${name}3個`, `${name}トリプル`]);
  }
  return `${name}${count}個`;
}

function buildOptionPhrase(options: Record<OptionId, number>): string {
  const parts: string[] = [];
  for (const opt of MENU_OPTIONS) {
    const c = options[opt.id];
    if (c > 0) {
      parts.push(formatOptionCountPhrase(OPTION_BY_ID.get(opt.id)!.name, c));
    }
  }
  return parts.join('と');
}

function getDialectAffixes(dialect: DialectId, includeTakeoutHint: boolean): {
  takeout: string;
  opener: string;
  ending: string;
} {
  if (dialect === 'kansai') {
    return {
      takeout: includeTakeoutHint
        ? pickRandom(['持ち帰りで、', 'テイクアウトでたのむわ。', '持って帰るさかい、'])
        : '',
      opener: pickRandom(['ほんなら', 'えーっと、', 'すんません、', '']),
      ending: pickRandom(['たのむわ。', 'にしてや。', 'もらえるかな？', 'お願いな。', 'でええわ。']),
    };
  }
  if (dialect === 'hakata') {
    return {
      takeout: includeTakeoutHint
        ? pickRandom(['持ち帰りやけん、', 'テイクアウトでよか？', '持って帰るばい、'])
        : '',
      opener: pickRandom(['あのね、', 'すみません、', 'そしたら', '']),
      ending: pickRandom([
        'ばい。',
        'ばお願いね。',
        'でよかよ。',
        'もらえるやろか？',
        'にするけん。',
      ]),
    };
  }
  if (dialect === 'hokkaido_tohoku') {
    return {
      takeout: includeTakeoutHint
        ? pickRandom(['持ち帰りで、', 'テイクアウトだべ。', '持って帰るんで、'])
        : '',
      opener: pickRandom(['んだな、', 'すみません、', 'したら、', '']),
      ending: pickRandom([
        'してけろ。',
        'もらうべ。',
        'にするだべ。',
        'お願いするべさ。',
        'でいいべ。',
      ]),
    };
  }
  if (dialect === 'nagoya') {
    return {
      takeout: includeTakeoutHint
        ? pickRandom(['持ち帰りにしたるわ。', 'テイクアウトだぎゃ、', '持って帰るでね、'])
        : '',
      opener: pickRandom(['あのね、', 'ほいじゃ、', 'すみません、', '']),
      ending: pickRandom([
        'ちょうだい。',
        'にしてちょ。',
        'お願いするわね。',
        'だぎゃ。',
        'にするでよ。',
      ]),
    };
  }
  return {
    takeout: includeTakeoutHint
      ? pickRandom([
          '持ち帰りで、',
          'テイクアウトで、',
          'お持ち帰りにします。',
          '外で飲むので、',
          '包んでいただけますか？',
        ])
      : '',
    opener: pickRandom([
      '',
      'えーっと、',
      'すみません、',
      '急ぎなんですけど、',
      'いつもの感じで、',
      '今日は',
    ]),
    ending: pickRandom([
      'お願いします。',
      'でください。',
      'にします。',
      'をもらえますか？',
      'でよろしく。',
      'です。',
      'にしていただけますか？',
      '頼みます！',
    ]),
  };
}

type OrderPart = 'size' | 'option' | 'side';

function buildShuffledOrderSentence(
  dialect: DialectId,
  drink: MenuDrink,
  size: SizeId,
  optText: string,
  side: MenuSide | null,
  includeTakeoutHint: boolean,
): string {
  const { takeout, opener } = getDialectAffixes(dialect, includeTakeoutHint);

  let order: OrderPart[];
  if (side && optText) {
    // Exclude default ['size', 'option', 'side'] so shuffle is always visibly reordered
    const permutations: OrderPart[][] = [
      ['side', 'option', 'size'],
      ['side', 'size', 'option'],
      ['option', 'side', 'size'],
      ['option', 'size', 'side'],
      ['size', 'side', 'option'],
    ];
    order = pickRandom(permutations);
  } else if (side) {
    order = ['side', 'size'];
  } else {
    order = ['option', 'size'];
  }

  const sideConnByDialect: Record<DialectId, string[]> = {
    standard: ['あと', 'それと', '一緒に'],
    kansai: ['ほんで', 'あと', 'ついでに'],
    hakata: ['あとね', 'ばってん', 'それと'],
    hokkaido_tohoku: ['んだら', 'あど', 'そんで'],
    nagoya: ['ほいで', 'あと', '一緒に'],
  };

  const formatOptMid = (text: string): string => {
    if (dialect === 'kansai') return pickRandom([`${text}入れて`, `${text}付けといて`]);
    if (dialect === 'hakata') return pickRandom([`${text}入れちゃって`, `${text}付けて`]);
    if (dialect === 'hokkaido_tohoku') return pickRandom([`${text}さ入れて`, `${text}付けて`]);
    if (dialect === 'nagoya') return pickRandom([`${text}入れてちょ`, `${text}付けてちょ`]);
    return pickRandom([`${text}で`, `${text}入りで`, `${text}を付けて`]);
  };

  const formatOptEnd = (text: string): string => {
    if (dialect === 'kansai') return `${text}入れといてや。`;
    if (dialect === 'hakata') return `${text}入れちゃってばい。`;
    if (dialect === 'hokkaido_tohoku') return `${text}さ入れてけろ。`;
    if (dialect === 'nagoya') return `${text}入れてちょ。`;
    return pickRandom([`${text}入りでお願いします。`, `${text}を付けてください。`]);
  };

  const formatSizeEnd = (): string => {
    if (dialect === 'kansai') {
      return pickRandom([
        `サイズは${size}でたのむわ。`,
        `サイズは${size}にしてや。`,
        `${size}サイズでええわ。`,
      ]);
    }
    if (dialect === 'hakata') {
      return pickRandom([
        `サイズは${size}ばい。`,
        `サイズは${size}でよかよ。`,
        `${size}サイズにするけん。`,
      ]);
    }
    if (dialect === 'hokkaido_tohoku') {
      return pickRandom([
        `サイズは${size}だべ。`,
        `サイズは${size}にしてけろ。`,
        `${size}サイズでいいべ。`,
      ]);
    }
    if (dialect === 'nagoya') {
      return pickRandom([
        `サイズは${size}だぎゃ。`,
        `サイズは${size}にしてちょ。`,
        `${size}サイズでちょうだい。`,
      ]);
    }
    return pickRandom([
      `サイズは${size}です。`,
      `サイズは${size}でお願いします。`,
      `${size}サイズにしてください。`,
      `サイズは${size}にします。`,
    ]);
  };

  const formatSizeMid = (): string =>
    pickRandom([`サイズは${size}`, `${size}サイズで`, `（${size}）`]);

  const formatSideMid = (sideName: string): string => {
    const conn = pickRandom(sideConnByDialect[dialect]);
    return `${conn}${sideName}も一つ`;
  };

  const formatSideEnd = (sideName: string): string => {
    const conn = pickRandom(sideConnByDialect[dialect]);
    if (dialect === 'kansai') return `${conn}${sideName}も1つ付けといて。`;
    if (dialect === 'hakata') return `${conn}${sideName}もひとつつけちゃって。`;
    if (dialect === 'hokkaido_tohoku') return `${conn}${sideName}もたのむべさ。`;
    if (dialect === 'nagoya') return `${conn}${sideName}も付けてちょ。`;
    return `${conn}${sideName}も一つお願いします。`;
  };

  const [first, ...rest] = order;
  let head = '';
  if (first === 'side' && side) {
    head = `${drink.name}と${side.name}`;
  } else if (first === 'option') {
    head = `${drink.name}に${optText}`;
  } else {
    head = `${drink.name}の${size}サイズ`;
  }

  const parts: string[] = [head];
  rest.forEach((part, idx) => {
    const isLast = idx === rest.length - 1;
    if (part === 'size') {
      parts.push(isLast ? formatSizeEnd() : formatSizeMid());
    } else if (part === 'option') {
      parts.push(isLast ? formatOptEnd(optText) : formatOptMid(optText));
    } else if (part === 'side' && side) {
      parts.push(isLast ? formatSideEnd(side.name) : formatSideMid(side.name));
    }
  });

  return `${takeout}${opener}${parts.join('、')}`;
}

function buildOrderSentence(
  drink: MenuDrink,
  size: SizeId,
  options: Record<OptionId, number>,
  side: MenuSide | null,
  includeTakeoutHint: boolean,
): string {
  const dialect = pickDialect();
  const optText = buildOptionPhrase(options);

  // ~30% random shuffled order (drink fixed first; remaining size/option/side shuffled)
  if ((optText || side) && Math.random() < 0.3) {
    return buildShuffledOrderSentence(dialect, drink, size, optText, side, includeTakeoutHint);
  }

  const sizePhrases: Record<SizeId, string[]> = {
    S: ['のSサイズ', 'をSで', '（S）', 'のS', '、Sサイズ'],
    M: ['のMサイズ', 'をMで', '（M）', 'のM', '、Mサイズ'],
    L: ['のLサイズ', 'をLで', '（L）', 'のL', '、Lサイズ'],
  };

  const sizeText = pickRandom(sizePhrases[size]);

  if (dialect === 'kansai') {
    const takeout = includeTakeoutHint
      ? pickRandom(['持ち帰りで、', 'テイクアウトでたのむわ。', '持って帰るさかい、'])
      : '';
    const opener = pickRandom(['ほんなら', 'えーっと、', 'すんません、', '']);
    const optPart = optText
      ? pickRandom([`、${optText}入れて`, `に${optText}付けといて`, `（${optText}ありで）`])
      : '';
    const ending = pickRandom(['たのむわ。', 'にしてや。', 'もらえるかな？', 'お願いな。', 'でええわ。']);
    const sideEnd = pickRandom(['も1つ付けといて。', 'も一緒にちょうだい。', 'もたのむわ。']);
    const sideConn = pickRandom(['ほんで', 'あと', 'ついでに']);
    const main = `${opener}${drink.name}${sizeText}${optPart}`;
    return side
      ? `${takeout}${main}。${sideConn}${side.name}${sideEnd}`
      : `${takeout}${main}${ending}`;
  }

  if (dialect === 'hakata') {
    const takeout = includeTakeoutHint
      ? pickRandom(['持ち帰りやけん、', 'テイクアウトでよか？', '持って帰るばい、'])
      : '';
    const opener = pickRandom(['あのね、', 'すみません、', 'そしたら', '']);
    const optPart = optText
      ? pickRandom([`、${optText}入れちゃって`, `に${optText}付けて`, `（${optText}入り）`])
      : '';
    const ending = pickRandom([
      'ばい。',
      'ばお願いね。',
      'でよかよ。',
      'もらえるやろか？',
      'にするけん。',
    ]);
    const sideConn = pickRandom(['あとね、', 'ばってん、', 'それと']);
    const sideEnd = pickRandom(['もひとつつけちゃって。', 'もいっこ頼むばい。', 'も一緒にお願い。']);
    const main = `${opener}${drink.name}${sizeText}${optPart}`;
    return side
      ? `${takeout}${main}。${sideConn}${side.name}${sideEnd}`
      : `${takeout}${main}${ending}`;
  }

  if (dialect === 'hokkaido_tohoku') {
    const takeout = includeTakeoutHint
      ? pickRandom(['持ち帰りで、', 'テイクアウトだべ。', '持って帰るんで、'])
      : '';
    const opener = pickRandom(['んだな、', 'すみません、', 'したら、', '']);
    const optPart = optText
      ? pickRandom([`、${optText}さ入れて`, `に${optText}付けて`, `（${optText}入り）`])
      : '';
    const ending = pickRandom([
      'してけろ。',
      'もらうべ。',
      'にするだべ。',
      'お願いするべさ。',
      'でいいべ。',
    ]);
    const sideConn = pickRandom(['んだら', 'あど', 'そんで']);
    const sideEnd = pickRandom(['もひとつけろ。', 'も一緒にもらうべ。', 'もたのむべさ。']);
    const main = `${opener}${drink.name}${sizeText}${optPart}`;
    return side
      ? `${takeout}${main}。${sideConn}${side.name}${sideEnd}`
      : `${takeout}${main}${ending}`;
  }

  if (dialect === 'nagoya') {
    const takeout = includeTakeoutHint
      ? pickRandom(['持ち帰りにしたるわ。', 'テイクアウトだぎゃ、', '持って帰るでね、'])
      : '';
    const opener = pickRandom(['あのね、', 'ほいじゃ、', 'すみません、', '']);
    const optPart = optText
      ? pickRandom([`、${optText}入れてちょ`, `に${optText}付けてちょ`, `（${optText}あり）`])
      : '';
    const ending = pickRandom([
      'ちょうだい。',
      'にしてちょ。',
      'お願いするわね。',
      'だぎゃ。',
      'にするでよ。',
    ]);
    const sideConn = pickRandom(['ほいで', 'あと', '一緒に']);
    const sideEnd = pickRandom(['も一つちょうだい。', 'も付けてちょ。', 'もたのむわね。']);
    const main = `${opener}${drink.name}${sizeText}${optPart}`;
    return side
      ? `${takeout}${main}。${sideConn}${side.name}${sideEnd}`
      : `${takeout}${main}${ending}`;
  }

  // Standard Japanese (60%) — expanded natural phrasing
  const takeout = includeTakeoutHint
    ? pickRandom([
        '持ち帰りで、',
        'テイクアウトで、',
        'お持ち帰りにします。',
        '外で飲むので、',
        '包んでいただけますか？',
      ])
    : '';
  const opener = pickRandom([
    '',
    'えーっと、',
    'すみません、',
    '急ぎなんですけど、',
    'いつもの感じで、',
    '今日は',
  ]);
  const optPart = optText
    ? pickRandom([
        `、${optText}入りで`,
        `に${optText}を付けて`,
        `（${optText}あり）`,
        `、${optText}で`,
      ])
    : '';
  const ending = pickRandom([
    'お願いします。',
    'でください。',
    'にします。',
    'をもらえますか？',
    'でよろしく。',
    'を1杯ください。',
    'にしていただけますか？',
    '頼みます！',
  ]);
  const sideConn = pickRandom(['あと', 'それと', '一緒に', '追加で', 'ついでに', 'あわせて']);
  const sideEnd = pickRandom([
    'も一つお願いします。',
    'もください。',
    'も付けます。',
    'を1つ添えてください。',
    'も頼んでもいいですか？',
  ]);
  const main = `${opener}${drink.name}${sizeText}${optPart}`;
  return side
    ? `${takeout}${main}。${sideConn}${side.name}${sideEnd}`
    : `${takeout}${main}${ending}`;
}

export interface OrderUnlockConfig {
  unlockedDrinks: DrinkId[];
  unlockedSizes: SizeId[];
  unlockedOptions: boolean;
  allowSides: boolean;
  /** Weight non-blend newly unlocked drinks higher so investments feel tangible */
  boostNewDrink?: DrinkId | null;
}

export function generateGroupOrder(
  partySize: number,
  period: 'morning' | 'lunch' | 'transition' | 'cafe' | 'evening' | 'closed',
  serviceType: ServiceType,
  unlocks?: OrderUnlockConfig,
): MemberOrder[] {
  const orders: MemberOrder[] = [];

  const availableDrinks = unlocks
    ? MENU_DRINKS.filter((d) => unlocks.unlockedDrinks.includes(d.id))
    : MENU_DRINKS;
  const drinksPool = availableDrinks.length > 0 ? availableDrinks : [MENU_DRINKS[0]];

  const availableSizes: SizeId[] =
    unlocks && unlocks.unlockedSizes.length > 0 ? unlocks.unlockedSizes : ['S', 'M', 'L'];
  const allowOptions = unlocks ? unlocks.unlockedOptions : true;
  const allowSides = unlocks ? unlocks.allowSides : true;

  // Higher party size -> higher side attach rate & L-size rate
  const sideChanceBySize: Record<number, number> = {
    1: 0.3,
    2: 0.65,
    3: 0.8,
    4: 0.92,
  };

  const sideChance = allowSides ? sideChanceBySize[partySize] ?? 0.5 : 0;

  for (let i = 0; i < partySize; i++) {
    let drink: MenuDrink;
    if (
      unlocks?.boostNewDrink &&
      drinksPool.some((d) => d.id === unlocks.boostNewDrink) &&
      Math.random() < 0.62
    ) {
      drink = DRINK_BY_ID.get(unlocks.boostNewDrink)!;
    } else {
      drink = pickRandom(drinksPool);
    }

    let size: SizeId = 'M';
    if (availableSizes.length === 1) {
      size = availableSizes[0];
    } else {
      const sizeRoll = Math.random();
      let preferred: SizeId;
      if (partySize >= 3) {
        preferred = sizeRoll < 0.18 ? 'S' : sizeRoll < 0.55 ? 'M' : 'L';
      } else if (partySize === 2) {
        preferred = sizeRoll < 0.25 ? 'S' : sizeRoll < 0.65 ? 'M' : 'L';
      } else {
        preferred = sizeRoll < 0.35 ? 'S' : sizeRoll < 0.78 ? 'M' : 'L';
      }
      size = availableSizes.includes(preferred) ? preferred : pickRandom(availableSizes);
    }

    const options: Record<OptionId, number> = allowOptions
      ? buildOptions()
      : { sugar: 0, milk: 0, honey: 0 };

    let side: MenuSide | null = null;
    if (allowSides && Math.random() < sideChance) {
      if (period === 'cafe' || partySize >= 3) {
        side = Math.random() < 0.5 ? SIDE_BY_ID.get('cheesecake')! : pickRandom(MENU_SIDES);
      } else {
        side = pickRandom(MENU_SIDES);
      }
    }

    const includeTakeoutHint = serviceType === 'takeout' && i === 0 && allowSides;

    orders.push({
      memberIndex: i + 1,
      drinkId: drink.id,
      size,
      options,
      sideId: side ? side.id : null,
      sentence: buildOrderSentence(drink, size, options, side, includeTakeoutHint),
    });
  }

  return orders;
}

export function calculateOrderTotal(orders: MemberOrder[]): number {
  let total = 0;
  for (const order of orders) {
    const drink = DRINK_BY_ID.get(order.drinkId);
    if (drink) {
      total += drink.price[order.size];
    }
    if (order.sideId) {
      const side = SIDE_BY_ID.get(order.sideId);
      if (side) {
        total += side.price;
      }
    }
  }
  return total;
}

export interface OrderDiffResult {
  points: number;
  drinkDiff: number;
  optionDiff: number;
  sideDiff: number;
}

/**
 * Counts exact per-item differences between expected group totals and player's 4-row grouped input.
 * Each unit off = 1 penalty point.
 */
export function computeOrderMismatchPoints(
  expectedOrders: MemberOrder[],
  actual: GroupedOrderInput,
): OrderDiffResult {
  const expected = createEmptyGroupedOrder();
  for (const order of expectedOrders) {
    expected.drinkSizes[order.drinkId][order.size] += 1;
    for (const opt of MENU_OPTIONS) {
      expected.options[opt.id] += order.options[opt.id];
    }
    if (order.sideId) {
      expected.sides[order.sideId] += 1;
    }
  }

  let drinkDiff = 0;
  for (const drink of MENU_DRINKS) {
    for (const size of MENU_SIZES) {
      drinkDiff += Math.abs(
        expected.drinkSizes[drink.id][size.id] - actual.drinkSizes[drink.id][size.id],
      );
    }
  }

  let optionDiff = 0;
  for (const opt of MENU_OPTIONS) {
    optionDiff += Math.abs(expected.options[opt.id] - actual.options[opt.id]);
  }

  let sideDiff = 0;
  for (const side of MENU_SIDES) {
    sideDiff += Math.abs(expected.sides[side.id] - actual.sides[side.id]);
  }

  return {
    points: drinkDiff + optionDiff + sideDiff,
    drinkDiff,
    optionDiff,
    sideDiff,
  };
}

export function getDrinkSizeSummary(counts: Record<SizeId, number>): string {
  const parts: string[] = [];
  if (counts.S > 0) parts.push(`S${counts.S}`);
  if (counts.M > 0) parts.push(`M${counts.M}`);
  if (counts.L > 0) parts.push(`L${counts.L}`);
  return parts.join(' ');
}

export function getGroupedTotals(input: GroupedOrderInput): {
  drinks: number;
  options: number;
  sides: number;
} {
  let drinks = 0;
  for (const drink of MENU_DRINKS) {
    drinks +=
      input.drinkSizes[drink.id].S +
      input.drinkSizes[drink.id].M +
      input.drinkSizes[drink.id].L;
  }
  const options = input.options.sugar + input.options.milk + input.options.honey;
  const sides = input.sides.sandwich + input.sides.toast + input.sides.cheesecake;
  return { drinks, options, sides };
}
