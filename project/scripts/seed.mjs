import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI is required');

await mongoose.connect(uri);

const profileSchema = new mongoose.Schema({}, { strict: false, timestamps: true });
const brandingSchema = new mongoose.Schema({}, { strict: false, timestamps: true });
const templateSchema = new mongoose.Schema({}, { strict: false, timestamps: true });

const Profile = mongoose.models.Profile || mongoose.model('Profile', profileSchema);
const Branding = mongoose.models.Branding || mongoose.model('Branding', brandingSchema);
const Template = mongoose.models.Template || mongoose.model('Template', templateSchema);

const adminPhone = process.env.SEED_ADMIN_PHONE || '+91 90000 00001';
const adminPass = process.env.SEED_ADMIN_PASSWORD || 'MidnightAdmin#2026';

const existingAdmin = await Profile.findOne({ phone: adminPhone });
if (!existingAdmin) {
  await Profile.create({
    phone: adminPhone,
    name: 'Midnight Cravings Admin',
    passwordHash: await bcrypt.hash(adminPass, 12),
    role: 'admin',
    active: true,
    isGuest: false,
  });
  console.log(`Seeded default admin account (${adminPhone}).`);
}

const existingBranding = await Branding.findOne();
if (!existingBranding) {
  await Branding.create({
    restaurantName: 'Midnight Cravings',
    tagline: 'Delicious Food In your Town... · Halal Certified',
    phone: '+91 7550033109 / 7550033209',
    email: 'orders@midnightcravings.local',
    address: 'KKD Nagar, Chennai, 6th Block',
    socialMedia: {
      instagram: '@mid_night_cravings___',
      facebook: 'midnightcravingskitchen',
      website: 'https://midnightcravings.local',
    },
    colors: { primary: '#FACC15', secondary: '#09090B' },
    footer: 'Evening : 6.00 PM - Morning : 3.00 AM · Free Delivery Within 3KM · Swiggy & Zomato',
  });
}

const templateCount = await Template.countDocuments();
if (templateCount === 0) {
  await Template.insertMany([
    {
      name: "Midnight Chef's Special",
      category: "Today's Special",
      width: 1080,
      height: 1350,
      layout: {
        backgroundColor: '#09090B',
        elements: [
          { id: 'bg', type: 'shape', shape: 'rect', x: 0, y: 0, width: 1080, height: 1350, fill: '#09090B', rotation: 0, opacity: 1, locked: true, visible: true },
          { id: 'brand', type: 'text', roleTag: 'brand_name', x: 72, y: 56, width: 600, height: 48, text: 'MIDNIGHT CRAVINGS', fontSize: 32, fontFamily: 'Montserrat, sans-serif', fontWeight: 800, color: '#FACC15', align: 'left', uppercase: true, rotation: 0, opacity: 1, locked: false, visible: true },
          { id: 'head', type: 'text', roleTag: 'heading', x: 72, y: 140, width: 936, height: 120, text: 'SMOKEHOUSE MIDNIGHT SPECIAL', fontSize: 78, fontFamily: 'Bebas Neue, sans-serif', fontWeight: 700, color: '#FFFFFF', align: 'left', uppercase: true, rotation: 0, opacity: 1, locked: false, visible: true },
          { id: 'frame', type: 'shape', shape: 'rect', roleTag: 'food_image', x: 72, y: 320, width: 936, height: 580, fill: '#18181B', radius: 28, stroke: '#FACC15', strokeWidth: 3, rotation: 0, opacity: 1, locked: false, visible: true },
          { id: 'dish', type: 'text', roleTag: 'dish_name', x: 72, y: 940, width: 650, height: 70, text: 'Double Smash Loaded Platter', fontSize: 46, fontFamily: 'Montserrat, sans-serif', fontWeight: 800, color: '#FFFFFF', align: 'left', rotation: 0, opacity: 1, locked: false, visible: true },
          { id: 'price', type: 'text', roleTag: 'price', x: 780, y: 940, width: 228, height: 70, text: '₹299', fontSize: 56, fontFamily: 'Montserrat, sans-serif', fontWeight: 900, color: '#FACC15', align: 'right', rotation: 0, opacity: 1, locked: false, visible: true },
        ],
      },
      previewUrl: '',
    },
    {
      name: 'Burger Drop Promo',
      category: 'Burgers',
      width: 1080,
      height: 1350,
      layout: {
        backgroundColor: '#111113',
        elements: [
          { id: 'bg', type: 'shape', shape: 'rect', x: 0, y: 0, width: 1080, height: 1350, fill: '#111113', rotation: 0, opacity: 1, locked: true, visible: true },
          { id: 'head', type: 'text', roleTag: 'heading', x: 72, y: 100, width: 936, height: 120, text: 'DOUBLE CRUNCH BURGER DEAL', fontSize: 76, fontFamily: 'Bebas Neue, sans-serif', fontWeight: 700, color: '#FACC15', align: 'center', uppercase: true, rotation: 0, opacity: 1, locked: false, visible: true },
          { id: 'price', type: 'text', roleTag: 'price', x: 340, y: 1020, width: 400, height: 80, text: 'ONLY ₹199', fontSize: 60, fontFamily: 'Montserrat, sans-serif', fontWeight: 900, color: '#FFFFFF', align: 'center', rotation: 0, opacity: 1, locked: false, visible: true },
        ],
      },
      previewUrl: '',
    },
  ]);
}

console.log('MongoDB seed completed.');
await mongoose.disconnect();
