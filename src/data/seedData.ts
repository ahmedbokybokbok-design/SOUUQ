import { Pharmacy, Product, User, Order, Warehouse } from '../types';
import { hashSecret, generateStrongTempPassword } from '../utils/crypto';

export const INITIAL_PHARMACIES: Pharmacy[] = [];

export const INITIAL_WAREHOUSES: Warehouse[] = [
  {
    id: 'wh-ibn-sina',
    name: 'شركة ابن سينا فارما',
    phone: '01016400000',
    managerName: 'إدارة مخازن ابن سينا فارما',
    address: 'المنطقة الصناعية، العبور، محافظة القليوبية / القاهرة الكبرى',
    governorate: 'القاهرة',
    area: 'العبور والقاهرة الكبرى',
    status: 'active',
    integrationType: 'orgasoft',
    deliveryCoverage: 'القاهرة، الجيزة، القليوبية',
    minOrderValue: 500,
    rating: 4.9,
    createdAt: '2026-09-01T00:00:00.000Z'
  },
  {
    id: 'wh-united-pharm',
    name: 'الشركة المتحدة للصيادلة (UCP)',
    phone: '01019888000',
    managerName: 'إدارة مبيعات الشركة المتحدة UCP',
    address: 'شارع التحرير، الدقي، الجيزة',
    governorate: 'الجيزة',
    area: 'الدقي والمهندسين',
    status: 'active',
    integrationType: 'orgasoft',
    deliveryCoverage: 'الجيزة والقاهرة الكبرى',
    minOrderValue: 400,
    rating: 4.8,
    createdAt: '2026-09-01T00:00:00.000Z'
  },
  {
    id: 'wh-pharma-overseas',
    name: 'شركة فارما أوفرسيز',
    phone: '01016555000',
    managerName: 'مسؤول توزيع فارما أوفرسيز',
    address: 'المنطقة الأولى، مدينة نصر، القاهرة',
    governorate: 'القاهرة',
    area: 'مدينة نصر ومصر الجديدة',
    status: 'active',
    integrationType: 'orgasoft',
    deliveryCoverage: 'محافظات القاهرة الكبرى',
    minOrderValue: 500,
    rating: 4.8,
    createdAt: '2026-09-01T00:00:00.000Z'
  },
  {
    id: 'wh-el-nile',
    name: 'مخزن النيل للأدوية والمستلزمات',
    phone: '01011223344',
    managerName: 'إدارة مخزن النيل للأدوية',
    address: 'كورنيش النيل، المعادي، القاهرة',
    governorate: 'القاهرة',
    area: 'المعادي وحلوان',
    status: 'active',
    integrationType: 'orgasoft',
    deliveryCoverage: 'المعادي، حلوان، البساتين، الجيزة الجنوبية',
    minOrderValue: 300,
    rating: 4.7,
    createdAt: '2026-09-01T00:00:00.000Z'
  }
];

export const INITIAL_USERS: User[] = [
  {
    userId: 'user-admin',
    name: 'د. أحمد (مدير المنصة)',
    email: 'ahmedbokybokbok@gmail.com',
    phone: '01000000000',
    password: '$sha256$B6BEQhXYzxM5FjfA$833ce0b05344a00ac0eab517910c7ef1d67e7b902ea48f0160281040aa94530b',
    role: 'admin',
    pharmacyId: 'platform-admin',
    governorate: 'القاهرة',
    area: 'الإدارة العامة',
    address: 'المقر الإداري لمنصة سوق الأدوية',
    latitude: 30.0074,
    longitude: 31.4340,
    status: 'active',
    createdAt: '2026-09-08T00:00:00.000Z'
  },
  {
    userId: 'user-ibn-sina',
    name: 'إدارة مخازن ابن سينا فارما',
    email: 'ibnsina@pharmacy-erp.local',
    phone: '01016400000',
    password: hashSecret(generateStrongTempPassword(16)),
    role: 'warehouse',
    warehouseId: 'wh-ibn-sina',
    governorate: 'القاهرة',
    area: 'العبور',
    address: 'المركز اللوجستي الرئيسي - الربط الرقمي المباشر',
    latitude: 30.2201,
    longitude: 31.4880,
    status: 'active',
    createdAt: '2026-09-01T00:00:00.000Z'
  },
  {
    userId: 'user-united-pharm',
    name: 'إدارة مبيعات الشركة المتحدة UCP',
    email: 'united@pharmacy-erp.local',
    phone: '01019888000',
    password: hashSecret(generateStrongTempPassword(16)),
    role: 'warehouse',
    warehouseId: 'wh-united-pharm',
    governorate: 'الجيزة',
    area: 'الدقي',
    address: 'فرع الدقي والجيزة - الربط الرقمي المباشر',
    latitude: 30.0381,
    longitude: 31.2120,
    status: 'active',
    createdAt: '2026-09-01T00:00:00.000Z'
  },
  {
    userId: 'user-pharma-overseas',
    name: 'مسؤول توزيع فارما أوفرسيز',
    email: 'overseas@pharmacy-erp.local',
    phone: '01016555000',
    password: hashSecret(generateStrongTempPassword(16)),
    role: 'warehouse',
    warehouseId: 'wh-pharma-overseas',
    governorate: 'القاهرة',
    area: 'مدينة نصر',
    address: 'المستودع الرئيسي مدينة نصر - الربط الرقمي المباشر',
    latitude: 30.0570,
    longitude: 31.3412,
    status: 'active',
    createdAt: '2026-09-01T00:00:00.000Z'
  },
  {
    userId: 'user-el-nile',
    name: 'إدارة مخزن النيل للأدوية',
    email: 'elnile@pharmacy-erp.local',
    phone: '01011223344',
    password: hashSecret(generateStrongTempPassword(16)),
    role: 'warehouse',
    warehouseId: 'wh-el-nile',
    governorate: 'القاهرة',
    area: 'المعادي',
    address: 'كورنيش النيل، المعادي، القاهرة',
    latitude: 29.9602,
    longitude: 31.2568,
    status: 'active',
    createdAt: '2026-09-01T00:00:00.000Z'
  }
];

export const INITIAL_PRODUCTS: Product[] = [];

export const INITIAL_ORDERS: Order[] = [];
