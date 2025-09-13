


import proj4 from 'proj4';
import { Geometry, Polygon, MultiPolygon } from 'geojson';
import { BiodiversityGeoJSON, BoundaryLayerFeature } from '../types';
import area from '@turf/area';


// Centralized projection definitions, now with explicit ellipsoid for robustness.
export const PROJ_DEFS: { [key: string]: string } = {
  'EPSG:4326': '+proj=longlat +datum=WGS84 +no_defs',
  'EPSG:32646': '+proj=utm +zone=46 +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32647': '+proj=utm +zone=47 +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32648': '+proj=utm +zone=48 +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32649': '+proj=utm +zone=49 +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32650': '+proj=utm +zone=50 +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32651': '+proj=utm +zone=51 +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32652': '+proj=utm +zone=52 +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32653': '+proj=utm +zone=53 +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32654': '+proj=utm +zone=54 +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32746': '+proj=utm +zone=46 +south +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32747': '+proj=utm +zone=47 +south +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32748': '+proj=utm +zone=48 +south +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32749': '+proj=utm +zone=49 +south +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32750': '+proj=utm +zone=50 +south +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32751': '+proj=utm +zone=51 +south +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32752': '+proj=utm +zone=52 +south +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32753': '+proj=utm +zone=53 +south +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
  'EPSG:32754': '+proj=utm +zone=54 +south +ellps=WGS84 +datum=WGS84 +units=m +no_defs',
};

// Grouped projections for UI dropdowns.
export const PROJECTIONS_GROUPED = {
  'Geographic': {
    'EPSG:4326': 'WGS 84',
  },
  'UTM Northern Hemisphere': {
    'EPSG:32646': 'UTM Zone 46N (WGS 84)',
    'EPSG:32647': 'UTM Zone 47N (WGS 84)',
    'EPSG:32648': 'UTM Zone 48N (WGS 84)',
    'EPSG:32649': 'UTM Zone 49N (WGS 84)',
    'EPSG:32650': 'UTM Zone 50N (WGS 84)',
    'EPSG:32651': 'UTM Zone 51N (WGS 84)',
    'EPSG:32652': 'UTM Zone 52N (WGS 84)',
    'EPSG:32653': 'UTM Zone 53N (WGS 84)',
    'EPSG:32654': 'UTM Zone 54N (WGS 84)',
  },
  'UTM Southern Hemisphere': {
    'EPSG:32746': 'UTM Zone 46S (WGS 84)',
    'EPSG:32747': 'UTM Zone 47S (WGS 84)',
    'EPSG:32748': 'UTM Zone 48S (WGS 84)',
    'EPSG:32749': 'UTM Zone 49S (WGS 84)',
    'EPSG:32750': 'UTM Zone 50S (WGS 84)',
    'EPSG:32751': 'UTM Zone 51S (WGS 84)',
    'EPSG:32752': 'UTM Zone 52S (WGS 84)',
    'EPSG:32753': 'UTM Zone 53S (WGS 84)',
    'EPSG:32754': 'UTM Zone 54S (WGS 84)',
  },
};

// Centralized transformation function.
export const transformGeoJSON = (geojson: BiodiversityGeoJSON, sourceProj: string): BiodiversityGeoJSON => {
    if (sourceProj === 'EPSG:4326') {
        return geojson;
    }

    const sourceProjDef = PROJ_DEFS[sourceProj];
    const targetProjDef = PROJ_DEFS['EPSG:4326'];

    if (!sourceProjDef) {
        console.error(`Unknown source projection: ${sourceProj}`);
        return geojson; // Return original data if projection is unknown
    }

    const transformer = proj4(sourceProjDef, targetProjDef);

    const transformCoordinates = (geometry: Geometry): Geometry => {
        if (!geometry || !(geometry as any).coordinates) {
            return geometry;
        }

        const transform = (coords: any[]): any[] => {
            if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
                return transformer.forward(coords);
            }
            return coords.map(transform);
        };
        
        return {
            ...geometry,
            coordinates: transform((geometry as any).coordinates),
        } as Geometry;
    };
    
    const reprojectedFeatures = geojson.features.map((feature: any) => ({
        ...feature,
        geometry: transformCoordinates(feature.geometry),
    }));
    
    return { ...geojson, features: reprojectedFeatures };
}


/**
 * Calculates the area of a GeoJSON feature in hectares using Turf.js.
 * Turf.js correctly calculates the geodesic area from WGS84 coordinates (latitude/longitude).
 * @param {BoundaryLayerFeature} feature - The GeoJSON feature with a Polygon or MultiPolygon geometry.
 * @returns {number} The calculated area in hectares, or 0 if calculation fails.
 */
export const calculatePolygonAreaHa = (feature: BoundaryLayerFeature): number => {
  if (!feature.geometry || (feature.geometry.type !== 'Polygon' && feature.geometry.type !== 'MultiPolygon')) {
    console.error("Area calculation requires a Polygon or MultiPolygon geometry.");
    return 0;
  }

  try {
    // Turf.js's area function takes a GeoJSON feature and returns the area in square meters.
    // It correctly handles the Earth's curvature.
    const areaInMeters = area(feature);
    
    // Convert square meters to hectares (1 hectare = 10,000 square meters).
    const areaInHectares = areaInMeters / 10000;
    
    return areaInHectares;

  } catch (e) {
    console.error("Failed to calculate polygon area with Turf.js:", e);
    return 0;
  }
};
