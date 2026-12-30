import { PrismaClient, CuisineType, Difficulty, RecipeStatus, IngredientStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('[SEED] Starting database seed...');

  // 1. Categories
  const categoriesData = [
    { slug: 'vegetables', nameUz: 'Sabzavotlar', nameRu: 'Овощи', nameEn: 'Vegetables', displayOrder: 1 },
    { slug: 'meat', nameUz: 'Go\'sht va Parranda', nameRu: 'Мясо и птица', nameEn: 'Meat and Poultry', displayOrder: 2 },
    { slug: 'grains', nameUz: 'Don va Yormalar', nameRu: 'Крупы и злаки', nameEn: 'Grains and Cereals', displayOrder: 3 },
    { slug: 'dairy-eggs', nameUz: 'Sut mahsulotlari va Tuxum', nameRu: 'Молочные продукты и яйца', nameEn: 'Dairy and Eggs', displayOrder: 4 },
    { slug: 'oils-fats', nameUz: 'Yog\'lar', nameRu: 'Масла и жиры', nameEn: 'Oils and Fats', displayOrder: 5 },
    { slug: 'herbs-spices', nameUz: 'Ziravorlar va Ko\'katlar', nameRu: 'Специи и зелень', nameEn: 'Herbs and Spices', displayOrder: 6 },
    {"slug":"sauces-condiments","nameUz":"Souslar va Qo'shimchalar","nameRu":"Соусы и добавки","nameEn":"Sauces and Condiments","displayOrder":10},
    { slug: 'legumes', nameUz: 'Dukkaklilar', nameRu: 'Бобовые', nameEn: 'Legumes', displayOrder: 7 },
  ];

  const categoryMap = new Map<string, string>();
  for (const cat of categoriesData) {
    const record = await prisma.ingredientCategory.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: cat,
    });
    categoryMap.set(cat.slug, record.id);
  }
  console.log(`[SEED] Upserted ${categoriesData.length} ingredient categories.`);

  // 2. Canonical Ingredients & Aliases
  const ingredientsData = [
    {"slug":"sausage-casing","category":"meat","nameUz":"Tozalangan kolbasa ichagi","nameRu":"Очищенная пищевая колбасная оболочка","nameEn":"Cleaned edible sausage casing","isStaple":false,"aliases":["tozalangan ichak","hasip ichagi","kolbasa ichagi","натуральная колбасная оболочка","sausage casing","edible sausage casing"]},
    {"slug":"gelatin","category":"sauces-condiments","nameUz":"Jelatin","nameRu":"Желатин","nameEn":"Gelatin","isStaple":false,"aliases":["jelatin","желатин","gelatin","gelatine"]},
    {"slug":"rice-vinegar","category":"sauces-condiments","nameUz":"Guruch sirkasi","nameRu":"Рисовый уксус","nameEn":"Rice vinegar","isStaple":false,"aliases":["guruch sirkasi","рисовый уксус","rice vinegar"]},
    {"slug":"baking-powder","category":"sauces-condiments","nameUz":"Qabartma","nameRu":"Разрыхлитель теста","nameEn":"Baking powder","isStaple":false,"aliases":["qabartma","xamir qabartmasi","разрыхлитель","baking powder"]},
    {"slug":"baking-soda","category":"sauces-condiments","nameUz":"Iste'mol sodasi","nameRu":"Пищевая сода","nameEn":"Baking soda","isStaple":false,"aliases":["iste'mol sodasi","ichimlik sodasi","osh sodasi","пищевая сода","бикарбонат натрия","baking soda","sodium bicarbonate"]},
    {
      slug: 'onion',
      category: 'vegetables',
      nameUz: 'Piyoz',
      nameRu: 'Лук репчатый',
      nameEn: 'Onion',
      isStaple: true,
      aliases: ['piyoz', 'piyozcha', 'luk', 'repchatyy luk', 'onion', 'onions', 'yellow onion'],
    },
    {
      slug: 'carrot',
      category: 'vegetables',
      nameUz: 'Sabzi',
      nameRu: 'Морковь',
      nameEn: 'Carrot',
      isStaple: false,
      aliases: ['sabzi', 'sariq sabzi', 'qizil sabzi', 'morkov', 'carrot', 'carrots'],
    },
    {
      slug: 'potato',
      category: 'vegetables',
      nameUz: 'Kartoshka',
      nameRu: 'Картофель',
      nameEn: 'Potato',
      isStaple: true,
      aliases: ['kartoshka', 'kartoshka tugunagi', 'kartofel', 'kartoshka', 'potato', 'potatoes'],
    },
    {
      slug: 'tomato',
      category: 'vegetables',
      nameUz: 'Pomidor',
      nameRu: 'Помидор',
      nameEn: 'Tomato',
      isStaple: false,
      aliases: ['pomidor', 'pomidorlar', 'pomidori', 'tomaty', 'pomidor', 'tomato', 'tomatoes'],
    },
    {
      slug: 'garlic',
      category: 'vegetables',
      nameUz: 'Sarimsoq',
      nameRu: 'Чеснок',
      nameEn: 'Garlic',
      isStaple: false,
      aliases: ['sarimsoq', 'sarimsoqpiyoz', 'chesnok', 'garlic', 'garlic cloves'],
    },
    {
      slug: 'beef',
      category: 'meat',
      nameUz: 'Mol go\'shti',
      nameRu: 'Говядина',
      nameEn: 'Beef',
      isStaple: false,
      aliases: ['mol goshti', 'mol go\'shti', 'govyadina', 'myaso', 'beef', 'steak'],
    },
    {
      slug: 'lamb',
      category: 'meat',
      nameUz: 'Qo\'y go\'shti',
      nameRu: 'Баранина',
      nameEn: 'Lamb',
      isStaple: false,
      aliases: ['qoy goshti', 'qo\'y go\'shti', 'baranina', 'lamb', 'mutton'],
    },
    {
      slug: 'rice',
      category: 'grains',
      nameUz: 'Guruch',
      nameRu: 'Рис',
      nameEn: 'Rice',
      isStaple: true,
      aliases: ['guruch', 'alanga', 'lazer', 'devzira', 'ris', 'rice', 'white rice'],
    },
    {
      slug: 'egg',
      category: 'dairy-eggs',
      nameUz: 'Tuxum',
      nameRu: 'Яйцо',
      nameEn: 'Egg',
      isStaple: true,
      aliases: ['tuxum', 'tuxumlar', 'yaytso', 'yaytsa', 'egg', 'eggs'],
    },
    {
      slug: 'cooking-oil',
      category: 'oils-fats',
      nameUz: 'O\'simlik yog\'i',
      nameRu: 'Растительное масло',
      nameEn: 'Cooking oil',
      isStaple: true,
      aliases: ['yog', 'yogi', 'osimlik yogi', 'paxta yogi', 'kungaboqar yogi', 'maslo', 'rastitelnoe maslo', 'oil', 'cooking oil', 'vegetable oil'],
    },
    {
      slug: 'cumin',
      category: 'herbs-spices',
      nameUz: 'Zira',
      nameRu: 'Зира (Кумин)',
      nameEn: 'Cumin',
      isStaple: false,
      aliases: ['zira', 'зира', 'kumin', 'cumin', 'cumin seeds'],
    },
    {
      slug: 'flour',
      category: 'grains',
      nameUz: 'Bug\'doy uni',
      nameRu: 'Пшеничная мука',
      nameEn: 'Wheat flour',
      isStaple: true,
      aliases: ['un', 'bugdoy uni', 'muka', 'flour', 'all-purpose flour'],
    },
    {
      slug: 'pasta',
      category: 'grains',
      nameUz: 'Makaron',
      nameRu: 'Макароны / Паста',
      nameEn: 'Pasta',
      isStaple: true,
      aliases: ['makaron', 'spagetti', 'makaroni', 'pasta', 'spaghetti'],
    },
    {
      slug: 'salt',
      category: 'herbs-spices',
      nameUz: 'Tuz',
      nameRu: 'Соль',
      nameEn: 'Salt',
      isStaple: true,
      aliases: ['tuz', 'sol', 'salt'],
    },
    {
      slug: 'black-pepper',
      category: 'herbs-spices',
      nameUz: 'Qora murch',
      nameRu: 'Черный перец',
      nameEn: 'Black pepper',
      isStaple: true,
      aliases: ['murch', 'qora murch', 'perets', 'chernyy perets', 'black pepper', 'pepper'],
    },
  ];

  const ingredientMap = new Map<string, string>();
  for (const ing of ingredientsData) {
    const categoryId = categoryMap.get(ing.category);
    if (!categoryId) continue;

    const record = await prisma.ingredient.upsert({
      where: { slug: ing.slug },
      update: {
        nameUz: ing.nameUz,
        nameRu: ing.nameRu,
        nameEn: ing.nameEn,
        isStaple: ing.isStaple,
        categoryId,
      },
      create: {
        slug: ing.slug,
        categoryId,
        nameUz: ing.nameUz,
        nameRu: ing.nameRu,
        nameEn: ing.nameEn,
        isStaple: ing.isStaple,
        status: IngredientStatus.APPROVED,
      },
    });
    ingredientMap.set(ing.slug, record.id);

    // Aliases
    for (const alias of ing.aliases) {
      await prisma.ingredientAlias.upsert({
        where: {
          ingredientId_alias: {
            ingredientId: record.id,
            alias: alias.toLowerCase().trim(),
          },
        },
        update: {},
        create: {
          ingredientId: record.id,
          alias: alias.toLowerCase().trim(),
        },
      });
    }
  }
  console.log(`[SEED] Upserted ${ingredientsData.length} canonical ingredients and aliases.`);

  // 3. Recipes
  const recipes = [
    {
      slugUz: 'toshkentcha-osh-palov',
      slugRu: 'uzbekskiy-plov-po-tashkentski',
      slugEn: 'traditional-uzbek-plov-palov',
      titleUz: 'Toshkentcha To\'y Palovi',
      titleRu: 'Узбекский праздничный плов',
      titleEn: 'Traditional Uzbek Wedding Palov',
      descriptionUz: 'O\'zbek oshxonasining shohi — mayin pishgan mol go\'shti, shirin sabzi va xushbo\'y zira bilan damlangan guruch.',
      descriptionRu: 'Король узбекской кухни — рассыпчатый рис с нежной говядиной, сладкой морковью и ароматной зирой.',
      descriptionEn: 'The crown jewel of Uzbek cuisine: fragrant spiced rice with tender beef, sweet yellow carrots, and whole cumin seeds.',
      cuisine: CuisineType.UZBEK,
      difficulty: Difficulty.MEDIUM,
      prepTimeMinutes: 30,
      cookTimeMinutes: 60,
      totalTimeMinutes: 90,
      baseServings: 4,
      status: RecipeStatus.PUBLISHED,
      featuredImage: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Toshkent_to%CA%BBy_palovi.jpg/500px-Toshkent_to%CA%BBy_palovi.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
      averageRating: 4.9,
      ratingCount: 128,
      ingredients: [
        { slug: 'beef', amountNumeric: 600, amountDisplay: '600', unit: 'g', isRequired: true, isPrimary: true },
        { slug: 'rice', amountNumeric: 500, amountDisplay: '500', unit: 'g', isRequired: true, isPrimary: true },
        { slug: 'carrot', amountNumeric: 500, amountDisplay: '500', unit: 'g', isRequired: true, isPrimary: true },
        { slug: 'onion', amountNumeric: 200, amountDisplay: '200', unit: 'g', isRequired: true, isPrimary: false },
        { slug: 'cooking-oil', amountNumeric: 150, amountDisplay: '150', unit: 'ml', isRequired: true, isPrimary: false },
        { slug: 'cumin', amountNumeric: 1, amountDisplay: '1', unit: 'tbsp', isRequired: false, isPrimary: false },
        { slug: 'garlic', amountNumeric: 1, amountDisplay: '1', unit: 'head', isRequired: false, isPrimary: false },
        { slug: 'salt', amountNumeric: 1.5, amountDisplay: '1.5', unit: 'tsp', isRequired: true, isPrimary: false },
      ],
      steps: [
        {
          stepNumber: 1,
          instructionUz: 'Qozonda o\'simlik yog\'ini qizdirib, to\'g\'ralgan mol go\'shtini qizarguncha qovuring.',
          instructionRu: 'Раскалите растительное масло в казане и обжарьте нарезанную кубиками говядину до румяной корочки.',
          instructionEn: 'Heat cooking oil in a heavy Dutch oven/kazan and brown the cubed beef on high heat until deeply seared.',
          durationMinutes: 15,
        },
        {
          stepNumber: 2,
          instructionUz: 'Parrak to\'g\'ralgan piyozni qo\'shib, tillarang bo\'lguncha qovuring, so\'ng somoncha sabzini soling.',
          instructionRu: 'Добавьте нарезанный полукольцами лук, обжарьте до золотистости, затем добавьте соломку моркови.',
          instructionEn: 'Add sliced onions and cook until golden brown, then add julienned carrots and fry gently.',
          durationMinutes: 15,
        },
        {
          stepNumber: 3,
          instructionUz: 'Go\'sht va sabzini qoplaydigan qaynoq suv, zira, tuz va xohishga ko\'ra butun sarimsoq boshini qo\'shib, go\'sht deyarli yumshaguncha past olovda pishiring.',
          instructionRu: 'Влейте горячую воду до покрытия мяса и моркови, добавьте зиру, соль и по желанию целую головку чеснока. Томите почти до мягкости мяса.',
          instructionEn: 'Add enough hot water to cover the meat and carrots, cumin, salt and the optional whole garlic head. Simmer gently until the beef is nearly tender.',
          durationMinutes: 30,
        },
        {
          stepNumber: 4,
          instructionUz: 'Yaxshilab yuvilgan guruchni zirvak ustiga aralashtirmasdan yoying. Guruchni taxminan 1 sm qoplaydigan qaynoq suv soling, suv yuzadan tortilguncha ochiq pishiring. Qopqoqni mahkam yopib taxminan 20 daqiqa guruch yumshaguncha damlang.',
          instructionRu: 'Промытый рис выложите на зирвак, не перемешивая. Долейте горячую воду примерно на 1 см выше риса, варите без крышки до исчезновения воды с поверхности. Плотно накройте и томите около 20 минут до готовности риса.',
          instructionEn: 'Spread thoroughly rinsed rice over zirvak without stirring. Add enough hot water to cover rice by about 1 cm; simmer uncovered until surface water disappears. Cover tightly and steam over low heat until rice is tender, about 20 minutes.',
          durationMinutes: 30,
        },
      ],
    },
    {
      slugUz: 'tandir-somsa',
      slugRu: 'uzbekskaya-somsa-s-myasom',
      slugEn: 'crispy-uzbek-meat-somsa',
      titleUz: 'Go\'shtli Tandir Somsa',
      titleRu: 'Узбекская сочная самса с мясом',
      titleEn: 'Crispy Uzbek Meat Somsa',
      descriptionUz: 'Qarsildoq qatlama xamir ichida mayin qiyma va shirin piyoz bilan pishirilgan xushbo\'y milliy pishiriq.',
      descriptionRu: 'Хрустящая слоеная самса с сочной начинкой из рубленой говядины и лука.',
      descriptionEn: 'Golden flaky layered pastry parcels stuffed with seasoned juicy minced meat and sweet onions.',
      cuisine: CuisineType.UZBEK,
      difficulty: Difficulty.MEDIUM,
      prepTimeMinutes: 40,
      cookTimeMinutes: 30,
      totalTimeMinutes: 70,
      baseServings: 4,
      status: RecipeStatus.PUBLISHED,
      featuredImage: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Samarkandian_tandyr-samsa.jpg/500px-Samarkandian_tandyr-samsa.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
      averageRating: 4.8,
      ratingCount: 84,
      ingredients: [
        { slug: 'flour', amountNumeric: 500, amountDisplay: '500', unit: 'g', isRequired: true, isPrimary: true },
        { slug: 'beef', amountNumeric: 400, amountDisplay: '400', unit: 'g', isRequired: true, isPrimary: true },
        { slug: 'onion', amountNumeric: 400, amountDisplay: '400', unit: 'g', isRequired: true, isPrimary: true },
        { slug: 'egg', amountNumeric: 1, amountDisplay: '1', unit: 'pc', isRequired: false, isPrimary: false },
        { slug: 'cumin', amountNumeric: 1, amountDisplay: '1', unit: 'tsp', isRequired: false, isPrimary: false },
        { slug: 'salt', amountNumeric: 1, amountDisplay: '1', unit: 'tsp', isRequired: true, isPrimary: false },
        { slug: 'black-pepper', amountNumeric: 0.5, amountDisplay: '0.5', unit: 'tsp', isRequired: false, isPrimary: false },
      ],
      steps: [
        {
          stepNumber: 1,
          instructionUz: 'Un, suv va tuzdan o\'rtacha qattiqlikda xamir qoring, 20 daqiqa tindiring va yupqa yoying.',
          instructionRu: 'Замесите тесто из муки, воды и соли, дайте отдохнуть 20 минут и тонко раскатайте.',
          instructionEn: 'Knead flour, warm water, and salt into a smooth dough, rest for 20 minutes, and roll out thinly.',
          durationMinutes: 25,
        },
        {
          stepNumber: 2,
          instructionUz: 'Go\'sht va piyozni mayda to\'g\'rab, tuz, murch va zira qo\'shib qiyma tayyorlang.',
          instructionRu: 'Мелко порубите мясо и лук, добавьте соль, перец и зиру для начинки.',
          instructionEn: 'Finely dice beef and onions, then mix thoroughly with salt, black pepper, and ground cumin.',
          durationMinutes: 15,
        },
        {
          stepNumber: 3,
          instructionUz: 'Xamirni bo\'laklarga bo\'lib, o\'rtasiga qiyma solib uchburchak shaklda tuging, ustiga tuxum surting.',
          instructionRu: 'Нарежьте тесто, выложите начинку, защипните треугольником и смажьте яйцом.',
          instructionEn: 'Cut pastry into squares, place filling in center, fold into triangles, and brush with beaten egg.',
          durationMinutes: 15,
        },
        {
          stepNumber: 4,
          instructionUz: '200°C qizdirilgan duxovkada 30–35 daqiqa xamir tillarang bo\'lib, go\'shtli ichlik to\'liq pishguncha pishiring. Biroz tindirib torting.',
          instructionRu: 'Выпекайте при 200°C 30–35 минут до золотистой корочки и полной готовности мясной начинки. Дайте немного отдохнуть.',
          instructionEn: 'Bake at 200°C for 30–35 minutes until the dough is golden and the meat filling is cooked through; rest briefly before serving.',
          durationMinutes: 35,
        },
      ],
    },
    {
      slugUz: 'klassik-quymoq-omlet',
      slugRu: 'klassicheskiy-omlet-s-tomatami',
      slugEn: 'classic-egg-omelette',
      titleUz: 'Klassik Pomidorli Quymoq (Omlet)',
      titleRu: 'Классический омлет с помидорами',
      titleEn: 'Classic Tomato & Herb Omelette',
      descriptionUz: 'Tuxum, suvli pomidor va qovurilgan piyozdan tayyorlanadigan yengil va to\'yimli nonushta.',
      descriptionRu: 'Быстрый и питательный завтрак из яиц, сочных помидоров и подрумяненного лука.',
      descriptionEn: 'Quick, fluffy eggs gently cooked with juicy ripe tomatoes, sweet onions, and aromatic seasoning.',
      cuisine: CuisineType.INTERNATIONAL,
      difficulty: Difficulty.EASY,
      prepTimeMinutes: 5,
      cookTimeMinutes: 10,
      totalTimeMinutes: 15,
      baseServings: 2,
      status: RecipeStatus.PUBLISHED,
      featuredImage: 'https://images.unsplash.com/photo-1510693206972-df098062cb71?w=800&q=80',
      averageRating: 4.7,
      ratingCount: 65,
      ingredients: [
        { slug: 'egg', amountNumeric: 4, amountDisplay: '4', unit: 'pcs', isRequired: true, isPrimary: true },
        { slug: 'tomato', amountNumeric: 2, amountDisplay: '2', unit: 'pcs', isRequired: true, isPrimary: true },
        { slug: 'onion', amountNumeric: 1, amountDisplay: '1', unit: 'pc', isRequired: false, isPrimary: false },
        { slug: 'cooking-oil', amountNumeric: 20, amountDisplay: '20', unit: 'ml', isRequired: true, isPrimary: false },
        { slug: 'salt', amountNumeric: 0.5, amountDisplay: '0.5', unit: 'tsp', isRequired: true, isPrimary: false },
        { slug: 'black-pepper', amountNumeric: 0.25, amountDisplay: '0.25', unit: 'tsp', isRequired: false, isPrimary: false },
      ],
      steps: [
        {
          stepNumber: 1,
          instructionUz: 'Tovada yog\'ni qizdirib, to\'g\'ralgan piyoz va pomidorni 3-4 daqiqa qovuring.',
          instructionRu: 'Разогрейте масло на сковороде и обжарьте нарезанный лук и помидоры 3-4 минуты.',
          instructionEn: 'Heat cooking oil in a skillet, sauté diced onion and sliced tomatoes for 3-4 minutes until softened.',
          durationMinutes: 4,
        },
        {
          stepNumber: 2,
          instructionUz: 'Tuxumlarni tuz va murch bilan yaxshilab ko\'pirtiring.',
          instructionRu: 'Взбейте яйца венчиком с солью и черным перцем.',
          instructionEn: 'Whisk eggs thoroughly with salt and black pepper until light and aerated.',
          durationMinutes: 2,
        },
        {
          stepNumber: 3,
          instructionUz: 'Tuxum aralashmasini sabzavotlar ustiga quyib, qopqoq ostida past olovda taxminan 5–7 daqiqa tuxum to\'liq qotguncha pishiring.',
          instructionRu: 'Залейте овощи взбитыми яйцами, накройте и готовьте на слабом огне около 5–7 минут до полного схватывания.',
          instructionEn: 'Pour beaten eggs over vegetables, cover and cook on low heat until the egg mixture is fully set, about 5–7 minutes.',
          durationMinutes: 7,
        },
      ],
    },
    {
      slugUz: 'qovurilgan-kartoshka',
      slugRu: 'zharenaya-kartoshka-s-lukom',
      slugEn: 'crispy-pan-fried-potatoes',
      titleUz: 'Piyozli Qarsildoq Qovurilgan Kartoshka',
      titleRu: 'Хрустящая жареная картошка с луком',
      titleEn: 'Crispy Pan-Fried Potatoes with Onions',
      descriptionUz: 'Tillarang bo\'lib qovurilgan kartoshka bo\'laklari, xushbo\'y qovurilgan piyoz va sarimsoq bilan.',
      descriptionRu: 'Золотистый, хрустящий картофель, обжаренный на сковороде с луком и чесноком.',
      descriptionEn: 'Golden, crispy pan-fried potato slices tossed with sautéed sweet onions, garlic, and cracked pepper.',
      cuisine: CuisineType.INTERNATIONAL,
      difficulty: Difficulty.EASY,
      prepTimeMinutes: 10,
      cookTimeMinutes: 20,
      totalTimeMinutes: 30,
      baseServings: 3,
      status: RecipeStatus.PUBLISHED,
      featuredImage: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Potatoes_lyonnaise.JPG/960px-Potatoes_lyonnaise.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
      averageRating: 4.8,
      ratingCount: 92,
      ingredients: [
        { slug: 'potato', amountNumeric: 600, amountDisplay: '600', unit: 'g', isRequired: true, isPrimary: true },
        { slug: 'onion', amountNumeric: 150, amountDisplay: '150', unit: 'g', isRequired: true, isPrimary: true },
        { slug: 'cooking-oil', amountNumeric: 50, amountDisplay: '50', unit: 'ml', isRequired: true, isPrimary: false },
        { slug: 'garlic', amountNumeric: 2, amountDisplay: '2', unit: 'cloves', isRequired: false, isPrimary: false },
        { slug: 'salt', amountNumeric: 1, amountDisplay: '1', unit: 'tsp', isRequired: true, isPrimary: false },
        { slug: 'black-pepper', amountNumeric: 0.5, amountDisplay: '0.5', unit: 'tsp', isRequired: false, isPrimary: false },
      ],
      steps: [
        {
          stepNumber: 1,
          instructionUz: 'Kartoshkani tozalab, somoncha shaklida to\'g\'rang va sovuq suvda yuvib quritib oling.',
          instructionRu: 'Очистите картофель, нарежьте брусочками, промойте в холодной воде и обсушите.',
          instructionEn: 'Peel and slice potatoes into even sticks; rinse in cold water and pat dry thoroughly with a towel.',
          durationMinutes: 10,
        },
        {
          stepNumber: 2,
          instructionUz: 'Tovada yog\'ni qizdirib, kartoshkani soling va o\'rtacha olovda aralashtirmay 5 daqiqa qovuring.',
          instructionRu: 'Разогрейте масло на сковороде, выложите картофель и жарьте без перемешивания 5 минут.',
          instructionEn: 'Heat cooking oil in a wide skillet, add potatoes in an even layer, and fry untouched for 5 minutes to develop a crust.',
          durationMinutes: 5,
        },
        {
          stepNumber: 3,
          instructionUz: 'Kartoshkani ehtiyot ag\'darib, piyoz qo\'shing va kartoshka yumshab qarsildoq bo\'lguncha qovuring. Sarimsoq kuymasligi uchun xohishga ko\'ra oxirgi daqiqada maydalab soling.',
          instructionRu: 'Аккуратно переверните картофель, добавьте лук и жарьте до мягкости и хрустящей корочки; по желанию в последнюю минуту добавьте измельчённый чеснок, чтобы не подгорел.',
          instructionEn: 'Turn potatoes gently, add sliced onion and cook until potatoes are tender and crisp; add optional minced garlic in the last minute so it does not burn.',
          durationMinutes: 12,
        },
        {
          stepNumber: 4,
          instructionUz: 'Oxirida tuz va murch sepib, aralashtiring va olovni o\'chiring.',
          instructionRu: 'В самом конце посолите, поперчите, перемешайте и снимите с огня.',
          instructionEn: 'Season with salt and freshly cracked black pepper right before removing from heat.',
          durationMinutes: 2,
        },
      ],
    },
    {
      slugUz: 'quyoshli-pomidorli-pasta',
      slugRu: 'pasta-s-tomatami-i-chesnokom',
      slugEn: 'tomato-garlic-pasta',
      titleUz: 'Pomidorli va Sarimsoqli Xushbo\'y Pasta',
      titleRu: 'Итальянская паста с томатами и чесноком',
      titleEn: 'Classic Garlic & Fresh Tomato Pasta',
      descriptionUz: 'Suvli pomidorlar, xushbo\'y sarimsoq va zaytun moyi bilan qovurilgan mazali pasta.',
      descriptionRu: 'Ароматная паста с сочными свежими томатами, чесноком и оливковым маслом.',
      descriptionEn: 'Al dente pasta tossed in a rich, fragrant sauce made from sweet ripe tomatoes, gently simmered garlic, and olive oil.',
      cuisine: CuisineType.INTERNATIONAL,
      difficulty: Difficulty.EASY,
      prepTimeMinutes: 10,
      cookTimeMinutes: 15,
      totalTimeMinutes: 25,
      baseServings: 2,
      status: RecipeStatus.PUBLISHED,
      featuredImage: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Pasta_Pomodoro_in_Rome.jpg/960px-Pasta_Pomodoro_in_Rome.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
      averageRating: 4.6,
      ratingCount: 47,
      ingredients: [
        { slug: 'pasta', amountNumeric: 250, amountDisplay: '250', unit: 'g', isRequired: true, isPrimary: true },
        { slug: 'tomato', amountNumeric: 4, amountDisplay: '4', unit: 'pcs', isRequired: true, isPrimary: true },
        { slug: 'garlic', amountNumeric: 3, amountDisplay: '3', unit: 'cloves', isRequired: true, isPrimary: false },
        { slug: 'cooking-oil', amountNumeric: 30, amountDisplay: '30', unit: 'ml', isRequired: true, isPrimary: false },
        { slug: 'salt', amountNumeric: 1, amountDisplay: '1', unit: 'tsp', isRequired: true, isPrimary: false },
        { slug: 'black-pepper', amountNumeric: 0.5, amountDisplay: '0.5', unit: 'tsp', isRequired: false, isPrimary: false },
      ],
      steps: [
        {
          stepNumber: 1,
          instructionUz: 'Qaynayotgan sho\'r suvda makaronni 8-10 daqiqa "al dente" holatigacha pishiring.',
          instructionRu: 'Отварите пасту в кипящей подсоленной воде 8-10 минут до состояния al dente.',
          instructionEn: 'Boil pasta in salted boiling water for 8–10 minutes until tender yet firm to the bite (al dente).',
          durationMinutes: 10,
        },
        {
          stepNumber: 2,
          instructionUz: 'Yog\'ni o\'rtacha olovda qizdiring, maydalangan sarimsoqni qizartirmasdan 1 daqiqa qovuring. Kubik pomidor, tuz va xohishga ko\'ra qora murch qo\'shib 8 daqiqa sous quyuqlashguncha dimlang.',
          instructionRu: 'Разогрейте масло на среднем огне, обжарьте измельчённый чеснок около минуты без подрумянивания, добавьте нарезанные томаты, соль и по желанию перец, тушите около 8 минут до густоты соуса.',
          instructionEn: 'Warm oil over medium heat, sauté minced garlic about 1 minute without browning, add diced tomatoes, salt and optional black pepper, and simmer about 8 minutes until saucy.',
          durationMinutes: 8,
        },
        {
          stepNumber: 3,
          instructionUz: 'Pishgan makaronni sousga solib, aralashtiring va 1-2 daqiqa birga dimlang.',
          instructionRu: 'Переложите пасту в соус, перемешайте и прогрейте 1-2 минуты.',
          instructionEn: 'Drain pasta and toss immediately into the simmering tomato sauce, tossing for 1-2 minutes to coat.',
          durationMinutes: 2,
        },
      ],
    },
  ];

  for (const recipeData of recipes) {
    const { ingredients, steps, ...recipeFields } = recipeData;

    const recipe = await prisma.publicRecipe.upsert({
      where: { slugEn: recipeFields.slugEn },
      update: {
        ...recipeFields,
      },
      create: {
        ...recipeFields,
      },
    });

    // Clear old ingredients and steps for idempotency
    await prisma.recipeIngredient.deleteMany({ where: { recipeId: recipe.id } });
    await prisma.recipeStep.deleteMany({ where: { recipeId: recipe.id } });

    // Insert ingredients
    for (let i = 0; i < ingredients.length; i++) {
      const ing = ingredients[i];
      const ingredientId = ingredientMap.get(ing.slug);
      if (!ingredientId) continue;

      await prisma.recipeIngredient.create({
        data: {
          recipeId: recipe.id,
          ingredientId,
          amountNumeric: ing.amountNumeric,
          amountDisplay: ing.amountDisplay,
          unit: ing.unit,
          isRequired: ing.isRequired,
          isPrimary: ing.isPrimary,
          displayOrder: i + 1,
        },
      });
    }

    // Insert steps
    for (const step of steps) {
      await prisma.recipeStep.create({
        data: {
          recipeId: recipe.id,
          stepNumber: step.stepNumber,
          instructionUz: step.instructionUz,
          instructionRu: step.instructionRu,
          instructionEn: step.instructionEn,
          durationMinutes: step.durationMinutes,
        },
      });
    }
  }

  console.log(`[SEED] Upserted ${recipes.length} full-featured recipes with structured ingredients and steps.`);
  console.log('[SEED] Database seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('[SEED ERROR]', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
