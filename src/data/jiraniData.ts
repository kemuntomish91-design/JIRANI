import { AfyaFacility, AjiraJob, ChatMessage, ElimuSchool, SokoItem } from '../types';

export const ASSETS = {
  sokoMboga: '/src/assets/images/jirani_soko_mboga_1796548129447.jpg',
  foodDelivery: '/src/assets/images/jirani_food_delivery_1796548130199.jpg',
  clinicAfya: '/src/assets/images/jirani_clinic_afya_1796548130659.jpg',
  eggsDuka: '/src/assets/images/jirani_eggs_duka_1796548130108.jpg',
  schoolElimu: '/src/assets/images/jirani_school_elimu_1796548130675.jpg',
} as const;

export const INITIAL_SOKO_ITEMS: SokoItem[] = [
  {
    id: 'soko-1',
    name: 'Fresh Mboga Bundle',
    price: 250,
    vendor: 'Mama Njeri Sokoni',
    cat: 'Mboga',
    type: 'Soko',
    lat: -1.2895,
    lng: 36.8172,
    rating: '4.9',
    desc: 'Sukuma wiki, tomatoes, avocados & red onions',
    img: ASSETS.sokoMboga,
  },
  {
    id: 'soko-2',
    name: 'Farm Eggs Tray (30)',
    price: 450,
    vendor: 'Kilimani Duka',
    cat: 'Duka',
    type: 'Soko',
    lat: -1.2948,
    lng: 36.7985,
    rating: '4.8',
    desc: 'Grade A brown farm eggs packed fresh',
    img: ASSETS.eggsDuka,
  },
  {
    id: 'soko-3',
    name: 'Maize Flour 2kg & Pantry Pack',
    price: 320,
    vendor: 'Jirani Supermarket',
    cat: 'Duka',
    type: 'Soko',
    lat: -1.2762,
    lng: 36.8114,
    rating: '4.7',
    desc: '2kg unga wa mahindi + cooking essentials',
    img: ASSETS.eggsDuka,
  },
  {
    id: 'soko-4',
    name: 'Hot Pilau & Kachumbari Bowl',
    price: 380,
    vendor: 'Swahili Kitchen Westlands',
    cat: 'Food',
    type: 'Soko',
    lat: -1.2647,
    lng: 36.8024,
    rating: '4.9',
    desc: 'Freshly cooked beef pilau delivered hot',
    img: ASSETS.foodDelivery,
  },
];

export const INITIAL_AFYA: AfyaFacility[] = [
  {
    id: 'afya-1',
    name: 'Westlands Community Dispensary',
    service: 'General Clinic · Pharmacy · Lab',
    fee: 'KES 500 consultation',
    type: 'Afya',
    lat: -1.2675,
    lng: 36.8091,
    rating: '4.8',
    desc: 'Walk-in clinic & 24h pharmacy',
    img: ASSETS.clinicAfya,
  },
  {
    id: 'afya-2',
    name: 'Kilimani Veterinary & Care',
    service: 'Pet & Livestock Veterinary',
    fee: 'KES 600 checkup',
    type: 'Afya',
    lat: -1.2912,
    lng: 36.7924,
    rating: '4.7',
    desc: 'Animal health & vaccinations',
  },
];

export const INITIAL_AJIRA: AjiraJob[] = [
  {
    id: 'ajira-1',
    title: 'Shop Assistant & Cashier',
    pay: 'KES 18,000 / mo',
    employer: 'Kilimani Duka',
    type: 'Ajira',
    lat: -1.2935,
    lng: 36.7962,
    desc: 'Full-time counter & M-PESA till management',
  },
  {
    id: 'ajira-2',
    title: 'Boda Delivery Partner',
    pay: 'KES 1,400 / day avg',
    employer: 'Jirani Express',
    type: 'Ajira',
    lat: -1.2814,
    lng: 36.8158,
    desc: 'Flexible neighborhood food & grocery drops',
  },
];

export const INITIAL_ELIMU: ElimuSchool[] = [
  {
    id: 'elimu-1',
    name: 'Westlands Primary Academy',
    fees: 'KES 6,500 / term',
    details: 'Day School · School Van Available · CBC Curriculum',
    type: 'Elimu',
    lat: -1.2692,
    lng: 36.8128,
    desc: 'Grades 1–8 · Transport across neighboring estates',
    img: ASSETS.schoolElimu,
  },
  {
    id: 'elimu-2',
    name: 'Nairobi Technical & Vocational Hub',
    fees: 'KES 9,500 / term',
    details: 'Certificate & Artisan Courses · Morning & Evening',
    type: 'Elimu',
    lat: -1.2864,
    lng: 36.8265,
    desc: 'Electrical, tailoring, ICT & hospitality',
  },
];

export const INITIAL_CHAT: ChatMessage[] = [
  {
    id: 'chat-1',
    sender: 'Neema (Westlands)',
    text: 'Karibu jirani! Fresh sukuma and ripe avocados just arrived at Mama Njeri stall.',
    isMe: false,
    time: '08:15 AM',
  },
  {
    id: 'chat-2',
    sender: 'Kevin (Delivery)',
    text: 'Deliveries across Kilimani and Westlands are running in under 15 minutes today.',
    isMe: false,
    time: '08:42 AM',
  },
];

export function calculateDistanceKm(
  lat1: number | null,
  lng1: number | null,
  lat2: number,
  lng2: number
): number | null {
  if (lat1 === null || lng1 === null) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function formatKES(amount: number): string {
  return `KES ${Number(amount).toLocaleString('en-KE')}`;
}

export function generateMpesaCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'SJ';
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function normalizeKenyanPhone(input: string): string {
  const clean = input.replace(/[\s\-()]/g, '');
  if (clean.startsWith('+254')) return clean.slice(1);
  if (clean.startsWith('254')) return clean;
  if (clean.startsWith('0')) return `254${clean.slice(1)}`;
  if (clean.startsWith('7') || clean.startsWith('1')) return `254${clean}`;
  return clean;
}
