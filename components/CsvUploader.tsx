
import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { BiodiversityType, BiodiversityFeature } from '../types';
import CsvIcon from './icons/CsvIcon';

interface CsvUploaderProps {
  onDataUploaded: (data: BiodiversityFeature[]) => void;
  setLoading: (loading: boolean) => void;
}

const CsvUploader: React.FC<CsvUploaderProps> = ({ onDataUploaded, setLoading }) => {
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(async <T extends File,>(acceptedFiles: T[]) => {
    setError(null);
    setLoading(true);
    const file = acceptedFiles[0];
    if (!file) {
      setLoading(false);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const lines = text.trim().split('\n');
        const header = lines[0].split(',').map(h => h.trim());
        
        const requiredHeaders = ['latitude', 'longitude', 'plot_name', 'year', 'type', 'species_name', 'status', 'tinggi_pohon'];
        for (const req of requiredHeaders) {
          if (!header.includes(req)) {
            throw new Error(`Missing required column in CSV: ${req}`);
          }
        }

        const features: BiodiversityFeature[] = lines.slice(1).map((line, i) => {
          const data = line.split(',');
          const properties: any = {};
          
          header.forEach((key, index) => {
            properties[key] = data[index]?.trim();
          });

          const lat = parseFloat(properties.latitude);
          const lon = parseFloat(properties.longitude);
          
          if (isNaN(lat) || isNaN(lon)) {
             throw new Error(`Invalid latitude/longitude on row ${i + 2}.`);
          }
          
          const isFlora = properties.type === 'Flora';
          const tinggiPohon = isFlora && properties.tinggi_pohon ? parseFloat(properties.tinggi_pohon) : null;

          return {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [lon, lat] },
            properties: {
              plot_name: properties.plot_name,
              species_name: properties.species_name,
              year: parseInt(properties.year, 10),
              tinggi_pohon: tinggiPohon,
              type: isFlora ? BiodiversityType.Flora : BiodiversityType.Fauna,
              status: properties.status
            },
          };
        });
        
        onDataUploaded(features);
      } catch (err) {
        console.error("CSV parsing error:", err);
        setError(err instanceof Error ? err.message : "Failed to parse CSV file.");
      } finally {
        setLoading(false);
      }
    };
    reader.onerror = () => {
      setError("Failed to read the file.");
      setLoading(false);
    };
    reader.readAsText(file);
  }, [onDataUploaded, setLoading]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/csv': ['.csv'] },
    multiple: false,
  });

  return (
    <div className="flex flex-col h-full">
      <div {...getRootProps()} className="flex-grow outline-none text-center cursor-pointer p-6 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-emerald-500 transition-colors duration-300 flex flex-col justify-center">
        <input {...getInputProps()} />
        <div className="flex flex-col items-center justify-center space-y-4">
          <CsvIcon className="w-16 h-16 text-gray-400 dark:text-gray-500" />
          {isDragActive ? (
            <p className="text-lg font-semibold text-emerald-500">Drop the CSV here ...</p>
          ) : (
            <p className="text-lg text-gray-600 dark:text-gray-300">Drag & drop a CSV file, or click to select</p>
          )}
          <p className="text-sm text-gray-500 dark:text-gray-400">(.csv format)</p>
        </div>
      </div>
      <div className="mt-4 text-xs text-gray-500 dark:text-gray-400">
        <h4 className="font-bold mb-1">Required Columns:</h4>
        <p><code>latitude, longitude, plot_name, year, type, species_name, status, tinggi_pohon</code></p>
        <p className="mt-1">Note: `tinggi_pohon` is only required for Flora records; it can be left empty for Fauna.</p>
      </div>
      {error && <p className="mt-4 text-center text-red-500 dark:text-red-400 font-medium">{error}</p>}
    </div>
  );
};

export default CsvUploader;