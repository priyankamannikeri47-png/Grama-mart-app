import React, { useEffect } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  useMap,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { MapPin } from 'lucide-react';
import type { DbShop } from '../types/marketplace';

interface ShopLocationPickerProps {
  lat: number;
  lng: number;
  shopName?: string;
  onSelectLocation?: (coords: { lat: number; lng: number }) => void;
  heightClass?: string;
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

function MapRecenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng });
  }, [map, lat, lng]);
  return null;
}

export function ShopLocationPicker({
  lat,
  lng,
  shopName = 'Shop Location',
  onSelectLocation,
  heightClass = 'h-[280px]',
}: ShopLocationPickerProps) {
  const safeLat = Number.isFinite(lat) ? lat : 16.1685;
  const safeLng = Number.isFinite(lng) ? lng : 74.8236;

  if (!MAPS_API_KEY) {
    return (
      <div className={`${heightClass} w-full rounded-xl border border-[#E8E8E8] bg-[#F7F7F7] flex flex-col items-center justify-center p-4 text-center`}>
        <MapPin className="w-7 h-7 text-[#0C831F] mb-2" />
        <p className="text-[13px] font-semibold text-[#1F1F1F]">Google Maps key not configured</p>
        <p className="text-[11.5px] text-[#666666] mt-1 tabular-nums">
          Pinned coordinates: {safeLat.toFixed(5)}, {safeLng.toFixed(5)}
        </p>
      </div>
    );
  }

  const handleClick = (event: MapMouseEvent) => {
    if (!onSelectLocation || !event.detail.latLng) return;
    onSelectLocation({
      lat: Number(event.detail.latLng.lat.toFixed(6)),
      lng: Number(event.detail.latLng.lng.toFixed(6)),
    });
  };

  return (
    <div className={`${heightClass} w-full rounded-xl overflow-hidden border border-[#E8E8E8]`}>
      <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={{ lat: safeLat, lng: safeLng }}
          defaultZoom={14}
          gestureHandling="greedy"
          disableDefaultUI={false}
          onClick={handleClick}
          style={{ width: '100%', height: '100%' }}
        >
          <MapRecenter lat={safeLat} lng={safeLng} />
          <AdvancedMarker
            position={{ lat: safeLat, lng: safeLng }}
            title={shopName}
            draggable={Boolean(onSelectLocation)}
            onDragEnd={(e) => {
              if (!onSelectLocation || !e.latLng) return;
              onSelectLocation({
                lat: Number(e.latLng.lat().toFixed(6)),
                lng: Number(e.latLng.lng().toFixed(6)),
              });
            }}
          >
            <Pin background="#0C831F" glyphColor="#FFFFFF" borderColor="#096818" />
          </AdvancedMarker>
        </GoogleMap>
      </APIProvider>
    </div>
  );
}

interface NearbyShopsGoogleMapProps {
  shops: DbShop[];
  customerLat: number;
  customerLng: number;
  onSelectShop?: (shop: DbShop) => void;
  heightClass?: string;
}

export function NearbyShopsGoogleMap({
  shops,
  customerLat,
  customerLng,
  onSelectShop,
  heightClass = 'h-[320px]',
}: NearbyShopsGoogleMapProps) {
  const safeLat = Number.isFinite(customerLat) ? customerLat : 16.1685;
  const safeLng = Number.isFinite(customerLng) ? customerLng : 74.8236;

  if (!MAPS_API_KEY) {
    return (
      <div className={`${heightClass} w-full rounded-xl border border-[#E8E8E8] bg-[#F7F7F7] flex flex-col items-center justify-center p-4 text-center`}>
        <MapPin className="w-7 h-7 text-[#0C831F] mb-2" />
        <p className="text-[13px] font-semibold text-[#1F1F1F]">Google Maps unavailable</p>
        <p className="text-[11.5px] text-[#666666] mt-1">{shops.length} local stores available nearby</p>
      </div>
    );
  }

  return (
    <div className={`${heightClass} w-full rounded-xl overflow-hidden border border-[#E8E8E8]`}>
      <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={{ lat: safeLat, lng: safeLng }}
          defaultZoom={13}
          gestureHandling="greedy"
          style={{ width: '100%', height: '100%' }}
        >
          <AdvancedMarker position={{ lat: safeLat, lng: safeLng }} title="Your location">
            <Pin background="#F97316" glyphColor="#FFFFFF" borderColor="#EA580C" />
          </AdvancedMarker>
          {shops.map((shop) => (
            <AdvancedMarker
              key={shop.id}
              position={{ lat: shop.lat, lng: shop.lng }}
              title={`${shop.name} (${shop.isOpen ? 'Open' : 'Closed'})`}
              onClick={() => onSelectShop?.(shop)}
            >
              <Pin
                background={shop.isOpen ? '#0C831F' : '#666666'}
                glyphColor="#FFFFFF"
                borderColor={shop.isOpen ? '#096818' : '#444444'}
              />
            </AdvancedMarker>
          ))}
        </GoogleMap>
      </APIProvider>
    </div>
  );
}
