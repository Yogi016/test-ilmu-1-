import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BiodiversityFeature, BoundaryLayerFeature } from '../types';
import SearchIcon from './icons/SearchIcon';
import TreeIcon from './icons/TreeIcon';
import PawIcon from './icons/PawIcon';

interface SearchBarProps {
  allFeatures: BiodiversityFeature[];
  allBoundaries: BoundaryLayerFeature[];
  onResultSelect: (feature: BiodiversityFeature | BoundaryLayerFeature) => void;
}

const SearchBar: React.FC<SearchBarProps> = ({ allFeatures, allBoundaries, onResultSelect }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<(BiodiversityFeature | BoundaryLayerFeature)[]>([]);
  const [isFocused, setIsFocused] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (query.length < 2) {
      setResults([]);
      return;
    }

    const lowerCaseQuery = query.toLowerCase();

    const featureResults = allFeatures.filter(f =>
      f.properties.species_name.toLowerCase().includes(lowerCaseQuery) ||
      f.properties.plot_name.toLowerCase().includes(lowerCaseQuery)
    );

    const boundaryResults = allBoundaries.filter(b =>
      b.properties.name.toLowerCase().includes(lowerCaseQuery) ||
      (b.properties.feature_name && b.properties.feature_name.toLowerCase().includes(lowerCaseQuery))
    );

    setResults([...featureResults, ...boundaryResults].slice(0, 10)); // Limit to 10 results
  }, [query, allFeatures, allBoundaries]);

  const handleSelect = (feature: BiodiversityFeature | BoundaryLayerFeature) => {
    onResultSelect(feature);
    setQuery('');
    setResults([]);
    setIsFocused(false);
  };

  const isBiodiversityFeature = (feature: any): feature is BiodiversityFeature => {
    return 'species_name' in feature.properties;
  };

  return (
    <div className="relative w-full max-w-2xl mx-auto" ref={searchContainerRef}>
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <SearchIcon className="h-5 w-5 text-gray-400" />
        </div>
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onFocus={() => setIsFocused(true)}
          placeholder="Search species, plots, or boundaries..."
          className="block w-full bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg py-3 pl-10 pr-4 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition"
          aria-label="Search map data"
        />
      </div>

      <AnimatePresence>
        {isFocused && results.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute z-20 mt-1 w-full bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg overflow-hidden max-h-80 overflow-y-auto"
            role="listbox"
          >
            {results.map(item => (
              <li
                key={item.id}
                onClick={() => handleSelect(item)}
                className="px-4 py-3 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-900/50 flex items-center gap-4 transition-colors"
                role="option"
                aria-selected="false"
              >
                <div className="flex-shrink-0">
                  {isBiodiversityFeature(item) ? (
                    item.properties.type === 'Flora' ? (
                      <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900 flex items-center justify-center">
                         <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-emerald-500"><path d="M17 12h-2V8h2v4zM12 17h-2v-3.09c-2.39-.49-4-2.49-4-4.91 0-2.76 2.24-5 5-5s5 2.24 5 5c0 2.42-1.61 4.42-4 4.91V17z"/></svg>
                      </div>
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-blue-500"><path d="M11.5 13c1.93 0 3.5-1.57 3.5-3.5S13.43 6 11.5 6 8 7.57 8 9.5s1.57 3.5 3.5 3.5zm-5.49 1.5c1.47 0 2.65-1.18 2.65-2.65S7.48 9.2 6.01 9.2s-2.65 1.18-2.65 2.65 1.18 2.65 2.65 2.65zm10.98 0c1.47 0 2.65-1.18 2.65-2.65s-1.18-2.65-2.65-2.65-2.65 1.18-2.65 2.65 1.19 2.65 2.65 2.65z"/></svg>
                      </div>
                    )
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-600 flex items-center justify-center">
                       <div className="w-4 h-4 rounded-sm" style={{ backgroundColor: item.properties.color || '#f43f5e' }}></div>
                    </div>
                  )}
                </div>
                <div>
                  <p className="font-semibold text-gray-800 dark:text-gray-100">
                    {isBiodiversityFeature(item) ? item.properties.species_name : item.properties.feature_name || item.properties.name}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {isBiodiversityFeature(item)
                      ? `Plot: ${item.properties.plot_name} (${item.properties.type})`
                      : `Layer: ${item.properties.name}`}
                  </p>
                </div>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};
export default SearchBar;
