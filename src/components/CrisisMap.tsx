import { useEffect, useRef } from "react";
import L from "leaflet";
import { LatLng, NearbyService } from "../types";

interface MapProps {
  userLocation: LatLng;
  services: NearbyService[];
  searchQuery: string;
}

export default function CrisisMap({ userLocation, services, searchQuery }: MapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Initialize map if it doesn't exist
    if (!mapInstanceRef.current) {
      mapInstanceRef.current = L.map(mapContainerRef.current, {
        center: [userLocation.lat, userLocation.lng],
        zoom: 14,
        zoomControl: true,
      });

      // Add OpenStreetMap Tile Layer
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(mapInstanceRef.current);
    } else {
      // If map exists, update center
      mapInstanceRef.current.setView([userLocation.lat, userLocation.lng], 14);
    }

    // Clear previous markers
    markersRef.current.forEach((marker) => {
      if (mapInstanceRef.current) marker.remove();
    });
    markersRef.current = [];

    const map = mapInstanceRef.current;

    // Create a pulse marker for user location
    const userMarkerIcon = L.divIcon({
      html: `
        <div class="relative flex items-center justify-center">
          <span class="absolute inline-flex h-6 w-6 rounded-full bg-cyan-400 opacity-75 animate-ping"></span>
          <span class="relative inline-flex rounded-full h-4.5 w-4.5 bg-cyan-500 border-2 border-white shadow"></span>
        </div>
      `,
      className: "user-loc-marker",
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });

    const userMarker = L.marker([userLocation.lat, userLocation.lng], { icon: userMarkerIcon })
      .addTo(map)
      .bindPopup(`<strong class="text-stone-900 block font-semibold text-center">Your Estimated Location</strong>`)
      .openPopup();
    
    markersRef.current.push(userMarker);

    // Create custom pins for nearby search facilities
    services.forEach((service) => {
      const latVal = parseFloat(service.lat);
      const lonVal = parseFloat(service.lon);
      if (isNaN(latVal) || isNaN(lonVal)) return;

      const serviceIcon = L.divIcon({
        html: `
          <div class="relative flex items-center justify-center">
            <span class="relative inline-flex rounded-full h-5.5 w-5.5 bg-rose-500 border-2 border-stone-900 shadow-md justify-center items-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="text-white"><circle cx="12" cy="12" r="10"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>
            </span>
          </div>
        `,
        className: "service-pin-marker",
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${latVal},${lonVal}`;
      const marker = L.marker([latVal, lonVal], { icon: serviceIcon })
        .addTo(map)
        .bindPopup(`
          <div class="p-1 min-w-[160px] text-stone-900">
            <div class="font-bold text-sm leading-tight mb-1 text-stone-950">${service.name || "Emergency Facility"}</div>
            <div class="text-xs text-stone-600 mb-2 leading-snug">${service.address?.road || "Nearby Service"}</div>
            <a href="${navUrl}" target="_blank" rel="noopener noreferrer" class="block w-full text-center bg-rose-600 text-white py-1 px-2 rounded font-medium text-xs hover:bg-rose-700 active:scale-95 transition">
              Get Directions
            </a>
          </div>
        `);

      markersRef.current.push(marker);
    });

    // Auto fit search bounds if search items are found
    if (services.length > 0) {
      const groupCoords = services
        .map((s) => [parseFloat(s.lat), parseFloat(s.lon)] as [number, number])
        .filter((c) => !isNaN(c[0]) && !isNaN(c[1]));
      
      groupCoords.push([userLocation.lat, userLocation.lng]);
      map.fitBounds(groupCoords, { padding: [40, 40] });
    }

    // Cleanup on unmount
    return () => {
      // We don't remove map completely unless unmounting because it preserves leaflet sizing
    };
  }, [userLocation, services]);

  // Clean map once the component is completely unmounted
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-stone-800 bg-stone-900 shadow-xl">
      <div className="absolute top-2 left-2 z-[999] bg-stone-950/90 text-stone-300 backdrop-blur-md px-3 py-1.5 rounded-full text-xs font-mono font-semibold border border-stone-800 pointer-events-none flex items-center gap-1.5 uppercase tracking-wide shadow-lg">
        <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse"></span>
        Map: {searchQuery || "Nearby help"}
      </div>
      <div 
        ref={mapContainerRef} 
        id="rescue-leaflet-map" 
        className="w-full h-[260px] cursor-grab active:cursor-grabbing" 
      />
    </div>
  );
}
