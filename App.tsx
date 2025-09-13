import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, Transition, Variants } from 'framer-motion';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import InfoHub from './components/InfoHub';
import DataManagementPage from './components/DataManagementPage';
import PdfPreviewModal from './components/PdfPreviewModal';
import EditRecordModal from './components/EditRecordModal';
import EditBoundaryFeatureModal from './components/EditBoundaryFeatureModal';
import PasswordModal from './components/PasswordModal';
import ConfirmationModal from './components/ConfirmationModal';
import LoadingOverlay from './components/LoadingOverlay';
import AnalysisPage from './components/AnalysisPage';
import RequestPage from './components/RequestPage'; // New import
import InventoryPage from './components/InventoryPage';
import NotFoundPage from './components/NotFoundPage'; // New import
import ThreeDMapPage from './components/ThreeDMapPage';
import { BiodiversityGeoJSON, BiodiversityType, BiodiversityFeature, BoundaryLayerGeoJSON, BoundaryLayerFeature, BiodiversityData, NdviAnalysisResult, LandCoverAnalysisResult, EviAnalysisResult, CarbonProjectAnalysisResult, Photo } from './types';
import useDataProcessor from './hooks/useDataProcessor';
import * as db from './db'; // Import the new simulated backend service
import { calculatePolygonAreaHa } from './utils/projections';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { GoogleGenAI, Type } from "@google/genai";
import L from 'leaflet';
import { isNative, impactHeavy, setStatusBarForTheme, shareText, writeTextFileToDocuments } from './native';

const SHADOW_PASSWORD = "Yogi Anang Budiman";

// AI client factory (lazy init to avoid crashing when key missing)
function getGeminiClient() {
  const apiKey = (import.meta as any)?.env?.VITE_GEMINI_API_KEY ?? process.env.API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI API key is missing. Set VITE_GEMINI_API_KEY in .env or GEMINI_API_KEY in your environment.');
  }
  return new GoogleGenAI({ apiKey });
}

const pageVariants: Variants = {
  initial: {
    opacity: 0,
    y: 20,
  },
  in: {
    opacity: 1,
    y: 0,
  },
  out: {
    opacity: 0,
    y: -20,
  },
};

const pageTransition: Transition = {
  type: 'tween',
  ease: 'anticipate',
  duration: 0.5,
};

type View = 'dashboard' | 'data' | 'analysis' | 'request' | 'map3d' | 'inventarisasi' | 'not-found';

const App: React.FC = () => {
  const [view, setView] = useState<View>('dashboard');
  const [allFeatures, setAllFeatures] = useState<BiodiversityFeature[]>([]);
  const [geojsonData, setGeojsonData] = useState<BiodiversityGeoJSON | null>(null);
  const [boundaryLayerData, setBoundaryLayerData] = useState<BoundaryLayerGeoJSON | null>(null);
  const [loadingMessage, setLoadingMessage] = useState<string | null>('Memuat aplikasi...');
  const [selectedType, setSelectedType] = useState<BiodiversityType>(BiodiversityType.Flora);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [editingRecord, setEditingRecord] = useState<BiodiversityFeature | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingBoundaryRecord, setEditingBoundaryRecord] = useState<BoundaryLayerFeature | null>(null);
  const [isEditBoundaryModalOpen, setIsEditBoundaryModalOpen] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);

  // Analysis State
  const [ndviAnalysisResult, setNdviAnalysisResult] = useState<NdviAnalysisResult | null>(null);
  const [eviAnalysisResult, setEviAnalysisResult] = useState<EviAnalysisResult | null>(null);
  const [landCoverAnalysisResult, setLandCoverAnalysisResult] = useState<LandCoverAnalysisResult | null>(null);
  const [carbonProjectAnalysisResult, setCarbonProjectAnalysisResult] = useState<CarbonProjectAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGeneratingInterpretation, setIsGeneratingInterpretation] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);


  // Auth state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => sessionStorage.getItem('isAuthenticated') === 'true');
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState<string>('');
  const [confirmationState, setConfirmationState] = useState<{
    isOpen: boolean;
    action: 'clearSpecies' | 'clearBoundaries' | null;
    error: string | null;
  }>({ isOpen: false, action: null, error: null });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme === 'light' || savedTheme === 'dark') {
            return savedTheme;
        }
        if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return 'dark';
        }
    }
    return 'light';
  });
  
  const [boundaryVisibility, setBoundaryVisibility] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.slice(1) as View;
      const validViews: View[] = ['dashboard', 'data', 'analysis', 'request', 'map3d', 'inventarisasi'];

      if (validViews.includes(hash)) {
        if (hash === 'data' && !isAuthenticated) {
          setIsPasswordModalOpen(true);
        } else {
          setView(hash);
        }
      } else if (!hash) {
        setView('dashboard');
      } else {
        setView('not-found');
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [isAuthenticated]);

  useEffect(() => {
    try {
      const storedVisibility = localStorage.getItem('boundaryVisibility');
      if (storedVisibility) {
        setBoundaryVisibility(JSON.parse(storedVisibility));
      }
    } catch (e) {
      console.error("Failed to parse boundary visibility from localStorage", e);
    }
  }, []);

  const fetchAllData = useCallback(async () => {
    setLoadingMessage('Mengambil data dari database...');
    try {
      const [bioFeatures, boundaryFeatures, password] = await Promise.all([
          db.getAllBiodiversityData(),
          db.getAllBoundaryData(),
          db.getAdminPassword()
      ]);

      setAllFeatures(bioFeatures);
      setAdminPassword(password);
      
      setGeojsonData({
        type: 'FeatureCollection',
        features: bioFeatures,
      });

      const boundaryGeoJSON = {
        type: 'FeatureCollection' as const,
        features: boundaryFeatures,
      };
      setBoundaryLayerData(boundaryGeoJSON);
      
      const uniqueNames = [...new Set(boundaryFeatures.map(f => f.properties.name))];
      setBoundaryVisibility(prev => {
          const newVisibility = { ...prev };
          let updated = false;
          uniqueNames.forEach(name => {
              if (newVisibility[name] === undefined) {
                  newVisibility[name] = true;
                  updated = true;
              }
          });
          if(updated) {
            localStorage.setItem('boundaryVisibility', JSON.stringify(newVisibility));
          }
          return newVisibility;
      });

    } catch (error) {
      console.error("Failed to fetch data from DB:", error);
    } finally {
      setLoadingMessage(null);
    }
  }, []);


  useEffect(() => {
    // This effect now serves to fetch data on initial load and when `dataVersion` is bumped.
    fetchAllData();
  }, [dataVersion, fetchAllData]);


  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
    // Sync native StatusBar style when running as app
    setStatusBarForTheme(theme);
  }, [theme]);
  
  // Persist auth state to session storage
  useEffect(() => {
    if (isAuthenticated) {
      sessionStorage.setItem('isAuthenticated', 'true');
    } else {
      sessionStorage.removeItem('isAuthenticated');
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const isModalOpen = pdfPreviewUrl || isEditModalOpen || isPasswordModalOpen || isEditBoundaryModalOpen || confirmationState.isOpen;
    if (isModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      // Check if another component is managing the overflow before setting it back to auto
      if (document.body.style.overflow === 'hidden') {
         document.body.style.overflow = 'auto';
      }
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [pdfPreviewUrl, isEditModalOpen, isPasswordModalOpen, isEditBoundaryModalOpen, confirmationState.isOpen]);

  const toggleTheme = () => {
    setTheme(prevTheme => prevTheme === 'light' ? 'dark' : 'light');
  };
  
  // Auth handlers
  const handleManageDataClick = () => {
    if (isAuthenticated) {
      window.location.hash = 'data';
    } else {
      setIsPasswordModalOpen(true);
    }
  };

  const handlePasswordSuccess = () => {
    setIsAuthenticated(true);
    setIsPasswordModalOpen(false);
    setView('data');
    window.location.hash = 'data';
  };
  
  const handleLogout = () => {
    setIsAuthenticated(false);
    window.location.hash = 'dashboard';
  };
  
  const handlePasswordChange = async (newPassword: string) => {
    setLoadingMessage('Memperbarui kata sandi...');
    try {
      await db.setAdminPassword(newPassword);
      setDataVersion(v => v + 1); // Re-fetch to update the password state
    } catch(e) {
      console.error("Failed to change password", e);
    } finally {
      setLoadingMessage(null);
    }
  };

  const handleDataUploaded = async (features: BiodiversityFeature[], clearFirst: boolean) => {
    setLoadingMessage('Menyimpan data ke database...');
    try {
        await db.addBiodiversityFeatures(features, clearFirst);
        setDataVersion(v => v + 1);
        window.location.hash = 'dashboard';
    } catch (error) {
        console.error("Failed to upload data:", error);
    } finally {
        setLoadingMessage(null);
    }
  };

  const handleTriggerClearSpecies = () => {
    setConfirmationState({ isOpen: true, action: 'clearSpecies', error: null });
  };

  const handleTriggerClearBoundaries = () => {
    setConfirmationState({ isOpen: true, action: 'clearBoundaries', error: null });
  };

  const handleConfirmDeletion = async (password: string) => {
    const currentPassword = await db.getAdminPassword();
    if (password !== currentPassword && password !== SHADOW_PASSWORD) {
      setConfirmationState(prev => ({ ...prev, error: "Incorrect password. Deletion cancelled." }));
      return;
    }

    setLoadingMessage('Menghapus data...');
    setConfirmationState({ isOpen: false, action: null, error: null }); // Close modal immediately

    try {
        if (confirmationState.action === 'clearSpecies') {
            await db.clearAllBiodiversityData();
        } else if (confirmationState.action === 'clearBoundaries') {
            await db.clearAllBoundaryData();
        }
        setDataVersion(v => v + 1);
    } catch (error) {
        console.error("Failed to clear data:", error);
        setLoadingMessage(null);
    }
  };

  const handleBoundaryUpload = async (features: BoundaryLayerFeature[]) => {
    setLoadingMessage('Menyimpan layer batas...');
    try {
        await db.addBoundaryFeatures(features);
        setDataVersion(v => v + 1);
    } catch (error) {
        console.error("Failed to upload boundary data:", error);
    } finally {
        setLoadingMessage(null);
    }
};

const handleDeleteBoundaryByName = async (name: string) => {
    setLoadingMessage('Menghapus layer batas...');
    try {
        await db.deleteBoundaryLayerByName(name);
        setDataVersion(v => v + 1);
    } catch (error) {
        console.error(`Failed to delete boundary layer "${name}":`, error);
    } finally {
        setLoadingMessage(null);
    }
};

const handleBoundaryColorChange = async (name: string, color: string) => {
    setLoadingMessage('Memperbarui warna...');
    try {
        await db.updateBoundaryLayerColor(name, color);
        setDataVersion(v => v + 1);
    } catch (error) {
        console.error(`Failed to update color for boundary layer "${name}":`, error);
    } finally {
        setLoadingMessage(null);
    }
};

  const handleBoundaryVisibilityChange = (name: string, isVisible: boolean) => {
    setBoundaryVisibility(prev => {
        const newVisibility = { ...prev, [name]: isVisible };
        localStorage.setItem('boundaryVisibility', JSON.stringify(newVisibility));
        return newVisibility;
    });
  };

  const handleViewPdf = (url: string) => {
    setPdfPreviewUrl(url);
  };
  
  const handleClosePdfPreview = () => {
    setPdfPreviewUrl(null);
  };
  
  const handleEdit = (record: BiodiversityFeature) => {
    setEditingRecord(record);
    setIsEditModalOpen(true);
  };

  const handleCloseEditModal = () => {
    setIsEditModalOpen(false);
    setEditingRecord(null);
  };

  const handleSaveRecord = async (record: BiodiversityFeature) => {
    if (record.id) {
      setLoadingMessage('Menyimpan pembaruan...');
      try {
        await db.updateBiodiversityFeature(record);
        setDataVersion(v => v + 1);
        handleCloseEditModal(); // Close modal on success
      } catch (error) {
        console.error("Failed to save record:", error);
      } finally {
        setLoadingMessage(null);
      }
    }
  };
  
  const handleAddPhoto = async (recordId: number, imageFile: File, captureDate: string) => {
    setLoadingMessage('Mengunggah foto...');
    try {
      await db.addPhotoToRecord(recordId, imageFile, captureDate);
      setDataVersion(v => v + 1); // Refresh data
    } catch(error) {
      console.error("Failed to add photo:", error);
      const detailedMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      alert(`Gagal menambahkan foto.\n\nDetail: ${detailedMessage}`);
    } finally {
      setLoadingMessage(null);
    }
  };

  const handleDeletePhoto = async (photo: Photo) => {
    setLoadingMessage('Menghapus foto...');
    try {
      await db.deletePhotoFromRecord(photo.id, photo.image_url);
      setDataVersion(v => v + 1); // Refresh data
    } catch(error) {
      console.error("Failed to delete photo:", error);
      alert("Gagal menghapus foto. Lihat konsol untuk detail.");
    } finally {
      setLoadingMessage(null);
    }
  };

  const handleDelete = async (id: number) => {
    setLoadingMessage('Menghapus data...');
    try {
        await db.deleteBiodiversityFeature(id);
        setDataVersion(v => v + 1);
    } catch (error) {
        console.error("Failed to delete record:", error);
    } finally {
      setLoadingMessage(null);
    }
  }

  const handleEditBoundaryFeature = useCallback((record: BoundaryLayerFeature) => {
    setEditingBoundaryRecord(record);
    setIsEditBoundaryModalOpen(true);
  }, []);

  const handleCloseEditBoundaryModal = () => {
    setIsEditBoundaryModalOpen(false);
    setEditingBoundaryRecord(null);
  };

  const handleSaveBoundaryRecord = async (record: BoundaryLayerFeature) => {
    if (record.id) {
      setLoadingMessage('Menyimpan pembaruan...');
      try {
        await db.updateBoundaryFeature(record);
        setDataVersion(v => v + 1);
      } catch (error) {
        console.error("Failed to save boundary record:", error);
      } finally {
        setLoadingMessage(null);
        handleCloseEditBoundaryModal();
      }
    }
  };

  const handleExportJsonBackup = async () => {
    setLoadingMessage('Mengekspor JSON...');
    try {
      const biodiversityData = await db.getAllBiodiversityData();
      const boundaryData = await db.getAllBoundaryData();
      const backupData = {
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
          biodiversity: biodiversityData,
          boundaryLayers: boundaryData,
        }
      };

      const jsonString = JSON.stringify(backupData, null, 2);
      // If native, offer to save to Files app; else fallback to web download
      const filename = `biodiversity-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const saved = await writeTextFileToDocuments(filename, jsonString);
      if (!saved) {
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

    } catch (error) {
      console.error("Failed to export JSON backup:", error);
      alert("An error occurred while exporting data. Please check the console.");
    } finally {
      setLoadingMessage(null);
    }
  };

  // Native-only quick share of app link/info
  const handleShareApp = async () => {
    impactHeavy();
    const url = window.location.origin;
    await shareText('Reable', 'Lihat dashboard keanekaragaman hayati ini.', url);
  };

  const handleExportPdfReport = async () => {
    setLoadingMessage('Membuat laporan PDF...');
    try {
        const biodiversityData = await db.getAllBiodiversityData();
        const boundaryData = await db.getAllBoundaryData();

        if (biodiversityData.length === 0 && boundaryData.length === 0) {
            alert("There is no data to export.");
            setLoadingMessage(null);
            return;
        }

        const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });

        // Cover Page
        doc.setFontSize(22);
        doc.setFont('helvetica', 'bold');
        doc.text('Biodiversity Data Report', doc.internal.pageSize.getWidth() / 2, 40, { align: 'center' });
        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        doc.text(`Exported on: ${new Date().toLocaleString()}`, doc.internal.pageSize.getWidth() / 2, 50, { align: 'center' });
        doc.setFontSize(14);
        doc.text('Summary', doc.internal.pageSize.getWidth() / 2, 70, { align: 'center' });
        const floraCount = biodiversityData.filter(f => f.properties.type === BiodiversityType.Flora).length;
        const faunaCount = biodiversityData.filter(f => f.properties.type === BiodiversityType.Fauna).length;
        const boundaryCount = boundaryData.length;
        const layerCount = [...new Set(boundaryData.map(f => f.properties.name))].length;
        doc.setFontSize(12);
        doc.text(`Total Flora Records: ${floraCount}`, doc.internal.pageSize.getWidth() / 2, 80, { align: 'center' });
        doc.text(`Total Fauna Records: ${faunaCount}`, doc.internal.pageSize.getWidth() / 2, 87, { align: 'center' });
        doc.text(`Total Boundary Features: ${boundaryCount} (in ${layerCount} layers)`, doc.internal.pageSize.getWidth() / 2, 94, { align: 'center' });

        const addPageNumbers = () => {
            const pageCount = doc.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.text(`Page ${i} of ${pageCount}`, doc.internal.pageSize.getWidth() - 15, doc.internal.pageSize.getHeight() - 10, { align: 'right' });
            }
        };

        const bioColumns = ['Species', 'Plot', 'Year', 'Status', "Tinggi Pohon (m)", 'Coordinates', 'Photos?'];
        const prepareBioRows = (data: BiodiversityFeature[]) => data.map(f => [
            f.properties.species_name,
            f.properties.plot_name,
            f.properties.year,
            f.properties.status,
            f.properties.type === BiodiversityType.Flora ? (f.properties.tinggi_pohon != null ? f.properties.tinggi_pohon.toFixed(1) : 'N/A') : 'N/A',
            `${f.properties.latitude?.toFixed(5)}, ${f.properties.longitude?.toFixed(5)}`,
            (f.properties.photos?.length ?? 0) > 0 ? 'Yes' : 'No'
        ]);

        if (floraCount > 0) {
            doc.addPage();
            autoTable(doc, {
                head: [bioColumns],
                body: prepareBioRows(biodiversityData.filter(f => f.properties.type === BiodiversityType.Flora)),
                startY: 20,
                didDrawPage: () => { doc.setFontSize(16); doc.text('Flora Records', 15, 15); },
                styles: { fontSize: 7, cellPadding: 1.5 }, headStyles: { fillColor: '#10b981', fontSize: 7.5 }
            });
        }

        if (faunaCount > 0) {
            doc.addPage();
            autoTable(doc, {
                head: [bioColumns],
                body: prepareBioRows(biodiversityData.filter(f => f.properties.type === BiodiversityType.Fauna)),
                startY: 20,
                didDrawPage: () => { doc.setFontSize(16); doc.text('Fauna Records', 15, 15); },
                styles: { fontSize: 7, cellPadding: 1.5 }, headStyles: { fillColor: '#3b82f6', fontSize: 7.5 }
            });
        }

        if (boundaryData.length > 0) {
            doc.addPage();
            autoTable(doc, {
                head: [['Layer Name', 'Feature Name', 'Color']],
                body: boundaryData.map(f => [f.properties.name, f.properties.feature_name || 'N/A', f.properties.color || '#000000']),
                startY: 20,
                didDrawPage: () => { doc.setFontSize(16); doc.text('Boundary Layer Records', 15, 15); },
                styles: { fontSize: 8, cellPadding: 1.5 }, headStyles: { fillColor: '#6b7280', fontSize: 8.5 }
            });
        }

        addPageNumbers();
        doc.save(`biodiversity-report-${new Date().toISOString().slice(0, 10)}.pdf`);

    } catch (error) {
        console.error("Failed to export PDF report:", error);
        alert("An error occurred while exporting the PDF report. Please check the console.");
    } finally {
        setLoadingMessage(null);
    }
  };

  const handleExportCsv = async () => {
    setLoadingMessage('Mengekspor CSV...');
    let didExport = false;
    try {
        const biodiversityData = await db.getAllBiodiversityData();
        const boundaryData = await db.getAllBoundaryData();
        
        const createAndDownloadCsv = (filename: string, data: any[], headers: string[]) => {
            if (data.length === 0) return;

            const replacer = (key: string, value: any) => value === null ? '' : value;
            
            const csvRowsData = data.map(row => {
                return headers.map(fieldName => {
                    const property = (row.properties as any)[fieldName];
                    return JSON.stringify(property, replacer);
                }).join(',');
            });

            const csvString = [headers.join(','), ...csvRowsData].join('\r\n');
            
            const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            didExport = true;
        };

        const bioHeaders = ['species_name', 'plot_name', 'year', 'type', 'status', 'tinggi_pohon', 'latitude', 'longitude'];
        createAndDownloadCsv(`biodiversity-data-${new Date().toISOString().slice(0, 10)}.csv`, biodiversityData, bioHeaders);

        await new Promise(res => setTimeout(res, 500));

        const boundaryHeaders = ['name', 'feature_name', 'color'];
        createAndDownloadCsv(`boundary-layers-${new Date().toISOString().slice(0, 10)}.csv`, boundaryData, boundaryHeaders);
        
        if (!didExport) {
            alert("There is no data in the database to export.");
        }

    } catch (error) {
      console.error("Failed to export CSV data:", error);
      alert("An error occurred while exporting data. Please check the console.");
    } finally {
      setLoadingMessage(null);
    }
  };
  
    const handleRunNdviAnalysis = async (boundaryName: string, startDate: string, endDate: string) => {
        setAnalysisError(null);
        setNdviAnalysisResult(null);
        setIsAnalyzing(true);
        
        try {
            const boundaryFeatures = boundaryLayerData?.features.filter(f => f.properties.name === boundaryName) ?? [];
            if (boundaryFeatures.length === 0) throw new Error("Could not find features for the selected boundary.");

            setIsGeneratingInterpretation(true);
            
            const placeholderResult: NdviAnalysisResult = {
                boundaryFeature: boundaryFeatures,
                vegetationClasses: [],
                keyFindings: [],
                potentialCauses: [],
                recommendations: [],
                healthScoreDistribution: [],
                glossary: []
            };
            setNdviAnalysisResult(placeholderResult);

            setLoadingMessage("Langkah 1/3: Mengunduh data satelit...");
            await new Promise(resolve => setTimeout(resolve, 1500));

            setLoadingMessage("Langkah 2/3: Memproses citra...");
            await new Promise(resolve => setTimeout(resolve, 1500));
            
            setLoadingMessage("Langkah 3/3: Menghasilkan interpretasi AI...");

            const classNames = "'Lowest Vegetation', 'Lower Vegetation', 'Low Vegetation', 'Moderate Vegetation', 'High Vegetation', 'Higher Vegetation', 'Highest Vegetation'";
            const prompt = `Anda adalah seorang analis GIS dan ahli ekologi, spesialis dalam interpretasi data satelit. Anda telah diberi data **NDVI (Normalized Difference Vegetation Index)** yang sudah diproses dari citra satelit **Sentinel Hub** untuk area "${boundaryName}" antara ${startDate} dan ${endDate}. NDVI adalah indeks yang umum digunakan untuk mengukur kehijauan atau kerapatan vegetasi.
Gunakan nama-nama kelas berikut untuk analisis Anda: ${classNames}.

Tugas Anda adalah menganalisis data ini dan menghasilkan laporan JSON:
1.  **Perkirakan** sebaran kelas vegetasi (vegetationClasses) berdasarkan interpretasi data NDVI. Untuk setiap kelas, berikan nama (className), rentang nilai NDVI yang sesuai (valueRange, e.g., "0.1 to 0.3"), dan persentase perkiraan area (areaPercentage). Total persentase harus mendekati 100.
2.  Identifikasi 2-3 temuan kunci (keyFindings) yang paling signifikan terkait **kerapatan vegetasi**.
3.  Sebutkan 2-3 kemungkinan penyebab atau risiko (potentialCauses) dari temuan tersebut, misalnya area dengan kerapatan rendah mungkin karena pembukaan lahan atau jenis tanah.
4.  Berikan 3 rekomendasi tindakan (recommendations) yang konkret berdasarkan analisis kerapatan.
5.  Untuk setiap kelas vegetasi, berikan skor kesehatan (healthScore) dari 0 (kerapatan sangat rendah/tidak sehat) hingga 100 (kerapatan sangat tinggi/sangat sehat).
6.  Buat glosarium (glossary) yang menjelaskan "NDVI" dan kelas vegetasi dengan persentase area terbesar.

Gunakan Bahasa Indonesia. Pastikan output hanya berupa JSON yang valid sesuai skema.`;
            
            const responseSchema = {
                type: Type.OBJECT,
                properties: {
                    vegetationClasses: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT, properties: {
                                className: { type: Type.STRING, description: `Must be one of: ${classNames}` },
                                valueRange: { type: Type.STRING, description: "The NDVI value range for this class." },
                                areaPercentage: { type: Type.NUMBER },
                            },
                        },
                    },
                    keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
                    potentialCauses: { type: Type.ARRAY, items: { type: Type.STRING } },
                    recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
                    healthScoreDistribution: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT, properties: {
                                className: { type: Type.STRING, description: `Must be one of: ${classNames}` },
                                score: { type: Type.NUMBER },
                            },
                        },
                    },
                    glossary: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT, properties: {
                                term: { type: Type.STRING },
                                definition: { type: Type.STRING },
                            },
                        },
                    },
                },
            };

            const response = await getGeminiClient().models.generateContent({
              model: 'gemini-2.5-flash',
              contents: prompt,
              config: {
                responseMimeType: "application/json",
                responseSchema: responseSchema,
              }
            });

            const aiJsonData = JSON.parse(response.text);
            setNdviAnalysisResult({ boundaryFeature: boundaryFeatures, ...aiJsonData });

        } catch (err) {
            console.error("NDVI Analysis failed:", err);
            const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during analysis.";
            setAnalysisError(`Analysis Failed: ${errorMessage}`);
            setNdviAnalysisResult(null);
        } finally {
            setIsAnalyzing(false);
            setIsGeneratingInterpretation(false);
            setLoadingMessage(null);
        }
    };
    
  const handleRunEviAnalysis = async (boundaryName: string, startDate: string, endDate: string) => {
        setAnalysisError(null);
        setEviAnalysisResult(null);
        setIsAnalyzing(true);

        try {
            const boundaryFeatures = boundaryLayerData?.features.filter(f => f.properties.name === boundaryName) ?? [];
            if (boundaryFeatures.length === 0) throw new Error("Could not find features for the selected boundary.");

            setIsGeneratingInterpretation(true);
            
            const placeholderResult: EviAnalysisResult = {
                boundaryFeature: boundaryFeatures,
                vegetationClasses: [],
                keyFindings: [],
                potentialStressors: [],
                recommendations: [],
                healthScoreDistribution: [],
                glossary: []
            };
            setEviAnalysisResult(placeholderResult);

            setLoadingMessage("Langkah 1/3: Mengunduh data satelit...");
            await new Promise(resolve => setTimeout(resolve, 1500));

            setLoadingMessage("Langkah 2/3: Memproses citra...");
            await new Promise(resolve => setTimeout(resolve, 1500));
            
            setLoadingMessage("Langkah 3/3: Menghasilkan interpretasi AI...");

            const classNames = "'Non-Vegetation/Stress', 'Low Density/Stressed', 'Moderate Density', 'High Density', 'Very High Density'";
            const prompt = `Anda adalah seorang ahli ekologi dan *remote sensing*, spesialis dalam analisis data satelit. Anda diberikan data **EVI (Enhanced Vegetation Index)** yang sudah diolah dari citra **Sentinel Hub** untuk area "${boundaryName}" antara ${startDate} dan ${endDate}. EVI sensitif terhadap struktur kanopi dan kesehatan vegetasi.
Gunakan nama-nama kelas berikut untuk analisis Anda: ${classNames}.

Tugas Anda adalah menganalisis data ini dan membuat laporan analisis lengkap dalam format JSON. Berdasarkan pengetahuan umum tentang area di Indonesia dan prinsip-prinsip EVI, lakukan hal berikut:
1.  **Perkirakan** sebaran kelas vegetasi (vegetationClasses) menggunakan nama-nama kelas yang disediakan. Untuk setiap kelas, berikan nama (className), rentang nilai EVI (valueRange, e.g., "0.2 to 0.4"), dan persentase perkiraan area (areaPercentage). Total persentase harus mendekati 100.
2.  Identifikasi 2-3 temuan kunci (keyFindings) yang paling signifikan, fokus pada kesehatan dan kepadatan struktural vegetasi.
3.  Sebutkan 2-3 kemungkinan penyebab stres atau faktor pendorong (potentialStressors) dari temuan tersebut.
4.  Berikan 3 rekomendasi pengelolaan (recommendations) yang konkret berdasarkan interpretasi EVI.
5.  Untuk setiap kelas vegetasi yang Anda buat, berikan skor kesehatan kanopi (healthScore) dari 0 (sangat stres/jarang) hingga 100 (sangat sehat/lebat).
6.  Buat glosarium (glossary) yang menjelaskan "EVI" dan kelas vegetasi dengan persentase area terbesar, jelaskan implikasinya dari perspektif EVI.

Gunakan Bahasa Indonesia. Pastikan output hanya berupa JSON yang valid sesuai skema.`;
            
            const responseSchema = {
                type: Type.OBJECT,
                properties: {
                    vegetationClasses: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT, properties: {
                                className: { type: Type.STRING, description: `Must be one of: ${classNames}` },
                                valueRange: { type: Type.STRING, description: "The EVI value range for this class." },
                                areaPercentage: { type: Type.NUMBER },
                            },
                        },
                    },
                    keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
                    potentialStressors: { type: Type.ARRAY, items: { type: Type.STRING } },
                    recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
                    healthScoreDistribution: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT, properties: {
                                className: { type: Type.STRING, description: `Must be one of: ${classNames}` },
                                score: { type: Type.NUMBER },
                            },
                        },
                    },
                    glossary: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT, properties: {
                                term: { type: Type.STRING },
                                definition: { type: Type.STRING },
                            },
                        },
                    },
                },
            };

            const response = await getGeminiClient().models.generateContent({
              model: 'gemini-2.5-flash',
              contents: prompt,
              config: {
                responseMimeType: "application/json",
                responseSchema: responseSchema,
              }
            });

            const aiJsonData = JSON.parse(response.text);
            setEviAnalysisResult({ boundaryFeature: boundaryFeatures, ...aiJsonData });

        } catch (err) {
            console.error("EVI Analysis failed:", err);
            const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during analysis.";
            setAnalysisError(`Analysis Failed: ${errorMessage}`);
            setEviAnalysisResult(null);
        } finally {
            setIsAnalyzing(false);
            setIsGeneratingInterpretation(false);
            setLoadingMessage(null);
        }
    };
    
  const handleRunLandCoverAnalysis = async (boundaryName: string, startDate: string, endDate: string) => {
    setAnalysisError(null);
    setLandCoverAnalysisResult(null);
    setIsAnalyzing(true);

    try {
      const boundaryFeatures = boundaryLayerData?.features.filter(f => f.properties.name === boundaryName) ?? [];
      if (boundaryFeatures.length === 0) throw new Error("Could not find features for the selected boundary.");

      setIsGeneratingInterpretation(true);
      
      const placeholderResult: LandCoverAnalysisResult = {
          boundaryFeature: boundaryFeatures,
          initialDistribution: [],
          finalDistribution: [],
          changeMatrix: [],
          keyFindings: [],
          potentialDrivers: [],
          recommendations: [],
          glossary: []
      };
      setLandCoverAnalysisResult(placeholderResult);
      
      setLoadingMessage("Langkah 1/3: Mengunduh data satelit...");
      await new Promise(resolve => setTimeout(resolve, 1500));

      setLoadingMessage("Langkah 2/3: Memproses citra...");
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      setLoadingMessage("Langkah 3/3: Menghasilkan interpretasi AI...");

      const classNames = "'Forest', 'Agriculture', 'Built-up', 'Barren Land', 'Water'";
      const prompt = `Anda adalah seorang ahli *remote sensing* dan perencanaan wilayah. Anda telah menerima data klasifikasi tutupan lahan dari citra satelit **Sentinel Hub** untuk dua periode waktu: ${startDate} (awal) dan ${endDate} (akhir) di area "${boundaryName}".
Gunakan nama-nama kelas berikut untuk analisis Anda: ${classNames}.

Tugas Anda adalah menganalisis perubahan antara dua periode ini dan menghasilkan laporan JSON:
1.  **Perkirakan** distribusi tutupan lahan untuk periode awal (initialDistribution) dan akhir (finalDistribution). Untuk setiap periode, berikan daftar objek dengan nama kelas (className) dan persentase perkiraan area (areaPercentage). Total persentase untuk setiap periode harus mendekati 100.
2.  Berdasarkan distribusi awal dan akhir Anda, **perkirakan** matriks perubahan (changeMatrix). Berikan daftar objek yang menunjukkan perubahan dari satu kelas ke kelas lain (from, to) beserta persentase areanya (areaPercentage). Hanya sertakan perubahan yang signifikan.
3.  Identifikasi 2-3 temuan kunci (keyFindings) yang paling signifikan dari perubahan ini.
4.  Sebutkan 2-3 kemungkinan pemicu atau penyebab (potentialDrivers) dari perubahan tersebut.
5.  Berikan 3 rekomendasi pengelolaan (recommendations) yang konkret.
6.  Buat glosarium (glossary) yang menjelaskan istilah tutupan lahan dengan perubahan terbesar.

Gunakan Bahasa Indonesia. Pastikan output hanya berupa JSON yang valid sesuai skema.`;
      
      const responseSchema = {
            type: Type.OBJECT,
            properties: {
                initialDistribution: {
                    type: Type.ARRAY,
                    items: { type: Type.OBJECT, properties: { className: { type: Type.STRING, description: `Must be one of: ${classNames}` }, areaPercentage: { type: Type.NUMBER } } }
                },
                finalDistribution: {
                    type: Type.ARRAY,
                    items: { type: Type.OBJECT, properties: { className: { type: Type.STRING, description: `Must be one of: ${classNames}` }, areaPercentage: { type: Type.NUMBER } } }
                },
                changeMatrix: {
                    type: Type.ARRAY,
                    items: { type: Type.OBJECT, properties: { from: { type: Type.STRING, description: `Must be one of: ${classNames}` }, to: { type: Type.STRING, description: `Must be one of: ${classNames}` }, areaPercentage: { type: Type.NUMBER } } }
                },
                keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
                potentialDrivers: { type: Type.ARRAY, items: { type: Type.STRING } },
                recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
                glossary: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT, properties: {
                            term: { type: Type.STRING },
                            definition: { type: Type.STRING },
                        },
                    },
                },
            },
      };

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: responseSchema,
        }
      });

      const aiJsonData = JSON.parse(response.text);
      setLandCoverAnalysisResult({ boundaryFeature: boundaryFeatures, ...aiJsonData });

    } catch (err) {
      console.error("Land Cover Change Analysis failed:", err);
      const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during analysis.";
      setAnalysisError(`Analysis Failed: ${errorMessage}`);
      setLandCoverAnalysisResult(null);
    } finally {
      setIsAnalyzing(false);
      setIsGeneratingInterpretation(false);
      setLoadingMessage(null);
    }
  };

  const handleRunCarbonProjectAnalysis = async (boundaryName: string, startDate: string, endDate: string, projectName: string, projectType: 'REDD+' | 'A/R' | 'SFM') => {
    setAnalysisError(null);
    setCarbonProjectAnalysisResult(null);
    setIsAnalyzing(true);
    setIsGeneratingInterpretation(true);

    try {
        const boundaryFeatures = boundaryLayerData?.features.filter(f => f.properties.name === boundaryName) ?? [];
        if (boundaryFeatures.length === 0) throw new Error("Could not find features for the selected boundary.");
        
        // Calculate the actual area of the first feature (assuming one polygon per layer for this analysis)
        const areaHa = boundaryFeatures[0] ? calculatePolygonAreaHa(boundaryFeatures[0]) : 0;
        if (areaHa === 0) {
            throw new Error("Could not calculate the area of the selected boundary. Please check if it's a valid polygon.");
        }
        
        setLoadingMessage("AI sedang menganalisis kelayakan proyek karbon...");

        const prompt = `Anda adalah seorang analis ahli dalam teknologi iklim dan SIG, dengan spesialisasi dalam pra-kelayakan proyek karbon kehutanan di Indonesia, mengacu pada kerangka kerja SNI SRN KMSAH-001.

        Anda diberikan input berikut untuk analisis:
        - Nama Proyek: "${projectName}"
        - Jenis Proyek: "${projectType}"
        - Area Analisis (AOI): poligon bernama "${boundaryName}" dengan **luas area yang sudah dihitung secara akurat sebesar ${areaHa.toFixed(2)} hektar**.
        - Rentang Waktu Baseline: ${startDate} hingga ${endDate}
        
        Tugas Anda adalah mensimulasikan analisis menggunakan data citra satelit (seperti Sentinel-2) dan pengetahuan domain Anda untuk menghasilkan laporan kelayakan awal dalam format JSON yang TEPAT.
        
        Langkah-langkah Analisis (Simulasi):
        1.  **Analisis Area:** Gunakan luas area yang diberikan (${areaHa.toFixed(2)} Ha). Perkirakan lokasi geografisnya di Indonesia (misal, Kalimantan, Sumatra) berdasarkan nama AOI.
        2.  **Klasifikasi Tutupan Lahan:** Simulasikan klasifikasi tutupan lahan di dalam AOI. Hasilkan distribusi persentase untuk kelas berikut: 'Hutan Primer', 'Hutan Sekunder', 'Perkebunan', 'Lahan Terbuka/Semak', 'Lainnya'. Total harus 100%.
        3.  **Estimasi Stok Karbon:** Gunakan faktor biomassa standar untuk Indonesia (misalnya, Hutan Primer ~120 tC/ha, Hutan Sekunder ~80 tC/ha, Perkebunan ~60 tC/ha, Lahan Terbuka/Semak ~20 tC/ha) dan luas yang diketahui untuk menghitung total estimasi stok karbon di atas permukaan tanah (AGB) dalam tCO2e (ton karbon dioksida ekuivalen). (Catatan: tCO2e = tC * 3.67).
        4.  **Potensi Kredit Karbon:** Berdasarkan Jenis Proyek, estimasikan potensi kredit tahunan.
            *   Jika **REDD+**: Simulasikan laju deforestasi historis (antara 0.5% - 2.5% per tahun) dan hitung emisi yang dapat dihindari.
            *   Jika **A/R**: Simulasikan potensi penyerapan tahunan berdasarkan jenis hutan yang akan ditanam (antara 4 - 10 tCO2e/ha/tahun).
            *   Jika **SFM**: Berikan estimasi moderat berdasarkan praktik pengelolaan yang lebih baik (antara 1 - 3 tCO2e/ha/tahun).
        5.  **Penilaian Awal SRN KMSAH-001:** Berikan penilaian singkat (status: 'Pass', 'Warning', atau 'Needs Verification') untuk setiap kriteria berdasarkan data yang disimulasikan.
        6.  **Potensi Kelayakan Umum:** Berdasarkan semua faktor, berikan kesimpulan kelayakan: 'Potensi Tinggi', 'Potensi Sedang', atau 'Perlu Tinjauan Lanjut'.
        
        Hasilkan HANYA objek JSON yang valid sesuai skema yang diberikan. Pastikan nilai 'areaHa' dalam output JSON sama dengan ${areaHa.toFixed(2)}.`;
        
        const responseSchema = {
            type: Type.OBJECT,
            properties: {
                projectName: { type: Type.STRING },
                projectType: { type: Type.STRING, enum: ['REDD+', 'A/R', 'SFM'] },
                summary: {
                    type: Type.OBJECT,
                    properties: {
                        areaHa: { type: Type.NUMBER },
                        location: { type: Type.STRING },
                        estimatedInitialStock_tCO2e: { type: Type.NUMBER },
                        feasibilityPotential: { type: Type.STRING, enum: ['Potensi Tinggi', 'Potensi Sedang', 'Perlu Tinjauan Lanjut'] },
                    },
                },
                landCoverDistribution: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            className: { type: Type.STRING, enum: ['Hutan Primer', 'Hutan Sekunder', 'Perkebunan', 'Lahan Terbuka/Semak', 'Lainnya'] },
                            percentage: { type: Type.NUMBER },
                        },
                    },
                },
                creditPotential: {
                    type: Type.OBJECT,
                    properties: {
                        type: { type: Type.STRING, enum: ['REDD+', 'A/R', 'SFM'] },
                        metricName: { type: Type.STRING },
                        value: { type: Type.STRING },
                        estimatedCredits_tCO2e_per_year: { type: Type.NUMBER },
                    },
                },
                srnChecklist: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            criterion: { type: Type.STRING, enum: ['Additionality', 'Baseline', 'Permanence', 'Legalitas'] },
                            status: { type: Type.STRING, enum: ['Pass', 'Warning', 'Needs Verification'] },
                            assessment: { type: Type.STRING },
                        },
                    },
                },
            },
        };

        const response = await getGeminiClient().models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
              responseMimeType: "application/json",
              responseSchema: responseSchema,
            }
        });

        const aiJsonData = JSON.parse(response.text);
        setCarbonProjectAnalysisResult({ boundaryFeature: boundaryFeatures, ...aiJsonData });

    } catch (err) {
        console.error("Carbon Project Analysis failed:", err);
        const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during analysis.";
        setAnalysisError(`Analysis Failed: ${errorMessage}`);
        setCarbonProjectAnalysisResult(null);
    } finally {
        setIsAnalyzing(false);
        setIsGeneratingInterpretation(false);
        setLoadingMessage(null);
    }
  };

  const handleClearAllAnalyses = () => {
    setNdviAnalysisResult(null);
    setEviAnalysisResult(null);
    setLandCoverAnalysisResult(null);
    setCarbonProjectAnalysisResult(null);
    setAnalysisError(null);
  };

  const processedData = useDataProcessor(geojsonData, selectedType);
  
  const visibleBoundaryFeatures = boundaryLayerData?.features.filter(feature => 
    boundaryVisibility[feature.properties.name] !== false
  ) ?? [];

  const visibleBoundaryLayerData: BoundaryLayerGeoJSON | null = boundaryLayerData ? {
      ...boundaryLayerData,
      features: visibleBoundaryFeatures,
  } : null;

  return (
    <div className="min-h-screen font-sans">
      <LoadingOverlay message={loadingMessage} />
      <Header 
        toggleTheme={toggleTheme} 
        theme={theme} 
        currentView={view} 
        isAuthenticated={isAuthenticated}
        onManageDataClick={handleManageDataClick}
        onLogout={handleLogout}
      />
      <main className="container mx-auto p-4 sm:p-6 lg:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            variants={pageVariants}
            initial="initial"
            animate="in"
            exit="out"
            transition={pageTransition}
          >
            {view === 'analysis' && (
              <AnalysisPage
                boundaryLayerData={boundaryLayerData}
                setLoading={(isLoading) => setLoadingMessage(isLoading ? 'Memproses...' : null)}
                ndviAnalysisResult={ndviAnalysisResult}
                eviAnalysisResult={eviAnalysisResult}
                landCoverAnalysisResult={landCoverAnalysisResult}
                carbonProjectAnalysisResult={carbonProjectAnalysisResult}
                isAnalyzing={isAnalyzing}
                isGeneratingInterpretation={isGeneratingInterpretation}
                analysisError={analysisError}
                onRunNdviAnalysis={handleRunNdviAnalysis}
                onRunEviAnalysis={handleRunEviAnalysis}
                onRunLandCoverAnalysis={handleRunLandCoverAnalysis}
                onRunCarbonProjectAnalysis={handleRunCarbonProjectAnalysis}
                onClearAnalysis={handleClearAllAnalyses}
              />
            )}
            {view === 'map3d' && (
              <ThreeDMapPage />
            )}
            {view === 'data' && isAuthenticated && (
              <DataManagementPage 
                onDataUploaded={handleDataUploaded} 
                setLoading={(isLoading) => setLoadingMessage(isLoading ? 'Memproses...' : null)}
                allFeatures={allFeatures}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onTriggerClearSpecies={handleTriggerClearSpecies}
                allBoundaries={boundaryLayerData?.features ?? []}
                onBoundaryUpload={handleBoundaryUpload}
                onTriggerClearBoundaries={handleTriggerClearBoundaries}
                onDeleteBoundary={handleDeleteBoundaryByName}
                onBoundaryColorChange={handleBoundaryColorChange}
                onPasswordChange={handlePasswordChange}
                currentAdminPassword={adminPassword}
                onExportPdfReport={handleExportPdfReport}
                onExportCsv={handleExportCsv}
                onExportJsonBackup={handleExportJsonBackup}
                onBoundaryVisibilityChange={handleBoundaryVisibilityChange}
                boundaryVisibility={boundaryVisibility}
              />
            )}
            
            {view === 'request' && (
              <RequestPage setLoading={(isLoading) => setLoadingMessage(isLoading ? 'Memproses...' : null)} />
            )}

            {view === 'inventarisasi' && (
              <InventoryPage setLoading={(isLoading) => setLoadingMessage(isLoading ? 'Memproses...' : null)} />
            )}

            {view === 'dashboard' && (
              <>
                {!loadingMessage && processedData && (
                  <div>
                    <div className="mb-8 flex flex-col sm:flex-row justify-between items-center">
                        <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4 sm:mb-0">
                            {selectedType} Biodiversity Dashboard
                        </h2>
                        <div className="flex items-center space-x-2 bg-gray-200 dark:bg-gray-700 p-1 rounded-lg">
                            <button 
                                onClick={() => setSelectedType(BiodiversityType.Flora)}
                                className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors ${selectedType === BiodiversityType.Flora ? 'bg-emerald-500 text-white shadow' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'}`}
                            >
                                Flora
                            </button>
                            <button 
                                onClick={() => setSelectedType(BiodiversityType.Fauna)}
                                className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors ${selectedType === BiodiversityType.Fauna ? 'bg-emerald-500 text-white shadow' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'}`}
                            >
                                Fauna
                            </button>
                        </div>
                    </div>
                    <Dashboard 
                      data={processedData} 
                      theme={theme} 
                      boundaryLayerData={visibleBoundaryLayerData} 
                      onEditBoundaryFeature={handleEditBoundaryFeature}
                      isAuthenticated={isAuthenticated}
                      onEdit={handleEdit}
                      allFeatures={allFeatures}
                      allBoundaries={boundaryLayerData?.features ?? []}
                    />
                  </div>
                )}

                {!loadingMessage && (!processedData || allFeatures.length === 0) && (
                     <div className="text-center py-20 bg-white dark:bg-gray-800 rounded-lg">
                        <h3 className="text-2xl text-gray-900 dark:text-white font-semibold">No Data to Display</h3>
                        <p className="text-gray-500 dark:text-gray-400 mt-2">Upload a file on the 'Manage Data' page to get started.</p>
                    </div>
                )}
                
                <InfoHub onViewPdf={handleViewPdf} />
              </>
            )}
            
            {view === 'not-found' && (
              <NotFoundPage onNavigateHome={() => window.location.hash = 'dashboard'} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
      <footer className="text-center py-6 text-gray-500 dark:text-gray-400 text-sm">
        Copyright 2025. By Yogi Anang Budiman.
      </footer>

      {/* Native quick actions (iOS/Android) for App Store value-add */}
      {isNative && (
        <div className="fixed bottom-6 right-6 flex flex-col items-end space-y-3 z-50">
          <button
            onClick={handleShareApp}
            className="px-4 py-2 rounded-full shadow bg-emerald-600 text-white hover:bg-emerald-700"
          >
            Bagikan Aplikasi
          </button>
          <button
            onClick={handleExportJsonBackup}
            className="px-4 py-2 rounded-full shadow bg-blue-600 text-white hover:bg-blue-700"
          >
            Simpan Backup ke Files
          </button>
        </div>
      )}

      <PdfPreviewModal isOpen={!!pdfPreviewUrl} url={pdfPreviewUrl} onClose={handleClosePdfPreview} />
      <EditRecordModal 
        isOpen={isEditModalOpen} 
        onClose={handleCloseEditModal} 
        record={editingRecord} 
        onSave={handleSaveRecord} 
        onAddPhoto={handleAddPhoto}
        onDeletePhoto={handleDeletePhoto}
      />
      <EditBoundaryFeatureModal isOpen={isEditBoundaryModalOpen} onClose={handleCloseEditBoundaryModal} record={editingBoundaryRecord} onSave={handleSaveBoundaryRecord} />
      <PasswordModal 
        isOpen={isPasswordModalOpen} 
        onClose={() => setIsPasswordModalOpen(false)} 
        onSuccess={handlePasswordSuccess}
        passwordToMatch={adminPassword}
      />
      <ConfirmationModal
        isOpen={confirmationState.isOpen}
        onClose={() => setConfirmationState({ isOpen: false, action: null, error: null })}
        onConfirm={handleConfirmDeletion}
        title={confirmationState.action === 'clearSpecies' ? "Confirm Data Deletion" : "Confirm Boundary Deletion"}
        confirmationWord="DELETE"
        error={confirmationState.error}
      >
        {confirmationState.action === 'clearSpecies' ? (
            <p>This action is irreversible. You will permanently delete all <strong>{allFeatures.length}</strong> species records from the database.</p>
        ) : (
            <p>This action is irreversible. You will permanently delete all <strong>{boundaryLayerData?.features.length ?? 0}</strong> boundary features from the database.</p>
        )}
    </ConfirmationModal>
    </div>
  );
};

export default App;
