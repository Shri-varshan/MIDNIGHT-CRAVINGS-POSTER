/*
# Seed starter templates, branding row and layout presets

1. Data
- One shared `branding` row pre-filled with Midnight Cravings details.
- Four built-in starter templates (color-block designs, no external images):
  'Daily Special Spotlight', 'Two-Item Combo Deal', 'Midnight Offer Banner',
  'Menu Highlights Grid'. Each has a layout JSON with text/shape elements.
- Rows are matched by stable name (re-runnable), no hardcoded ids.
2. Notes
- Templates use only shapes + text so they render without any image sources.
*/
INSERT INTO branding (restaurant_name, tagline, phone, email, address, website, instagram, primary_color, secondary_color)
SELECT 'Midnight Cravings', 'Late-night bites, delivered hot', '', '', '', '', '', '#F97316', '#1C1917'
WHERE NOT EXISTS (SELECT 1 FROM branding);

INSERT INTO templates (name, category, width, height, layout)
SELECT 'Daily Special Spotlight', 'offer', 1080, 1350,
'{"elements": [
  {"id":"seed_bg","type":"shape","x":0,"y":0,"width":1080,"height":1350,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#1C1917","radius":0},
  {"id":"seed_deco","type":"shape","x":60,"y":880,"width":960,"height":8,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#F97316","radius":4},
  {"id":"seed_eyebrow","type":"text","x":60,"y":120,"width":700,"height":50,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"TODAY ONLY","fontSize":40,"fontFamily":"Bebas Neue, sans-serif","fontWeight":700,"color":"#FB923C","align":"left","lineHeight":1.1,"uppercase":true},
  {"id":"seed_title","type":"text","x":60,"y":190,"width":860,"height":300,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Midnight\nBurger Feast","fontSize":110,"fontFamily":"Playfair Display, serif","fontWeight":800,"color":"#FAFAF9","align":"left","lineHeight":1.05,"uppercase":false},
  {"id":"seed_desc","type":"text","x":60,"y":560,"width":820,"height":120,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Double patty, smoked cheddar and our secret house sauce. Served with crispy fries.","fontSize":36,"fontFamily":"Montserrat, sans-serif","fontWeight":400,"color":"#D6D3D1","align":"left","lineHeight":1.4,"uppercase":false},
  {"id":"seed_price","type":"text","x":60,"y":760,"width":600,"height":120,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"$12.99","fontSize":120,"fontFamily":"Bebas Neue, sans-serif","fontWeight":700,"color":"#F97316","align":"left","lineHeight":1,"uppercase":false},
  {"id":"seed_was","type":"text","x":420,"y":820,"width":300,"height":60,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"was $17.99","fontSize":36,"fontFamily":"Montserrat, sans-serif","fontWeight":400,"color":"#78716C","align":"left","lineHeight":1.2,"uppercase":false},
  {"id":"seed_cta","type":"shape","x":60,"y":1080,"width":480,"height":96,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#F97316","radius":48},
  {"id":"seed_cta_text","type":"text","x":60,"y":1102,"width":480,"height":60,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Order before 3 AM","fontSize":34,"fontFamily":"Montserrat, sans-serif","fontWeight":700,"color":"#FFFFFF","align":"center","lineHeight":1.2,"uppercase":false},
  {"id":"seed_brand","type":"text","x":60,"y":1240,"width":600,"height":60,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"MIDNIGHT CRAVINGS","fontSize":30,"fontFamily":"Bebas Neue, sans-serif","fontWeight":700,"color":"#A8A29E","align":"left","lineHeight":1.2,"uppercase":true},
  {"id":"seed_phone","type":"text","x":640,"y":1240,"width":380,"height":60,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"+94 77 123 4567","fontSize":30,"fontFamily":"Montserrat, sans-serif","fontWeight":400,"color":"#A8A29E","align":"right","lineHeight":1.2,"uppercase":false}
]}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM templates WHERE name = 'Daily Special Spotlight');

INSERT INTO templates (name, category, width, height, layout)
SELECT 'Two-Item Combo Deal', 'combo', 1080, 1080,
'{"elements": [
  {"id":"combo_bg","type":"shape","x":0,"y":0,"width":1080,"height":1080,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#FAFAF9","radius":0},
  {"id":"combo_head","type":"shape","x":0,"y":0,"width":1080,"height":220,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#F97316","radius":0},
  {"id":"combo_title","type":"text","x":60,"y":60,"width":960,"height":110,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"COMBO NIGHT","fontSize":80,"fontFamily":"Bebas Neue, sans-serif","fontWeight":700,"color":"#FFFFFF","align":"center","lineHeight":1.1,"uppercase":true},
  {"id":"combo_chip1","type":"shape","x":60,"y":300,"width":460,"height":560,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#1C1917","radius":24},
  {"id":"combo_dish1","type":"text","x":90,"y":620,"width":400,"height":70,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Classic Pizza","fontSize":44,"fontFamily":"Montserrat, sans-serif","fontWeight":700,"color":"#FAFAF9","align":"center","lineHeight":1.2,"uppercase":false},
  {"id":"combo_price1","type":"text","x":90,"y":700,"width":400,"height":90,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"$9.99","fontSize":70,"fontFamily":"Bebas Neue, sans-serif","fontWeight":700,"color":"#FB923C","align":"center","lineHeight":1.1,"uppercase":false},
  {"id":"combo_img1","type":"shape","x":90,"y":330,"width":400,"height":260,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#292524","radius":16},
  {"id":"combo_chip2","type":"shape","x":560,"y":300,"width":460,"height":560,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#1C1917","radius":24},
  {"id":"combo_dish2","type":"text","x":590,"y":620,"width":400,"height":70,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Choco Lava Cake","fontSize":44,"fontFamily":"Montserrat, sans-serif","fontWeight":700,"color":"#FAFAF9","align":"center","lineHeight":1.2,"uppercase":false},
  {"id":"combo_price2","type":"text","x":590,"y":700,"width":400,"height":90,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"$6.99","fontSize":70,"fontFamily":"Bebas Neue, sans-serif","fontWeight":700,"color":"#FB923C","align":"center","lineHeight":1.1,"uppercase":false},
  {"id":"combo_img2","type":"shape","x":590,"y":330,"width":400,"height":260,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#292524","radius":16},
  {"id":"combo_save","type":"text","x":60,"y":930,"width":960,"height":70,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Save 20% when you order both","fontSize":36,"fontFamily":"Montserrat, sans-serif","fontWeight":600,"color":"#1C1917","align":"center","lineHeight":1.2,"uppercase":false},
  {"id":"combo_brand","type":"text","x":60,"y":1000,"width":960,"height":50,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"MIDNIGHT CRAVINGS","fontSize":26,"fontFamily":"Bebas Neue, sans-serif","fontWeight":700,"color":"#78716C","align":"center","lineHeight":1.2,"uppercase":true}
]}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM templates WHERE name = 'Two-Item Combo Deal');

INSERT INTO templates (name, category, width, height, layout)
SELECT 'Midnight Offer Banner', 'offer', 1920, 1080,
'{"elements": [
  {"id":"ban_bg","type":"shape","x":0,"y":0,"width":1920,"height":1080,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#0C0A09","radius":0},
  {"id":"ban_glow","type":"shape","x":1180,"y":140,"width":620,"height":800,"rotation":0,"opacity":0.35,"locked":false,"visible":true,"shape":"ellipse","fill":"#F97316","radius":0},
  {"id":"ban_title","type":"text","x":120,"y":300,"width":900,"height":220,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"HALF PRICE\nAFTER MIDNIGHT","fontSize":100,"fontFamily":"Bebas Neue, sans-serif","fontWeight":700,"color":"#FAFAF9","align":"left","lineHeight":1.05,"uppercase":true},
  {"id":"ban_sub","type":"text","x":120,"y":570,"width":860,"height":90,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"On all wraps, wings and loaded fries. Every night, 12 AM to close.","fontSize":36,"fontFamily":"Montserrat, sans-serif","fontWeight":400,"color":"#D6D3D1","align":"left","lineHeight":1.4,"uppercase":false},
  {"id":"ban_tag","type":"shape","x":120,"y":720,"width":340,"height":90,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#F97316","radius":45},
  {"id":"ban_tag_text","type":"text","x":120,"y":744,"width":340,"height":50,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"NO CODE NEEDED","fontSize":30,"fontFamily":"Montserrat, sans-serif","fontWeight":700,"color":"#FFFFFF","align":"center","lineHeight":1.2,"uppercase":false},
  {"id":"ban_brand","type":"text","x":120,"y":940,"width":800,"height":60,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"MIDNIGHT CRAVINGS","fontSize":34,"fontFamily":"Bebas Neue, sans-serif","fontWeight":700,"color":"#A8A29E","align":"left","lineHeight":1.2,"uppercase":true}
]}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM templates WHERE name = 'Midnight Offer Banner');

INSERT INTO templates (name, category, width, height, layout)
SELECT 'Menu Highlights Grid', 'menu', 1080, 1350,
'{"elements": [
  {"id":"grid_bg","type":"shape","x":0,"y":0,"width":1080,"height":1350,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#FEF3E2","radius":0},
  {"id":"grid_title","type":"text","x":60,"y":90,"width":960,"height":110,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"TONIGHTS FAVORITES","fontSize":76,"fontFamily":"Playfair Display, serif","fontWeight":800,"color":"#1C1917","align":"center","lineHeight":1.1,"uppercase":true},
  {"id":"grid_deco","type":"shape","x":440,"y":220,"width":200,"height":6,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#F97316","radius":3},
  {"id":"grid_m1","type":"text","x":60,"y":300,"width":560,"height":60,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Smoky BBQ Wings","fontSize":40,"fontFamily":"Montserrat, sans-serif","fontWeight":700,"color":"#1C1917","align":"left","lineHeight":1.2,"uppercase":false},
  {"id":"grid_p1","type":"text","x":640,"y":300,"width":380,"height":60,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"$8.49","fontSize":40,"fontFamily":"Montserrat, sans-serif","fontWeight":700,"color":"#F97316","align":"right","lineHeight":1.2,"uppercase":false},
  {"id":"grid_d1","type":"text","x":60,"y":360,"width":960,"height":50,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Tossed in house BBQ glaze, served with blue cheese dip.","fontSize":26,"fontFamily":"Montserrat, sans-serif","fontWeight":400,"color":"#78716C","align":"left","lineHeight":1.3,"uppercase":false},
  {"id":"grid_m2","type":"text","x":60,"y":480,"width":560,"height":60,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Loaded Animal Fries","fontSize":40,"fontFamily":"Montserrat, sans-serif","fontWeight":700,"color":"#1C1917","align":"left","lineHeight":1.2,"uppercase":false},
  {"id":"grid_p2","type":"text","x":640,"y":480,"width":380,"height":60,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"$6.99","fontSize":40,"fontFamily":"Montserrat, sans-serif","fontWeight":700,"color":"#F97316","align":"right","lineHeight":1.2,"uppercase":false},
  {"id":"grid_d2","type":"text","x":60,"y":540,"width":960,"height":50,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Cheese sauce, crispy onions and jalapeno kick.","fontSize":26,"fontFamily":"Montserrat, sans-serif","fontWeight":400,"color":"#78716C","align":"left","lineHeight":1.3,"uppercase":false},
  {"id":"grid_m3","type":"text","x":60,"y":660,"width":560,"height":60,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Salted Caramel Shake","fontSize":40,"fontFamily":"Montserrat, sans-serif","fontWeight":700,"color":"#1C1917","align":"left","lineHeight":1.2,"uppercase":false},
  {"id":"grid_p3","type":"text","x":640,"y":660,"width":380,"height":60,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"$5.49","fontSize":40,"fontFamily":"Montserrat, sans-serif","fontWeight":700,"color":"#F97316","align":"right","lineHeight":1.2,"uppercase":false},
  {"id":"grid_d3","type":"text","x":60,"y":720,"width":960,"height":50,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"Real ice cream, whipped top and caramel drizzle.","fontSize":26,"fontFamily":"Montserrat, sans-serif","fontWeight":400,"color":"#78716C","align":"left","lineHeight":1.3,"uppercase":false},
  {"id":"grid_band","type":"shape","x":0,"y":1180,"width":1080,"height":170,"rotation":0,"opacity":1,"locked":false,"visible":true,"shape":"rect","fill":"#1C1917","radius":0},
  {"id":"grid_band_text","type":"text","x":60,"y":1230,"width":960,"height":70,"rotation":0,"opacity":1,"locked":false,"visible":true,"text":"MIDNIGHT CRAVINGS  -  OPEN TILL 3 AM","fontSize":32,"fontFamily":"Bebas Neue, sans-serif","fontWeight":700,"color":"#FAFAF9","align":"center","lineHeight":1.2,"uppercase":true}
]}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM templates WHERE name = 'Menu Highlights Grid');
