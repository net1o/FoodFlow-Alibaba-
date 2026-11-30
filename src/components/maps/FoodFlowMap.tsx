import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation, Search } from 'lucide-react';
import { haversineKm, roundMoney } from '../../modules/core/businessLogic.ts';
import type { Branch } from '../../types/foodflow.ts';

export interface SelectedLocation {
  address: string;
  lat: number;
  lng: number;
}

export const ISLAMABAD_PRESET_ZONES: SelectedLocation[] = [
  { address: 'Sultana Foundation Rd, Farash Town, Islamabad, Pakistan', lat: 33.6352, lng: 73.1715 },
  { address: 'Tramri Chowk, Lehtrar Road, Islamabad, Pakistan', lat: 33.6438, lng: 73.1795 },
  { address: 'Park Road, Chak Shahzad, Islamabad, Pakistan', lat: 33.6625, lng: 73.1510 },
  { address: 'Khanna Pul, Islamabad Expressway, Islamabad, Pakistan', lat: 33.6289, lng: 73.1066 },
  { address: 'Bani Gala Hills, Islamabad, Pakistan', lat: 33.7115, lng: 73.1610 },
  { address: 'F-10 Markaz, Islamabad (Out of Range Test)', lat: 33.6910, lng: 73.0110 },
];

interface MapsPlaceResult {
  formattedAddress?: string;
  location?: { lat: () => number; lng: () => number };
  fetchFields: (opts: { fields: string[] }) => Promise<void>;
}

interface MapsAutocompleteSuggestion {
  placePrediction?: {
    text: { text: string };
    toPlace: () => MapsPlaceResult;
  };
}

interface MapsPlacesLibrary {
  AutocompleteSessionToken: new () => unknown;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions: (req: {
      input: string;
      sessionToken: unknown;
      includedRegionCodes?: string[];
    }) => Promise<{ suggestions?: MapsAutocompleteSuggestion[] }>;
  };
}

interface MapsPolyline {
  setOptions: (opts: Record<string, unknown>) => void;
  setMap: (map: unknown) => void;
}

// Uses modern Places API (New) inside shared top-level <APIProvider>
const GooglePlacesAutocompleteField: React.FC<{
  value: string;
  onSelect: (loc: SelectedLocation) => void;
}> = ({ value, onSelect }) => {
  const placesLib = useMapsLibrary('places') as unknown as MapsPlacesLibrary | null;
  const [inputVal, setInputVal] = useState(value);
  const [suggestions, setSuggestions] = useState<MapsAutocompleteSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const sessionTokenRef = useRef<unknown>(null);

  useEffect(() => {
    setInputVal(value);
  }, [value]);

  useEffect(() => {
    if (!placesLib || !inputVal.trim() || inputVal === value) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: inputVal,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['pk'],
        });
        setSuggestions(res.suggestions || []);
        setOpen(true);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSuggestions([]);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [placesLib, inputVal, value]);

  const handleChoose = useCallback(
    async (suggestion: MapsAutocompleteSuggestion) => {
      if (!suggestion.placePrediction) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['formattedAddress', 'location', 'displayName'],
        });
        const lat = place.location?.lat();
        const lng = place.location?.lng();
        const address = place.formattedAddress || suggestion.placePrediction.text.text;
        sessionTokenRef.current = null;
        setSuggestions([]);
        setOpen(false);
        setInputVal(address);
        if (typeof lat === 'number' && typeof lng === 'number') {
          onSelect({ address, lat, lng });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      }
    },
    [onSelect]
  );

  return (
    <div className="relative">
      <div className="relative">
        <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={inputVal}
          onChange={(e) => {
            setInputVal(e.target.value);
            setOpen(true);
          }}
          placeholder="Search delivery street address in Islamabad..."
          className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-stone-200 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-600/30 focus:border-orange-600"
        />
      </div>
      {open && suggestions.length > 0 && (
        <ul className="absolute z-30 mt-1 w-full bg-white border border-stone-200 rounded-md shadow-lg max-h-56 overflow-y-auto divide-y divide-stone-100">
          {suggestions.map((s, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => void handleChoose(s)}
                className="w-full text-left px-3 py-2.5 text-sm text-stone-800 hover:bg-stone-50 flex items-center gap-2"
              >
                <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                <span className="truncate">{s.placePrediction?.text.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const AddressAutocompleteInput: React.FC<{
  mapsApiKey: string;
  value: string;
  onSelect: (loc: SelectedLocation) => void;
}> = ({ mapsApiKey, value, onSelect }) => {
  return (
    <div className="space-y-2">
      {mapsApiKey ? (
        <GooglePlacesAutocompleteField value={value} onSelect={onSelect} />
      ) : (
        <div className="relative">
          <MapPin className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={value}
            onChange={(e) =>
              onSelect({
                address: e.target.value,
                lat: 33.6345,
                lng: 73.1730,
              })
            }
            placeholder="Enter delivery street address (Farash Town, Chak Shahzad, Tramri)..."
            className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-stone-200 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-600/30 focus:border-orange-600"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-stone-500 uppercase tracking-wider mr-1">
          Islamabad quick zones:
        </span>
        {ISLAMABAD_PRESET_ZONES.map((preset) => (
          <button
            key={preset.address}
            type="button"
            onClick={() => onSelect(preset)}
            className="text-xs px-2 py-1 rounded border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 transition-colors"
          >
            {preset.address.split(',')[0].trim()}
          </button>
        ))}
      </div>
    </div>
  );
};

// Modern Routes API renderer via useMapsLibrary('routes').Route.computeRoutes
const RoutePolylineOverlay: React.FC<{
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  onRouteInfo?: (info: { distanceKm: number; durationMins: number }) => void;
}> = ({ origin, destination, onRouteInfo }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<MapsPolyline[]>([]);

  useEffect(() => {
    if (!map || !routesLib) return;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    const routeCls = (routesLib as unknown as {
      Route?: {
        computeRoutes: (req: unknown) => Promise<{
          routes?: {
            createPolylines: () => MapsPolyline[];
            viewport?: unknown;
            distanceMeters?: number;
            durationMillis?: number;
          }[];
        }>;
      };
    }).Route;

    if (!routeCls?.computeRoutes) return;

    routeCls
      .computeRoutes({
        origin,
        destination,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      })
      .then(({ routes }) => {
        const primaryRoute = routes?.[0];
        if (!primaryRoute) return;

        const lines = primaryRoute.createPolylines();
        lines.forEach((line) => {
          line.setOptions({
            strokeColor: '#E85D04',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          line.setMap(map);
        });
        polylinesRef.current = lines;

        if (primaryRoute.viewport) {
          (map as unknown as { fitBounds: (b: unknown) => void }).fitBounds(primaryRoute.viewport);
        }

        if (onRouteInfo) {
          onRouteInfo({
            distanceKm: roundMoney((primaryRoute.distanceMeters || 0) / 1000),
            durationMins: Math.max(4, Math.round((primaryRoute.durationMillis || 0) / 60000)),
          });
        }
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      });

    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin, destination, onRouteInfo]);

  return null;
};

export const DeliveryCoverageAndTrackingMap: React.FC<{
  mapsApiKey: string;
  branch: Branch;
  destination?: { lat: number; lng: number; label?: string };
  rider?: { lat: number; lng: number; name?: string };
  heightClass?: string;
}> = ({ mapsApiKey, branch, destination, rider, heightClass = 'h-72' }) => {
  const [routeMetrics, setRouteMetrics] = useState<{
    distanceKm: number;
    durationMins: number;
  } | null>(null);

  const straightDistKm = destination
    ? roundMoney(haversineKm(branch.lat, branch.lng, destination.lat, destination.lng))
    : 0;
  const withinCoverage = !destination || straightDistKm <= branch.deliveryRadiusKm;

  const handleRouteInfo = useCallback(
    (info: { distanceKm: number; durationMins: number }) => setRouteMetrics(info),
    []
  );

  if (!mapsApiKey) {
    return (
      <div
        className={`${heightClass} w-full rounded-lg border border-stone-200 bg-stone-100 p-4 flex flex-col justify-between`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Kitchen Dispatch Coordinates
            </p>
            <p className="text-sm font-semibold text-stone-900 mt-1">{branch.name}</p>
            <p className="text-xs text-stone-600">{branch.address}</p>
          </div>
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded ${
              withinCoverage ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
            }`}
          >
            {destination
              ? withinCoverage
                ? `In Coverage · ${straightDistKm} km`
                : `Out of Range · ${straightDistKm} km`
              : `Radius ${branch.deliveryRadiusKm} km`}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs bg-white border border-stone-200 rounded-md p-3">
          <div>
            <span className="text-stone-500 block">Kitchen Origin</span>
            <span className="font-mono tabular-nums text-stone-900">
              {branch.lat.toFixed(4)}, {branch.lng.toFixed(4)}
            </span>
          </div>
          {destination && (
            <div>
              <span className="text-stone-500 block">Drop-off Target</span>
              <span className="font-mono tabular-nums text-stone-900">
                {destination.lat.toFixed(4)}, {destination.lng.toFixed(4)}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-stone-600">
          <span className="flex items-center gap-1.5">
            <Navigation className="w-3.5 h-3.5 text-orange-600" />
            {rider
              ? `Rider ${rider.name || 'Assigned'} en route`
              : `Delivery coverage radius: ${branch.deliveryRadiusKm} km`}
          </span>
          <a
            href={
              destination
                ? `https://www.google.com/maps/dir/?api=1&origin=${branch.lat},${branch.lng}&destination=${destination.lat},${destination.lng}`
                : `https://www.google.com/maps/search/?api=1&query=${branch.lat},${branch.lng}`
            }
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-orange-700 hover:underline"
          >
            Open in Google Maps
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className={`${heightClass} w-full rounded-lg overflow-hidden border border-stone-200 relative`}>
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat: branch.lat, lng: branch.lng }}
          defaultZoom={13}
          gestureHandling="greedy"
          disableDefaultUI={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          className="w-full h-full"
        >
          <AdvancedMarker position={{ lat: branch.lat, lng: branch.lng }} title={branch.name}>
            <Pin background="#141413" borderColor="#E85D04" glyphColor="#FAF9F7" />
          </AdvancedMarker>

          {destination && (
            <AdvancedMarker
              position={{ lat: destination.lat, lng: destination.lng }}
              title={destination.label || 'Delivery Destination'}
            >
              <Pin background="#E85D04" borderColor="#141413" glyphColor="#FFFFFF" />
            </AdvancedMarker>
          )}

          {rider && (
            <AdvancedMarker
              position={{ lat: rider.lat, lng: rider.lng }}
              title={rider.name || 'Delivery Rider'}
            >
              <Pin background="#16A34A" borderColor="#052E16" glyphColor="#FFFFFF" />
            </AdvancedMarker>
          )}

          {destination && (
            <RoutePolylineOverlay
              origin={{ lat: branch.lat, lng: branch.lng }}
              destination={{ lat: destination.lat, lng: destination.lng }}
              onRouteInfo={handleRouteInfo}
            />
          )}
        </GoogleMap>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 px-1">
        <span className="font-medium">
          {destination ? (
            withinCoverage ? (
              <span className="text-emerald-700 font-semibold">
                Coverage verified · {routeMetrics ? `${routeMetrics.distanceKm} km (${routeMetrics.durationMins} min drive)` : `${straightDistKm} km straight-line`}
              </span>
            ) : (
              <span className="text-red-700 font-semibold">
                Outside {branch.name} {branch.deliveryRadiusKm} km delivery zone ({straightDistKm} km)
              </span>
            )
          ) : (
            `${branch.name} · Delivery coverage ${branch.deliveryRadiusKm} km`
          )}
        </span>
        {destination && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&origin=${branch.lat},${branch.lng}&destination=${destination.lat},${destination.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-orange-700 hover:underline"
          >
            Turn-by-turn navigation
          </a>
        )}
      </div>
    </div>
  );
};
