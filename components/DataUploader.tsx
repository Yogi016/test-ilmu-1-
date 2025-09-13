
import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { BiodiversityGeoJSON, BiodiversityFeature } from '../types';
import { transformGeoJSON } from '../utils/projections';

declare global {
  interface Window {
    shp: (buffer: ArrayBuffer) => Promise<BiodiversityGeoJSON>;
  }
}

interface DataUploaderProps {
  onFeaturesParsed: (data: BiodiversityFeature[]) => void;
  setLoading: (loading: boolean) => void;
  sourceProjection: string;
}

const DataUploader: React.FC<DataUploaderProps> = ({ onFeaturesParsed, setLoading, sourceProjection }) => {
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(async <T extends File,>(acceptedFiles: T[]) => {
    setError(null);
    setLoading(true);
    const file = acceptedFiles[0];
    if (file) {
      try {
        const reader = new FileReader();
        reader.onload = async (e) => {
          if (e.target?.result instanceof ArrayBuffer) {
            try {
              const rawGeojson = await window.shp(e.target.result);
              const reprojectedGeojson = transformGeoJSON(rawGeojson, sourceProjection);
              onFeaturesParsed(reprojectedGeojson.features || []);
            } catch (err) {
              console.error("Shapefile processing error:", err);
              setError("Failed to parse or reproject Shapefile. Please ensure it's valid and the CRS is correct.");
            } finally {
              setLoading(false);
            }
          }
        };
        reader.onerror = () => {
          setError("Failed to read the file.");
          setLoading(false);
        };
        reader.readAsArrayBuffer(file);
      } catch (err) {
        setError("An unexpected error occurred during file processing.");
        setLoading(false);
      }
    } else {
        setLoading(false);
    }
  }, [onFeaturesParsed, setLoading, sourceProjection]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/zip': ['.zip'] },
    multiple: false,
  });

  return (
    <div className="bg-gray-100 dark:bg-gray-800 p-6 rounded-lg shadow-lg border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-emerald-500 transition-colors duration-300">
      <div {...getRootProps()} className="outline-none text-center cursor-pointer">
        <input {...getInputProps()} />
        <div className="flex flex-col items-center justify-center space-y-4">
          <svg className="w-16 h-16 text-gray-400 dark:text-gray-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
          </svg>
          {isDragActive ? (
            <p className="text-lg font-semibold text-emerald-500">Drop the files here ...</p>
          ) : (
            <p className="text-lg text-gray-600 dark:text-gray-300">Drag & drop a zipped Shapefile here, or click to select</p>
          )}
          <p className="text-sm text-gray-500 dark:text-gray-400">(.zip containing .shp, .shx, .dbf files)</p>
        </div>
      </div>
      {error && <p className="mt-4 text-center text-red-500 dark:text-red-400">{error}</p>}
    </div>
  );
};

export default DataUploader;
