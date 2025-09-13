import React, { useState, useEffect, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import * as db from '../db';
import TrashIcon from './icons/TrashIcon';

const RequestManagement: React.FC<{ setLoading: (loading: boolean) => void }> = ({ setLoading }) => {
    const [requests, setRequests] = useState<db.AnalysisRequest[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeRequest, setActiveRequest] = useState<db.AnalysisRequest | null>(null);
    const [adminResponse, setAdminResponse] = useState('');
    const [status, setStatus] = useState<db.AnalysisRequest['status']>('Pending');
    const [resultFiles, setResultFiles] = useState<File[]>([]);
    
    const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop: (files) => setResultFiles(prev => [...prev, ...files]) });

    const fetchAllRequests = useCallback(async () => {
        setIsLoading(true);
        try {
            const allRequests = await db.getAllRequests();
            setRequests(allRequests);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAllRequests();
    }, [fetchAllRequests]);
    
    useEffect(() => {
        if (activeRequest) {
            setAdminResponse(activeRequest.admin_response || '');
            setStatus(activeRequest.status);
            setResultFiles([]);
        }
    }, [activeRequest]);

    const handleUpdateRequest = async () => {
        if (!activeRequest) return;
        setLoading(true);
        try {
            await db.updateRequest(activeRequest.id, {
                status,
                admin_response: adminResponse
            });
            if (resultFiles.length > 0) {
                await db.uploadRequestFiles(activeRequest.id, resultFiles, 'result');
            }
            setActiveRequest(null);
            await fetchAllRequests();
        } catch (e: any) {
            alert(`Failed to update request: ${e.message}`);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteResultFile = async (file: db.AnalysisRequest['request_files'][0]) => {
      if (window.confirm(`Are you sure you want to delete the result file "${file.file_name}"?`)) {
        setLoading(true);
        try {
          await db.deleteRequestFile(file.id, file.storage_url);
          await fetchAllRequests(); // Refresh data
        } catch(e: any) {
          alert(`Failed to delete file: ${e.message}`);
        } finally {
          setLoading(false);
        }
      }
    };
    
    const handleDeleteRequest = async (requestId: number) => {
        if (window.confirm('Anda yakin ingin menghapus permintaan ini secara permanen beserta semua file terkait? Tindakan ini tidak dapat dibatalkan.')) {
            setLoading(true);
            try {
                await db.deleteRequest(requestId);
                await fetchAllRequests(); // Refresh the list
            } catch (e: any) {
                alert(`Gagal menghapus permintaan: ${e.message}`);
            } finally {
                setLoading(false);
            }
        }
    };

    const getStatusBadge = (status: db.AnalysisRequest['status']) => {
        const baseClasses = "px-2 py-1 text-xs font-medium rounded-full";
        switch(status) {
            case 'Pending': return `${baseClasses} bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300`;
            case 'In Progress': return `${baseClasses} bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300`;
            case 'Completed': return `${baseClasses} bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300`;
            case 'Rejected': return `${baseClasses} bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300`;
        }
    }

    if (isLoading) return <p>Loading requests...</p>;
    if (error) return <p className="text-red-500">Error: {error}</p>;

    return (
        <div className="space-y-4">
            {requests.length === 0 ? (
                <p>No analysis requests have been submitted yet.</p>
            ) : (
                <div className="space-y-3">
                    {requests.map(req => (
                        <details key={req.id} className="group bg-gray-50 dark:bg-gray-800 p-4 rounded-lg" onToggle={(e) => (e.currentTarget.open ? setActiveRequest(req) : setActiveRequest(null))}>
                            <summary className="flex justify-between items-center cursor-pointer list-none">
                                <div>
                                    <p className="font-semibold text-gray-800 dark:text-gray-200">{req.project_name}</p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">Received on: {new Date(req.created_at).toLocaleString('id-ID')}</p>
                                </div>
                                <div className="flex items-center gap-x-4">
                                    <span className={getStatusBadge(req.status)}>{req.status}</span>
                                    <span className="transition-transform duration-300 group-open:rotate-180">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                                    </span>
                                </div>
                            </summary>
                            {activeRequest?.id === req.id && (
                                <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700 space-y-4 text-sm">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-4">
                                            <p className="text-gray-600 dark:text-gray-300 whitespace-pre-wrap"><strong>Description:</strong><br/>{req.description || 'No description provided.'}</p>
                                            <div className="space-y-2">
                                                <h4 className="font-semibold">Submitted Files:</h4>
                                                <ul className="list-disc list-inside">
                                                    {req.request_files.filter(f => f.file_type === 'submitted').map(file => (
                                                        <li key={file.id}><a href={file.storage_url} target="_blank" rel="noopener noreferrer" className="text-emerald-600 dark:text-emerald-400 hover:underline">{file.file_name}</a></li>
                                                    ))}
                                                </ul>
                                            </div>
                                            <div className="space-y-2">
                                                <h4 className="font-semibold">Result Files:</h4>
                                                {req.request_files.filter(f => f.file_type === 'result').length > 0 ? (
                                                  <ul className="list-disc list-inside">
                                                      {req.request_files.filter(f => f.file_type === 'result').map(file => (
                                                          <li key={file.id} className="flex items-center justify-between">
                                                              <a href={file.storage_url} target="_blank" rel="noopener noreferrer" className="text-emerald-600 dark:text-emerald-400 hover:underline">{file.file_name}</a>
                                                              <button onClick={() => handleDeleteResultFile(file)} className="text-red-500 hover:text-red-700 ml-2"><TrashIcon className="w-4 h-4"/></button>
                                                          </li>
                                                      ))}
                                                  </ul>
                                                ) : <p className="text-xs text-gray-500">No result files uploaded yet.</p>}
                                            </div>
                                        </div>
                                        <div className="space-y-4 bg-white dark:bg-gray-700/50 p-4 rounded-md">
                                            <div>
                                                <label htmlFor="status" className="block text-sm font-medium">Status</label>
                                                <select id="status" value={status} onChange={e => setStatus(e.target.value as any)} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-800 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm">
                                                    <option>Pending</option>
                                                    <option>In Progress</option>
                                                    <option>Completed</option>
                                                    <option>Rejected</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label htmlFor="admin_response" className="block text-sm font-medium">Admin Response</label>
                                                <textarea id="admin_response" value={adminResponse} onChange={e => setAdminResponse(e.target.value)} rows={4} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-800 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium">Upload Result Files</label>
                                                <div {...getRootProps()} className={`mt-1 flex justify-center rounded-md border-2 border-dashed px-6 pt-5 pb-6 transition-colors ${isDragActive ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-gray-300 dark:border-gray-600 hover:border-emerald-400'}`}>
                                                    <input {...getInputProps()} />
                                                    <p className="text-xs text-center">Drag & drop files here, or click to select</p>
                                                </div>
                                                {resultFiles.length > 0 && (
                                                    <ul className="mt-2 text-xs">
                                                        {resultFiles.map((f, i) => <li key={i}>{f.name}</li>)}
                                                    </ul>
                                                )}
                                            </div>
                                            <div className="flex items-center justify-end gap-x-4 pt-2">
                                                <button 
                                                    type="button"
                                                    onClick={() => handleDeleteRequest(req.id)}
                                                    className="inline-flex items-center gap-x-2 text-sm font-medium text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 transition-colors"
                                                >
                                                    <TrashIcon className="w-4 h-4" />
                                                    Hapus
                                                </button>
                                                <button onClick={handleUpdateRequest} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-4 rounded-lg text-sm">
                                                    Update Permintaan
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </details>
                    ))}
                </div>
            )}
        </div>
    );
};

export default RequestManagement;