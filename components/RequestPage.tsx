import React, { useState, useEffect, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import * as db from '../db';
import SectionCard from './SectionCard';
import ClipboardDocumentCheckIcon from './icons/ClipboardDocumentCheckIcon';
import ClockIcon from './icons/ClockIcon';
import TrashIcon from './icons/TrashIcon';
import DocumentArrowDownIcon from './icons/DocumentArrowDownIcon';
import BookOpenIcon from './icons/BookOpenIcon';

const RequestPage: React.FC<{ setLoading: (loading: boolean) => void }> = ({ setLoading }) => {
    const [projectName, setProjectName] = useState('');
    const [description, setDescription] = useState('');
    const [files, setFiles] = useState<File[]>([]);
    const [requests, setRequests] = useState<db.AnalysisRequest[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchRequests = useCallback(async () => {
        try {
            const clientId = db.getClientId();
            const userRequests = await db.getRequestsByClientId(clientId);
            setRequests(userRequests);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRequests();
    }, [fetchRequests]);

    const onDrop = useCallback((acceptedFiles: File[]) => {
        if (error) setError(null);
        // Batas ukuran file 50MB (sesuai batas Supabase free tier)
        const oversizedFiles = acceptedFiles.filter(file => file.size > 50 * 1024 * 1024);
        if (oversizedFiles.length > 0) {
            setError(`File ${oversizedFiles.map(f => f.name).join(', ')} terlalu besar. Ukuran maksimal adalah 50MB per file.`);
            return;
        }
        setFiles(prevFiles => [...prevFiles, ...acceptedFiles]);
    }, [error]);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop });

    const removeFile = (fileToRemove: File) => {
        setFiles(files.filter(file => file !== fileToRemove));
    };

    const handleFormChange = <T extends HTMLInputElement | HTMLTextAreaElement>(setter: React.Dispatch<React.SetStateAction<string>>) => (e: React.ChangeEvent<T>) => {
        if (error) setError(null);
        setter(e.target.value);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        if (!projectName.trim() || files.length === 0) {
            setError('Nama proyek dan minimal satu file diperlukan.');
            return;
        }

        setLoading(true);
        try {
            const newRequest = await db.createRequest(projectName, description);
            await db.uploadRequestFiles(newRequest.id, files, 'submitted');
            
            // Reset form
            setProjectName('');
            setDescription('');
            setFiles([]);
            
            // Refresh list
            await fetchRequests();

        } catch (e: any) {
            console.error("Gagal mengajukan permintaan:", e);
            // e.message should now be the detailed string from db.ts
            setError(e.message || 'Terjadi kesalahan yang tidak diketahui.');
        } finally {
            setLoading(false);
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

    return (
        <div className="space-y-12">
            <div className="text-center">
                <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">Pusat Permintaan Analisis</h2>
                <p className="mt-4 text-lg leading-8 text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
                    Ajukan permintaan analisis khusus dengan mengunggah data Anda. Tim kami akan meninjau dan memberikan hasilnya di sini.
                </p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                <SectionCard
                    icon={<ClipboardDocumentCheckIcon className="w-8 h-8"/>}
                    title="Buat Permintaan Baru"
                    description="Isi detail proyek dan unggah file data yang relevan untuk dianalisis."
                >
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div>
                            <label htmlFor="project_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Nama Proyek</label>
                            <input type="text" id="project_name" value={projectName} onChange={handleFormChange(setProjectName)} required className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm"/>
                        </div>
                        <div>
                            <label htmlFor="description" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Deskripsi (Opsional)</label>
                            <textarea id="description" value={description} onChange={handleFormChange(setDescription)} rows={4} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" placeholder="Jelaskan jenis analisis yang Anda butuhkan..."/>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">File Data</label>
                            <div {...getRootProps()} className={`mt-1 flex justify-center rounded-md border-2 border-dashed px-6 pt-5 pb-6 transition-colors ${isDragActive ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-gray-300 dark:border-gray-600 hover:border-emerald-400'}`}>
                                <input {...getInputProps()} />
                                <div className="space-y-1 text-center">
                                    <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true"><path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                                    <div className="flex text-sm text-gray-600 dark:text-gray-400">
                                        <p className="pl-1">Tarik & lepas file, atau klik untuk memilih</p>
                                    </div>
                                    <p className="text-xs text-gray-500 dark:text-gray-500">ZIP, SHP, TIF, JPG, PNG, dll. (Maks 50MB)</p>
                                </div>
                            </div>
                        </div>

                        {files.length > 0 && (
                            <div className="space-y-2">
                                <h4 className="text-sm font-medium">File yang akan diunggah:</h4>
                                <ul className="max-h-40 overflow-y-auto rounded-md border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/30 p-2 space-y-2">
                                    {files.map((file, i) => (
                                        <li key={i} className="flex items-center justify-between text-sm p-2 rounded-md bg-white dark:bg-gray-700">
                                            <span className="truncate">{file.name}</span>
                                            <button type="button" onClick={() => removeFile(file)} className="text-red-500 hover:text-red-700"><TrashIcon className="w-4 h-4"/></button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        
                        {error && (
                            <div className="my-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-md border border-red-200 dark:border-red-700">
                                <p className="text-sm font-medium text-red-800 dark:text-red-200">Terjadi Kesalahan</p>
                                <p className="text-sm text-red-700 dark:text-red-300 mt-1">{error}</p>
                            </div>
                        )}

                        <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-emerald-500 disabled:bg-gray-400 dark:disabled:bg-gray-600 disabled:cursor-not-allowed" disabled={!projectName || files.length === 0}>
                            Kirim Permintaan
                        </button>
                    </form>
                </SectionCard>
                <SectionCard
                    icon={<ClockIcon className="w-8 h-8"/>}
                    title="Status Permintaan Anda"
                    description="Lacak kemajuan permintaan analisis yang telah Anda kirimkan."
                >
                    <div className="space-y-4">
                        {isLoading && <p>Memuat permintaan...</p>}
                        {!isLoading && requests.length === 0 && (
                             <div className="text-center py-10 text-gray-500 dark:text-gray-400">
                                <p>Anda belum membuat permintaan apa pun.</p>
                             </div>
                        )}
                        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
                        {requests.map(req => (
                            <details key={req.id} className="group bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                                <summary className="flex justify-between items-center cursor-pointer list-none">
                                    <div>
                                        <p className="font-semibold text-gray-800 dark:text-gray-200">{req.project_name}</p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Diajukan pada: {new Date(req.created_at).toLocaleDateString('id-ID')}</p>
                                    </div>
                                    <div className="flex items-center gap-x-4">
                                       <span className={getStatusBadge(req.status)}>{req.status}</span>
                                       <span className="transition-transform duration-300 group-open:rotate-180">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                                       </span>
                                    </div>
                                </summary>
                                <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700 space-y-4 text-sm">
                                    {req.description && <p className="text-gray-600 dark:text-gray-300 whitespace-pre-wrap"><strong>Deskripsi:</strong><br/>{req.description}</p>}
                                    <div className="space-y-2">
                                        <h4 className="font-semibold">File yang Diajukan:</h4>
                                        <ul className="list-disc list-inside">
                                            {req.request_files.filter(f => f.file_type === 'submitted').map(file => (
                                                <li key={file.id}><a href={file.storage_url} target="_blank" rel="noopener noreferrer" className="text-emerald-600 dark:text-emerald-400 hover:underline">{file.file_name}</a></li>
                                            ))}
                                        </ul>
                                    </div>
                                    {req.status === 'Completed' && (
                                        <div className="p-3 bg-green-50 dark:bg-green-900/30 rounded-md space-y-2">
                                            <h4 className="font-semibold text-green-800 dark:text-green-200">Respon Admin:</h4>
                                            <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{req.admin_response || 'Analisis selesai.'}</p>
                                             {req.request_files.filter(f => f.file_type === 'result').length > 0 && (
                                                 <div>
                                                    <h5 className="font-semibold mt-2">File Hasil:</h5>
                                                    <ul className="list-disc list-inside">
                                                        {req.request_files.filter(f => f.file_type === 'result').map(file => (
                                                            <li key={file.id}><a href={file.storage_url} target="_blank" rel="noopener noreferrer" className="text-emerald-600 dark:text-emerald-400 hover:underline">{file.file_name}</a></li>
                                                        ))}
                                                    </ul>
                                                </div>
                                             )}
                                        </div>
                                    )}
                                </div>
                            </details>
                        ))}
                        </div>
                    </div>
                </SectionCard>
            </div>
            <SectionCard
                icon={<BookOpenIcon className="w-8 h-8" />}
                title="Catatan Analisis"
                description="Berikut adalah jenis-jenis analisis yang saat ini dapat kami layani."
            >
                <div className="text-sm text-gray-600 dark:text-gray-400 space-y-3">
                    <p>
                        Tim kami siap membantu Anda dengan analisis geospasial berikut menggunakan data satelit terbaru:
                    </p>
                    <ul className="list-disc list-inside space-y-2 pl-2">
                        <li><strong>Analisis NDVI (Normalized Difference Vegetation Index):</strong> Untuk memantau tingkat kehijauan dan kepadatan vegetasi.</li>
                        <li><strong>Analisis EVI (Enhanced Vegetation Index):</strong> Untuk mengukur kesehatan dan struktur kanopi vegetasi, lebih sensitif di area dengan biomassa tinggi.</li>
                        <li><strong>Analisis Perubahan Tutupan Lahan (Land Cover Change):</strong> Untuk mengidentifikasi bagaimana tutupan lahan (misalnya, hutan, pertanian, area terbangun) berubah dari waktu ke waktu.</li>
                        <li><strong>Estimasi Cadangan Karbon (Carbon Stock Estimation):</strong> Memberikan perkiraan awal jumlah karbon yang tersimpan di dalam area yang ditentukan.</li>
                    </ul>
                    <p className="pt-3 mt-3 border-t border-gray-200 dark:border-gray-700">
                        <strong>Layanan Tambahan:</strong> Semua analisis di atas dapat diminta dalam format <strong>time-series</strong> (perbandingan antar tahun) untuk melihat tren dan perubahan dari waktu ke waktu.
                    </p>
                </div>
            </SectionCard>
        </div>
    );
};

export default RequestPage;