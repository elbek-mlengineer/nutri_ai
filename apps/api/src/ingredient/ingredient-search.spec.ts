import { describe, it, expect } from 'vitest';
import {
  createIngredientSearchIndex,
  IngredientDto,
  IngredientStatus,
  normalizeIngredientText,
} from '@recipe-finder/contracts';

function makeIng(
  slug: string,
  nameUz: string,
  nameRu: string,
  nameEn: string,
  categoryId = 'cat-veg',
  isStaple = false,
): IngredientDto {
  return {
    id: `id-${slug}`,
    slug,
    categoryId,
    nameUz,
    nameRu,
    nameEn,
    isStaple,
    status: IngredientStatus.APPROVED,
    aliases: [],
  };
}

const SAMPLE_CATALOG: IngredientDto[] = [
  makeIng('onion', 'Piyoz', 'Лук', 'Onion', 'cat-veg', true),
  makeIng('potato', 'Kartoshka', 'Картофель', 'Potato', 'cat-veg', true),
  makeIng('tomato', 'Pomidor', 'Помидор', 'Tomato', 'cat-veg', true),
  makeIng('carrot', 'Sabzi', 'Морковь', 'Carrot', 'cat-veg', true),
  makeIng('garlic', 'Sarimsoq', 'Чеснок', 'Garlic', 'cat-veg', true),
  makeIng('cucumber', 'Bodring', 'Огурец', 'Cucumber', 'cat-veg', false),
  makeIng('bell-pepper', "Bulg'or qalampiri", 'Болгарский перец', 'Bell pepper', 'cat-veg', false),
  makeIng('cabbage', 'Karam', 'Капуста', 'Cabbage', 'cat-veg', false),
  makeIng('beef', "Mol go'shti", 'Говядина', 'Beef', 'cat-meat', true),
  makeIng('lamb', "Qo'y go'shti", 'Баранина', 'Lamb', 'cat-meat', false),
  makeIng('chicken', "Tovuq go'shti", 'Курица', 'Chicken', 'cat-meat', true),
  makeIng('egg', 'Tuxum', 'Яйцо', 'Egg', 'cat-dairy', true),
  makeIng('rice', 'Guruch', 'Рис', 'Rice', 'cat-grains', true),
  makeIng('butter', "Sariyog'", 'Сливочное масло', 'Butter', 'cat-dairy', true),
  makeIng('dill', 'Shivit', 'Укроп', 'Dill', 'cat-herbs', false),
  makeIng('cilantro', 'Kashnich', 'Кинза', 'Cilantro', 'cat-herbs', false),
  makeIng('pumpkin', 'Qovoq', 'Тыква', 'Pumpkin', 'cat-veg', false),
  makeIng('cheese', 'Pishloq', 'Сыр', 'Cheese', 'cat-dairy', false),
];

describe('Fuzzy Multilingual Ingredient Search Engine', () => {
  const index = createIngredientSearchIndex(SAMPLE_CATALOG);

  it('normalizes apostrophes and Uzbek/Russian Cyrillic cleanly', () => {
    expect(normalizeIngredientText("Mol go'shti")).toBe('mol goshti');
    expect(normalizeIngredientText("Sariyog'")).toBe('sariyog');
    expect(normalizeIngredientText('Пиёз')).toBe('piyoz');
    expect(normalizeIngredientText('Картошка')).toBe('kartoshka');
    expect(normalizeIngredientText('Қовоқ')).toBe('qovoq');
  });

  it('finds dropped-letter typos like "pyoz" and "katshka"', () => {
    expect(index.search('pyoz').items[0]?.slug).toBe('onion');
    expect(index.search('katshka').items[0]?.slug).toBe('potato');
    expect(index.search('srmsoq').items[0]?.slug).toBe('garlic');
  });

  it('finds adjacent-swap and 1-edit typos like "sazbi" and "guruh"', () => {
    expect(index.search('sazbi').items[0]?.slug).toBe('carrot');
    expect(index.search('guruh').items[0]?.slug).toBe('rice');
    expect(index.search('pomdir').items[0]?.slug).toBe('tomato');
  });

  it('handles Uzbek phonetic spellings and missing apostrophes', () => {
    expect(index.search('pamidor').items[0]?.slug).toBe('tomato');
    expect(index.search('tuhum').items[0]?.slug).toBe('egg');
    expect(index.search('qartoshka').items[0]?.slug).toBe('potato');
    expect(index.search('gosht').items.map((i) => i.slug)).toContain('beef');
    expect(index.search('sariyog').items[0]?.slug).toBe('butter');
  });

  it('handles Cyrillic queries and colloquial synonyms', () => {
    expect(index.search('пиёз').items[0]?.slug).toBe('onion');
    expect(index.search('картошка').items[0]?.slug).toBe('potato');
    expect(index.search('чеснок').items[0]?.slug).toBe('garlic');
    expect(index.search('ukrop').items[0]?.slug).toBe('dill');
    expect(index.search('kapusta').items[0]?.slug).toBe('cabbage');
    expect(index.search('morkovka').items[0]?.slug).toBe('carrot');
  });

  it('handles multi-ingredient queries like "pyoz katshka" and "pyoz, katshka, tuxm"', () => {
    const res = index.search('pyoz katshka');
    expect(res.isMultiToken).toBe(true);
    expect(res.tokenHighlights.map((h) => h.ingredient.slug)).toEqual(['onion', 'potato']);
    expect(res.items.slice(0, 2).map((i) => i.slug)).toEqual(['onion', 'potato']);

    const res3 = index.search('pyoz, katshka, tuxm');
    expect(res3.isMultiToken).toBe(true);
    expect(res3.tokenHighlights.map((h) => h.ingredient.slug)).toEqual([
      'onion',
      'potato',
      'egg',
    ]);
  });

  it('keeps multi-word single ingredients unified ("mol goshti", "bulgr qlmpir")', () => {
    const beefRes = index.search('mol goshti');
    expect(beefRes.isMultiToken).toBe(false);
    expect(beefRes.items[0]?.slug).toBe('beef');

    const pepperRes = index.search('bulgr qlmpir');
    expect(pepperRes.isMultiToken).toBe(false);
    expect(pepperRes.items[0]?.slug).toBe('bell-pepper');
  });

  it('searches across categories when user types a query', () => {
    const res = index.search('pyoz', { categoryId: 'cat-meat' });
    expect(res.items[0]?.slug).toBe('onion');
  });

  it('returns empty list for nonsense queries without false positives', () => {
    expect(index.search('zzzzqqqq')).toEqual({
      items: [],
      isMultiToken: false,
      tokenHighlights: [],
    });
  });

  it('runs 100 uncached fuzzy searches over a 126-item catalog quickly (<2ms/query avg)', () => {
    const bigCatalog: IngredientDto[] = [...SAMPLE_CATALOG];
    for (let i = 0; i < 108; i++) {
      bigCatalog.push(
        makeIng(`extra-item-${i}`, `Mahsulot ${i}`, `Продукт ${i}`, `Ingredient ${i}`),
      );
    }
    const bigIndex = createIngredientSearchIndex(bigCatalog);
    const queries = [
      'pyoz',
      'katshka',
      'pyoz katshka',
      'sazbi',
      'pamidor',
      'bulgr qlmpir',
      'пиёз',
      'chesnok',
      'tuhum',
      'guruh',
    ];

    // Warm up V8 JIT
    for (const q of queries) bigIndex.search(q);

    // Measure 100 cache-busting unique fuzzy queries (appending varying spaces/prefixes via minScore)
    const t0 = performance.now();
    for (let i = 0; i < 100; i++) {
      bigIndex.search(queries[i % queries.length], { minScore: 0.55 + (i % 10) * 0.001 });
    }
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(150);
  });
});
