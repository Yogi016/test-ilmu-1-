import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { BiodiversityFeature, BiodiversityType, ConservationStatus, Photo, FloraCondition } from '../types';
import ImageIcon from './icons/ImageIcon';
import TrashIcon from './icons/TrashIcon';

interface EditRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: BiodiversityFeature) => void;
  record: BiodiversityFeature | null;
  onAddPhoto: (recordId: number, imageFile: File, captureDate: string) => Promise<void>;
  onDeletePhoto: (photo: Photo) => Promise<void>;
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

const EditRecordModal: React.FC<EditRecordModalProps> = ({ isOpen, onClose, onSave, record, onAddPhoto, onDeletePhoto }) => {
  const [formData, setFormData] = useState<BiodiversityFeature | null>(null);
  const [newPhoto, setNewPhoto] = useState<{ file: File | null; date: string }>({ file: null, date: '' });
  
  useEffect(() => {
    if (record) {
      // Sort photos by date when the record is loaded into the modal
      const sortedPhotos = record.properties.photos ? [...record.properties.photos].sort((a, b) => new Date(b.capture_date).getTime() - new Date(a.capture_date).getTime()) : [];
      setFormData({
        ...record,
        properties: {
          ...record.properties,
          photos: sortedPhotos,
        }
      });
    } else {
      setFormData(null);
    }
    // Reset new photo state when modal opens/closes or record changes
    setNewPhoto({ file: null, date: '' });
  }, [record, isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    let parsedValue: string | number | undefined | null = value;

    if (name === 'properties.year' || name === 'properties.tinggi_pohon') {
      parsedValue = value ? parseFloat(value) : null;
    }
    
    if (name === 'properties.condition') {
        parsedValue = value === '' ? null : value;
    }
    
    const keys = name.split('.');
    if (keys.length === 2) { // properties.field
      setFormData(prev => prev ? {
        ...prev,
        properties: {
          ...prev.properties,
          [keys[1]]: parsedValue
        }
      } : null);
    }
  };
  
  const handleCoordChange = (coordName: 'longitude' | 'latitude', value: string) => {
    const parsedValue = parseFloat(value);
    if (isNaN(parsedValue)) return; // Don't update on invalid input

    setFormData(prev => {
      if (!prev || prev.geometry.type !== 'Point') return prev;
      
      const newCoords: [number, number] = [...prev.geometry.coordinates] as [number, number];
      const newLongitude = coordName === 'longitude' ? parsedValue : newCoords[0];
      const newLatitude = coordName === 'latitude' ? parsedValue : newCoords[1];

      return {
        ...prev,
        geometry: {
          ...prev.geometry,
          coordinates: [newLongitude, newLatitude],
        },
        properties: {
          ...prev.properties,
          longitude: newLongitude,
          latitude: newLatitude,
        }
      };
    });
  };

  const handleNewPhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 2 * 1024 * 1024) {
        alert("Image is too large. Please select an image smaller than 2MB.");
        return;
      }
      setNewPhoto(prev => ({ ...prev, file }));
      // Pre-fill date with today if not already set
      if (!newPhoto.date) {
        setNewPhoto(prev => ({ ...prev, date: new Date().toISOString().split('T')[0] }));
      }
    }
  };

  const handleAddNewPhoto = async () => {
    if (!newPhoto.file || !newPhoto.date || !formData?.id) {
        alert("Please select a photo and a capture date.");
        return;
    }
    await onAddPhoto(formData.id!, newPhoto.file, newPhoto.date);
    setNewPhoto({ file: null, date: '' }); // Reset form after successful add
  };

  const handleDeleteExistingPhoto = async (photo: Photo) => {
    if (confirm("Are you sure you want to delete this photo?")) {
        await onDeletePhoto(photo);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData) {
      onSave(formData);
    }
  };
  
  const statusOptions: ConservationStatus[] = ['Common', 'Endangered', 'Endemic', 'Protected'];
  const typeOptions: BiodiversityType[] = [BiodiversityType.Flora, BiodiversityType.Fauna];
  const floraConditionOptions: FloraCondition[] = ['Sehat', 'Sakit', 'Mati'];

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
        >
          <motion.div
            className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl w-full max-w-3xl flex flex-col overflow-hidden m-4"
            onClick={(e) => e.stopPropagation()}
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Edit Record</h2>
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
            <div className="p-6 space-y-6 overflow-y-auto max-h-[80vh]">
              {/* === Main Data Form === */}
              <form id="main-record-form" onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="species_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Species Name</label>
                    <input type="text" name="properties.species_name" id="species_name" value={formData.properties.species_name} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                  </div>
                  <div>
                    <label htmlFor="plot_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Plot Name</label>
                    <input type="text" name="properties.plot_name" id="plot_name" value={formData.properties.plot_name} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                  </div>
                  <div>
                      <label htmlFor="type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Type</label>
                      <select name="properties.type" id="type" value={formData.properties.type} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm">
                          {typeOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                  </div>
                  <div>
                      <label htmlFor="status" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Status</label>
                      <select name="properties.status" id="status" value={formData.properties.status} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm">
                          {statusOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                  </div>
                  {formData.properties.type === BiodiversityType.Flora && (
                      <div className="md:col-span-1">
                          <label htmlFor="condition" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Kondisi</label>
                          <select name="properties.condition" id="condition" value={formData.properties.condition || ''} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm">
                              <option value="">-- Tidak Ada --</option>
                              {floraConditionOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                          </select>
                      </div>
                  )}
                  <div>
                    <label htmlFor="year" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Year</label>
                    <input type="number" name="properties.year" id="year" value={formData.properties.year} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                  </div>
                  {formData.properties.type === BiodiversityType.Flora && (
                    <div>
                        <label htmlFor="tinggi_pohon" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Tinggi Pohon (m)</label>
                        <input type="number" step="0.1" name="properties.tinggi_pohon" id="tinggi_pohon" value={formData.properties.tinggi_pohon ?? ''} onChange={handleChange} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                    </div>
                  )}
                  {formData.geometry.type === 'Point' && (
                    <>
                      <div>
                        <label htmlFor="longitude" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Longitude</label>
                        <input type="number" step="any" name="longitude" id="longitude" value={formData.properties.longitude ?? formData.geometry.coordinates[0]} onChange={(e) => handleCoordChange('longitude', e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                      </div>
                      <div>
                        <label htmlFor="latitude" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Latitude</label>
                        <input type="number" step="any" name="latitude" id="latitude" value={formData.properties.latitude ?? formData.geometry.coordinates[1]} onChange={(e) => handleCoordChange('latitude', e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                      </div>
                    </>
                  )}
                </div>
              </form>

              {/* === Photo Management Section === */}
              <div className="border-t border-gray-200 dark:border-gray-700 pt-6 space-y-6">
                <div>
                  <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-white">Photo Gallery</h3>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Manage photos for this record. The most recent photo will be shown on the map.</p>
                </div>

                {/* --- Add New Photo Form --- */}
                <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
                    <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-3">Add New Photo</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                        <div className="md:col-span-1">
                            <label htmlFor="file-upload" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Photo File</label>
                            <input id="file-upload" name="file-upload" type="file" className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:font-semibold file:bg-emerald-50 dark:file:bg-emerald-900/50 file:text-emerald-700 dark:file:text-emerald-300 hover:file:bg-emerald-100 dark:hover:file:bg-emerald-700" accept="image/*" onChange={handleNewPhotoFileChange} />
                        </div>
                        <div className="md:col-span-1">
                            <label htmlFor="new_photo_date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Capture Date</label>
                            <input type="date" id="new_photo_date" value={newPhoto.date} onChange={e => setNewPhoto(p => ({...p, date: e.target.value}))} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                        </div>
                        <div className="md:col-span-1">
                            <button type="button" onClick={handleAddNewPhoto} disabled={!newPhoto.file || !newPhoto.date} className="w-full px-4 py-2 text-sm font-medium text-white bg-emerald-600 border border-transparent rounded-md shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 disabled:bg-gray-400 dark:disabled:bg-gray-500 disabled:cursor-not-allowed">Add to Gallery</button>
                        </div>
                    </div>
                    {newPhoto.file && (
                        <div className="mt-2 text-xs text-green-600 dark:text-green-400">
                            Ready to add: {newPhoto.file.name}
                        </div>
                    )}
                </div>

                {/* --- Existing Photos Gallery --- */}
                <div className="space-y-4">
                  {(formData.properties.photos && formData.properties.photos.length > 0) ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                      {formData.properties.photos.map(photo => (
                        <div key={photo.id} className="group relative">
                          <img src={photo.image_url} alt={`Capture from ${photo.capture_date}`} className="aspect-square w-full rounded-md object-cover bg-gray-200 dark:bg-gray-600" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity rounded-md">
                            <div className="absolute bottom-0 left-0 p-2 text-white">
                                <p className="text-xs font-bold">{photo.capture_date}</p>
                            </div>
                            <button 
                                type="button" 
                                onClick={() => handleDeleteExistingPhoto(photo)}
                                className="absolute top-1 right-1 p-1.5 bg-black/50 rounded-full text-white hover:bg-red-600 transition-colors"
                                aria-label="Delete photo"
                            >
                                <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-10 px-6 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                      <ImageIcon className="mx-auto h-12 w-12 text-gray-400" />
                      <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">No photos yet</h3>
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Add a photo using the form above.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
            {/* Modal Footer */}
            <div className="flex justify-end p-4 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700">
              <button type="button" onClick={onClose} className="mr-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 dark:bg-gray-600 dark:text-gray-200 dark:border-gray-500 dark:hover:bg-gray-500">Cancel</button>
              <button type="submit" form="main-record-form" className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 border border-transparent rounded-md shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500">Save Changes</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default EditRecordModal;