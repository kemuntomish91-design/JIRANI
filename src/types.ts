export type ScreenId =
  | 'home'
  | 'soko'
  | 'cart'
  | 'track'
  | 'map'
  | 'mpesa'
  | 'usalama'
  | 'afya'
  | 'ajira'
  | 'elimu'
  | 'tujuane'
  | 'signup'
  | 'admin';

export type PlaceCategory = 'Soko' | 'Afya' | 'Ajira' | 'Elimu';

export interface UserLocation {
  lat: number | null;
  lng: number | null;
  name: string;
  county?: string;
  subcounty?: string;
  source: 'google-gps' | 'google-geolocation';
  placeId?: string | null;
}

export interface SokoItem {
  id: string;
  name: string;
  price: number;
  vendor: string;
  cat: 'Mboga' | 'Duka' | 'Food';
  type: 'Soko';
  lat: number;
  lng: number;
  rating: string;
  desc: string;
  img?: string;
}

export interface CartItem {
  item: SokoItem;
  qty: number;
}

export interface AfyaFacility {
  id: string;
  name: string;
  service: string;
  fee: string;
  type: 'Afya';
  lat: number;
  lng: number;
  rating: string;
  desc: string;
  img?: string;
}

export interface AjiraJob {
  id: string;
  title: string;
  pay: string;
  employer: string;
  type: 'Ajira';
  lat: number;
  lng: number;
  desc: string;
  applied?: boolean;
}

export interface ElimuSchool {
  id: string;
  name: string;
  fees: string;
  details: string;
  type: 'Elimu';
  lat: number;
  lng: number;
  desc: string;
  img?: string;
}

export interface MpesaTransaction {
  id: string;
  items: string;
  amount: number;
  phone: string;
  accountReference?: string;
  transactionType?: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';
  status: 'Pending' | 'Paid' | 'Failed';
  mode?: 'daraja' | 'sandbox-local';
  checkoutRequestId?: string;
  mpesaCode?: string;
  resultDesc?: string;
  createdAt: string;
}

export type OrderStatus = 'placed' | 'preparing' | 'picked' | 'onway' | 'delivered';

export interface ActiveOrder {
  id: string;
  items: string;
  total: number;
  shopLat: number;
  shopLng: number;
  shopName: string;
  status: OrderStatus;
  progress: number;
  riderLat: number;
  riderLng: number;
}

export interface OrderRecord {
  id: string;
  items: string;
  total: number;
  status: string;
  createdAt: string;
}

export interface BusinessProfile {
  name: string;
  phone: string;
}

export interface UserProfile {
  id: string;
  name: string;
  identifier: string;
  county: string;
  subcounty: string;
  type: 'user' | 'business';
  twoFactorEnabled: boolean;
  verified: boolean;
  securityQuestion: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  isMe: boolean;
  time: string;
}

export interface SosAlert {
  id: string;
  category: string;
  location: string;
  message: string;
  time: string;
}
