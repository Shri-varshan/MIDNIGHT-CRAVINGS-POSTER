export interface MenuDishItem {
  id: string;
  name: string;
  category: string;
  veg: boolean;
  price: string;
  imageUrl: string;
}

export const MENU_CATEGORIES = [
  'Soups',
  'Fries / Snacks',
  'Starters',
  'Shawarma',
  'Biriyani',
  'Veg Gravy / Dry',
  'Non-Veg Gravy / Dry',
  'Barbique / Tikka',
  'Tandoori',
  'Veg Rice / Noodles',
  'Non-Veg Rice / Noodles',
  'Veg Combo',
  'Non Veg Combo',
  'Naan / Roti',
  'Veg Roti Combo',
  'Non Veg Naan Combo',
  'Mid Night Spl',
] as const;

type RawTuple = [name: string, category: string, veg: boolean, price: string, imageUrl: string];

const RAW_DISHES: RawTuple[] = [
  // SOUPS - VEG (5)
  ['Sweet Pepper Corn Soup', 'Soups', true, '₹130', '/assets/food/paneer_butter_masala.jpg'],
  ['Hot & Sour Soup', 'Soups', true, '₹130', '/assets/food/paneer_butter_masala.jpg'],
  ['Veg Manchow Soup', 'Soups', true, '₹130', '/assets/food/noodles_bowl.jpg'],
  ['Mushroom Soup', 'Soups', true, '₹140', '/assets/food/mushroom_rice.jpg'],
  ['Tomato Soup', 'Soups', true, '₹110', '/assets/food/paneer_butter_masala.jpg'],
  // SOUPS - NON-VEG (6)
  ['Chicken Lemon Coriander Soup', 'Soups', false, '₹140', '/assets/food/chicken_biryani.jpg'],
  ['Chicken Hot & Sour Soup', 'Soups', false, '₹150', '/assets/food/chicken_biryani.jpg'],
  ['Chicken Pepper Soup', 'Soups', false, '₹150', '/assets/food/chicken_tandoori.jpg'],
  ['Chicken Clear Soup', 'Soups', false, '₹150', '/assets/food/chicken_biryani.jpg'],
  ['Chicken Manchow Soup', 'Soups', false, '₹150', '/assets/food/noodles_bowl.jpg'],
  ['Prawn Pepper Soup', 'Soups', false, '₹160', '/assets/food/prawn_65_biryani.jpg'],

  // FRIES / SNACKS (8)
  ['French Fries', 'Fries / Snacks', true, '₹80', '/assets/food/noodles_bowl.jpg'],
  ['Peri Peri French Fries', 'Fries / Snacks', true, '₹100', '/assets/food/noodles_bowl.jpg'],
  ['Chicken Popcorn', 'Fries / Snacks', false, '₹120', '/assets/food/chicken_65_biryani.jpg'],
  ['Chicken Finger (6 Pcs)', 'Fries / Snacks', false, '₹110', '/assets/food/chicken_tandoori.jpg'],
  ['Chicken Wings (6 Pcs)', 'Fries / Snacks', false, '₹150', '/assets/food/chicken_tandoori.jpg'],
  ['Fried Chicken Lollipop (5 Pcs)', 'Fries / Snacks', false, '₹160', '/assets/food/chicken_tandoori.jpg'],
  ['Crab Lollipop (5 Pcs)', 'Fries / Snacks', false, '₹160', '/assets/food/prawn_65_biryani.jpg'],
  ['Fish Fingers (6 Pcs)', 'Fries / Snacks', false, '₹160', '/assets/food/chicken_tandoori.jpg'],

  // STARTERS - VEG (6)
  ['Paneer 65', 'Starters', true, '₹150', '/assets/food/paneer_tikka.jpg'],
  ['Mushroom 65', 'Starters', true, '₹130', '/assets/food/mushroom_rice.jpg'],
  ['Gobi 65', 'Starters', true, '₹120', '/assets/food/paneer_tikka.jpg'],
  ['Dragon Paneer', 'Starters', true, '₹180', '/assets/food/paneer_tikka.jpg'],
  ['Dragon Mushroom', 'Starters', true, '₹160', '/assets/food/mushroom_rice.jpg'],
  ['Dragon Gobi', 'Starters', true, '₹150', '/assets/food/paneer_tikka.jpg'],
  // STARTERS - NON-VEG (7)
  ['Chicken Lollipop (5 Pcs)', 'Starters', false, '₹150', '/assets/food/chicken_tandoori.jpg'],
  ['Chicken 65 Bones (5 Pcs)', 'Starters', false, '₹120', '/assets/food/chicken_65_biryani.jpg'],
  ['Chicken 65 Boneless (5 Pcs)', 'Starters', false, '₹150', '/assets/food/chicken_65_biryani.jpg'],
  ['Prawn 65', 'Starters', false, '₹160', '/assets/food/prawn_65_biryani.jpg'],
  ['Kada 65 (1 Pc)', 'Starters', false, '₹120', '/assets/food/chicken_65_biryani.jpg'],
  ['Saucy Chicken Lollipop (4 Pcs)', 'Starters', false, '₹180', '/assets/food/chicken_tandoori.jpg'],
  ['Double Egg Podimas', 'Starters', false, '₹120', '/assets/food/egg_biryani.jpg'],

  // SHAWARMA (9)
  ['Shawarma Roll', 'Shawarma', false, '₹80', '/assets/food/shawarma_wrap.jpg'],
  ['Shawarma Plate', 'Shawarma', false, '₹120', '/assets/food/shawarma_wrap.jpg'],
  ['Spl Shawarma Roll', 'Shawarma', false, '₹100', '/assets/food/shawarma_wrap.jpg'],
  ['Spl Shawarma Plate', 'Shawarma', false, '₹150', '/assets/food/shawarma_wrap.jpg'],
  ['Mexican Shawarma Roll', 'Shawarma', false, '₹120', '/assets/food/shawarma_wrap.jpg'],
  ['Mexican Shawarma Plate', 'Shawarma', false, '₹170', '/assets/food/shawarma_wrap.jpg'],
  ['Spl. Mexican Shawarma Roll', 'Shawarma', false, '₹160', '/assets/food/shawarma_wrap.jpg'],
  ['Spl. Mexican Shawarma Plate', 'Shawarma', false, '₹190', '/assets/food/shawarma_wrap.jpg'],
  ['Extra Kuboos', 'Shawarma', true, '₹10', '/assets/food/naan_roti.jpg'],

  // BIRIYANI (7)
  ['Chicken Briyani', 'Biriyani', false, '₹180', '/assets/food/chicken_biryani.jpg'],
  ['Egg Briyani', 'Biriyani', false, '₹140', '/assets/food/egg_biryani.jpg'],
  ['Spl. Chicken Briyani', 'Biriyani', false, '₹250', '/assets/food/chicken_biryani.jpg'],
  ['Chicken 65 Briyani', 'Biriyani', false, '₹200', '/assets/food/chicken_65_biryani.jpg'],
  ['Prawn 65 Briyani', 'Biriyani', false, '₹220', '/assets/food/prawn_65_biryani.jpg'],
  ['Kada 65 Briyani', 'Biriyani', false, '₹240', '/assets/food/chicken_biryani.jpg'],
  ['Kushka', 'Biriyani', false, '₹120', '/assets/food/chicken_biryani.jpg'],

  // VEG GRAVY / DRY (21)
  ['Paneer Butter Masala', 'Veg Gravy / Dry', true, '₹180', '/assets/food/paneer_butter_masala.jpg'],
  ['Paneer Tikka Masala', 'Veg Gravy / Dry', true, '₹200', '/assets/food/paneer_butter_masala.jpg'],
  ['Mushroom Tikka Masala', 'Veg Gravy / Dry', true, '₹180', '/assets/food/paneer_butter_masala.jpg'],
  ['Chilli Mushroom Gravy/Dry', 'Veg Gravy / Dry', true, '₹150/160', '/assets/food/mushroom_rice.jpg'],
  ['Chilli Paneer Gravy/Dry', 'Veg Gravy / Dry', true, '₹180/190', '/assets/food/paneer_tikka.jpg'],
  ['Chilli Gobi Gravy/Dry', 'Veg Gravy / Dry', true, '₹140/150', '/assets/food/paneer_butter_masala.jpg'],
  ['Mushroom Manchurian Gravy/Dry', 'Veg Gravy / Dry', true, '₹180/190', '/assets/food/mushroom_rice.jpg'],
  ['Paneer Manchurian Gravy/Dry', 'Veg Gravy / Dry', true, '₹190/200', '/assets/food/paneer_butter_masala.jpg'],
  ['Gobi Manchurian Gravy/Dry', 'Veg Gravy / Dry', true, '₹150/160', '/assets/food/paneer_butter_masala.jpg'],
  ['Kadai Mushroom', 'Veg Gravy / Dry', true, '₹160', '/assets/food/paneer_butter_masala.jpg'],
  ['Kadai Paneer', 'Veg Gravy / Dry', true, '₹180', '/assets/food/paneer_butter_masala.jpg'],
  ['Kadai Gobi', 'Veg Gravy / Dry', true, '₹170', '/assets/food/paneer_butter_masala.jpg'],
  ['Mushroom Pepper Masala', 'Veg Gravy / Dry', true, '₹160', '/assets/food/paneer_butter_masala.jpg'],
  ['Panner Pepper Masala', 'Veg Gravy / Dry', true, '₹180', '/assets/food/paneer_butter_masala.jpg'],
  ['Gobi Pepper Masala', 'Veg Gravy / Dry', true, '₹170', '/assets/food/paneer_butter_masala.jpg'],
  ['Chettinad Mushroom', 'Veg Gravy / Dry', true, '₹160', '/assets/food/paneer_butter_masala.jpg'],
  ['Chettinad Paneer', 'Veg Gravy / Dry', true, '₹180', '/assets/food/paneer_butter_masala.jpg'],
  ['Chettinad Gobi', 'Veg Gravy / Dry', true, '₹170', '/assets/food/paneer_butter_masala.jpg'],
  ['Mushroom Pepper Fry', 'Veg Gravy / Dry', true, '₹170', '/assets/food/mushroom_rice.jpg'],
  ['Panner Pepper Fry', 'Veg Gravy / Dry', true, '₹190', '/assets/food/paneer_tikka.jpg'],
  ['Gobi Pepper Fry', 'Veg Gravy / Dry', true, '₹180', '/assets/food/paneer_tikka.jpg'],

  // NON-VEG GRAVY / DRY (27)
  ['Chilli Chicken Gravy/Dry', 'Non-Veg Gravy / Dry', false, '₹160/170', '/assets/food/chicken_65_biryani.jpg'],
  ['Chilli Prawn Gravy/Dry', 'Non-Veg Gravy / Dry', false, '₹190/200', '/assets/food/prawn_65_biryani.jpg'],
  ['Chilli Egg Gravy/Dry', 'Non-Veg Gravy / Dry', false, '₹140/150', '/assets/food/egg_biryani.jpg'],
  ['Chicken Manchurian Gravy/Dry', 'Non-Veg Gravy / Dry', false, '₹180/190', '/assets/food/chicken_65_biryani.jpg'],
  ['Prawn Manchurian Gravy/Dry', 'Non-Veg Gravy / Dry', false, '₹200/210', '/assets/food/prawn_65_biryani.jpg'],
  ['Chicken Pepper Masala', 'Non-Veg Gravy / Dry', false, '₹170', '/assets/food/paneer_butter_masala.jpg'],
  ['Prawn Pepper Masala', 'Non-Veg Gravy / Dry', false, '₹200', '/assets/food/prawn_65_biryani.jpg'],
  ['Chicken Tikka Masala', 'Non-Veg Gravy / Dry', false, '₹180', '/assets/food/paneer_butter_masala.jpg'],
  ['Prawn Tikka Masala', 'Non-Veg Gravy / Dry', false, '₹200', '/assets/food/prawn_65_biryani.jpg'],
  ['Chicken Pepper Fry', 'Non-Veg Gravy / Dry', false, '₹180', '/assets/food/chicken_tandoori.jpg'],
  ['Prawn Pepper Fry', 'Non-Veg Gravy / Dry', false, '₹210', '/assets/food/prawn_65_biryani.jpg'],
  ['Butter Chicken Masala', 'Non-Veg Gravy / Dry', false, '₹180', '/assets/food/paneer_butter_masala.jpg'],
  ['Butter Garlic Chicken Masala', 'Non-Veg Gravy / Dry', false, '₹200', '/assets/food/paneer_butter_masala.jpg'],
  ['Ginger Chicken Gravy', 'Non-Veg Gravy / Dry', false, '₹160', '/assets/food/paneer_butter_masala.jpg'],
  ['Dragon Chicken', 'Non-Veg Gravy / Dry', false, '₹180', '/assets/food/chicken_65_biryani.jpg'],
  ['Honey Chicken', 'Non-Veg Gravy / Dry', false, '₹190', '/assets/food/chicken_tandoori.jpg'],
  ['Honey Prawn', 'Non-Veg Gravy / Dry', false, '₹220', '/assets/food/prawn_65_biryani.jpg'],
  ['Garlic Chicken', 'Non-Veg Gravy / Dry', false, '₹160', '/assets/food/chicken_65_biryani.jpg'],
  ['Chettinad Chicken', 'Non-Veg Gravy / Dry', false, '₹180', '/assets/food/paneer_butter_masala.jpg'],
  ['Chettinad Prawn', 'Non-Veg Gravy / Dry', false, '₹200', '/assets/food/prawn_65_biryani.jpg'],
  ['Chettinad Egg', 'Non-Veg Gravy / Dry', false, '₹170', '/assets/food/egg_biryani.jpg'],
  ['Kadai Chicken', 'Non-Veg Gravy / Dry', false, '₹180', '/assets/food/paneer_butter_masala.jpg'],
  ['Kadai Prawn', 'Non-Veg Gravy / Dry', false, '₹190', '/assets/food/prawn_65_biryani.jpg'],
  ['Kadai Egg', 'Non-Veg Gravy / Dry', false, '₹170', '/assets/food/egg_biryani.jpg'],
  ['Hyderabadi Chicken Masala', 'Non-Veg Gravy / Dry', false, '₹160', '/assets/food/paneer_butter_masala.jpg'],
  ['Andhra Chicken Masala', 'Non-Veg Gravy / Dry', false, '₹160', '/assets/food/paneer_butter_masala.jpg'],
  ['Egg Masala', 'Non-Veg Gravy / Dry', false, '₹130', '/assets/food/egg_biryani.jpg'],

  // BARBIQUE / TIKKA (16)
  ['Chicken Barbeque (Half)', 'Barbique / Tikka', false, '₹280', '/assets/food/chicken_tandoori.jpg'],
  ['Chicken Barbeque (Full)', 'Barbique / Tikka', false, '₹460', '/assets/food/chicken_tandoori.jpg'],
  ['Al-Faham Barbeque (Half)', 'Barbique / Tikka', false, '₹290', '/assets/food/chicken_tandoori.jpg'],
  ['Al-Faham Barbeque (Full)', 'Barbique / Tikka', false, '₹480', '/assets/food/chicken_tandoori.jpg'],
  ['Honey Chilli Barbeque (Half)', 'Barbique / Tikka', false, '₹320', '/assets/food/chicken_tandoori.jpg'],
  ['Honey Chilli Barbeque (Full)', 'Barbique / Tikka', false, '₹600', '/assets/food/chicken_tandoori.jpg'],
  ['Pepper Barbeque (Half)', 'Barbique / Tikka', false, '₹310', '/assets/food/chicken_tandoori.jpg'],
  ['Pepper Barbeque (Full)', 'Barbique / Tikka', false, '₹600', '/assets/food/chicken_tandoori.jpg'],
  ['Panner Tikka', 'Barbique / Tikka', true, '₹180', '/assets/food/paneer_tikka.jpg'],
  ['Malai Panner Tikka', 'Barbique / Tikka', true, '₹190', '/assets/food/paneer_tikka.jpg'],
  ['Hariyali Panner Tikka', 'Barbique / Tikka', true, '₹170', '/assets/food/paneer_tikka.jpg'],
  ['Reshmi Panner Tikka', 'Barbique / Tikka', true, '₹180', '/assets/food/paneer_tikka.jpg'],
  ['Chicken Tikka', 'Barbique / Tikka', false, '₹150', '/assets/food/chicken_tandoori.jpg'],
  ['Malai Tikka', 'Barbique / Tikka', false, '₹180', '/assets/food/chicken_tandoori.jpg'],
  ['Hariyali Tikka', 'Barbique / Tikka', false, '₹160', '/assets/food/chicken_tandoori.jpg'],
  ['Reshmi Tikka', 'Barbique / Tikka', false, '₹180', '/assets/food/chicken_tandoori.jpg'],

  // TANDOORI (9)
  ['Tandoori (Quarter)', 'Tandoori', false, '₹130', '/assets/food/chicken_tandoori.jpg'],
  ['Tandoori (Half)', 'Tandoori', false, '₹240', '/assets/food/chicken_tandoori.jpg'],
  ['Tandoori (Full)', 'Tandoori', false, '₹450', '/assets/food/chicken_tandoori.jpg'],
  ['Malai Tandoori (Half)', 'Tandoori', false, '₹320', '/assets/food/chicken_tandoori.jpg'],
  ['Malai Tandoori (Full)', 'Tandoori', false, '₹600', '/assets/food/chicken_tandoori.jpg'],
  ['Hariyali Tandoori (Half)', 'Tandoori', false, '₹300', '/assets/food/chicken_tandoori.jpg'],
  ['Hariyali Tandoori (Full)', 'Tandoori', false, '₹580', '/assets/food/chicken_tandoori.jpg'],
  ['Reshmi Tandoori (Half)', 'Tandoori', false, '₹290', '/assets/food/chicken_tandoori.jpg'],
  ['Reshmi Tandoori (Full)', 'Tandoori', false, '₹560', '/assets/food/chicken_tandoori.jpg'],

  // VEG RICE / NOODLES (15)
  ['Veg Rice / Noodles', 'Veg Rice / Noodles', true, '₹110/110', '/assets/food/mushroom_rice.jpg'],
  ['Gobi Rice / Noodles', 'Veg Rice / Noodles', true, '₹120/120', '/assets/food/noodles_bowl.jpg'],
  ['Paneer Rice / Noodles', 'Veg Rice / Noodles', true, '₹160/160', '/assets/food/mushroom_rice.jpg'],
  ['Mushroom Rice / Noodles', 'Veg Rice / Noodles', true, '₹140/140', '/assets/food/mushroom_rice.jpg'],
  ['Mixed Rice / Noodles', 'Veg Rice / Noodles', true, '₹180/180', '/assets/food/noodles_bowl.jpg'],
  ['Schezwan Veg Rice / Noodles', 'Veg Rice / Noodles', true, '₹130/130', '/assets/food/noodles_bowl.jpg'],
  ['Schezwan Gobi Rice / Noodles', 'Veg Rice / Noodles', true, '₹140/140', '/assets/food/noodles_bowl.jpg'],
  ['Schezwan Paneer Rice / Noodles', 'Veg Rice / Noodles', true, '₹160/160', '/assets/food/mushroom_rice.jpg'],
  ['Schezwan Mushroom Rice / Noodles', 'Veg Rice / Noodles', true, '₹180/180', '/assets/food/mushroom_rice.jpg'],
  ['Schezwan Mixed Veg Rice / Noodles', 'Veg Rice / Noodles', true, '₹190/190', '/assets/food/noodles_bowl.jpg'],
  ['Chilli Garlic Veg Rice / Noodles', 'Veg Rice / Noodles', true, '₹140/140', '/assets/food/noodles_bowl.jpg'],
  ['Chilli Garlic Gobi Rice / Noodles', 'Veg Rice / Noodles', true, '₹150/150', '/assets/food/noodles_bowl.jpg'],
  ['Chilli Garlic Paneer Rice / Noodles', 'Veg Rice / Noodles', true, '₹180/180', '/assets/food/mushroom_rice.jpg'],
  ['Chilli Garlic Mixed Veg Rice / Noodles', 'Veg Rice / Noodles', true, '₹190/190', '/assets/food/noodles_bowl.jpg'],
  ['Chilli Garlic Mushroom Rice / Noodles', 'Veg Rice / Noodles', true, '₹170/170', '/assets/food/mushroom_rice.jpg'],

  // NON-VEG RICE / NOODLES (13)
  ['Egg Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹120/120', '/assets/food/egg_biryani.jpg'],
  ['Chicken Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹160/160', '/assets/food/noodles_bowl.jpg'],
  ['Prawn Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹180/180', '/assets/food/prawn_65_biryani.jpg'],
  ['Mixed Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹200/200', '/assets/food/noodles_bowl.jpg'],
  ['Schezwan Egg Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹140/140', '/assets/food/noodles_bowl.jpg'],
  ['Schezwan Chicken Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹180/180', '/assets/food/noodles_bowl.jpg'],
  ['Schezwan Prawn Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹200/200', '/assets/food/prawn_65_biryani.jpg'],
  ['Schezwan Mixed Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹220/220', '/assets/food/noodles_bowl.jpg'],
  ['Chilli Garlic Egg Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹140/140', '/assets/food/noodles_bowl.jpg'],
  ['Chilli Garlic Chicken Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹180/180', '/assets/food/noodles_bowl.jpg'],
  ['Chilli Garlic Prawn Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹210/210', '/assets/food/prawn_65_biryani.jpg'],
  ['Chilli Garlic Mixed Rice/Noodles', 'Non-Veg Rice / Noodles', false, '₹230/230', '/assets/food/noodles_bowl.jpg'],
  ['Spl Chicken Rice', 'Non-Veg Rice / Noodles', false, '₹200/200', '/assets/food/mushroom_rice.jpg'],

  // VEG COMBO (6)
  ['Gobi Fried Rice / Noodles With Chilli Gobi', 'Veg Combo', true, '₹220', '/assets/food/noodles_bowl.jpg'],
  ['Mushroom Fried Rice / Noodles With Chilli Mushroom', 'Veg Combo', true, '₹230', '/assets/food/mushroom_rice.jpg'],
  ['Paneer Fried Rice / Noodles With Chilli Paneer', 'Veg Combo', true, '₹260', '/assets/food/paneer_tikka.jpg'],
  ['Sachezwan Gobi Fried Rice / Noodles With Chilli Gobi', 'Veg Combo', true, '₹240', '/assets/food/noodles_bowl.jpg'],
  ['Sachezwan Mushroom Fried Rice / Noodles With Chilli Mushroom', 'Veg Combo', true, '₹250', '/assets/food/mushroom_rice.jpg'],
  ['Sachezwan Paneer Fried Rice / Noodles With Chilli Paneer', 'Veg Combo', true, '₹280', '/assets/food/paneer_tikka.jpg'],

  // NON VEG COMBO (7)
  ['Chicken Fried Rice / Noodles With Chilli Chicken', 'Non Veg Combo', false, '₹240', '/assets/food/noodles_bowl.jpg'],
  ['Chicken Fried Rice / Noodles With Dragon Chicken', 'Non Veg Combo', false, '₹260', '/assets/food/chicken_65_biryani.jpg'],
  ['Prawn Rice / Noodles with Chill Prawn', 'Non Veg Combo', false, '₹280', '/assets/food/prawn_65_biryani.jpg'],
  ['Schezwan Chicken Rice / Noodles With Chilli Chicken', 'Non Veg Combo', false, '₹260', '/assets/food/noodles_bowl.jpg'],
  ['Schezwan Chicken Rice / Noodles With Dragon Chicken', 'Non Veg Combo', false, '₹280', '/assets/food/chicken_65_biryani.jpg'],
  ['Chilli Garlic Chicken Rice With Chilli Chicken', 'Non Veg Combo', false, '₹280', '/assets/food/mushroom_rice.jpg'],
  ['Chilli Garlic Chicken Rice With Dragon Chicken', 'Non Veg Combo', false, '₹280', '/assets/food/chicken_65_biryani.jpg'],

  // NAAN / ROTI (10)
  ['Plain Naan', 'Naan / Roti', true, '₹40', '/assets/food/naan_roti.jpg'],
  ['Butter Naan', 'Naan / Roti', true, '₹50', '/assets/food/naan_roti.jpg'],
  ['Butter Garlic Naan', 'Naan / Roti', true, '₹60', '/assets/food/naan_roti.jpg'],
  ['Tandoori Roti', 'Naan / Roti', true, '₹40', '/assets/food/naan_roti.jpg'],
  ['Butter Roti', 'Naan / Roti', true, '₹50', '/assets/food/naan_roti.jpg'],
  ['Garlic Roti', 'Naan / Roti', true, '₹60', '/assets/food/naan_roti.jpg'],
  ['Kulcha Butter Roti', 'Naan / Roti', true, '₹60', '/assets/food/naan_roti.jpg'],
  ['Kuboos', 'Naan / Roti', true, '₹10', '/assets/food/naan_roti.jpg'],
  ['Kashmir Naan', 'Naan / Roti', true, '₹90', '/assets/food/naan_roti.jpg'],
  ['Chilli Naan', 'Naan / Roti', true, '₹70', '/assets/food/naan_roti.jpg'],

  // VEG ROTI COMBO (3)
  ['Butter Roti (2) with Gobi Manchurian Gravy', 'Veg Roti Combo', true, '₹220', '/assets/food/naan_roti.jpg'],
  ['Butter Roti (2) with Mushroom Pepper Masala', 'Veg Roti Combo', true, '₹240', '/assets/food/naan_roti.jpg'],
  ['Butter Roti (2) with Panner Butter Masala', 'Veg Roti Combo', true, '₹260', '/assets/food/paneer_butter_masala.jpg'],

  // NON VEG NAAN COMBO (3)
  ['Butter Naan (2) with Butter Chicken Masala', 'Non Veg Naan Combo', false, '₹250', '/assets/food/naan_roti.jpg'],
  ['Butter Naan (2) with Chicken Pepper Masala', 'Non Veg Naan Combo', false, '₹260', '/assets/food/naan_roti.jpg'],
  ['Butter Naan (2) with Prawn Pepper Masala', 'Non Veg Naan Combo', false, '₹270', '/assets/food/prawn_65_biryani.jpg'],

  // MID NIGHT SPL (11)
  ['Triple Sehezwan Rice/Noodles', 'Mid Night Spl', false, '₹280/280', '/assets/food/noodles_bowl.jpg'],
  ['Gilma Egg Rice /Noodles', 'Mid Night Spl', false, '₹160/160', '/assets/food/egg_biryani.jpg'],
  ['Gilma Chicken Rice /Noodles', 'Mid Night Spl', false, '₹170/170', '/assets/food/noodles_bowl.jpg'],
  ['Gilma Prawn Rice /Noodles', 'Mid Night Spl', false, '₹190/190', '/assets/food/prawn_65_biryani.jpg'],
  ['Singapore Chicken Rice / Noodles', 'Mid Night Spl', false, '₹200/200', '/assets/food/noodles_bowl.jpg'],
  ['Shangai Egg Rice+Noodles', 'Mid Night Spl', false, '₹180', '/assets/food/noodles_bowl.jpg'],
  ['Shanghai Chicken Rice+Noodles', 'Mid Night Spl', false, '₹200', '/assets/food/noodles_bowl.jpg'],
  ['Shanghai Prawn Rice+Noodles', 'Mid Night Spl', false, '₹220', '/assets/food/prawn_65_biryani.jpg'],
  ['Tangdi Kebab (Half/Full)', 'Mid Night Spl', false, '₹180/350', '/assets/food/chicken_tandoori.jpg'],
  ['Drum Stick (Half/Full)', 'Mid Night Spl', false, '₹180/350', '/assets/food/chicken_tandoori.jpg'],
  ['Honey Fried Lollipop', 'Mid Night Spl', false, '₹180', '/assets/food/chicken_tandoori.jpg'],
];

export const MENU_CATALOG: MenuDishItem[] = RAW_DISHES.map(([name, category, veg, price, imageUrl], idx) => ({
  id: `mc_dish_${idx + 1}`,
  name,
  category,
  veg,
  price,
  imageUrl,
}));
