


import React, { useState, useRef } from 'react';
import JSZip from 'jszip';
import { BiodiversityGeoJSON, BiodiversityFeature } from '../types';
import { transformGeoJSON } from '../utils/projections';

declare global {
  interface Window {
    shp: (buffer: ArrayBuffer) => Promise<BiodiversityGeoJSON>;
  }
}

interface IndividualShpUploaderProps {
  onFeaturesParsed: (data: BiodiversityFeature[]) => void;
  setLoading: (loading: boolean) => void;
  sourceProjection: string;
}

const FileInput: React.FC<{ label: string; accept: string; fileRef: React.RefObject<HTMLInputElement>; onChange: () => void; }> = ({ label, accept, fileRef, onChange }) => (
    <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>
        <input 
            type="file" 
            ref={fileRef}
            accept={accept}
            onChange={onChange}
            className="mt-1 block w-full text-sm text-gray-500 dark:text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 dark:file:bg-emerald-800 file:text-emerald-700 dark:file:text-emerald-300 hover:file:bg-emerald-100 dark:hover:file:bg-emerald-700" 
        />
    </div>
);

const IndividualShpUploader: React.FC<IndividualShpUploaderProps> = ({ onFeaturesParsed, setLoading, sourceProjection }) => {
    const [error, setError] = useState<string | null>(null);
    const shpRef = useRef<HTMLInputElement>(null);
    const shxRef = useRef<HTMLInputElement>(null);
    const dbfRef = useRef<HTMLInputElement>(null);
    const [fileStatus, setFileStatus] = useState({shp: false, shx: false, dbf: false});

    const updateFileStatus = () => {
        setFileStatus({
            shp: !!shpRef.current?.files?.[0],
            shx: !!shxRef.current?.files?.[0],
            dbf: !!dbfRef.current?.files?.[0],
        });
    };

    const allFilesSelected = fileStatus.shp && fileStatus.shx && fileStatus.dbf;

    const handleProcess = async () => {
        if (!allFilesSelected) {
            setError("Please select all three required files (.shp, .shx, .dbf).");
            return;
        }
        setError(null);
        setLoading(true);

        try {
            const shpFile = shpRef.current!.files![0];
            const shxFile = shxRef.current!.files![0];
            const dbfFile = dbfRef.current!.files![0];
            
            const zip = new JSZip();
            zip.file(shpFile.name, await shpFile.arrayBuffer());
            zip.file(shxFile.name, await shxFile.arrayBuffer());
            zip.file(dbfFile.name, await dbfFile.arrayBuffer());

            const zipBuffer = await zip.generateAsync({ type: 'arraybuffer' });

            const rawGeojson = await window.shp(zipBuffer);
            const reprojectedGeojson = transformGeoJSON(rawGeojson, sourceProjection);
            onFeaturesParsed(reprojectedGeojson.features || []);

        } catch (err) {
            console.error("File processing error:", err);
            setError("Failed to process or reproject shapefiles. Please ensure they are a valid matching set and the CRS is correct.");
        } finally {
            setLoading(false);
        }
    }

  return (
    <div className="bg-gray-100 dark:bg-gray-800 p-6 rounded-lg shadow-lg border-2 border-dashed border-gray-300 dark:border-gray-600">
      <div className="flex flex-col space-y-4">
        <p className="text-center text-lg text-gray-600 dark:text-gray-300">Select Shapefile Components</p>
        <FileInput label=".shp file (Shape format)" accept=".shp" fileRef={shpRef} onChange={updateFileStatus} />
        <FileInput label=".shx file (Shape index format)" accept=".shx" fileRef={shxRef} onChange={updateFileStatus} />
        <FileInput label=".dbf file (Attribute format)" accept=".dbf" fileRef={dbfRef} onChange={updateFileStatus} />
        
        <button 
            onClick={handleProcess}
            disabled={!allFilesSelected}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-4 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-emerald-500 disabled:bg-gray-400 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
        >
            Process Files
        </button>
        {error && <p className="mt-2 text-center text-red-500 dark:text-red-400">{error}</p>}
      </div>
    </div>
  );
};

export default IndividualShpUploader;
