import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { LocationInfo, Shop, calculateDistanceKm } from '../data/catalog';

interface InteractiveGroceryMapProps {
  userLocation: LocationInfo;
  shops: Shop[];
  interactiveSelection?: boolean;
  onSelectLocation?: (coords: { lat: number; lng: number }) => void;
}

export function InteractiveGroceryMap({
  userLocation,
  shops,
  interactiveSelection = false,
  onSelectLocation,
}: InteractiveGroceryMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      center: [userLocation.lat, userLocation.lng],
      zoom: 13,
      zoomControl: true,
      attributionControl: false,
    });

    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    const userIcon = L.divIcon({
      className: 'gm-user-pin',
      html: `<div style="background:#0C831F;color:#fff;border:3px solid #fff;border-radius:9999px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;box-shadow:0 4px 12px rgba(12,131,31,0.45);">U</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    L.marker([userLocation.lat, userLocation.lng], { icon: userIcon })
      .addTo(map)
      .bindPopup(
        `<div style="font-family:Inter,sans-serif;font-size:12px;color:#1F1F1F;">
          <strong style="color:#0C831F;">Your Delivery Location</strong><br/>
          ${userLocation.locality ? userLocation.locality + ', ' : ''}${userLocation.city} (${userLocation.pinCode})
        </div>`
      );

    shops.forEach((shop) => {
      const dist = calculateDistanceKm(userLocation.lat, userLocation.lng, shop.lat, shop.lng);
      const deliverable = dist <= (shop.maxDeliveryRadiusKm || 10);

      const shopIcon = L.divIcon({
        className: 'gm-shop-pin',
        html: `<div style="background:${deliverable ? '#F8CB46' : '#E5E7EB'};color:#1F1F1F;border:2px solid ${deliverable ? '#0C831F' : '#9CA3AF'};border-radius:10px;padding:3px 7px;font-family:Inter,sans-serif;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.16);">${shop.name.split(' ')[0]}</div>`,
        iconSize: [64, 24],
        iconAnchor: [32, 12],
      });

      L.marker([shop.lat, shop.lng], { icon: shopIcon })
        .addTo(map)
        .bindPopup(
          `<div style="font-family:Inter,sans-serif;font-size:12px;color:#1F1F1F;min-width:170px;">
            <strong>${shop.name}</strong><br/>
            <span style="color:#666;">${shop.area}</span><br/>
            <span style="color:${deliverable ? '#0C831F' : '#DC2626'};font-weight:600;">
              ${dist} km · ${shop.deliveryTime}
            </span>
          </div>`
        );

      L.circle([shop.lat, shop.lng], {
        radius: 1200,
        color: '#0C831F',
        weight: 1.5,
        fillColor: '#0C831F',
        fillOpacity: 0.06,
      }).addTo(map);
    });

    if (interactiveSelection && onSelectLocation) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onSelectLocation({ lat: e.latlng.lat, lng: e.latlng.lng });
      });
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [userLocation, shops, interactiveSelection]);

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden border border-[#E8E8E8] bg-[#F5F5F5]">
      <div ref={mapContainerRef} className="w-full h-full min-h-[340px]" />
      {interactiveSelection && (
        <div className="absolute bottom-3 left-3 z-[400] bg-white/95 border border-[#E8E8E8] text-[#1F1F1F] text-xs font-medium px-3 py-1.5 rounded-lg shadow-sm pointer-events-none">
          Click anywhere on the map to pin your delivery location
        </div>
      )}
    </div>
  );
}
