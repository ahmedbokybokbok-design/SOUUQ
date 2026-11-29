import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  MapPin, 
  Crosshair, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  ExternalLink, 
  Check, 
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { EGYPT_POPULAR_PRESETS, RegionPreset } from '../utils/distance';

interface MapLocationPickerProps {
  latitude?: number;
  longitude?: number;
  initialGovernorate?: string;
  initialArea?: string;
  pharmacyName?: string;
  onChange: (coords: { lat: number; lng: number }) => void;
  height?: string;
}

export const MapLocationPicker: React.FC<MapLocationPickerProps> = ({
  latitude,
  longitude,
  initialGovernorate = 'القاهرة',
  initialArea = 'مدينة نصر',
  pharmacyName,
  onChange,
  height = '280px'
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  // Default coordinate: Nasr City, Cairo or provided coords
  const defaultLat = latitude || 30.0588;
  const defaultLng = longitude || 31.3361;

  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number }>({
    lat: defaultLat,
    lng: defaultLng
  });
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Initialize or update Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Custom pulse marker SVG
    const customIcon = L.divIcon({
      className: 'bg-transparent border-0',
      html: `
        <div style="transform: translate(-50%, -100%);" class="relative group cursor-pointer">
          <div class="w-10 h-10 rounded-2xl bg-red-600 border-2 border-white shadow-xl flex items-center justify-center text-white transition-transform hover:scale-110">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
          </div>
          <div class="w-3 h-1.5 bg-slate-900/30 rounded-full mx-auto mt-1 blur-xs"></div>
        </div>
      `,
      iconSize: [40, 48],
      iconAnchor: [0, 0]
    });

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [defaultLat, defaultLng],
        zoom: 14,
        zoomControl: false,
        attributionControl: false
      });

      // Add OpenStreetMap tile layer
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(map);

      // Create draggable marker
      const marker = L.marker([defaultLat, defaultLng], {
        icon: customIcon,
        draggable: true
      }).addTo(map);

      // Update coords on marker drag
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        const rounded = {
          lat: Math.round(pos.lat * 100000) / 100000,
          lng: Math.round(pos.lng * 100000) / 100000
        };
        setCurrentCoords(rounded);
        onChange(rounded);
      });

      // Click anywhere on map to reposition marker
      map.on('click', (e: L.LeafletMouseEvent) => {
        const rounded = {
          lat: Math.round(e.latlng.lat * 100000) / 100000,
          lng: Math.round(e.latlng.lng * 100000) / 100000
        };
        marker.setLatLng(e.latlng);
        setCurrentCoords(rounded);
        onChange(rounded);
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;
    } else {
      // Map exists, ensure position is synced if props changed
      if (latitude && longitude) {
        mapInstanceRef.current.setView([latitude, longitude], mapInstanceRef.current.getZoom());
        markerRef.current?.setLatLng([latitude, longitude]);
      }
    }

    return () => {
      // Cleanup on unmount
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  // Sync coords if external prop updates
  useEffect(() => {
    if (latitude && longitude && mapInstanceRef.current && markerRef.current) {
      const current = markerRef.current.getLatLng();
      if (Math.abs(current.lat - latitude) > 0.0001 || Math.abs(current.lng - longitude) > 0.0001) {
        markerRef.current.setLatLng([latitude, longitude]);
        mapInstanceRef.current.setView([latitude, longitude]);
        setCurrentCoords({ lat: latitude, lng: longitude });
      }
    }
  }, [latitude, longitude]);

  // Handle GPS Current Location
  const handleGetLiveLocation = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('خاصية تحديد الموقع غير مدعومة في هذا المتصفح');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setIsLocating(false);
        const lat = Math.round(pos.coords.latitude * 100000) / 100000;
        const lng = Math.round(pos.coords.longitude * 100000) / 100000;
        
        setCurrentCoords({ lat, lng });
        onChange({ lat, lng });

        if (mapInstanceRef.current && markerRef.current) {
          mapInstanceRef.current.setView([lat, lng], 16);
          markerRef.current.setLatLng([lat, lng]);
        }
      },
      err => {
        setIsLocating(false);
        if (err.code === 1) {
          setGeoError('تم رفض إذن الوصول للموقع، يمكنك النقر مباشرة على الخريطة');
        } else {
          setGeoError('تعذر الحصول على الموقع الدقيق، يرجى اختياره يدوياً من الخريطة');
        }
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Jump to preset region
  const handleSelectPreset = (preset: RegionPreset) => {
    const lat = preset.lat;
    const lng = preset.lng;
    setCurrentCoords({ lat, lng });
    onChange({ lat, lng });

    if (mapInstanceRef.current && markerRef.current) {
      mapInstanceRef.current.setView([lat, lng], 15);
      markerRef.current.setLatLng([lat, lng]);
    }
  };

  const handleZoomIn = () => mapInstanceRef.current?.zoomIn();
  const handleZoomOut = () => mapInstanceRef.current?.zoomOut();

  return (
    <div className="space-y-2.5">
      {/* Map Control bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-slate-800">
          <MapPin className="w-4 h-4 text-red-600" />
          <span>تحديد موقع الصيدلية على الخريطة:</span>
        </div>

        {/* GPS Location Button */}
        <button
          type="button"
          onClick={handleGetLiveLocation}
          disabled={isLocating}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 font-bold transition-all disabled:opacity-50 cursor-pointer"
        >
          <Crosshair className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin text-red-600' : ''}`} />
          <span>{isLocating ? 'جاري تحديد موقعك...' : 'تحديد موقعي الحالي بالـ GPS'}</span>
        </button>
      </div>

      {geoError && (
        <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>{geoError}</span>
        </div>
      )}

      {/* Quick Regional Presets for Egypt */}
      <div className="space-y-1">
        <span className="text-[10.5px] text-slate-400 font-medium block">
          اختيار سريع لمنطقتك:
        </span>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 no-scrollbar text-[11px]">
          {EGYPT_POPULAR_PRESETS.slice(0, 8).map(preset => {
            const isMatch = Math.abs(currentCoords.lat - preset.lat) < 0.02 && Math.abs(currentCoords.lng - preset.lng) < 0.02;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`shrink-0 px-2.5 py-1 rounded-lg border transition-all ${
                  isMatch 
                    ? 'bg-red-600 text-white border-red-600 font-bold shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {preset.area}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Map Container */}
      <div className="relative rounded-2xl overflow-hidden border-2 border-red-600/30 shadow-xs group">
        <div 
          ref={mapContainerRef} 
          style={{ height }} 
          className="w-full z-0 cursor-crosshair"
        />

        {/* Floating Zoom & Controls */}
        <div className="absolute top-3 left-3 z-10 flex flex-col gap-1 shadow-sm">
          <button
            type="button"
            onClick={handleZoomIn}
            className="w-7 h-7 bg-white rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center shadow-xs"
            title="تكبير"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            className="w-7 h-7 bg-white rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center shadow-xs"
            title="تصغير"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Instructions banner on map */}
        <div className="absolute bottom-2 inset-x-2 z-10 bg-slate-900/80 backdrop-blur-xs text-white px-3 py-1.5 rounded-xl text-[10.5px] flex items-center justify-between pointer-events-none">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>انقر في أي مكان على الخريطة أو اسحب العلامة لتحديد موقع الصيدلية</span>
          </span>
          <span className="font-mono text-red-300 ltr dir-ltr text-[10px]">
            {currentCoords.lat.toFixed(4)}, {currentCoords.lng.toFixed(4)}
          </span>
        </div>
      </div>

      {/* External Map Verification */}
      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5 px-1">
        <span>الإحداثيات المسجلة: <strong className="font-mono text-slate-700">{currentCoords.lat.toFixed(4)}, {currentCoords.lng.toFixed(4)}</strong></span>
        <a
          href={`https://www.google.com/maps?q=${currentCoords.lat},${currentCoords.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-red-700 hover:underline font-bold"
        >
          <span>معاينة في Google Maps</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
};
