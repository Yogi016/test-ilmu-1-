import React, { useState } from 'react';
import { Feature, Point } from 'geojson';
import { motion } from 'framer-motion';
import DataUploader from './DataUploader';
import CsvUploader from './CsvUploader';
import DataTable from './DataTable';
import IndividualShpUploader from './IndividualShpUploader';
import ManualEntryForm from './ManualEntryForm';
import FieldMappingModal from './FieldMappingModal';
import ChangePasswordForm from './ChangePasswordForm';
import RequestManagement from './RequestManagement'; // New import
import SectionCard from './SectionCard';
import TrashIcon from '@/components/icons/TrashIcon';
import DatabaseExportIcon from '@/components/icons/DatabaseExportIcon';
import DocumentIcon from '@/components/icons/DocumentIcon';
import CsvIcon from '@/components/icons/CsvIcon';
import LayersIcon from '@/components/icons/LayersIcon';
import FilePlusIcon from '@/components/icons/FilePlusIcon';
import TableIcon from '@/components/icons/TableIcon';
import KeyIcon from '@/components/icons/KeyIcon';
import ShieldCheckIcon from '@/components/icons/ShieldCheckIcon';
import { PROJECTIONS_GROUPED } from '../utils/projections';
import EyeIcon from '@/components/icons/EyeIcon';
import EyeSlashIcon from '@/components/icons/EyeSlashIcon';
import ClipboardDocumentCheckIcon from '@/components/icons/ClipboardDocumentCheckIcon';

import { BiodiversityFeature, BiodiversityData, BoundaryLayerFeature, BiodiversityType } from '../types';

interface DataManagementPageProps {
  onDataUploaded: (data: BiodiversityFeature[], clearFirst: boolean) => void;
  setLoading: (loading: boolean) => void;
  allFeatures: BiodiversityFeature[];
  onEdit: (record: BiodiversityFeature) => void;
  onDelete: (id: number) => void;
  onTriggerClearSpecies: () => void;
  allBoundaries: BoundaryLayerFeature[];
  onBoundaryUpload: (data: BoundaryLayerFeature[]) => void;
  onTriggerClearBoundaries: () => void;
  onDeleteBoundary: (name: string) => void;
  onBoundaryColorChange: (name: string, color: string) => void;
  onPasswordChange: (newPassword: string) => Promise<void>;
  currentAdminPassword?: string;
  onExportPdfReport: () => void;
  onExportCsv: () => void;
  onExportJsonBackup: () => void;
  onBoundaryVisibilityChange: (name: string, isVisible: boolean) => void;
  boundaryVisibility: Record<string, boolean>;
}

const BOUNDARY_COLORS = ['#f43f5e', '#3b82f6', '#f97316', '#8b5cf6', '#22c55e', '#eab308', '#14b8a6', '#d946ef', '#0ea5e9'];

const DataManagementPage: React.FC<DataManagementPageProps> = ({ 
  onDataUploaded, 
  setLoading, 
  allFeatures, 
  onEdit, 
  onDelete,
  onTriggerClearSpecies,
  allBoundaries,
  onBoundaryUpload,
  onTriggerClearBoundaries,
  onDeleteBoundary,
  onBoundaryColorChange,
  onPasswordChange,
  currentAdminPassword,
  onExportPdfReport,
  onExportCsv,
  onExportJsonBackup,
  onBoundaryVisibilityChange,
  boundaryVisibility,
}) => {
  const [clearFirst, setClearFirst] = useState(false);
  const [activeTab, setActiveTab] = useState('zip');
  const [boundaryUploadTab, setBoundaryUploadTab] = useState<'zip' | 'individual'>('zip');
  const [sourceProjection, setSourceProjection] = useState('EPSG:4326');
  const [boundarySourceProjection, setBoundarySourceProjection] = useState('EPSG:4326');
  const [pendingFeatures, setPendingFeatures] = useState<BiodiversityFeature[] | null>(null);
  const [isMappingModalOpen, setIsMappingModalOpen] = useState(false);

  const [boundaryLayerName, setBoundaryLayerName] = useState('');
  const [pendingBoundaryFeatures, setPendingBoundaryFeatures] = useState<Feature[] | null>(null);

  const handleFeaturesParsed = (features: BiodiversityFeature[]) => {
    if (features && features.length > 0) {
      setPendingFeatures(features);
      setIsMappingModalOpen(true);
    } else {
      alert("No features found in the uploaded file.");
    }
  };

  const handleBoundaryFeaturesParsed = (features: Feature[]) => {
      if (features && features.length > 0) {
          setPendingBoundaryFeatures(features);
          alert(`${features.length} features parsed for the boundary layer. Please name it and click save.`);
      } else {
          alert("No features found in the uploaded file.");
      }
  };

  const handleSaveBoundary = () => {
    if (!pendingBoundaryFeatures) {
        alert("Please upload a file first.");
        return;
    }
    if (!boundaryLayerName.trim()) {
        alert("Please provide a name for the boundary layer.");
        return;
    }

    const existingBoundaryNames = [...new Set(allBoundaries.map(f => f.properties.name))];
    if (existingBoundaryNames.includes(boundaryLayerName.trim())) {
        alert(`A boundary layer with the name "${boundaryLayerName.trim()}" already exists. Please choose a unique name.`);
        return;
    }
    const newColor = BOUNDARY_COLORS[existingBoundaryNames.length % BOUNDARY_COLORS.length];

    const namedFeatures: BoundaryLayerFeature[] = pendingBoundaryFeatures.map((feature, index) => {
        const newFeature = { ...feature };
        newFeature.properties = {
            ...(newFeature.properties || {}),
            name: boundaryLayerName.trim(),
            feature_name: `${boundaryLayerName.trim()} - Feature ${index + 1}`,
            color: newColor
        };
        return newFeature as BoundaryLayerFeature;
    });
    
    onBoundaryUpload(namedFeatures);
    setBoundaryLayerName('');
    setPendingBoundaryFeatures(null);
  };

  const handleMappingConfirm = (mappings: { [key: string]: string }) => {
    if (!pendingFeatures) return;

    setLoading(true);
    try {
      const transformedFeatures = pendingFeatures
        .filter((feature): feature is BiodiversityFeature & { geometry: Point } => {
          if (!feature.geometry || feature.geometry.type !== 'Point') {
            return false;
          }
          const coords = feature.geometry.coordinates;
          return Array.isArray(coords) && coords.length === 2 && !isNaN(coords[0]) && !isNaN(coords[1]);
        })
        .map(feature => {
            const newProperties: Partial<BiodiversityData> = {};
            
            newProperties.species_name = String(feature.properties[mappings.species_name] ?? '');
            newProperties.plot_name = String(feature.properties[mappings.plot_name] ?? '');
            newProperties.year = parseInt(String(feature.properties[mappings.year] ?? '0'), 10) || new Date().getFullYear();
            
            const typeValueRaw = String(feature.properties[mappings.type] ?? '').toLowerCase();
            let finalType: BiodiversityType;
            if (typeValueRaw.includes('flora') || typeValueRaw.includes('pohon')) {
                finalType = BiodiversityType.Flora;
            } else if (typeValueRaw.includes('fauna') || typeValueRaw.includes('hewan')) {
                finalType = BiodiversityType.Fauna;
            } else {
                finalType = BiodiversityType.Flora; // Default to Flora
            }
            newProperties.type = finalType;

            const statusValue = String(feature.properties[mappings.status] ?? 'Common').toLowerCase();
            newProperties.status = statusValue.charAt(0).toUpperCase() + statusValue.slice(1) as BiodiversityData['status'];
            
            if (newProperties.type === BiodiversityType.Flora && mappings.tinggi_pohon) {
                const heightValue = feature.properties[mappings.tinggi_pohon];
                newProperties.tinggi_pohon = heightValue != null && !isNaN(parseFloat(String(heightValue))) ? parseFloat(String(heightValue)) : null;
            } else {
                newProperties.tinggi_pohon = null;
            }

            newProperties.longitude = feature.geometry.coordinates[0];
            newProperties.latitude = feature.geometry.coordinates[1];

            return {
              ...feature,
              properties: newProperties as BiodiversityData,
            };
      });

      if (transformedFeatures.length === 0) {
        alert("No valid point features could be mapped from the file. Please check your file's data, geometry, and field mappings.");
        setLoading(false);
        setIsMappingModalOpen(false);
        setPendingFeatures(null);
        return;
      }

      onDataUploaded(transformedFeatures, clearFirst);
    } catch (error) {
      console.error("Error during data transformation:", error);
      alert("An error occurred while transforming the data. Please check the console for details.");
      setLoading(false);
    } finally {
      setIsMappingModalOpen(false);
      setPendingFeatures(null);
    }
  };


  const handleManualAdd = (feature: BiodiversityFeature) => {
    onDataUploaded([feature], false);
  }
  
  const uniqueBoundaries = [...new Map(allBoundaries.map(item => [item.properties.name, item])).values()];

  const tabClasses = "px-3 py-2 font-medium text-sm rounded-md cursor-pointer transition-colors";
  const activeTabClasses = "bg-emerald-500 text-white";
  const inactiveTabClasses = "text-gray-500 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700";

  return (
    <>
      <FieldMappingModal
        isOpen={isMappingModalOpen}
        onClose={() => setIsMappingModalOpen(false)}
        onConfirm={handleMappingConfirm}
        features={pendingFeatures ?? []}
      />
      <div className="space-y-12">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">Data Management Hub</h2>
          <p className="mt-4 text-lg leading-8 text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            A central place to upload new data, manage boundary layers, export reports, and maintain the application database.
          </p>
        </div>

        <div className="space-y-12">
            <SectionCard
              icon={<ClipboardDocumentCheckIcon className="w-8 h-8"/>}
              title="Manage Analysis Requests"
              description="Review and respond to analysis requests submitted by users."
            >
              <RequestManagement setLoading={setLoading}/>
            </SectionCard>
            <SectionCard 
                icon={<UploadCloudIcon className="w-8 h-8"/>}
                title="Upload Biodiversity Data"
                description="Import species data via zipped Shapefile, individual files, or CSV. New data will be appended by default."
            >
              <div className="border-b border-gray-200 dark:border-gray-700">
                  <nav className="flex space-x-4" aria-label="Tabs">
                      <button onClick={() => setActiveTab('zip')} className={`${tabClasses} ${activeTab === 'zip' ? activeTabClasses : inactiveTabClasses}`}>Zipped Shapefile</button>
                      <button onClick={() => setActiveTab('individual')} className={`${tabClasses} ${activeTab === 'individual' ? activeTabClasses : inactiveTabClasses}`}>Individual Files</button>
                      <button onClick={() => setActiveTab('csv')} className={`${tabClasses} ${activeTab === 'csv' ? activeTabClasses : inactiveTabClasses}`}>CSV File</button>
                  </nav>
              </div>

              {(activeTab === 'zip' || activeTab === 'individual') && (
                  <div className="my-6 p-4 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-200 dark:border-gray-700">
                      <label htmlFor="projection-select" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                          Source File Coordinate System (CRS)
                      </label>
                      <select
                          id="projection-select"
                          name="projection"
                          value={sourceProjection}
                          onChange={(e) => setSourceProjection(e.target.value)}
                          className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm rounded-md"
                      >
                        {Object.entries(PROJECTIONS_GROUPED).map(([groupName, projections]) => (
                            <optgroup label={groupName} key={groupName} className="font-bold">
                                {Object.entries(projections).map(([code, name]) => (
                                    <option key={code} value={code}>{name} ({code})</option>
                                ))}
                            </optgroup>
                        ))}
                      </select>
                      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                          Select the projection of your source file. Data will be converted to WGS 84 (lat/lon).
                      </p>
                  </div>
              )}

              <div className="mt-6">
                  {activeTab === 'zip' && <DataUploader onFeaturesParsed={handleFeaturesParsed} setLoading={setLoading} sourceProjection={sourceProjection} />}
                  {activeTab === 'individual' && <IndividualShpUploader onFeaturesParsed={handleFeaturesParsed} setLoading={setLoading} sourceProjection={sourceProjection} />}
                  {activeTab === 'csv' && <CsvUploader onDataUploaded={(data) => onDataUploaded(data, clearFirst)} setLoading={setLoading} />}
              </div>
              
              <div className="mt-6 flex items-center justify-center space-x-2">
                  <input 
                      type="checkbox"
                      id="clearFirst"
                      checked={clearFirst}
                      onChange={(e) => setClearFirst(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <label htmlFor="clearFirst" className="text-sm text-gray-600 dark:text-gray-300">
                      Clear all existing species data before uploading
                  </label>
              </div>
            </SectionCard>

            <SectionCard
                icon={<LayersIcon className="w-8 h-8"/>}
                title="Manage Boundary Layers"
                description="Upload polygon layers like concession borders or management blocks. These are for display on the map."
            >
              <div className="space-y-4">
                <div>
                    <label htmlFor="boundary_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">New Boundary Name</label>
                    <input 
                        type="text" 
                        id="boundary_name"
                        value={boundaryLayerName}
                        onChange={(e) => setBoundaryLayerName(e.target.value)}
                        placeholder="e.g., Concession Area 2024"
                        className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                </div>

                <div className="border-b border-gray-200 dark:border-gray-700 pt-4">
                    <nav className="flex space-x-4" aria-label="Boundary Upload Tabs">
                        <button onClick={() => setBoundaryUploadTab('zip')} className={`${tabClasses} ${boundaryUploadTab === 'zip' ? activeTabClasses : inactiveTabClasses}`}>Zipped Shapefile</button>
                        <button onClick={() => setBoundaryUploadTab('individual')} className={`${tabClasses} ${boundaryUploadTab === 'individual' ? activeTabClasses : inactiveTabClasses}`}>Individual Files</button>
                    </nav>
                </div>

                <div className="my-6 p-4 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-200 dark:border-gray-700">
                    <label htmlFor="projection-select-boundary" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Source File Coordinate System (CRS)
                    </label>
                    <select
                        id="projection-select-boundary"
                        name="projection-boundary"
                        value={boundarySourceProjection}
                        onChange={(e) => setBoundarySourceProjection(e.target.value)}
                        className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm rounded-md"
                    >
                        {Object.entries(PROJECTIONS_GROUPED).map(([groupName, projections]) => (
                            <optgroup label={groupName} key={groupName} className="font-bold">
                                {Object.entries(projections).map(([code, name]) => (
                                    <option key={code} value={code}>{name} ({code})</option>
                                ))}
                            </optgroup>
                        ))}
                    </select>
                </div>
                
                <div className="mt-6">
                    {boundaryUploadTab === 'zip' && <DataUploader onFeaturesParsed={handleBoundaryFeaturesParsed} setLoading={setLoading} sourceProjection={boundarySourceProjection} />}
                    {boundaryUploadTab === 'individual' && <IndividualShpUploader onFeaturesParsed={handleBoundaryFeaturesParsed} setLoading={setLoading} sourceProjection={boundarySourceProjection} />}
                </div>

                <motion.button 
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleSaveBoundary}
                    disabled={!pendingBoundaryFeatures || !boundaryLayerName}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-emerald-500 disabled:bg-gray-400 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
                >
                    Save Boundary Layer
                </motion.button>
              </div>
              
              <div className="mt-8">
                  <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Existing Boundary Layers</h4>
                  {uniqueBoundaries.length > 0 ? (
                      <div className="space-y-4">
                        <div className="border rounded-lg border-gray-200 dark:border-gray-700">
                          <ul className="divide-y divide-gray-200 dark:divide-gray-700 max-h-72 overflow-y-auto">
                              {uniqueBoundaries.map(feature => {
                                  const name = feature.properties.name;
                                  const color = feature.properties.color || '#f43f5e';
                                  const isVisible = boundaryVisibility[name] !== false;
                                  return (
                                      <li key={name} className="px-4 py-3">
                                          <div className="flex justify-between items-center">
                                              <span className="font-medium text-gray-800 dark:text-gray-200">{name}</span>
                                              <div className="flex items-center gap-x-2">
                                                  <button
                                                      onClick={() => onBoundaryVisibilityChange(name, !isVisible)}
                                                      className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-600 transition flex-shrink-0"
                                                      aria-label={isVisible ? `Hide ${name} layer` : `Show ${name} layer`}
                                                      title={isVisible ? `Hide layer` : `Show layer`}
                                                  >
                                                      {isVisible ? <EyeIcon className="w-5 h-5" /> : <EyeSlashIcon className="w-5 h-5" />}
                                                  </button>
                                                  <button
                                                      onClick={() => {
                                                          if (confirm(`Are you sure you want to delete the "${name}" boundary layer? This action cannot be undone.`)) {
                                                              onDeleteBoundary(name);
                                                          }
                                                      }}
                                                      className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300 p-1 rounded-full hover:bg-red-100 dark:hover:bg-gray-600 transition flex-shrink-0"
                                                      aria-label={`Delete ${name} boundary layer`}
                                                  >
                                                      <TrashIcon className="w-5 h-5" />
                                                  </button>
                                              </div>
                                          </div>
                                          <div className="mt-3 flex items-center gap-2 flex-wrap">
                                              {BOUNDARY_COLORS.map(swatchColor => (
                                                  <button
                                                      key={swatchColor}
                                                      type="button"
                                                      onClick={() => onBoundaryColorChange(name, swatchColor)}
                                                      className={`w-7 h-7 rounded-md border-2 transition-all focus:outline-none ${
                                                          color === swatchColor ? 'ring-2 ring-offset-2 ring-emerald-500 dark:ring-offset-gray-800 border-white dark:border-gray-800' : 'border-transparent hover:border-gray-400 dark:hover:border-gray-500'
                                                      }`}
                                                      style={{ backgroundColor: swatchColor }}
                                                      title={swatchColor}
                                                      aria-label={`Set color to ${swatchColor}`}
                                                  />
                                              ))}
                                              <div className="relative w-7 h-7 rounded-md border border-gray-300 dark:border-gray-600 overflow-hidden" title="Custom color">
                                                  <div 
                                                      className="w-full h-full pointer-events-none"
                                                      style={{backgroundColor: color}}
                                                  />
                                                  <input
                                                      type="color"
                                                      value={color}
                                                      onChange={(e) => onBoundaryColorChange(name, e.target.value)}
                                                      className="absolute top-0 left-0 w-full h-full opacity-0 cursor-pointer"
                                                      aria-label="Choose a custom color"
                                                  />
                                              </div>
                                          </div>
                                      </li>
                                  );
                              })}
                          </ul>
                        </div>
                      </div>
                  ) : (
                      <p className="text-sm text-gray-500 dark:text-gray-400">No boundary layers have been uploaded.</p>
                  )}
              </div>
            </SectionCard>
            
            <SectionCard
                icon={<FilePlusIcon className="w-8 h-8" />}
                title="Add Manual Record"
                description="Add a single Flora or Fauna record directly to the database without needing a file."
            >
                <ManualEntryForm onAddRecord={handleManualAdd} />
            </SectionCard>
            
            <SectionCard
                icon={<TableIcon className="w-8 h-8" />}
                title="Database Records"
                description={`View, edit, or delete individual records. Currently showing ${allFeatures.length} total records.`}
            >
                <DataTable data={allFeatures} onEdit={onEdit} onDelete={onDelete} />
            </SectionCard>
            
            <SectionCard
                icon={<DatabaseExportIcon className="w-8 h-8" />}
                title="Database Export & Maintenance"
                description="Create backups or export data for analysis. Select the format that best suits your needs."
            >
              <div className="space-y-4">
                <div className="flex flex-col md:flex-row items-start md:items-center gap-4 p-4 border rounded-lg border-gray-200 dark:border-gray-700">
                    <DocumentIcon className="w-8 h-8 text-emerald-500 flex-shrink-0" />
                    <div className="flex-grow">
                        <h4 className="font-semibold text-gray-800 dark:text-gray-200">PDF Report</h4>
                        <p className="text-sm text-gray-500 dark:text-gray-400">Generates a printable report with tables of all data. Ideal for formal documentation.</p>
                    </div>
                    <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={onExportPdfReport} className="inline-flex items-center justify-center w-full md:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-emerald-500 flex-shrink-0">
                        Export PDF
                    </motion.button>
                </div>
                <div className="flex flex-col md:flex-row items-start md:items-center gap-4 p-4 border rounded-lg border-gray-200 dark:border-gray-700">
                    <CsvIcon className="w-8 h-8 text-blue-500 flex-shrink-0" />
                    <div className="flex-grow">
                        <h4 className="font-semibold text-gray-800 dark:text-gray-200">CSV Files</h4>
                        <p className="text-sm text-gray-500 dark:text-gray-400">Exports data into separate CSV files. Best for use in spreadsheet software like Excel.</p>
                    </div>
                    <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={onExportCsv} className="inline-flex items-center justify-center w-full md:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-blue-500 flex-shrink-0">
                        Export CSV
                    </motion.button>
                </div>
                <div className="flex flex-col md:flex-row items-start md:items-center gap-4 p-4 border rounded-lg border-gray-200 dark:border-gray-700">
                    <DatabaseExportIcon className="w-8 h-8 text-gray-500 flex-shrink-0" />
                    <div className="flex-grow">
                        <h4 className="font-semibold text-gray-800 dark:text-gray-200">JSON Backup</h4>
                        <p className="text-sm text-gray-500 dark:text-gray-400">Creates a complete, raw backup of the database. For restoring the application state.</p>
                    </div>
                    <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={onExportJsonBackup} className="inline-flex items-center justify-center w-full md:w-auto px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white font-bold rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-gray-500 flex-shrink-0">
                        Export JSON
                    </motion.button>
                </div>
              </div>
            </SectionCard>

            <SectionCard
                icon={<KeyIcon className="w-8 h-8" />}
                title="Security"
                description="Manage application access and perform critical data operations."
            >
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  <div className="py-6">
                    <ChangePasswordForm
                      currentAdminPassword={currentAdminPassword}
                      onPasswordChanged={onPasswordChange}
                    />
                  </div>
                  {/* Danger Zone */}
                  <div className="pt-6">
                      <h4 className="text-lg font-semibold text-red-600 dark:text-red-500 flex items-center gap-x-2"><ShieldCheckIcon className="w-6 h-6"/> Danger Zone</h4>
                      <p className="text-sm text-gray-500 dark:text-gray-400 my-2">These actions are permanent and cannot be undone. Please proceed with caution.</p>
                      <div className="flex flex-wrap gap-4 mt-4">
                        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                          onClick={onTriggerClearSpecies}
                          className="inline-flex items-center gap-x-2 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-red-500 disabled:bg-red-400/50 disabled:cursor-not-allowed"
                          disabled={allFeatures.length === 0}
                        >
                          <TrashIcon className="w-5 h-5" />
                          Clear All Species Data
                        </motion.button>
                        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                          onClick={onTriggerClearBoundaries}
                          className="inline-flex items-center gap-x-2 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-red-500 disabled:bg-red-400/50 disabled:cursor-not-allowed"
                          disabled={allBoundaries.length === 0}
                        >
                          <TrashIcon className="w-5 h-5" />
                          Clear All Boundary Layers
                        </motion.button>
                      </div>
                  </div>
              </div>
            </SectionCard>
        </div>
      </div>
    </>
  );
};

export default DataManagementPage;

const UploadCloudIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" />
  </svg>
);
