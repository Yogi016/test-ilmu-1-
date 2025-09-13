import { Feature, Geometry, GeoJsonObject, FeatureCollection } from 'geojson';

export enum BiodiversityType {
  Flora = 'Flora',
  Fauna = 'Fauna',
}

export type ConservationStatus = 'Endemic' | 'Endangered' | 'Protected' | 'Common';
export type FloraCondition = 'Sehat' | 'Sakit' | 'Mati';

export interface Photo {
  id: number;
  biodiversity_record_id: number;
  image_url: string;
  capture_date: string; // in YYYY-MM-DD format
}

export interface BiodiversityData {
  plot_name: string;
  year: number;
  type: BiodiversityType;
  species_name: string;
  tinggi_pohon?: number | null; // Tree Height in meters
  h_index?: number; // From database, used for H' Index display
  status: ConservationStatus;
  latitude?: number; // Optional, might not be in all original features
  longitude?: number; // Optional, might not be in all original features
  photos?: Photo[]; // An array of associated photos
  condition?: FloraCondition | null; // Condition for Flora
}

export type BiodiversityFeature = Feature<Geometry, BiodiversityData> & { id?: number };

export interface BiodiversityGeoJSON extends FeatureCollection<Geometry, BiodiversityData> {
  features: BiodiversityFeature[];
}

export interface BoundaryLayerData {
  name: string;
  feature_name?: string;
  color?: string;
}

export type BoundaryLayerFeature = Feature<Geometry, BoundaryLayerData> & { id?: number };

export interface BoundaryLayerGeoJSON extends FeatureCollection<Geometry, BoundaryLayerData> {
  features: BoundaryLayerFeature[];
}

export interface ChartDataPoint {
  name: string;
  [key: string]: string | number;
}

export interface StatusDataPoint {
  name: string;
  value: number;
}

export interface ProcessedData {
  speciesCount: ChartDataPoint[];
  statusData: StatusDataPoint[];
  totalSpecies: number;
  totalPlots: number;
  filteredGeoJSON: BiodiversityGeoJSON;
  uniqueYears: number[];
  survivalRateData: { yearRange: string; rate: number }[];
}

// Analysis Page Types
export interface VegetationClass {
  className: string;
  valueRange: string; // The value range for the index (e.g., "0.1 to 0.3" for NDVI)
  areaPercentage: number;
}

export interface HealthScore {
  className: string;
  score: number; // A score from 0 to 100
}

export interface GlossaryItem {
    term: string;
    definition: string;
}

export interface NdviAnalysisResult {
  vegetationClasses: VegetationClass[];
  boundaryFeature: BoundaryLayerFeature[];
  // New structured data from AI
  keyFindings: string[];
  potentialCauses: string[];
  recommendations: string[];
  healthScoreDistribution: HealthScore[];
  glossary: GlossaryItem[];
}

export interface EviAnalysisResult {
  vegetationClasses: VegetationClass[];
  boundaryFeature: BoundaryLayerFeature[];
  // New structured data from AI
  keyFindings: string[];
  potentialStressors: string[];
  recommendations: string[];
  healthScoreDistribution: HealthScore[];
  glossary: GlossaryItem[];
}

export interface LandCoverClassDistribution {
  className: string;
  areaPercentage: number;
}

export interface LandCoverChangeMatrixItem {
  from: string;
  to: string;
  areaPercentage: number;
}

export interface LandCoverAnalysisResult {
  boundaryFeature: BoundaryLayerFeature[];
  initialDistribution: LandCoverClassDistribution[];
  finalDistribution: LandCoverClassDistribution[];
  changeMatrix: LandCoverChangeMatrixItem[];
  // AI fields
  keyFindings: string[];
  potentialDrivers: string[];
  recommendations: string[];
  glossary: GlossaryItem[];
}

// New types for Carbon Project Analysis
export interface ProjectSummary {
  areaHa: number;
  location: string;
  estimatedInitialStock_tCO2e: number;
  feasibilityPotential: 'Potensi Tinggi' | 'Potensi Sedang' | 'Perlu Tinjauan Lanjut';
}

export interface LandCoverDistribution {
  className: 'Hutan Primer' | 'Hutan Sekunder' | 'Perkebunan' | 'Lahan Terbuka/Semak' | 'Lainnya';
  percentage: number;
}

export interface CreditPotential {
  type: 'REDD+' | 'A/R' | 'SFM';
  metricName: string;
  value: string;
  estimatedCredits_tCO2e_per_year: number;
}

export interface SrnChecklistItem {
  criterion: 'Additionality' | 'Baseline' | 'Permanence' | 'Legalitas';
  status: 'Pass' | 'Warning' | 'Needs Verification';
  assessment: string;
}

export interface CarbonProjectAnalysisResult {
  boundaryFeature: BoundaryLayerFeature[];
  projectName: string;
  projectType: 'REDD+' | 'A/R' | 'SFM';
  summary: ProjectSummary;
  landCoverDistribution: LandCoverDistribution[];
  creditPotential: CreditPotential;
  srnChecklist: SrnChecklistItem[];
}
