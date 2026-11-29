/**
 * Distance and Geography utilities for Souq Al-Dawa platform.
 * Provides Haversine distance calculations and Egyptian regional presets.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Calculates great-circle distance between two points in kilometers
 */
export function calculateDistanceKm(
  lat1?: number | null,
  lon1?: number | null,
  lat2?: number | null,
  lon2?: number | null
): number | null {
  if (
    lat1 === undefined || lat1 === null ||
    lon1 === undefined || lon1 === null ||
    lat2 === undefined || lat2 === null ||
    lon2 === undefined || lon2 === null
  ) {
    return null;
  }

  // Haversine formula
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return Math.round(distance * 10) / 10; // 1 decimal place
}

/**
 * Formats distance in Arabic for UI display
 */
export function formatDistanceKm(distanceKm?: number | null): string {
  if (distanceKm === undefined || distanceKm === null || isNaN(distanceKm)) {
    return 'غير محددة';
  }

  if (distanceKm < 1) {
    const meters = Math.round(distanceKm * 1000);
    return `${meters} متر تقريباً`;
  }

  if (distanceKm < 10) {
    return `${distanceKm.toFixed(1)} كم`;
  }

  return `${Math.round(distanceKm)} كم`;
}

export type DistanceCategory = 'nearby' | 'medium' | 'far' | 'intercity';

export interface DistanceAssessment {
  category: DistanceCategory;
  label: string;
  title: string;
  badgeClass: string;
  badgeColor: 'emerald' | 'amber' | 'rose' | 'slate';
  shippingNote: string;
  description: string;
  isHighCost: boolean;
}

export function assessDistance(distanceKm?: number | null, isSameAreaText?: boolean): DistanceAssessment {
  if (distanceKm === undefined || distanceKm === null) {
    if (isSameAreaText) {
      return {
        category: 'nearby',
        label: 'نفس المنطقة (قريب جداً)',
        title: 'نفس المنطقة (قريب جداً)',
        badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        badgeColor: 'emerald',
        shippingNote: 'توصيل محلي سريع ومنخفض التكلفة',
        description: 'توصيل محلي سريع ومنخفض التكلفة',
        isHighCost: false
      };
    }
    return {
      category: 'medium',
      label: 'مسافة غير محددة',
      title: 'مسافة غير محددة',
      badgeClass: 'bg-slate-50 text-slate-700 border-slate-200',
      badgeColor: 'slate',
      shippingNote: 'يتم تحديد تكلفة الشحن بواسطة المدير',
      description: 'يتم تحديد تكلفة الشحن بواسطة المدير',
      isHighCost: false
    };
  }

  if (distanceKm <= 3.5) {
    return {
      category: 'nearby',
      label: `نطاق قريب جداً (${formatDistanceKm(distanceKm)})`,
      title: `نطاق قريب جداً (${formatDistanceKm(distanceKm)})`,
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      badgeColor: 'emerald',
      shippingNote: 'توصيل محلي فوري واقتصادي جداً',
      description: 'توصيل محلي فوري واقتصادي جداً',
      isHighCost: false
    };
  }

  if (distanceKm <= 12) {
    return {
      category: 'medium',
      label: `نطاق متوسط (${formatDistanceKm(distanceKm)})`,
      title: `نطاق متوسط (${formatDistanceKm(distanceKm)})`,
      badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
      badgeColor: 'emerald',
      shippingNote: 'توصيل قياسي داخل المدينة',
      description: 'توصيل قياسي داخل المدينة',
      isHighCost: false
    };
  }

  if (distanceKm <= 35) {
    return {
      category: 'far',
      label: `مسافة بعيدة (${formatDistanceKm(distanceKm)})`,
      title: `مسافة بعيدة (${formatDistanceKm(distanceKm)})`,
      badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
      badgeColor: 'amber',
      shippingNote: 'تكلفة شحن إضافية لبُعد المسافة، يعتمدها المدير',
      description: 'تكلفة شحن إضافية لبُعد المسافة، يعتمدها المدير',
      isHighCost: true
    };
  }

  return {
    category: 'intercity',
    label: `بين المحافظات (${formatDistanceKm(distanceKm)})`,
    title: `بين المحافظات (${formatDistanceKm(distanceKm)})`,
    badgeClass: 'bg-rose-50 text-rose-900 border-rose-300',
    badgeColor: 'rose',
    shippingNote: 'مسافة طويلة جداً تتطلب شحن محافظات برسوم مرتفعة',
    description: 'مسافة طويلة جداً تتطلب شحن محافظات برسوم مرتفعة',
    isHighCost: true
  };
}

export interface RegionPreset {
  governorate: string;
  area: string;
  name: string;
  lat: number;
  lng: number;
}

export const EGYPT_POPULAR_PRESETS: RegionPreset[] = [
  { governorate: 'القاهرة', area: 'مدينة نصر', name: 'مدينة نصر - القاهرة', lat: 30.0588, lng: 31.3361 },
  { governorate: 'القاهرة', area: 'مصر الجديدة', name: 'مصر الجديدة - القاهرة', lat: 30.0906, lng: 31.3284 },
  { governorate: 'القاهرة', area: 'المعادي', name: 'المعادي - القاهرة', lat: 29.9592, lng: 31.2618 },
  { governorate: 'القاهرة', area: 'التجمع الخامس', name: 'التجمع الخامس والقاهرة الجديدة', lat: 30.0074, lng: 31.4340 },
  { governorate: 'القاهرة', area: 'شبرا', name: 'شبرا - القاهرة', lat: 30.0768, lng: 31.2462 },
  { governorate: 'الجيزة', area: 'الدقي', name: 'الدقي - الجيزة', lat: 30.0384, lng: 31.2012 },
  { governorate: 'الجيزة', area: 'المهندسين', name: 'المهندسين - الجيزة', lat: 30.0519, lng: 31.2017 },
  { governorate: 'الجيزة', area: '6 أكتوبر', name: 'مدينة 6 أكتوبر والشيخ زايد', lat: 29.9723, lng: 30.9419 },
  { governorate: 'الجيزة', area: 'فيصل والهرم', name: 'فيصل والهرم - الجيزة', lat: 30.0074, lng: 31.1856 },
  { governorate: 'الإسكندرية', area: 'سموحة', name: 'سموحة - الإسكندرية', lat: 31.2156, lng: 29.9553 },
  { governorate: 'الإسكندرية', area: 'محطة الرمل', name: 'محطة الرمل - الإسكندرية', lat: 31.2001, lng: 29.9056 },
  { governorate: 'القليوبية', area: 'شبرا الخيمة', name: 'شبرا الخيمة - القليوبية', lat: 30.1286, lng: 31.2422 },
  { governorate: 'الغربية', area: 'طنطا', name: 'طنطا - الغربية', lat: 30.7865, lng: 31.0004 },
  { governorate: 'الدقهلية', area: 'المنصورة', name: 'المنصورة - الدقهلية', lat: 31.0409, lng: 31.3785 },
  { governorate: 'الشرقية', area: 'الزقازيق', name: 'الزقازيق - الشرقية', lat: 30.5877, lng: 31.5020 },
  { governorate: 'أسيوط', area: 'أسيوط', name: 'مدينة أسيوط', lat: 27.1783, lng: 31.1859 }
];
