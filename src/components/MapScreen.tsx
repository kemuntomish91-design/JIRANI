import React, { useMemo, useState } from 'react';
import { ArrowLeft, Crosshair, Search, ShoppingBag, HeartPulse, Briefcase, GraduationCap } from 'lucide-react';
import { calculateDistanceKm, formatKES } from '../data/jiraniData';
import { AfyaFacility, AjiraJob, ElimuSchool, PlaceCategory, ScreenId, SokoItem, UserLocation } from '../types';
import { GoogleNeighborhoodMap, MapMarkerItem } from './GoogleNeighborhoodMap';
import { ResilientImage } from './ResilientImage';

interface MapScreenProps {
  location: UserLocation | null;
  detectingLocation: boolean;
  onDetectLocation: () => void;
  sokoItems: SokoItem[];
  afyaList: AfyaFacility[];
  ajiraList: AjiraJob[];
  elimuList: ElimuSchool[];
  onNavigate: (screen: ScreenId) => void;
}

export const MapScreen: React.FC<MapScreenProps> = ({
  location,
  detectingLocation,
  onDetectLocation,
  sokoItems,
  afyaList,
  ajiraList,
  elimuList,
  onNavigate,
}) => {
  const [filter, setFilter] = useState<'all' | PlaceCategory>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const combinedPlaces = useMemo(() => {
    const items: {
      id: string;
      name: string;
      type: PlaceCategory;
      desc: string;
      lat: number;
      lng: number;
      img?: string;
      screen: ScreenId;
    }[] = [
      ...sokoItems.map((s) => ({
        id: s.id,
        name: s.name,
        type: 'Soko' as const,
        desc: `${s.vendor} · ${formatKES(s.price)}`,
        lat: s.lat,
        lng: s.lng,
        img: s.img,
        screen: 'soko' as ScreenId,
      })),
      ...afyaList.map((a) => ({
        id: a.id,
        name: a.name,
        type: 'Afya' as const,
        desc: `${a.service} · ${a.fee}`,
        lat: a.lat,
        lng: a.lng,
        img: a.img,
        screen: 'afya' as ScreenId,
      })),
      ...ajiraList.map((j) => ({
        id: j.id,
        name: j.title,
        type: 'Ajira' as const,
        desc: `${j.employer} · ${j.pay}`,
        lat: j.lat,
        lng: j.lng,
        screen: 'ajira' as ScreenId,
      })),
      ...elimuList.map((e) => ({
        id: e.id,
        name: e.name,
        type: 'Elimu' as const,
        desc: e.fees,
        lat: e.lat,
        lng: e.lng,
        img: e.img,
        screen: 'elimu' as ScreenId,
      })),
    ];

    const q = query.trim().toLowerCase();
    return items
      .filter((p) => (filter === 'all' || p.type === filter) && (!q || p.name.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)))
      .map((p) => ({
        ...p,
        dist: calculateDistanceKm(location?.lat ?? null, location?.lng ?? null, p.lat, p.lng),
      }))
      .sort((a, b) => (a.dist ?? 999) - (b.dist ?? 999));
  }, [sokoItems, afyaList, ajiraList, elimuList, filter, query, location]);

  const mapMarkers: MapMarkerItem[] = useMemo(
    () =>
      combinedPlaces.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        title: p.name,
        subtitle: p.desc,
        color:
          p.type === 'Soko'
            ? '#16A34A'
            : p.type === 'Afya'
              ? '#0284C7'
              : p.type === 'Ajira'
                ? '#0B1E2D'
                : '#D97706',
        glyph: p.type[0],
      })),
    [combinedPlaces]
  );

  const center = useMemo(
    () => ({
      lat: location?.lat ?? -1.2921,
      lng: location?.lng ?? 36.8219,
    }),
    [location?.lat, location?.lng]
  );

  const userPosition = useMemo(
    () =>
      location?.lat !== null && location?.lat !== undefined && location?.lng !== null && location?.lng !== undefined
        ? { lat: location.lat, lng: location.lng }
        : null,
    [location?.lat, location?.lng]
  );

  const iconForCategory = (cat: PlaceCategory) => {
    if (cat === 'Soko') return ShoppingBag;
    if (cat === 'Afya') return HeartPulse;
    if (cat === 'Ajira') return Briefcase;
    return GraduationCap;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('home')}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-[#0B1E2D]">Google Neighborhood Map</h1>
            <p className="text-sm text-slate-500">
              {location ? location.name : 'Detect your location with Google Maps'}
            </p>
          </div>
        </div>
        <button
          onClick={onDetectLocation}
          disabled={detectingLocation}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1E2D] hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <Crosshair className="w-4 h-4" />
          <span>{detectingLocation ? 'Detecting...' : 'Detect My Location'}</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search shops, clinics, jobs, schools..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit overflow-x-auto">
          {(['all', 'Soko', 'Afya', 'Ajira', 'Elimu'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filter === cat ? 'bg-white text-[#0B1E2D] shadow-sm' : 'text-slate-600 hover:text-[#0B1E2D]'
              }`}
            >
              {cat === 'all' ? 'All' : cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <GoogleNeighborhoodMap
            center={center}
            zoom={14}
            heightClass="h-80 lg:h-[480px]"
            userPosition={userPosition}
            markers={mapMarkers}
            onSelectMarker={(id) => setSelectedId(id)}
          />
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
          {combinedPlaces.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No places match your filter.
            </div>
          ) : (
            combinedPlaces.map((p) => (
              <button
                key={p.id}
                onClick={() => onNavigate(p.screen)}
                className={`w-full p-4 flex items-center gap-3.5 text-left hover:bg-slate-50 transition-colors cursor-pointer ${
                  selectedId === p.id ? 'bg-emerald-50/70' : ''
                }`}
              >
                <ResilientImage
                  src={p.img}
                  alt={p.name}
                  className="w-14 h-14 rounded-xl object-cover shrink-0"
                  fallbackIcon={iconForCategory(p.type)}
                  fallbackLabel={p.type}
                  tone={p.type === 'Soko' ? 'green' : p.type === 'Afya' ? 'blue' : 'slate'}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#0B1E2D] truncate">{p.name}</p>
                    <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                      {p.dist !== null ? `${p.dist} km` : 'Nearby'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {p.type} · {p.desc}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
