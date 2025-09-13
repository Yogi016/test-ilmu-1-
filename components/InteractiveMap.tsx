







import React, { useEffect, useRef, useState, useCallback, forwardRef, useImperativeHandle, useMemo } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMap, useMapEvents } from 'react-leaflet';
import { BiodiversityGeoJSON, BiodiversityFeature, BoundaryLayerGeoJSON, BoundaryLayerFeature, BiodiversityType, BiodiversityData } from '../types';
import L from 'leaflet';
import ReactDOMServer from 'react-dom/server';
import Supercluster from 'supercluster';
import EnterFullscreenIcon from './icons/EnterFullscreenIcon';
import ExitFullscreenIcon from './icons/ExitFullscreenIcon';
import { FeatureCollection, Feature, Point } from 'geojson';
import TreeIcon from './icons/TreeIcon';
import PawIcon from './icons/PawIcon';
import TableIcon from './icons/TableIcon';
import DownloadIcon from './icons/DownloadIcon';
import LayersIcon from './icons/LayersIcon';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import TreeIconSick from './icons/TreeIconSick';
import TreeIconDead from './icons/TreeIconDead';

export interface MapHandle {
  zoomToFeature: (feature: BiodiversityFeature | BoundaryLayerFeature) => void;
  openFeaturePopup: (feature: BiodiversityFeature | BoundaryLayerFeature) => void;
}

// Helper function to convert hex color to RGB
const hexToRgb = (hex: string): { r: number; g: number; b: number } | null => {
    const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
    hex = hex.replace(shorthandRegex, (m, r, g, b) => r + r + g + g + b + b);

    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
    } : null;
};

// Create a canvas renderer to improve performance and compatibility with html2canvas.
const canvasRenderer = L.canvas();


// Fix for default icon path issue with webpack
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Basemap configuration
const BASEMAPS: { [key: string]: { name: string; url: string; attribution: string; thumbnail: string; maxNativeZoom: number; } } = {
  satellite: {
    name: 'Imagery Hybrid',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
    thumbnail: 'https://leaflet-extras.github.io/leaflet-providers/preview/Esri.WorldImagery.png',
    // Banyak area imagery Esri tidak seragam di z18–z19, turunkan agar overzoom pakai z17
    maxNativeZoom: 17,
  },
  streets: {
    name: 'Streets',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC, NRCAN, Esri Japan, METI, Esri China (Hong Kong), Esri (Thailand), TomTom, 2012',
    thumbnail: 'https://leaflet-extras.github.io/leaflet-providers/preview/Esri.WorldStreetMap.png',
    maxNativeZoom: 19,
  },
  topo: {
    name: 'Topographic',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, iPC, USGS, FAO, NPS, NRCAN, GeoBase, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), and the GIS User Community',
    thumbnail: 'https://leaflet-extras.github.io/leaflet-providers/preview/Esri.WorldTopoMap.png',
    maxNativeZoom: 19,
  },
  darkGray: {
    name: 'Dark Gray Canvas',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    thumbnail: 'https://leaflet-extras.github.io/leaflet-providers/preview/CartoDB.DarkMatter.png',
    maxNativeZoom: 19,
  },
  lightGray: {
    name: 'Light Gray Canvas',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    thumbnail: 'https://leaflet-extras.github.io/leaflet-providers/preview/CartoDB.Positron.png',
    maxNativeZoom: 19,
  },
};


// Create custom icons using React components
const createLeafletIcon = (iconComponent: React.ReactElement) => {
    // The new icons have a 32x46 aspect ratio.
    const iconSize: [number, number] = [32, 46];
    return L.divIcon({
        html: ReactDOMServer.renderToString(iconComponent),
        className: 'bg-transparent border-0', // important to make the container transparent
        iconSize: iconSize,
        iconAnchor: [iconSize[0] / 2, iconSize[1]], // Anchor to the tip of the marker
        popupAnchor: [0, -iconSize[1]] // Popup opens above the tip
    });
};

const floraIcon = createLeafletIcon(<TreeIcon />);
const floraIconSick = createLeafletIcon(<TreeIconSick />);
const floraIconDead = createLeafletIcon(<TreeIconDead />);
const faunaIcon = createLeafletIcon(<PawIcon />);

const pointToLayer = (feature: Feature<Point, BiodiversityData>, latlng: L.LatLngExpression): L.Layer => {
    let icon = faunaIcon; // Default for Fauna
    if (feature.properties.type === BiodiversityType.Flora) {
        switch (feature.properties.condition) {
            case 'Sakit':
                icon = floraIconSick;
                break;
            case 'Mati':
                icon = floraIconDead;
                break;
            case 'Sehat':
            default:
                icon = floraIcon;
                break;
        }
    }
    return L.marker(latlng, { icon });
};


const geoJSONStyle = (feature?: Feature<any, BiodiversityData>) => {
    if (feature && (feature.geometry.type === 'Polygon' || feature.geometry.type === 'MultiPolygon')) {
        return { color: '#059669', weight: 2, opacity: 1, fillColor: '#10b981', fillOpacity: 0.4 };
    }
    return {};
};

const boundaryStyle = (feature?: BoundaryLayerFeature) => {
    const color = feature?.properties.color || '#f43f5e';
    return { color: color, weight: 2, opacity: 0.9, fillColor: color, fillOpacity: 0.1 };
};

// Debounce helper to throttle frequent map updates
const debounce = (fn: (...args: any[]) => void, delay = 200) => {
    let t: any;
    return (...args: any[]) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), delay);
    };
};

const AttributeTableOverlay: React.FC<{ 
    features: BiodiversityFeature[], 
    visibleBoundaries: BoundaryLayerFeature[], 
    onClose: () => void, 
    theme: 'light' | 'dark',
    onFeatureClick: (feature: BiodiversityFeature | BoundaryLayerFeature) => void;
}> = ({ features, visibleBoundaries, onClose, theme, onFeatureClick }) => {
    const hasVisiblePoints = features.length > 0;
    const hasVisibleBoundaries = visibleBoundaries.length > 0;

    return (
        <div className="absolute top-3 right-14 z-[1000] w-72 max-h-[50%] bg-white/70 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 flex flex-col">
            <div className="flex justify-between items-center p-2 border-b border-gray-200 dark:border-gray-600">
                <h4 className="font-bold text-sm text-gray-800 dark:text-white">Visible Data</h4>
                <button onClick={onClose} className="p-1 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600" aria-label="Close attribute table">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
            <div className="overflow-y-auto">
                {hasVisiblePoints && (
                    <table className="w-full text-xs">
                        <thead className="sticky top-0 bg-gray-100 dark:bg-gray-700">
                            <tr>
                                <th className="p-1.5 text-left font-semibold text-gray-600 dark:text-gray-300">Species</th>
                                <th className="p-1.5 text-left font-semibold text-gray-600 dark:text-gray-300">Plot</th>
                                <th className="p-1.5 text-left font-semibold text-gray-600 dark:text-gray-300">Year</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-gray-600">
                            {features.map((feature) => (
                                <tr key={feature.id ?? Math.random()} 
                                    className="hover:bg-gray-100/50 dark:hover:bg-gray-900/50 cursor-pointer"
                                    onClick={() => onFeatureClick(feature)}
                                    title={`Zoom to ${feature.properties.species_name}`}>
                                    <td className="p-1.5 text-gray-700 dark:text-gray-200">{feature.properties.species_name}</td>
                                    <td className="p-1.5 text-gray-600 dark:text-gray-300">{feature.properties.plot_name}</td>
                                    <td className="p-1.5 text-gray-600 dark:text-gray-300">{feature.properties.year}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                {hasVisibleBoundaries && (
                     <div className={`p-2 ${hasVisiblePoints ? 'border-t border-gray-200 dark:border-gray-600 mt-1' : ''}`}>
                        <h5 className="font-semibold text-xs text-gray-700 dark:text-gray-300 mb-1">Visible Boundary Features</h5>
                        <ul className="text-xs space-y-1">
                            {visibleBoundaries.map(feature => (
                                <li key={feature.id} 
                                    className="flex items-center text-gray-600 dark:text-gray-400 hover:bg-gray-200/80 dark:hover:bg-gray-700/80 cursor-pointer p-1 rounded-md transition-colors"
                                    onClick={() => onFeatureClick(feature)}
                                    title={`Zoom to ${feature.properties.feature_name || feature.properties.name}`}>
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1.5 flex-shrink-0" style={{color: feature.properties.color || '#f43f5e'}} fill="currentColor" viewBox="0 0 16 16">
                                      <path d="M0 2a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2z"/>
                                    </svg>
                                    <span className="truncate" title={feature.properties.feature_name || feature.properties.name}>
                                        {feature.properties.feature_name || feature.properties.name}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
                {!hasVisiblePoints && !hasVisibleBoundaries && (
                    <p className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">No data in current view. Zoom in or pan to an area with data.</p>
                )}
            </div>
        </div>
    );
}

const MapEventsHandler: React.FC<{ 
    geojsonData: BiodiversityGeoJSON | null;
    boundaryLayerData: BoundaryLayerGeoJSON | null;
    setVisibleFeatures: (features: BiodiversityFeature[]) => void;
    setVisibleBoundaries: (features: BoundaryLayerFeature[]) => void;
    setCurrentZoom: (zoom: number) => void;
}> = ({ geojsonData, boundaryLayerData, setVisibleFeatures, setVisibleBoundaries, setCurrentZoom }) => {
    const map = useMap();

    const updateVisibleData = useCallback(() => {
        if (!map) return;
        const bounds = map.getBounds();
        const zoom = map.getZoom();
        setCurrentZoom(zoom);

        if (!geojsonData || !geojsonData.features) {
            setVisibleFeatures([]);
        } else {
            const visiblePoints = geojsonData.features.filter(feature => {
                if (feature.geometry.type === 'Point') {
                    const coords = feature.geometry.coordinates;
                    return bounds.contains(L.latLng(coords[1], coords[0]));
                }
                return false;
            });
            setVisibleFeatures(visiblePoints);
        }
        
        if (!boundaryLayerData || !boundaryLayerData.features) {
            setVisibleBoundaries([]);
        } else {
            const visiblePolygons = boundaryLayerData.features.filter(feature => {
                if (feature.geometry.type === 'Polygon' || feature.geometry.type === 'MultiPolygon') {
                    try {
                        const layerBounds = L.geoJSON(feature as any).getBounds();
                        return layerBounds.isValid() && bounds.intersects(layerBounds);
                    } catch (e) {
                        console.error("Error getting bounds for boundary feature:", e);
                        return false;
                    }
                }
                return false;
            });
            setVisibleBoundaries(visiblePolygons);
        }
    }, [map, geojsonData, boundaryLayerData, setCurrentZoom, setVisibleFeatures, setVisibleBoundaries]);

    useMapEvents({
        zoomend: updateVisibleData,
        moveend: updateVisibleData,
    });
    
    // Effect to fit bounds when data changes
    useEffect(() => {
        const allFeatures = [
            ...(geojsonData?.features || []),
            ...(boundaryLayerData?.features || [])
        ];
        
        const timer = setTimeout(() => {
            map.invalidateSize();
            if (allFeatures.length > 0) {
                const allFeaturesGeoJSON: FeatureCollection = { type: 'FeatureCollection', features: allFeatures as any };
                try {
                    const bounds = L.geoJSON(allFeaturesGeoJSON).getBounds();
                    if (bounds.isValid()) {
                        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
                    } else {
                        map.setView([-2.5, 118], 5);
                    }
                } catch (e) {
                    console.error("Could not fit map bounds", e);
                    map.setView([-2.5, 118], 5);
                }
            } else {
                map.setView([-2.5, 118], 5);
            }
            updateVisibleData();
        }, 100);

        return () => clearTimeout(timer);
    }, [geojsonData, boundaryLayerData, map, updateVisibleData]);
    
    // Invalidate size on fullscreen change
    useEffect(() => {
        const invalidate = () => setTimeout(() => map.invalidateSize(), 100);
        document.addEventListener('fullscreenchange', invalidate);
        return () => document.removeEventListener('fullscreenchange', invalidate);
    }, [map]);

    return null;
};

interface InteractiveMapProps {
    geojsonData: BiodiversityGeoJSON | null;
    boundaryLayerData: BoundaryLayerGeoJSON | null;
    theme: 'light' | 'dark';
    onEditBoundaryFeature: (feature: BoundaryLayerFeature) => void;
    onEdit: (feature: BiodiversityFeature) => void;
    isAuthenticated: boolean;
}

const InteractiveMap = forwardRef<MapHandle, InteractiveMapProps>(({ geojsonData, boundaryLayerData, theme, onEditBoundaryFeature, onEdit, isAuthenticated }, ref) => {
    const position: [number, number] = [-2.5, 118];
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<L.Map>(null);
    const tileLayerRef = useRef<L.TileLayer>(null);
    const bioGeoJsonRef = useRef<L.GeoJSON>(null); // retained for compatibility but not used for points
    const boundaryGeoJsonRef = useRef<L.GeoJSON>(null);
    const clusterLayerRef = useRef<L.LayerGroup | null>(null);
    const markersByIdRef = useRef<Map<number | string, L.Layer>>(new Map());
    const featureIndexRef = useRef<Map<number | string, BiodiversityFeature>>(new Map());

    // Tuning constants
    const CLUSTER_RADIUS = 60;        // px
    const CLUSTER_MAX_ZOOM = 16;      // tahan cluster sampai zoom 16
    const DOM_MARKER_MIN_ZOOM = 99;   // pakai canvas circle di semua zoom (tidak pakai DOM marker)
    
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isTogglingFullscreen, setIsTogglingFullscreen] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    
    const [visibleFeatures, setVisibleFeatures] = useState<BiodiversityFeature[]>([]);
    const [visibleBoundaries, setVisibleBoundaries] = useState<BoundaryLayerFeature[]>([]);
    const [currentZoom, setCurrentZoom] = useState(5);
    const [isAttributeTableVisible, setIsAttributeTableVisible] = useState(true);

    const [selectedBasemap, setSelectedBasemap] = useState('satellite');
    const [isBasemapSwitcherVisible, setIsBasemapSwitcherVisible] = useState(false);
    
    useImperativeHandle(ref, () => ({
        zoomToFeature(feature: BiodiversityFeature | BoundaryLayerFeature) {
            const map = mapRef.current;
            if (!map) return;
    
            if (feature.geometry.type === 'Point') {
                const coords = feature.geometry.coordinates;
                map.flyTo([coords[1], coords[0]], Math.max(map.getZoom(), 17), {
                    duration: 1.5
                });
            } else if (feature.geometry.type === 'Polygon' || feature.geometry.type === 'MultiPolygon') {
                try {
                    const layerBounds = L.geoJSON(feature as any).getBounds();
                    if (layerBounds.isValid()) {
                        map.flyToBounds(layerBounds, { padding: [70, 70], duration: 1.5 });
                    }
                } catch (e) {
                    console.error("Could not get bounds for feature", e);
                }
            }
        },
        openFeaturePopup(feature: BiodiversityFeature | BoundaryLayerFeature) {
            const map = mapRef.current;
            if (!map || !feature.id) return;

            // Biodiversity points: use clustered marker registry
            if ('species_name' in feature.properties) {
                const lyr = markersByIdRef.current.get(feature.id);
                if (lyr && (lyr as any).getPopup) {
                    (lyr as any).openPopup?.();
                    return;
                }
                // Fallback: fly to the point and try to open after render
                if (feature.geometry.type === 'Point') {
                    const coords = feature.geometry.coordinates as [number, number];
                    map.flyTo([coords[1], coords[0]], Math.max(map.getZoom(), 17), { duration: 1.0 });
                    setTimeout(() => (markersByIdRef.current.get(feature.id!) as any)?.openPopup?.(), 700);
                }
                return;
            }

            // Boundary features: search in boundary GeoJSON layer
            let targetLayer: L.Layer | undefined;
            boundaryGeoJsonRef.current?.eachLayer(layer => {
                if ((layer as any).feature.id === feature.id) {
                    targetLayer = layer;
                }
            });

            if (targetLayer && (targetLayer as any).getPopup) {
                if ((targetLayer as any).getBounds) {
                    const bounds = (targetLayer as any).getBounds();
                    if (bounds.isValid()) {
                        map.openPopup((targetLayer as any).getPopup(), bounds.getCenter());
                    }
                }
            }
        }
    }));

    const onEachFeature = useCallback((feature: BiodiversityFeature, layer: L.Layer) => {
        if (feature.properties) {
            const { plot_name, year, species_name, status, tinggi_pohon, photos, type, condition } = feature.properties;
            const editButtonId = `edit-bio-btn-${feature.id}`;

            const sortedPhotos = photos ? [...photos].sort((a, b) => new Date(b.capture_date).getTime() - new Date(a.capture_date).getTime()) : [];
            const latestPhoto = sortedPhotos.length > 0 ? sortedPhotos[0] : null;

            const popupContent = `
                <div class="space-y-1 text-sm">
                    ${latestPhoto ? `<img src="${latestPhoto.image_url}" alt="${species_name}" class="rounded-md mb-2 max-h-40 w-full object-cover" />` : ''}
                    <h4 class="font-bold text-base text-emerald-400">${plot_name}</h4>
                    <p><strong>Species:</strong> ${species_name}</p>
                    <p><strong>Year:</strong> ${year}</p>
                    ${type === 'Flora' && condition ? `<p><strong>Kondisi:</strong> ${condition}</p>` : ''}
                    <p><strong>Status:</strong> ${status}</p>
                    ${type === 'Flora' ? `<p><strong>Tinggi Pohon (m):</strong> ${tinggi_pohon != null ? tinggi_pohon.toFixed(2) : 'N/A'}</p>` : ''}
                    ${isAuthenticated && feature.id ? `
                        <button
                            id="${editButtonId}"
                            class="mt-2 text-xs bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-1 px-2 rounded-md transition-colors"
                        >
                            Edit / Add Photo
                        </button>
                    ` : ''}
                </div>
            `;
            layer.bindPopup(popupContent, { minWidth: 200 });

            layer.on('popupopen', () => {
                const button = document.getElementById(editButtonId);
                if (button) {
                    button.onclick = () => {
                        onEdit(feature);
                        layer.closePopup();
                    };
                }
            });
        }
    }, [isAuthenticated, onEdit]);
    
    const onEachBoundaryFeature = useCallback((feature: BoundaryLayerFeature, layer: L.Layer) => {
        const { name, feature_name, color } = feature.properties;
        const displayName = feature_name || name;

        // Generate a unique ID for the button to attach an event listener later.
        const buttonId = `edit-btn-${feature.id}`;

        // Create the static HTML content for the popup.
        const popupContentHtml = `
            <div class="space-y-1 text-sm">
                <h4 class="font-bold text-base" style="color: ${color || '#f43f5e'}">${displayName}</h4>
                <p><strong>Layer:</strong> ${name}</p>
                ${isAuthenticated && feature.id ? `
                    <button
                        id="${buttonId}"
                        class="mt-2 text-xs bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-1 px-2 rounded-md transition-colors"
                    >
                        Edit
                    </button>
                ` : ''}
            </div>
        `;
        
        layer.bindPopup(popupContentHtml);

        // This event listener attaches the React function to the plain HTML button
        // every time the popup is opened. This is a robust way to bridge Leaflet and React.
        layer.on('popupopen', () => {
            const button = document.getElementById(buttonId);
            if (button) {
                // The handler is attached here, within the React component's scope.
                button.onclick = () => {
                    onEditBoundaryFeature(feature);
                    // UX improvement: close the popup when the modal opens.
                    layer.closePopup();
                };
            }
        });

    }, [isAuthenticated, onEditBoundaryFeature]);
    
    const getFallbackThumbnailSvg = (key: string): string => {
        const svgTemplates: { [key: string]: string } = {
            satellite: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="8" fill="#dcfce7"/><path d="M0 40C20 24 44 24 64 40V56a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V40Z" fill="#15803d"/><path d="M0 8C0 3.58172 3.58172 0 8 0H56C60.4183 0 64 3.58172 64 8V40C44 24 20 24 0 40V8Z" fill="#38bdf8"/></svg>`,
            streets: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="8" fill="#e5e7eb"/><path d="M16 0V64M48 0V64M0 24H64M0 40H64" stroke="#a1a1aa" stroke-width="4"/><rect x="24" y="24" width="16" height="16" fill="#d4d4d8"/></svg>`,
            topo: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="8" fill="#f0fdf4"/><path d="M-8 48C4 32 20 40 32 32S52 20 72 32" stroke="#4ade80" stroke-width="3"/><path d="M-8 32C4 16 20 24 32 16S52 4 72 16" stroke="#22c55e" stroke-width="3"/><path d="M-8 64C4 48 20 56 32 48S52 36 72 48" stroke="#16a34a" stroke-width="3"/></svg>`,
            darkGray: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="8" fill="#27272a"/><path d="M16 0V64M48 0V64" stroke="#52525b" stroke-width="2"/><path d="M0 32H64" stroke="#52525b" stroke-width="2"/></svg>`,
            lightGray: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="8" fill="#e5e7eb"/><path d="M16 0V64M48 0V64" stroke="#d4d4d8" stroke-width="2"/><path d="M0 32H64" stroke="#d4d4d8" stroke-width="2"/></svg>`,
        };
        const svgContent = svgTemplates[key] || svgTemplates.streets;
        return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svgContent)}`;
    };

    const handleFullscreenChange = () => {
        setIsFullscreen(!!document.fullscreenElement);
        setIsTogglingFullscreen(false);
    };

    const toggleFullscreen = async () => {
        if (!mapContainerRef.current || isTogglingFullscreen) return;
        setIsTogglingFullscreen(true);
        try {
            if (!document.fullscreenElement) await mapContainerRef.current.requestFullscreen();
            else await document.exitFullscreen();
        } catch (err) {
            console.error(`Error toggling fullscreen: ${err}`);
            setIsTogglingFullscreen(false);
        }
    };
    
    const zoomToFeature = (feature: BiodiversityFeature | BoundaryLayerFeature) => {
        const map = mapRef.current;
        if (!map) return;

        if (feature.geometry.type === 'Point') {
            const coords = feature.geometry.coordinates;
            map.flyTo([coords[1], coords[0]], Math.max(map.getZoom(), 15));
        } else if (feature.geometry.type === 'Polygon' || feature.geometry.type === 'MultiPolygon') {
            try {
                const layerBounds = L.geoJSON(feature as any).getBounds();
                if (layerBounds.isValid()) {
                    map.flyToBounds(layerBounds, { padding: [50, 50] });
                }
            } catch (e) {
                console.error("Could not get bounds for feature", e);
            }
        }
    };


    const handleDownloadPdf = async () => {
        const mapElement = mapContainerRef.current?.querySelector('.leaflet-container') as HTMLElement;
        const map = mapRef.current;
        const tileLayer = tileLayerRef.current;
    
        if (!mapElement || !map || !tileLayer || isDownloading) return;
    
        setIsDownloading(true);
    
        const controlsToHide = mapContainerRef.current?.querySelectorAll('.leaflet-control-container, .map-controls-group, .basemap-switcher-panel');
        controlsToHide?.forEach(el => (el as HTMLElement).style.display = 'none');
    
        const captureAndFinish = async () => {
            try {
                // Final short delay to allow browser to paint the loaded tiles.
                await new Promise(resolve => setTimeout(resolve, 300));
                
                const canvas = await html2canvas(mapElement, {
                    useCORS: true,
                    allowTaint: true,
                    logging: false,
                    scale: 3, // Increased scale for sharper image export.
                });
                const imgData = canvas.toDataURL('image/png');
    
                const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    
                const pageWidth = doc.internal.pageSize.getWidth();
                const pageHeight = doc.internal.pageSize.getHeight();
                const margin = 10;
                const titleHeight = 10;
                let currentY = margin;
    
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(16);
                doc.text('Peta Export Dashboard', pageWidth / 2, currentY, { align: 'center' });
                currentY += titleHeight;
    
                const mapAreaWidth = pageWidth - 100 - margin;
                const mapAreaHeight = pageHeight - margin - currentY;
    
                const imgProps = doc.getImageProperties(imgData);
                const imgAspectRatio = imgProps.width / imgProps.height;
                
                let mapWidth = mapAreaWidth;
                let mapHeight = mapWidth / imgAspectRatio;
                if (mapHeight > mapAreaHeight) {
                    mapHeight = mapAreaHeight;
                    mapWidth = mapHeight * imgAspectRatio;
                }
    
                const mapX = margin;
                const mapY = currentY;
    
                doc.addImage(imgData, 'PNG', mapX, mapY, mapWidth, mapHeight);
                
                // --- Draw Neatline ---
                doc.setDrawColor(0, 0, 0);
                doc.setLineWidth(0.5);
                doc.rect(mapX, mapY, mapWidth, mapHeight);
    
                // --- Draw Graticule ---
                const bounds = map.getBounds();
                const north = bounds.getNorth(), south = bounds.getSouth(), east = bounds.getEast(), west = bounds.getWest();
                doc.setFontSize(6);
                doc.setTextColor(50, 50, 50);
    
                const formatCoord = (coord: number, type: 'lat' | 'lon'): string => {
                    const dir = type === 'lon' ? (coord >= 0 ? 'E' : 'W') : (coord >= 0 ? 'N' : 'S');
                    return `${Math.abs(coord).toFixed(3)}° ${dir}`;
                };
                
                const lonSpan = east - west;
                const latSpan = north - south;
                const numTicks = 5;
    
                // Longitude ticks (Top/Bottom)
                for (let i = 0; i <= numTicks; i++) {
                    const lon = west + (lonSpan * i / numTicks);
                    const x = mapX + (mapWidth * i / numTicks);
                    doc.setLineWidth(0.2);
                    doc.line(x, mapY, x, mapY - 2); // Top tick
                    doc.line(x, mapY + mapHeight, x, mapY + mapHeight + 2); // Bottom tick
                    doc.text(formatCoord(lon, 'lon'), x, mapY - 3, { align: 'center' });
                }
                 // Latitude ticks (Left/Right)
                for (let i = 0; i <= numTicks; i++) {
                    const lat = south + (latSpan * i / numTicks);
                    const y = mapY + mapHeight - (mapHeight * i / numTicks);
                    doc.setLineWidth(0.2);
                    doc.line(mapX, y, mapX - 2, y); // Left tick
                    doc.line(mapX + mapWidth, y, mapX + mapWidth + 2, y); // Right tick
                    doc.text(formatCoord(lat, 'lat'), mapX - 3, y, { align: 'right', baseline: 'middle' });
                }
    
                // --- Right-side panel (Legend, Scale, North Arrow) ---
                const panelX = mapX + mapWidth + margin;
                const panelWidth = pageWidth - panelX - margin;
                let panelY = mapY;
                
                // North Arrow
                doc.setFontSize(8);
                doc.text('N', panelX + panelWidth/2, panelY + 5, { align: 'center' });
                doc.triangle(panelX + panelWidth/2, panelY + 7, panelX + panelWidth/2 - 2, panelY + 12, panelX + panelWidth/2 + 2, panelY + 12, 'F');
                panelY += 20;
    
                // Scale Bar
                const centerLat = map.getCenter().lat;
                const metersPerPixel = (156543.03 * Math.cos(centerLat * Math.PI / 180)) / Math.pow(2, map.getZoom());
                const mapWidthInMeters = map.getSize().x * metersPerPixel;
                
                const scaleDistances = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
                let bestScaleDistanceKm = 1;
                for(const dist of scaleDistances) {
                    const scaleWidthMeters = dist * 1000;
                    if (scaleWidthMeters < mapWidthInMeters / 3) {
                        bestScaleDistanceKm = dist;
                    } else {
                        break;
                    }
                }
    
                const scaleWidthMeters = bestScaleDistanceKm * 1000;
                const scaleWidthPixels = scaleWidthMeters / metersPerPixel;
                const scaleWidthMM = scaleWidthPixels * (mapWidth / map.getSize().x);
    
                doc.setLineWidth(0.5);
                doc.rect(panelX, panelY, scaleWidthMM, 2);
                doc.setFontSize(7);
                doc.text('0', panelX, panelY + 5);
                doc.text(`${bestScaleDistanceKm} km`, panelX + scaleWidthMM, panelY + 5, {align: 'right'});
                panelY += 15;
    
    
                // Legend
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(10);
                doc.text('Legend', panelX, panelY);
                panelY += 5;
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8);
    
                // Biodiversity Points Legend
                const bioPointTypes = [...new Set(visibleFeatures.map(f => f.properties.type))];
                if (bioPointTypes.includes(BiodiversityType.Flora)) {
                    doc.setFillColor(16, 185, 129); // emerald-500
                    doc.circle(panelX + 2, panelY, 1.5, 'F');
                    doc.text('Flora', panelX + 5, panelY + 1.5);
                    panelY += 5;
                }
                if (bioPointTypes.includes(BiodiversityType.Fauna)) {
                    doc.setFillColor(59, 130, 246); // blue-500
                    doc.circle(panelX + 2, panelY, 1.5, 'F');
                    doc.text('Fauna', panelX + 5, panelY + 1.5);
                    panelY += 5;
                }
    
                // Boundary Layers Legend
                const uniqueBoundaries = [...new Map(visibleBoundaries.map(item => [item.properties.name, item])).values()];
                if(uniqueBoundaries.length > 0) {
                  panelY += 3;
                  doc.setFont('helvetica', 'bold');
                  doc.text('Boundary Layers', panelX, panelY);
                  panelY += 5;
                  doc.setFont('helvetica', 'normal');
    
                  uniqueBoundaries.forEach(b => {
                    const color = hexToRgb(b.properties.color || '#ff0000');
                    if (color) {
                        doc.setFillColor(color.r, color.g, color.b);
                        doc.rect(panelX + 1, panelY - 2, 3, 3, 'F');
                        doc.text(b.properties.name, panelX + 5, panelY + 1.5);
                        panelY += 5;
                    }
                  });
                }
    
                // --- Tables on a new page ---
                if (visibleFeatures.length > 0 || visibleBoundaries.length > 0) {
                    doc.addPage();
                    let tableY = margin;
    
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(16);
                    doc.text('Attribute Data', pageWidth / 2, tableY, { align: 'center' });
                    tableY += titleHeight;
    
                    if (visibleFeatures.length > 0) {
                        doc.setFont('helvetica', 'bold');
                        doc.setFontSize(12);
                        doc.text('Biodiversity Records', margin, tableY);
                        tableY += 6;
    
                        const tableData = visibleFeatures.slice(0, 40).map(f => [
                            f.properties.species_name, f.properties.plot_name, f.properties.year, f.properties.type, f.properties.status, f.properties.type === 'Flora' ? (f.properties.tinggi_pohon != null ? f.properties.tinggi_pohon.toFixed(2) : 'N/A') : 'N/A',
                        ]);
    
                        autoTable(doc, {
                            head: [['Species Name', 'Plot', 'Year', 'Type', 'Status', "Tinggi Pohon (m)"]],
                            body: tableData,
                            startY: tableY,
                            theme: 'striped', margin: { left: margin, right: margin },
                            styles: { fontSize: 7, cellPadding: 1.5 }, headStyles: { fillColor: [22, 163, 74], fontSize: 7.5 }
                        });
                        tableY = (doc as any).lastAutoTable.finalY;
    
                        if (visibleFeatures.length > 40) {
                            doc.setFontSize(8);
                            doc.text(`...and ${visibleFeatures.length - 40} more records.`, margin, tableY + 4);
                        }
                        tableY += 10;
                    }
    
                    if (visibleBoundaries.length > 0) {
                        doc.setFont('helvetica', 'bold');
                        doc.setFontSize(12);
                        doc.text('Boundary Features', margin, tableY);
                        tableY += 6;
                        
                        const tableData = visibleBoundaries.slice(0, 40).map(f => [ f.properties.name, f.properties.feature_name || 'N/A' ]);
                        
                        autoTable(doc, {
                            head: [['Layer', 'Feature Name']],
                            body: tableData,
                            startY: tableY,
                            theme: 'striped', margin: { left: margin, right: margin },
                            styles: { fontSize: 7, cellPadding: 1.5 }, headStyles: { fillColor: [22, 163, 74], fontSize: 7.5 }
                        });
                        tableY = (doc as any).lastAutoTable.finalY;
    
                        if (visibleBoundaries.length > 40) {
                             doc.setFontSize(8);
                             doc.text(`...and ${visibleBoundaries.length - 40} more features.`, margin, tableY + 4);
                        }
                    }
                }
                
                doc.save(`biodiversity_map_${new Date().toISOString().slice(0,10)}.pdf`);
    
            } catch (error) {
                console.error("Failed to generate PDF:", error);
                alert("Sorry, there was an error creating the PDF. Please try again.");
            } finally {
                controlsToHide?.forEach(el => (el as HTMLElement).style.display = 'block');
                setIsDownloading(false);
                 // It's good practice to ensure the map is valid after all this.
                map.invalidateSize(); 
            }
        };

        // Wait for the map to be in a ready state before proceeding.
        map.whenReady(() => {
            // Invalidate size to ensure dimensions are correct before capture.
            map.invalidateSize();
            
            // The key part: listen for the 'load' event on the tile layer, which
            // fires when all visible tiles have been loaded. This is event-driven
            // and more reliable than a fixed timeout.
            tileLayer.once('load', () => {
                captureAndFinish();
            });
    
            // Trigger a redraw of the tile layer. This ensures that if tiles are
            // missing or need updating, they will be fetched, which in turn
            // guarantees our 'load' event listener will be called.
            tileLayer.redraw();
        });
    };

    useEffect(() => {
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const showAttributeTable = currentZoom >= 10;

    // Build Supercluster index when data changes (points only)
    type ClusterProps = { id?: number | string };
    const superclusterIndex = useMemo(() => {
        if (!geojsonData || !geojsonData.features) return null as Supercluster<ClusterProps> | null;
        featureIndexRef.current.clear();
        const points: Feature<Point, ClusterProps>[] = [];
        for (const f of geojsonData.features) {
            if (f.geometry.type !== 'Point') continue;
            if (f.id != null) featureIndexRef.current.set(f.id, f);
            const [lng, lat] = f.geometry.coordinates as [number, number];
            points.push({ type: 'Feature', properties: { id: f.id }, geometry: { type: 'Point', coordinates: [lng, lat] } });
        }
        const idx = new Supercluster<ClusterProps>({ radius: CLUSTER_RADIUS, maxZoom: CLUSTER_MAX_ZOOM, minPoints: 2 });
        idx.load(points);
        return idx;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [geojsonData?.features && JSON.stringify(geojsonData.features.map(f => f.geometry.type === 'Point' ? [f.id, f.geometry.coordinates] : [f.id]))]);

    const ensureClusterLayer = () => {
        const map = mapRef.current;
        if (!map) return null as L.LayerGroup | null;
        if (!clusterLayerRef.current) {
            clusterLayerRef.current = L.layerGroup().addTo(map);
        }
        return clusterLayerRef.current;
    };

    // Create a marker for a single feature (non-cluster) and bind existing popup logic
    const createFeatureMarker = (f: BiodiversityFeature, zoom: number): L.Layer | null => {
        if (f.geometry.type !== 'Point') return null;
        const [lng, lat] = f.geometry.coordinates as [number, number];
        // Gunakan circleMarker (canvas) untuk performa pada zoom menengah;
        // gunakan DOM marker (ikon React) hanya saat zoom sangat dekat.
        if (zoom < DOM_MARKER_MIN_ZOOM) {
            // Titik merah ringan ala Google Earth (canvas)
            const cm = L.circleMarker([lat, lng], {
                radius: 4,
                color: 'transparent',
                weight: 0,
                opacity: 1,
                fillColor: '#ff3b30',
                fillOpacity: 0.9,
            }, { renderer: canvasRenderer as any });
            onEachFeature(f, cm);
            (cm as any).feature = f;
            return cm;
        } else {
            const markerLayer = pointToLayer({ type: 'Feature', properties: f.properties, geometry: { type: 'Point', coordinates: [lng, lat] } } as any, [lat, lng]);
            if (!(markerLayer instanceof L.Marker)) return null;
            onEachFeature(f, markerLayer);
            (markerLayer as any).feature = f;
            return markerLayer;
        }
    };

    // Render clusters/points for the current viewport & zoom
    const updateClusters = useCallback(() => {
        const map = mapRef.current;
        if (!map || !superclusterIndex) return;
        const layer = ensureClusterLayer();
        if (!layer) return;
        layer.clearLayers();
        markersByIdRef.current.clear();

        const b = map.getBounds();
        const bbox: [number, number, number, number] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
        const z = Math.round(map.getZoom());
        const clusters = superclusterIndex.getClusters(bbox, z);

        clusters.forEach((c: any) => {
            const [lng, lat] = c.geometry.coordinates as [number, number];
            if (c.properties.cluster) {
                const count = c.properties.point_count as number;
                const html = `<div class=\"flex items-center justify-center rounded-full bg-emerald-600 text-white text-[12px] font-bold shadow-md\" style=\"width:32px;height:32px;\">${count}</div>`;
                const m = L.marker([lat, lng], { icon: L.divIcon({ html, className: 'border-0 bg-transparent', iconSize: [32, 32] }) });
                m.on('click', () => {
                    const nextZoom = Math.min(superclusterIndex.getClusterExpansionZoom(c.properties.cluster_id), 20);
                    map.flyTo([lat, lng], nextZoom, { duration: 0.7 });
                });
                layer.addLayer(m);
            } else {
                const id = c.properties.id as number | string | undefined;
                if (id == null) return;
                const f = featureIndexRef.current.get(id);
                if (!f) return;
                const m = createFeatureMarker(f, z);
                if (m) {
                    layer.addLayer(m);
                    markersByIdRef.current.set(id, m);
                }
            }
        });
    }, [superclusterIndex, onEachFeature]);

    const debouncedUpdateClusters = useMemo(() => debounce(updateClusters, 150), [updateClusters]);

    // Sync clusters with map interactions
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;
        const onMove = () => debouncedUpdateClusters();
        map.whenReady(() => debouncedUpdateClusters());
        map.on('moveend zoomend', onMove);
        return () => {
            map.off('moveend zoomend', onMove);
        };
    }, [debouncedUpdateClusters]);

    // Redraw when index/data changes
    useEffect(() => {
        debouncedUpdateClusters();
    }, [superclusterIndex, debouncedUpdateClusters]);
    
    const BasemapSwitcherPanel = () => (
      <div className="absolute top-14 right-3 z-[1000] w-64 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 basemap-switcher-panel">
        <div className="p-2 border-b border-gray-200 dark:border-gray-600">
          <h4 className="font-bold text-sm text-center text-gray-800 dark:text-white">Peta Dasar</h4>
        </div>
        <ul className="p-2 space-y-2 max-h-80 overflow-y-auto">
          {Object.entries(BASEMAPS).map(([key, { name, thumbnail }]) => (
            <li
              key={key}
              onClick={() => {
                setSelectedBasemap(key);
                setIsBasemapSwitcherVisible(false);
              }}
              className={`flex items-center space-x-3 p-2 rounded-md cursor-pointer transition-colors ${
                selectedBasemap === key
                  ? 'bg-emerald-100 dark:bg-emerald-800 ring-2 ring-emerald-500'
                  : 'hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              <img
                src={thumbnail}
                alt={name}
                className="w-16 h-16 object-cover rounded-md border border-gray-300 dark:border-gray-600 bg-gray-200 dark:bg-gray-700"
                onError={(e) => {
                  e.currentTarget.src = getFallbackThumbnailSvg(key);
                  e.currentTarget.onerror = null; // Prevent infinite loop if fallback fails
                }}
              />
              <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{name}</span>
            </li>
          ))}
        </ul>
      </div>
    );

    return (
         <div ref={mapContainerRef} className="relative h-full w-full bg-white dark:bg-gray-800">
             <div className="absolute top-3 right-3 z-[1000] flex flex-col space-y-2 map-controls-group">
                <button
                    onClick={() => setIsBasemapSwitcherVisible(v => !v)}
                    className="p-1.5 bg-white dark:bg-gray-800 rounded-md shadow-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    title="Change basemap"
                    aria-label="Change basemap"
                >
                    <LayersIcon className="w-5 h-5" />
                </button>
                <button
                    onClick={toggleFullscreen}
                    disabled={isTogglingFullscreen}
                    className="p-1.5 bg-white dark:bg-gray-800 rounded-md shadow-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
                    title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                >
                    {isFullscreen ? <ExitFullscreenIcon className="w-5 h-5" /> : <EnterFullscreenIcon className="w-5 h-5" />}
                </button>
                {showAttributeTable && !isAttributeTableVisible && (
                     <button
                        onClick={() => setIsAttributeTableVisible(true)}
                        className="p-1.5 bg-white dark:bg-gray-800 rounded-md shadow-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        title="Show attribute table"
                        aria-label="Show attribute table"
                    >
                        <TableIcon className="w-5 h-5" />
                    </button>
                )}
                 <button
                    onClick={handleDownloadPdf}
                    disabled={isDownloading}
                    className="p-1.5 bg-white dark:bg-gray-800 rounded-md shadow-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50 disabled:cursor-wait"
                    title="Download Map as PDF"
                    aria-label="Download Map as PDF"
                >
                    {isDownloading ? <div className="w-5 h-5 animate-spin rounded-full border-2 border-transparent border-t-emerald-500"></div> : <DownloadIcon className="w-5 h-5" />}
                </button>
             </div>
             
            {isBasemapSwitcherVisible && <BasemapSwitcherPanel />}

            {showAttributeTable && isAttributeTableVisible && (
                <AttributeTableOverlay features={visibleFeatures} visibleBoundaries={visibleBoundaries} onClose={() => setIsAttributeTableVisible(false)} theme={theme} onFeatureClick={zoomToFeature}/>
            )}

            { /* Hitung batas zoom berdasarkan basemap terpilih (izinkan overzoom +2 level) */ }
            <MapContainer ref={mapRef} center={position} zoom={5} maxZoom={Math.min((BASEMAPS[selectedBasemap]?.maxNativeZoom ?? 19) + 2, 22)} style={{ height: '100%', width: '100%', backgroundColor: '#1f2937', borderRadius: '0.5rem' }} renderer={canvasRenderer}>
                <TileLayer
                    ref={tileLayerRef}
                    key={selectedBasemap}
                    attribution={BASEMAPS[selectedBasemap].attribution}
                    url={BASEMAPS[selectedBasemap].url}
                    maxZoom={Math.min((BASEMAPS[selectedBasemap]?.maxNativeZoom ?? 19) + 2, 22)}
                    maxNativeZoom={BASEMAPS[selectedBasemap]?.maxNativeZoom ?? 19}
                    noWrap={true}
                />
                {/* Biodiversity points are rendered via Supercluster layer for performance */}
                {boundaryLayerData && <GeoJSON ref={boundaryGeoJsonRef} key={'boundary-' + JSON.stringify(boundaryLayerData) + '-' + isAuthenticated} data={boundaryLayerData as any} style={boundaryStyle as any} onEachFeature={onEachBoundaryFeature as any} />}
                <MapEventsHandler 
                    geojsonData={geojsonData} 
                    boundaryLayerData={boundaryLayerData} 
                    setVisibleFeatures={setVisibleFeatures} 
                    setVisibleBoundaries={setVisibleBoundaries}
                    setCurrentZoom={setCurrentZoom} 
                />
            </MapContainer>
        </div>
    );
});

export default InteractiveMap;
