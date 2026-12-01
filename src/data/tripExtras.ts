// Extra planner details for known packages: when to go, what to eat and a few
// practical tips. Written for Tourigo; edit freely. A package without an entry
// still works in the planner, these sections are simply hidden.

export type TripExtras = {
  /** Months (1–12) when the trip is at its best. */
  bestMonths: number[];
  mustEat?: string[];
  tips?: string[];
  avoid?: string[];
  /** Feels like on a typical day in season. */
  feel?: 'Pleasant' | 'Warm' | 'Cool' | 'Cold';
};

export const tripExtras: Record<string, TripExtras> = {
  'sajek-valley-tour': {
    bestMonths: [6, 7, 8, 9, 10, 11, 12, 1, 2],
    feel: 'Cool',
    mustEat: ['Bamboo chicken', 'Pahari rice with dal', 'Fresh pineapple'],
    tips: ['Wake up before 5:30 AM for the cloud view from Konglak', 'Carry cash, cards rarely work up on the ridge', 'Keep your NID handy for the army checkpoint'],
    avoid: ['Booking a resort without a ridge-side view, the clouds are the point'],
  },
  'saint-martin-island-tour': {
    bestMonths: [11, 12, 1, 2],
    feel: 'Warm',
    mustEat: ['Grilled coral fish', 'Fresh coconut water', 'Fried lobster at the north beach'],
    tips: ['Walk to Chhera Dwip at low tide and check the tide time first', 'Book the ship seats early in December and January'],
    avoid: ['Picking up coral or shells, it is protected', 'Swimming far out when the red flag is up'],
  },
  'nafakhum-waterfall-trek': {
    bestMonths: [9, 10, 11, 12],
    feel: 'Warm',
    mustEat: ['Bamboo shoot curry', 'Jhum rice', 'River fish at Remakri'],
    tips: ['Wear shoes with real grip, the stones in the Remakri stream are slippery', 'Pack a dry bag for phones and cash'],
    avoid: ['Going in peak monsoon when the river is too high to cross'],
  },
  'keokradong-summit-trek': {
    bestMonths: [10, 11, 12, 1, 2],
    feel: 'Cool',
    mustEat: ['Bawm village chicken curry', 'Boga Lake fish', 'Hill banana'],
    tips: ['Start the climb early to reach the top before midday heat', 'Carry ORS and two litres of water per person'],
    avoid: ['Skipping the army registration at Ruma, it is mandatory'],
  },
  'sundarbans-mangrove-safari': {
    bestMonths: [11, 12, 1, 2],
    feel: 'Pleasant',
    mustEat: ['Fresh crab curry on the boat', 'Golda chingri (river prawn)', 'Khulna chui jhal'],
    tips: ['Bring binoculars for deer and kingfishers', 'Keep quiet on the canal walks for the best wildlife'],
    avoid: ['Wandering off the trail away from the forest guard'],
  },
  'sreemangal-tea-garden-tour': {
    bestMonths: [5, 6, 7, 8, 9, 10, 11],
    feel: 'Pleasant',
    mustEat: ['Seven-layer tea', 'Manipuri thali', 'Lemon and tea garden pakora'],
    tips: ['Visit Lawachara early morning to hear gibbons', 'Rent a CNG for the day to cover the gardens'],
    avoid: ['Walking into tea gardens without asking the estate first'],
  },
  'tanguar-haor-houseboat': {
    bestMonths: [6, 7, 8, 9, 10],
    feel: 'Warm',
    mustEat: ['Haor duck curry', 'Fresh river fish fry', 'Lal shak with rice'],
    tips: ['Swim only near the watchtower where the water is calm', 'Carry a power bank, charging is limited on the boat'],
    avoid: ['Dry season trips, the haor shrinks to small channels'],
  },
  'ratargul-bichanakandi-tour': {
    bestMonths: [6, 7, 8, 9, 10],
    feel: 'Warm',
    mustEat: ['Sylheti shatkora beef', 'Panshi restaurant bhorta', 'Fresh pineapple from Jaflong road'],
    tips: ['Take a small boat into the swamp forest for the quiet canals', 'Wear sandals you can get wet'],
    avoid: ['Bichanakandi in winter, the stream is almost dry'],
  },
  'kaptai-lake-rangamati-tour': {
    bestMonths: [8, 9, 10, 11, 12, 1, 2],
    feel: 'Pleasant',
    mustEat: ['Bamboo chicken', 'Kaptai lake fish curry', 'Pahari pitha'],
    tips: ['Hire the boat for the whole day to reach Shuvolong falls', 'Visit the hanging bridge early before crowds'],
    avoid: ['Late afternoon boat rides in storm season'],
  },
  'kuakata-sea-beach-tour': {
    bestMonths: [10, 11, 12, 1, 2, 3],
    feel: 'Warm',
    mustEat: ['Grilled crab on the beach', 'Shutki (dried fish) bhorta', 'Fresh hilsa in season'],
    tips: ['Kuakata is one of the few beaches with both sunrise and sunset, plan for both', 'Rent a motorbike ride to Gangamati for the sunrise'],
    avoid: ['Swimming during rough-sea warnings'],
  },
  'manali-solang-valley': { bestMonths: [12, 1, 2, 3, 4, 5, 6], feel: 'Cold', mustEat: ['Siddu', 'Trout fish', 'Old Manali cafe momos'], tips: ['Carry your passport and Indian visa at all times'] },
  'shimla-kufri': { bestMonths: [3, 4, 5, 6, 12, 1], feel: 'Cool', mustEat: ['Chana madra', 'Mall Road softy'], tips: ['Walk the Ridge early before the crowds'] },
  'spiti-tirthan-valley': { bestMonths: [6, 7, 8, 9], feel: 'Cold', tips: ['Take a day to adjust to the altitude before Kaza'], avoid: ['Over-exertion on day one at altitude'] },
  'kinnaur-kalpa-sangla': { bestMonths: [4, 5, 6, 9, 10], feel: 'Cool', mustEat: ['Kinnauri apples', 'Thukpa'] },
  'dharamshala-dalhousie': { bestMonths: [3, 4, 5, 6, 9, 10, 11], feel: 'Cool', mustEat: ['Tibetan thenthuk', 'Momos in McLeodganj'] },
  'srinagar-kashmir-heaven': { bestMonths: [4, 5, 6, 7, 8, 9, 10], feel: 'Cool', mustEat: ['Kashmiri wazwan', 'Kahwa tea'], tips: ['Book a shikara ride at sunset on Dal Lake'] },
};
