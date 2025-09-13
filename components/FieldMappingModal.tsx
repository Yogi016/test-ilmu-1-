import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { BiodiversityFeature } from '../types';

interface FieldMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (mappings: { [key: string]: string }) => void;
  features: BiodiversityFeature[];
}

const REQUIRED_FIELDS = [
  { key: 'species_name', label: 'Species Name' },
  { key: 'plot_name', label: 'Plot Name' },
  { key: 'year', label: 'Year' },
  { key: 'type', label: 'Type (Flora/Fauna)' },
  { key: 'status', label: 'Conservation Status' },
];

const OPTIONAL_FIELDS = [
  { key: 'tinggi_pohon', label: 'Tinggi Pohon (m)' },
];


const backdropVariants: Variants = {
  visible: { opacity: 1 },
  hidden: { opacity: 0 },
};

const modalVariants: Variants = {
  hidden: {
    y: "-50px",
    opacity: 0,
    scale: 0.95,
  },
  visible: {
    y: "0",
    opacity: 1,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 260,
      damping: 25,
    },
  },
  exit: {
    y: "50px",
    opacity: 0,
    scale: 0.95,
  },
};

const FieldMappingModal: React.FC<FieldMappingModalProps> = ({ isOpen, onClose, onConfirm, features }) => {
  const [mappings, setMappings] = useState<{ [key: string]: string }>({});
  const [error, setError] = useState<string | null>(null);

  const availableFields = features.length > 0 ? Object.keys(features[0].properties) : [];

  useEffect(() => {
    if (isOpen && features.length > 0) {
      const initialMappings: { [key: string]: string } = {};
      [...REQUIRED_FIELDS, ...OPTIONAL_FIELDS].forEach(field => {
        const bestMatch = availableFields.find(af => af.toLowerCase().replace(/_/g, '') === field.key.toLowerCase().replace(/_/g, ''));
        if (bestMatch) {
          initialMappings[field.key] = bestMatch;
        }
      });
      setMappings(initialMappings);
    }
  }, [isOpen, features]);

  const handleSelectChange = (requiredKey: string, selectedField: string) => {
    setMappings(prev => ({ ...prev, [requiredKey]: selectedField }));
  };

  const handleConfirm = () => {
    setError(null);
    const missingMappings = REQUIRED_FIELDS.filter(field => !mappings[field.key]);
    if (missingMappings.length > 0) {
      setError(`Please map all required fields. Missing: ${missingMappings.map(f => f.label).join(', ')}`);
      return;
    }
    onConfirm(mappings);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[5000]"
          onClick={onClose}
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="hidden"
          aria-modal="true"
          role="dialog"
        >
          <motion.div
            className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl w-full max-w-2xl flex flex-col overflow-hidden m-4"
            onClick={(e) => e.stopPropagation()}
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Map Data Fields</h2>
              <button
                onClick={onClose}
                className="p-2 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                aria-label="Close mapping modal"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Match the required application fields to the columns found in your uploaded file.
              </p>
              <div className="space-y-4">
                {REQUIRED_FIELDS.map(field => (
                  <div key={field.key} className="grid grid-cols-2 gap-4 items-center">
                    <label htmlFor={field.key} className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      {field.label} <span className="text-red-500">*</span>
                    </label>
                    <select
                      id={field.key}
                      value={mappings[field.key] || ''}
                      onChange={(e) => handleSelectChange(field.key, e.target.value)}
                      className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm"
                    >
                      <option value="" disabled>Select a field...</option>
                      {availableFields.map(af => (
                        <option key={af} value={af}>{af}</option>
                      ))}
                    </select>
                  </div>
                ))}
                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                    <h3 className="text-base font-medium text-gray-800 dark:text-gray-200">Optional Fields</h3>
                </div>
                {OPTIONAL_FIELDS.map(field => (
                  <div key={field.key} className="grid grid-cols-2 gap-4 items-center">
                    <label htmlFor={field.key} className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      {field.label}
                    </label>
                    <select
                      id={field.key}
                      value={mappings[field.key] || ''}
                      onChange={(e) => handleSelectChange(field.key, e.target.value)}
                      className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm"
                    >
                      <option value="">-- Not Mapped --</option>
                      {availableFields.map(af => (
                        <option key={af} value={af}>{af}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              {error && <p className="text-sm text-red-500 dark:text-red-400">{error}</p>}
            </div>
            <div className="flex justify-end p-4 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700">
              <button type="button" onClick={onClose} className="mr-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 dark:bg-gray-600 dark:text-gray-200 dark:border-gray-500 dark:hover:bg-gray-500">
                Cancel
              </button>
              <button type="button" onClick={handleConfirm} className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 border border-transparent rounded-md shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500">
                Confirm and Process
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default FieldMappingModal;