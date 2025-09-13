

import React, { useState, useMemo } from 'react';
import { BiodiversityFeature, BiodiversityType } from '../types';
import PencilIcon from './icons/PencilIcon';
import TrashIcon from './icons/TrashIcon';
import ImageIcon from './icons/ImageIcon';

interface DataTableProps {
  data: BiodiversityFeature[];
  onEdit: (record: BiodiversityFeature) => void;
  onDelete: (id: number) => void;
}

const DataTable: React.FC<DataTableProps> = ({ data, onEdit, onDelete }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;

  const currentRows = useMemo(() => {
    const indexOfLastRow = currentPage * rowsPerPage;
    const indexOfFirstRow = indexOfLastRow - rowsPerPage;
    return data.slice(indexOfFirstRow, indexOfLastRow);
  }, [data, currentPage, rowsPerPage]);

  const totalPages = Math.ceil(data.length / rowsPerPage);

  const paginate = (pageNumber: number) => {
      if (pageNumber < 1 || pageNumber > totalPages) return;
      setCurrentPage(pageNumber);
  };
  
  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const pageNumbers: (number | string)[] = [];
    const siblingCount = 1;
    const totalPageNumbersToShow = 5 + 2 * siblingCount; // e.g. 1 ... 4 5 6 ... 10

    if (totalPageNumbersToShow >= totalPages) {
        for (let i = 1; i <= totalPages; i++) {
            pageNumbers.push(i);
        }
    } else {
        const leftSiblingIndex = Math.max(currentPage - siblingCount, 1);
        const rightSiblingIndex = Math.min(currentPage + siblingCount, totalPages);

        const shouldShowLeftDots = leftSiblingIndex > 2;
        const shouldShowRightDots = rightSiblingIndex < totalPages - 2;

        pageNumbers.push(1);

        if (shouldShowLeftDots) {
            pageNumbers.push('...');
        }
        
        for (let i = leftSiblingIndex; i <= rightSiblingIndex; i++) {
            if (i > 1 && i < totalPages) {
                pageNumbers.push(i);
            }
        }

        if (shouldShowRightDots) {
            pageNumbers.push('...');
        }
        
        pageNumbers.push(totalPages);
    }
    
    // Deduplicate any numbers that might have been added twice (e.g., if sibling is 1 or totalPages)
    const uniquePageNumbers = [...new Set(pageNumbers)];


    return uniquePageNumbers.map((number, index) => {
        const baseClasses = "relative inline-flex items-center px-4 py-2 border text-sm font-medium";
        const activeClasses = "z-10 bg-emerald-50 border-emerald-500 text-emerald-600 dark:bg-gray-900 dark:border-emerald-400";
        const defaultClasses = "bg-white border-gray-300 text-gray-500 hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700";
        
        if (typeof number === 'string') {
            return <span key={`dots-${index}`} className={`${baseClasses} ${defaultClasses}`}>...</span>;
        }

        return (
            <button key={number} onClick={() => paginate(number)} className={`${baseClasses} ${currentPage === number ? activeClasses : defaultClasses}`}>
                {number}
            </button>
        );
    });
  }

  if (!data.length) {
    return (
      <div className="text-center py-10 bg-gray-50 dark:bg-gray-800 rounded-lg">
        <h3 className="text-xl text-gray-700 dark:text-gray-200 font-semibold">No Data Records</h3>
        <p className="text-gray-500 dark:text-gray-400 mt-2">Upload a file to see data here.</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700">
        <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Database Records</h3>
        <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Photo</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Species Name</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Plot</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Year</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Type</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Status</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Tinggi Pohon (m)</th>
                    <th scope="col" className="relative px-6 py-3"><span className="sr-only">Actions</span></th>
                </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {currentRows.map((feature, index) => (
                    <tr key={feature.id ?? `feature-${index}`} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                            {(feature.properties.photos && feature.properties.photos.length > 0) ? (
                                <ImageIcon className="w-5 h-5 text-emerald-500" />
                            ) : (
                                <span className="text-gray-300 dark:text-gray-600">-</span>
                            )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">{feature.properties.species_name}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">{feature.properties.plot_name}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">{feature.properties.year}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">{feature.properties.type}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">{feature.properties.status}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">{feature.properties.type === BiodiversityType.Flora ? (feature.properties.tinggi_pohon != null ? feature.properties.tinggi_pohon.toFixed(1) : 'N/A') : 'N/A'}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                            <button onClick={() => onEdit(feature)} className="text-emerald-600 hover:text-emerald-900 dark:text-emerald-400 dark:hover:text-emerald-300 p-1 rounded-full hover:bg-emerald-100 dark:hover:bg-gray-600 transition">
                                <PencilIcon className="w-5 h-5" />
                            </button>
                            <button onClick={() => {
                                if(feature.id != null && typeof feature.id === 'number' && confirm('Are you sure you want to delete this record?')) {
                                    onDelete(feature.id);
                                }
                            }} className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300 p-1 rounded-full hover:bg-red-100 dark:hover:bg-gray-600 transition">
                                <TrashIcon className="w-5 h-5" />
                            </button>
                        </td>
                    </tr>
                ))}
                </tbody>
            </table>
        </div>
        {totalPages > 1 && (
            <div className="py-3 flex items-center justify-between border-t border-gray-200 dark:border-gray-700">
                 <p className="text-sm text-gray-700 dark:text-gray-400">
                    Showing <span className="font-medium">{Math.min((currentPage - 1) * rowsPerPage + 1, data.length)}</span> to <span className="font-medium">{Math.min(currentPage * rowsPerPage, data.length)}</span> of{' '}
                    <span className="font-medium">{data.length}</span> results
                </p>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                    <button onClick={() => paginate(currentPage - 1)} disabled={currentPage === 1} className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700">
                        Prev
                    </button>
                    {renderPagination()}
                    <button onClick={() => paginate(currentPage + 1)} disabled={currentPage === totalPages} className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700">
                        Next
                    </button>
                </nav>
            </div>
        )}
    </div>
  );
};

export default DataTable;