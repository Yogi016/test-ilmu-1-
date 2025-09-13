import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { BoundaryLayerFeature } from '../types';

interface EditBoundaryFeatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: BoundaryLayerFeature) => void;
  record: BoundaryLayerFeature | null;
}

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

const EditBoundaryFeatureModal: React.FC<EditBoundaryFeatureModalProps> = ({ isOpen, onClose, onSave, record }) => {
  const [formData, setFormData] = useState<BoundaryLayerFeature | null>(null);

  useEffect(() => {
    setFormData(record);
  }, [record]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    
    setFormData(prev => {
      if (!prev) return null;

      const newProperties = { ...prev.properties };

      if (name === 'feature_name') {
        newProperties.feature_name = value;
      } else if (name === 'feature_color') {
        newProperties.color = value;
      }

      return { ...prev, properties: newProperties };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData) {
      onSave(formData);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && formData && (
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
            className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl w-full max-w-lg flex flex-col overflow-hidden m-4"
            onClick={(e) => e.stopPropagation()}
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Edit Boundary Feature</h2>
              <button
                onClick={onClose}
                className="p-2 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                aria-label="Close edit modal"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                    You are editing an individual polygon within the <span className="font-bold text-gray-700 dark:text-gray-200">{formData.properties.name}</span> layer.
                </p>
                <div>
                  <label htmlFor="feature_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Feature Name</label>
                  <input 
                    type="text" 
                    name="feature_name" 
                    id="feature_name" 
                    value={formData.properties.feature_name || ''} 
                    onChange={handleChange} 
                    className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm"
                    autoFocus
                    />
                </div>
                 <div>
                  <label htmlFor="feature_color" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Feature Color</label>
                  <input 
                    type="color" 
                    name="feature_color"
                    id="feature_color" 
                    value={formData.properties.color || '#f43f5e'} 
                    onChange={handleChange} 
                    className="mt-1 h-10 w-full block rounded-md border-gray-300 dark:border-gray-600 shadow-sm p-1"
                    />
                </div>
              <div className="flex justify-end pt-4">
                <button type="button" onClick={onClose} className="mr-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 dark:bg-gray-600 dark:text-gray-200 dark:border-gray-500 dark:hover:bg-gray-500">Cancel</button>
                <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 border border-transparent rounded-md shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500">Save Changes</button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default EditBoundaryFeatureModal;