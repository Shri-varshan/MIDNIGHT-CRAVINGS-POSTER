export interface StarterFoodImageDef {
  name: string;
  category: string;
  tags: string[];
  url: string;
}

export const STARTER_FOOD_IMAGES: StarterFoodImageDef[] = [
  { name: 'Mushroom Rice', category: 'Combos', tags: ['veg', 'rice', 'mushroom'], url: '/assets/food/mushroom_rice.jpg' },
  { name: 'Paneer Butter Masala', category: 'General', tags: ['veg', 'paneer', 'curry'], url: '/assets/food/paneer_butter_masala.jpg' },
  { name: 'Paneer Tikka', category: 'Fries & Snacks', tags: ['veg', 'paneer', 'starter'], url: '/assets/food/paneer_tikka.jpg' },
  { name: 'Gopi Noodles', category: 'Fries & Snacks', tags: ['veg', 'noodles', 'gobi'], url: '/assets/food/gopi_noodles.jpg' },
  { name: 'Paneer Gravy', category: 'General', tags: ['veg', 'paneer', 'gravy'], url: '/assets/food/paneer_gravy.jpg' },
  { name: 'Naan & Butter Roti', category: 'General', tags: ['veg', 'naan', 'roti'], url: '/assets/food/naan_roti.jpg' },
  { name: 'Chicken Biryani', category: 'Combos', tags: ['biryani', 'chicken', 'special'], url: '/assets/food/chicken_biryani.jpg' },
  { name: 'Prawn 65 Biryani', category: 'Combos', tags: ['biryani', 'prawn', 'seafood'], url: '/assets/food/prawn_65_biryani.jpg' },
  { name: 'Chicken 65 Biryani', category: 'Combos', tags: ['biryani', 'chicken65'], url: '/assets/food/chicken_65_biryani.jpg' },
  { name: 'Egg Biryani', category: 'Combos', tags: ['biryani', 'egg'], url: '/assets/food/egg_biryani.jpg' },
  { name: 'Chicken Shawarma Wrap', category: 'Sandwiches', tags: ['shawarma', 'wrap', 'roll'], url: '/assets/food/shawarma_wrap.jpg' },
  { name: 'Royal Takeaway Biryani', category: 'Combos', tags: ['biryani', 'royal', 'takeaway'], url: '/assets/food/royal_biryani.jpg' },
  { name: 'Chicken Tandoori', category: 'Fries & Snacks', tags: ['tandoori', 'chicken', 'grill'], url: '/assets/food/chicken_tandoori.jpg' },
  { name: 'Signature Biryani Bowl', category: 'Combos', tags: ['biryani', 'bowl'], url: '/assets/food/biryani_bowl.jpg' },
  { name: 'Spicy Street Noodles', category: 'Fries & Snacks', tags: ['noodles', 'spicy'], url: '/assets/food/noodles_bowl.jpg' },
  { name: 'Midnight Fried Rice', category: 'Combos', tags: ['rice', 'fried rice'], url: '/assets/food/fried_rice_bowl.jpg' },
  { name: 'Rustic Schezwan Fried Rice', category: 'Combos', tags: ['rice', 'rustic'], url: '/assets/food/rustic_fried_rice.jpg' },
  { name: 'Rustic Hakka Noodles', category: 'Fries & Snacks', tags: ['noodles', 'rustic'], url: '/assets/food/rustic_noodles.jpg' },
];
