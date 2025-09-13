

import React, { useState } from 'react';
import { BiodiversityFeature, BiodiversityType, ConservationStatus, BiodiversityData, FloraCondition } from '../types';
import FilePlusIcon from './icons/FilePlusIcon';
import proj4 from 'proj4';
import { PROJECTIONS_GROUPED, PROJ_DEFS } from '../utils/projections';

const allProjections = Object.entries(PROJECTIONS_GROUPED).reduce((acc, [groupName, projections]) => {
    const isUtm = groupName.startsWith('UTM');
    const groupEntries = Object.entries(projections).reduce((groupAcc, [code, name]) => {
        groupAcc[code] = { name, isUtm };
        return groupAcc;
    }, {} as {[key: string]: { name: string; isUtm: boolean; }});
    return { ...acc, ...groupEntries };
}, {} as {[key: string]: { name: string; isUtm: boolean; }});


interface ManualEntryFormProps {
    onAddRecord: (record: BiodiversityFeature) => void;
}

interface ManualFormData extends Omit<BiodiversityData, 'latitude' | 'longitude' | 'condition' | 'tinggi_pohon'> {
    coord1: number; // For Longitude or Easting
    coord2: number; // For Latitude or Northing
    condition?: FloraCondition | null;
    tinggi_pohon?: number | null;
}

const initialFormData: ManualFormData = {
    plot_name: '',
    year: new Date().getFullYear(),
    type: BiodiversityType.Flora,
    species_name: '',
    tinggi_pohon: null,
    status: 'Common',
    coord1: 0,
    coord2: 0,
    condition: null,
};

const ManualEntryForm: React.FC<ManualEntryFormProps> = ({ onAddRecord }) => {
    const [formData, setFormData] = useState<ManualFormData>(initialFormData);
    const [sourceProjection, setSourceProjection] = useState('EPSG:4326');
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        let parsedValue: string | number | null = value;
        if(e.target.type === 'number') {
            parsedValue = value ? parseFloat(value) : 0;
        }
        if (name === 'condition' || name === 'tinggi_pohon') {
            parsedValue = value === '' ? null : parseFloat(value);
        }
        setFormData(prev => ({ ...prev, [name]: parsedValue as any }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccess(null);

        // Basic Validation
        if (!formData.species_name || !formData.plot_name) {
            setError("Species Name and Plot Name are required.");
            return;
        }
        
        let finalCoords: [number, number] = [formData.coord1, formData.coord2];

        if (sourceProjection !== 'EPSG:4326') {
            const sourceProjDef = PROJ_DEFS[sourceProjection];
            const targetProjDef = PROJ_DEFS['EPSG:4326'];
            if (!sourceProjDef) {
                setError(`Unknown source projection: ${sourceProjection}`);
                return;
            }
            try {
                const transformer = proj4(sourceProjDef, targetProjDef);
                finalCoords = transformer.forward(finalCoords) as [number, number];
            } catch (projError) {
                setError("Coordinate transformation failed. Check input values and selected CRS.");
                return;
            }
        }
        
        const [longitude, latitude] = finalCoords;
        if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
            setError("Invalid coordinates after conversion. Please check input values and selected CRS.");
            return;
        }

        const newFeature: BiodiversityFeature = {
            type: 'Feature',
            geometry: {
                type: 'Point',
                coordinates: [longitude, latitude]
            },
            properties: {
                plot_name: formData.plot_name,
                year: formData.year,
                type: formData.type,
                species_name: formData.species_name,
                tinggi_pohon: formData.type === BiodiversityType.Flora ? formData.tinggi_pohon : null,
                status: formData.status,
                condition: formData.type === BiodiversityType.Flora ? formData.condition : null,
                latitude: latitude,
                longitude: longitude,
            }
        };

        onAddRecord(newFeature);
        setSuccess(`Record for "${formData.species_name}" added successfully!`);
        setFormData(initialFormData); // Reset form

        setTimeout(() => setSuccess(null), 5000);
    };

    const statusOptions: ConservationStatus[] = ['Common', 'Endangered', 'Endemic', 'Protected'];
    const typeOptions: BiodiversityType[] = [BiodiversityType.Flora, BiodiversityType.Fauna];
    const floraConditionOptions: FloraCondition[] = ['Sehat', 'Sakit', 'Mati'];
    
    const { isUtm } = allProjections[sourceProjection];
    const coord1Label = isUtm ? 'Easting (X)' : 'Longitude';
    const coord2Label = isUtm ? 'Northing (Y)' : 'Latitude';

    return (
        <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700">
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2 flex items-center">
                <FilePlusIcon className="w-7 h-7 mr-3 text-emerald-500"/>
                Add Manual Record
            </h3>
            <p className="text-gray-500 dark:text-gray-400 mb-6">Add a single Flora or Fauna record directly to the database.</p>
            <form onSubmit={handleSubmit} className="space-y-4">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <div>
                        <label htmlFor="species_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Species Name</label>
                        <input type="text" name="species_name" id="species_name" value={formData.species_name} onChange={handleChange} required className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                    </div>
                    <div>
                        <label htmlFor="plot_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Plot Name</label>
                        <input type="text" name="plot_name" id="plot_name" value={formData.plot_name} onChange={handleChange} required className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                    </div>
                     <div>
                        <label htmlFor="type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Type</label>
                        <select name="type" id="type" value={formData.type} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm">
                            {typeOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="status" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Status</label>
                        <select name="status" id="status" value={formData.status} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm">
                            {statusOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                        </select>
                    </div>
                     {formData.type === BiodiversityType.Flora && (
                        <>
                            <div>
                                <label htmlFor="condition-manual" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Kondisi</label>
                                <select name="condition" id="condition-manual" value={formData.condition || ''} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm">
                                    <option value="">-- Tidak Ada --</option>
                                    {floraConditionOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="tinggi_pohon" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Tinggi Pohon (m)</label>
                                <input type="number" step="0.1" name="tinggi_pohon" id="tinggi_pohon" value={formData.tinggi_pohon ?? ''} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                            </div>
                        </>
                    )}
                    <div>
                        <label htmlFor="year" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Year</label>
                        <input type="number" name="year" id="year" value={formData.year} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                    </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-gray-200 dark:border-gray-700 pt-4">
                     <div>
                        <label htmlFor="projection-select-manual" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Coordinate System</label>
                         <select
                            id="projection-select-manual"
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
                    </div>
                    <div />
                    <div>
                        <label htmlFor="coord1" className="block text-sm font-medium text-gray-700 dark:text-gray-300">{coord1Label}</label>
                        <input type="number" step="any" name="coord1" id="coord1" value={formData.coord1} onChange={handleChange} required className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                    </div>
                    <div>
                        <label htmlFor="coord2" className="block text-sm font-medium text-gray-700 dark:text-gray-300">{coord2Label}</label>
                        <input type="number" step="any" name="coord2" id="coord2" value={formData.coord2} onChange={handleChange} required className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                    </div>
                </div>

                 <div className="flex justify-end items-center pt-2">
                    {error && <p className="text-sm text-red-500 dark:text-red-400 mr-4">{error}</p>}
                    {success && <p className="text-sm text-emerald-600 dark:text-emerald-400 mr-4">{success}</p>}
                    <button type="submit" className="px-6 py-2 text-sm font-medium text-white bg-emerald-600 border border-transparent rounded-md shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500">Add Record</button>
                </div>
            </form>
        </div>
    );
};

export default ManualEntryForm;