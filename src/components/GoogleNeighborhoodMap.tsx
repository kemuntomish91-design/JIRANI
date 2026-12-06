import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { MapPin } from 'lucide-react';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle: string;
  color: string;
  glyph: string;
}

interface GoogleNeighborhoodMapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  heightClass?: string;
  userPosition?: { lat: number; lng: number } | null;
  markers?: MapMarkerItem[];
  routePoints?: Array<{ lat: number; lng: number }>;
  movingMarker?: {
    lat: number;
    lng: number;
    glyph: string;
    ringColor: string;
    label: string;
  } | null;
  onSelectMarker?: (id: string) => void;
}

const MarkerPinWithWindow: React.FC<{
  item: MapMarkerItem;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
}> = ({ item, isOpen, onOpen, onClose }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: item.lat, lng: item.lng }}
        title={item.title}
        onClick={onOpen}
      >
        <Pin
          background={item.color}
          borderColor="#ffffff"
          glyphColor="#ffffff"
          glyphText={item.glyph}
        />
      </AdvancedMarker>
      {isOpen && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={240}>
          <div className="p-0.5 text-[#0B1E2D]">
            <p className="text-sm font-bold leading-snug">{item.title}</p>
            <p className="text-xs text-slate-600 mt-0.5">{item.subtitle}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface PolylineInstance {
  setMap: (map: unknown | null) => void;
}

interface GoogleMapsGlobal {
  maps?: {
    Polyline?: new (opts: {
      path: Array<{ lat: number; lng: number }>;
      geodesic: boolean;
      strokeColor: string;
      strokeOpacity: number;
      strokeWeight: number;
    }) => PolylineInstance;
  };
}

const RouteOverlay: React.FC<{ points?: Array<{ lat: number; lng: number }> }> = ({ points }) => {
  const map = useMap();
  const polylineRef = useRef<PolylineInstance | null>(null);

  const serializedKey = points ? points.map((p) => `${p.lat},${p.lng}`).join('|') : '';

  useEffect(() => {
    const g = (window as unknown as { google?: GoogleMapsGlobal }).google;
    const PolylineCtor = g?.maps?.Polyline;
    if (!map || !PolylineCtor) return;

    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    if (points && points.length >= 2) {
      polylineRef.current = new PolylineCtor({
        path: points,
        geodesic: true,
        strokeColor: '#16A34A',
        strokeOpacity: 0.9,
        strokeWeight: 4,
      });
      polylineRef.current.setMap(map);
    }

    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, [map, serializedKey]);

  return null;
};

export const GoogleNeighborhoodMap: React.FC<GoogleNeighborhoodMapProps> = ({
  center,
  zoom = 14,
  heightClass = 'h-80',
  userPosition,
  markers = [],
  routePoints,
  movingMarker,
  onSelectMarker,
}) => {
  const loadingStatus = useApiLoadingStatus();
  const [openMarkerId, setOpenMarkerId] = useState<string | null>(null);
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

  const handleCameraPan = useCallback(() => {
    setOpenMarkerId(null);
  }, []);

  if (!apiKey || loadingStatus === APILoadingStatus.FAILED || loadingStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div
        className={`relative w-full rounded-2xl border border-slate-200 bg-slate-100 flex flex-col items-center justify-center p-6 text-center gap-2 ${heightClass}`}
      >
        <MapPin className="w-7 h-7 text-slate-500" />
        <p className="text-sm font-semibold text-[#0B1E2D]">Google Maps View Unavailable</p>
        <p className="text-xs text-slate-600 max-w-sm">
          Verify your Google Maps API key configuration or network connection to render interactive neighborhood pins.
        </p>
      </div>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 ${heightClass}`}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={center}
        center={center}
        defaultZoom={zoom}
        gestureHandling="greedy"
        disableDefaultUI={false}
        onDragstart={handleCameraPan}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {userPosition && (
          <AdvancedMarker position={userPosition} title="Your Detected Location">
            <div className="w-5 h-5 rounded-full bg-blue-600 border-2 border-white shadow-md" />
          </AdvancedMarker>
        )}

        {markers.map((item) => (
          <MarkerPinWithWindow
            key={item.id}
            item={item}
            isOpen={openMarkerId === item.id}
            onOpen={() => {
              setOpenMarkerId(item.id);
              onSelectMarker?.(item.id);
            }}
            onClose={() => setOpenMarkerId(null)}
          />
        ))}

        {movingMarker && (
          <AdvancedMarker
            position={{ lat: movingMarker.lat, lng: movingMarker.lng }}
            title={movingMarker.label}
          >
            <div
              className="w-10 h-10 rounded-full bg-[#0B1E2D] text-white text-sm font-bold flex items-center justify-center shadow-lg"
              style={{ border: `3px solid ${movingMarker.ringColor}` }}
            >
              {movingMarker.glyph}
            </div>
          </AdvancedMarker>
        )}

        <RouteOverlay points={routePoints} />
      </GoogleMap>
    </div>
  );
};
