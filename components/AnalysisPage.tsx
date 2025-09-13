import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid, Sankey, Tooltip as SankeyTooltip
} from "recharts";
import L from 'leaflet';
import { BoundaryLayerGeoJSON, BoundaryLayerFeature, NdviAnalysisResult, EviAnalysisResult, LandCoverAnalysisResult, VegetationClass, HealthScore, LandCoverDistribution, LandCoverChangeMatrixItem, CarbonProjectAnalysisResult } from '../types';
import SectionCard from './SectionCard';
import StatCard from './StatCard';
import SatelliteIcon from '@/components/icons/SatelliteIcon';
import LoaderIcon from '@/components/icons/LoaderIcon';
import ExclamationTriangleIcon from '@/components/icons/ExclamationTriangleIcon';
import DownloadIcon from '@/components/icons/DownloadIcon';
import ZoomInIcon from '@/components/icons/ZoomInIcon';
import ZoomOutIcon from '@/components/icons/ZoomOutIcon';
import TrashIcon from '@/components/icons/TrashIcon';
import LightBulbIcon from '@/components/icons/LightBulbIcon';
import BookOpenIcon from '@/components/icons/BookOpenIcon';
import ClipboardListIcon from '@/components/icons/ClipboardListIcon';
import SparklesIcon from '@/components/icons/SparklesIcon';
import LandcoverIcon from '@/components/icons/LandcoverIcon';
import LeafIcon from '@/components/icons/LeafIcon';
import CompassIcon from '@/components/icons/CompassIcon';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import EnterFullscreenIcon from '@/components/icons/EnterFullscreenIcon';
import ExitFullscreenIcon from '@/components/icons/ExitFullscreenIcon';
import ShieldCheckIcon from '@/components/icons/ShieldCheckIcon';

// NDVI Class Definitions for Chart Coloring
const VEGETATION_CLASSES_NDVI = [
  { name: 'Lowest Vegetation', range: '-1.0 to 0.1', color: '#d7191c' },
  { name: 'Lower Vegetation', range: '0.1 to 0.3', color: '#fdae61' },
  { name: 'Low Vegetation', range: '0.3 to 0.5', color: '#fee08b' },
  { name: 'Moderate Vegetation', range: '0.5 to 0.6', color: '#d9ef8b' },
  { name: 'High Vegetation', range: '0.6 to 0.7', color: '#a6d96a' },
  { name: 'Higher Vegetation', range: '0.7 to 0.9', color: '#66bd63' },
  { name: 'Highest Vegetation', range: '0.9 to 1.0', color: '#1a9850' },
];
const VEGETATION_CLASS_COLORS_NDVI: { [key: string]: string } = VEGETATION_CLASSES_NDVI.reduce((acc, curr) => ({...acc, [curr.name]: curr.color}), {} as { [key: string]: string });
VEGETATION_CLASS_COLORS_NDVI['default'] = '#cccccc';

// EVI Class Definitions for Chart Coloring
const VEGETATION_CLASSES_EVI = [
  { name: 'Non-Vegetation/Stress', range: '-1.0 to 0.2', color: '#d7191c' },
  { name: 'Low Density/Stressed', range: '0.2 to 0.35', color: '#fdae61' },
  { name: 'Moderate Density', range: '0.35 to 0.5', color: '#d9ef8b' },
  { name: 'High Density', range: '0.5 to 0.7', color: '#a6d96a' },
  { name: 'Very High Density', range: '0.7 to 1.0', color: '#1a9850' },
];
const VEGETATION_CLASS_COLORS_EVI: { [key: string]: string } = VEGETATION_CLASSES_EVI.reduce((acc, curr) => ({...acc, [curr.name]: curr.color}), {} as { [key: string]: string });
VEGETATION_CLASS_COLORS_EVI['default'] = '#cccccc';

// Land Cover Class Definitions for Chart Coloring
const LAND_COVER_CLASSES = [
    { name: 'Forest', color: '#166534' },
    { name: 'Agriculture', color: '#ca8a04' },
    { name: 'Built-up', color: '#ef4444' },
    { name: 'Barren Land', color: '#a16207' },
    { name: 'Water', color: '#2563eb' },
    { name: 'Hutan Primer', color: '#047857' },
    { name: 'Hutan Sekunder', color: '#16a34a' },
    { name: 'Perkebunan', color: '#ca8a04' },
    { name: 'Lahan Terbuka/Semak', color: '#a3e635' },
    { name: 'Lainnya', color: '#a16207' },
];
const LAND_COVER_COLORS = LAND_COVER_CLASSES.reduce((acc, curr) => ({...acc, [curr.name]: curr.color}), {} as Record<string, string>);
LAND_COVER_COLORS['default'] = '#cccccc';

interface AnalysisPageProps {
  boundaryLayerData: BoundaryLayerGeoJSON | null;
  setLoading: (loading: boolean) => void;
  // State lifted up to App.tsx
  ndviAnalysisResult: NdviAnalysisResult | null;
  eviAnalysisResult: EviAnalysisResult | null;
  landCoverAnalysisResult: LandCoverAnalysisResult | null;
  carbonProjectAnalysisResult: CarbonProjectAnalysisResult | null;
  isAnalyzing: boolean;
  isGeneratingInterpretation: boolean;
  analysisError: string | null;
  onRunNdviAnalysis: (boundaryName: string, startDate: string, endDate: string) => void;
  onRunEviAnalysis: (boundaryName: string, startDate: string, endDate: string) => void;
  onRunLandCoverAnalysis: (boundaryName: string, startDate: string, endDate: string) => void;
  onRunCarbonProjectAnalysis: (boundaryName: string, startDate: string, endDate: string, projectName: string, projectType: 'REDD+' | 'A/R' | 'SFM') => void;
  onClearAnalysis: () => void;
}


const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
        const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
        return (
            <div className={`p-2 border rounded-md shadow-lg backdrop-blur-sm ${theme === 'dark' ? 'bg-gray-700/80 text-white border-gray-600' : 'bg-white/80 text-gray-800 border-gray-200'}`}>
                <p className="label font-bold">{`${payload[0].payload.name || payload[0].payload.className || payload[0].name}`}</p>
                {payload.map((pld: any, index: number) => (
                    <p key={index} style={{ color: pld.color || pld.stroke }}>
                      {`${pld.name}: ${pld.value.toLocaleString(undefined, {maximumFractionDigits: 2})}${pld.unit || ''}`}
                    </p>
                ))}
            </div>
        );
    }
    return null;
};

const AnalysisMapUpdater = ({ analysisParams, map }: { 
    analysisParams: { layerName: string | null; startDate: string; endDate: string; instanceId: string } | null,
    map: L.Map | null 
}) => {
    const tileLayerRef = useRef<L.TileLayer.WMS | null>(null);

    useEffect(() => {
        if (!map) return;

        // Clear any existing analysis layer before adding a new one
        if (tileLayerRef.current) {
            map.removeLayer(tileLayerRef.current);
            tileLayerRef.current = null;
        }

        if (analysisParams && analysisParams.instanceId && analysisParams.layerName) {
            const { startDate, endDate, instanceId, layerName } = analysisParams;
            const baseUrl = `https://services.sentinel-hub.com/ogc/wms/${instanceId}`;
            
            const wmsOptions: L.WMSOptions & { time: string } = {
                layers: layerName,
                format: 'image/png',
                transparent: true,
                version: '1.3.0',
                attribution: 'Sentinel Hub',
                maxZoom: 18,
                crs: L.CRS.EPSG3857,
                time: `${startDate}T00:00:00Z/${endDate}T23:59:59Z`,
            };
            
            const newLayer = L.tileLayer.wms(baseUrl, wmsOptions);
            newLayer.addTo(map);
            newLayer.setOpacity(0.8);
            tileLayerRef.current = newLayer;
        }

    }, [analysisParams, map]);

    return null;
};


const AnalysisMap = ({ boundaryFeatures, analysisParams }: { 
    boundaryFeatures: BoundaryLayerFeature[],
    analysisParams: { layerName: string | null; startDate: string; endDate: string; instanceId: string } | null
}) => {
    
    const [map, setMap] = useState<L.Map | null>(null);
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isTogglingFullscreen, setIsTogglingFullscreen] = useState(false);

    
    useEffect(() => {
       if (map && boundaryFeatures) {
           const featureCollection = { type: "FeatureCollection", features: boundaryFeatures };
           try {
               const bounds = L.geoJSON(featureCollection as any).getBounds();
               if (bounds.isValid()) {
                   map.fitBounds(bounds, { padding: [70, 70] });
               }
           } catch (e) {
               console.error("Error fitting bounds", e);
           }
       }
    }, [map, boundaryFeatures]);

    const handleFullscreenChange = useCallback(() => {
        setIsFullscreen(!!document.fullscreenElement);
        setIsTogglingFullscreen(false);
        if (map) {
            setTimeout(() => map.invalidateSize(), 100);
        }
    }, [map]);
    
    const toggleFullscreen = useCallback(async () => {
        if (!mapContainerRef.current || isTogglingFullscreen) return;
        setIsTogglingFullscreen(true);
        try {
            if (!document.fullscreenElement) {
                await mapContainerRef.current.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }
        } catch (err) {
            console.error(`Error toggling fullscreen: ${err}`);
            setIsTogglingFullscreen(false);
        }
    }, [isTogglingFullscreen]);
    
    useEffect(() => {
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, [handleFullscreenChange]);


    const boundaryStyle = (feature: BoundaryLayerFeature) => ({
        color: feature.properties.color || '#ff0000',
        weight: 2,
        opacity: 0.8,
        fillOpacity: 0.1
    });
    
    const MapControls = () => {
        const mapInstance = useMap();
        return (
            <div className="absolute top-3 right-3 z-[1000] flex flex-col space-y-2 map-controls-group">
                <button onClick={() => mapInstance.zoomIn()} className="p-1.5 bg-white dark:bg-gray-800 rounded-md shadow-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500" title="Zoom In">
                    <ZoomInIcon className="w-5 h-5"/>
                </button>
                <button onClick={() => mapInstance.zoomOut()} className="p-1.5 bg-white dark:bg-gray-800 rounded-md shadow-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500" title="Zoom Out">
                    <ZoomOutIcon className="w-5 h-5"/>
                </button>
                 <button
                    onClick={toggleFullscreen}
                    disabled={isTogglingFullscreen}
                    className="p-1.5 bg-white dark:bg-gray-800 rounded-md shadow-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
                    title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                >
                    {isFullscreen ? <ExitFullscreenIcon className="w-5 h-5" /> : <EnterFullscreenIcon className="w-5 h-5" />}
                </button>
            </div>
        );
    }

    return (
        <div ref={mapContainerRef} id="analysis-map-container" className="relative h-[450px] w-full rounded-xl overflow-hidden shadow-lg border border-gray-200 dark:border-gray-700 bg-gray-200 dark:bg-gray-700">
            <MapContainer ref={setMap} center={[-2.5, 118]} zoom={5} style={{ height: '100%', width: '100%' }} className="bg-transparent" scrollWheelZoom={true} zoomControl={false}>
                 <TileLayer
                    url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                    attribution='Tiles &copy; Esri'
                 />
                 {boundaryFeatures.length > 0 && <GeoJSON key={JSON.stringify(boundaryFeatures)} data={boundaryFeatures as any} style={boundaryStyle as any} />}
                 <MapControls />
                 <AnalysisMapUpdater 
                    analysisParams={analysisParams}
                    map={map}
                 />
            </MapContainer>
        </div>
    );
};

const HealthScoreChart: React.FC<{ data: HealthScore[] }> = ({ data }) => {
    const sortedData = [...data].sort((a, b) => a.score - b.score);
    const getScoreColor = (score: number) => {
        const r = Math.round(255 * (1 - score / 100));
        const g = Math.round(255 * (score / 100));
        return `rgb(${r}, ${g}, 0)`;
    };
    return (
        <ResponsiveContainer width="100%" height={300}>
            <BarChart data={sortedData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={"#4b5563"}/>
                <XAxis type="number" domain={[0, 100]} stroke={"#9ca3af"}/>
                <YAxis type="category" dataKey="className" width={120} tick={{ fontSize: 12, fill: "#9ca3af" }} stroke={"#9ca3af"}/>
                <Tooltip cursor={{ fill: 'rgba(200,200,200,0.1)' }} content={<CustomTooltip/>} />
                <Bar dataKey="score" name="Skor Kesehatan">
                    {sortedData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={getScoreColor(entry.score)} />
                    ))}
                </Bar>
            </BarChart>
        </ResponsiveContainer>
    );
};

const VegetationPieChart: React.FC<{ data: any[], colorMap: Record<string, string> }> = ({ data, colorMap }) => {
    return (
        <ResponsiveContainer width="100%" height={300}>
            <PieChart>
                <Pie
                    data={data}
                    dataKey="areaPercentage"
                    nameKey="className"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    labelLine={false}
                    label={({
                      cx,
                      cy,
                      midAngle,
                      innerRadius,
                      outerRadius,
                      percent,
                    }) => {
                      const radius = innerRadius + (outerRadius - innerRadius) * 1.2;
                      const x = cx + radius * Math.cos(-midAngle * (Math.PI / 180));
                      const y = cy + radius * Math.sin(-midAngle * (Math.PI / 180));
                      return (
                        <text
                          x={x}
                          y={y}
                          fill="#d1d5db"
                          textAnchor={x > cx ? 'start' : 'end'}
                          dominantBaseline="central"
                          fontSize={12}
                        >
                          {`${(percent * 100).toFixed(0)}%`}
                        </text>
                      );
                    }}
                >
                    {data.map((entry) => (
                        <Cell key={`cell-${entry.className}`} fill={colorMap[entry.className] || '#cccccc'} />
                    ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{fontSize: "12px"}}/>
            </PieChart>
        </ResponsiveContainer>
    );
}

const AiInsightList: React.FC<{ title: string; items: string[] | undefined; icon: React.ReactNode }> = ({ title, items, icon }) => {
    if (!items || items.length === 0) return null;
    return (
        <SectionCard icon={icon} title={title} description="Wawasan yang dihasilkan oleh AI.">
            <ul className="space-y-3 list-disc list-inside text-gray-600 dark:text-gray-400 text-sm">
                {items.map((item, index) => (
                    <li key={index}>{item}</li>
                ))}
            </ul>
        </SectionCard>
    );
};

const ChangeSankeyChart: React.FC<{ changeMatrix: LandCoverChangeMatrixItem[] }> = ({ changeMatrix }) => {
    const landCoverTypes = [...new Set(changeMatrix.flatMap(c => [c.from, c.to]))];

    const sankeyNodes = landCoverTypes.map(name => ({ name, fill: LAND_COVER_COLORS[name] || '#cccccc' }));
    
    const sankeyLinks = changeMatrix
        .filter(change => change.areaPercentage > 0.01 && change.from !== change.to)
        .map(change => ({
            source: landCoverTypes.indexOf(change.from),
            target: landCoverTypes.indexOf(change.to),
            value: parseFloat(change.areaPercentage.toFixed(2)),
            fill: LAND_COVER_COLORS[change.from] || '#cccccc',
            fillOpacity: 0.6
        }));

    if (sankeyLinks.length === 0) {
      return <div className="flex items-center justify-center h-full text-gray-500 dark:text-gray-400">Tidak ada perubahan tutupan lahan yang signifikan untuk ditampilkan.</div>;
    }

    return (
        <ResponsiveContainer width="100%" height={400}>
            <Sankey
                data={{ nodes: sankeyNodes, links: sankeyLinks }}
                node={{ stroke: '#000', strokeWidth: 0.5 }}
                link={{ strokeOpacity: 0.5 }}
                margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
            >
                <SankeyTooltip content={<CustomTooltip/>} />
            </Sankey>
        </ResponsiveContainer>
    );
};

const AnalysisPage: React.FC<AnalysisPageProps> = ({
  boundaryLayerData,
  setLoading,
  ndviAnalysisResult,
  eviAnalysisResult,
  landCoverAnalysisResult,
  carbonProjectAnalysisResult,
  isAnalyzing,
  isGeneratingInterpretation,
  analysisError,
  onRunNdviAnalysis,
  onRunEviAnalysis,
  onRunLandCoverAnalysis,
  onRunCarbonProjectAnalysis,
  onClearAnalysis,
}) => {
    const SENTINEL_HUB_INSTANCE_ID = '57653506-8b9b-4c5d-879e-0a2ad7c59d03';
    
    const uniqueBoundaryNames = boundaryLayerData ? [...new Set(boundaryLayerData.features.map(f => f.properties.name))] : [];

    const [analysisType, setAnalysisType] = useState<'evi' | 'ndvi' | 'landCover' | 'carbonProject'>('carbonProject');
    const [selectedBoundaryName, setSelectedBoundaryName] = useState<string>('');
    const [startDate, setStartDate] = useState<string>(() => new Date(new Date().setFullYear(new Date().getFullYear() - 10)).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
    
    // New state for Carbon Project form
    const [projectName, setProjectName] = useState<string>('');
    const [projectType, setProjectType] = useState<'REDD+' | 'A/R' | 'SFM'>('REDD+');

    const [isDownloading, setIsDownloading] = useState(false);
    
    const [activeAnalysisParams, setActiveAnalysisParams] = useState<{ layerName: string | null; startDate: string; endDate: string; instanceId: string } | null>(null);

    const analysisResult = 
        analysisType === 'ndvi' ? ndviAnalysisResult : 
        analysisType === 'evi' ? eviAnalysisResult : 
        analysisType === 'landCover' ? landCoverAnalysisResult : 
        carbonProjectAnalysisResult;

    useEffect(() => {
        // This effect sets an initial or default boundary name.
        // It runs when the available boundaries change or when an analysis is cleared.
        // It will NOT override a user's selection because of the `!isValidSelection` guard.
        if (!analysisResult) {
            const isValidSelection = selectedBoundaryName && uniqueBoundaryNames.includes(selectedBoundaryName);

            if (!isValidSelection && uniqueBoundaryNames.length > 0) {
                const savedBoundary = sessionStorage.getItem('analysis_selectedBoundaryName');
                if (savedBoundary && uniqueBoundaryNames.includes(savedBoundary)) {
                    setSelectedBoundaryName(savedBoundary);
                } else {
                    setSelectedBoundaryName(uniqueBoundaryNames[0]);
                }
            }
        }
    }, [uniqueBoundaryNames, analysisResult, selectedBoundaryName]);

    const handleRunAnalysis = () => {
        if (!selectedBoundaryName || !startDate || !endDate) {
            return;
        }
        sessionStorage.setItem('analysis_selectedBoundaryName', selectedBoundaryName);
        
        let layerName: string | null = null;
        
        if (analysisType === 'ndvi') {
            layerName = '3_NDVI';
            onRunNdviAnalysis(selectedBoundaryName, startDate, endDate);
        } else if (analysisType === 'evi') {
            layerName = 'ANALISIS_EVI';
            onRunEviAnalysis(selectedBoundaryName, startDate, endDate);
        } else if (analysisType === 'landCover') {
            layerName = 'SCENE-CLASSIFICATION';
            onRunLandCoverAnalysis(selectedBoundaryName, startDate, endDate);
        } else if (analysisType === 'carbonProject') {
            if (!projectName.trim()) {
                alert('Silakan masukkan nama proyek.');
                return;
            }
            layerName = 'SCENE-CLASSIFICATION';
            onRunCarbonProjectAnalysis(selectedBoundaryName, startDate, endDate, projectName, projectType);
        }
        
        setActiveAnalysisParams({
            layerName,
            startDate,
            endDate,
            instanceId: SENTINEL_HUB_INSTANCE_ID
        });
    };

    const handleClearAnalysis = () => {
        setActiveAnalysisParams(null);
        onClearAnalysis();
        
        sessionStorage.removeItem('analysis_selectedBoundaryName');
        if (uniqueBoundaryNames.length > 0) {
          setSelectedBoundaryName(uniqueBoundaryNames[0]);
        } else {
          setSelectedBoundaryName('');
        }
        setProjectName('');
        setProjectType('REDD+');
    };
    
    const handleDownloadReport = async () => {
        if (!carbonProjectAnalysisResult) return;
        setIsDownloading(true);
        setLoading(true);

        try {
            const doc = new jsPDF('p', 'mm', 'a4');
            const margin = 15;
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            let yPos = 0;

            const addHeaderFooter = (pageTitle: string) => {
                const pageCount = doc.getNumberOfPages();
                for (let i = 1; i <= pageCount; i++) {
                    doc.setPage(i);
                    doc.setFontSize(9);
                    doc.setFont('helvetica', 'italic');
                    doc.setTextColor(100);
                    // Header
                    if (i > 1) { // No header on cover page
                        doc.text(pageTitle, margin, 10);
                    }
                    // Footer
                    doc.text(`Halaman ${i} dari ${pageCount}`, pageWidth - margin, pageHeight - 10, { align: 'right' });
                }
            };
            
            // --- PAGE 1: COVER PAGE ---
            doc.setFillColor(245, 251, 248); // Light emerald background
            doc.rect(0, 0, pageWidth, pageHeight, 'F');
            doc.setFontSize(24);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(3, 105, 71); // Emerald-800
            doc.text(`Laporan Pra-Kelayakan Proyek Karbon`, pageWidth / 2, pageHeight / 2 - 20, { align: 'center' });

            doc.setFontSize(18);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(16, 185, 129); // Emerald-500
            doc.text(carbonProjectAnalysisResult.projectName, pageWidth / 2, pageHeight / 2 - 10, { align: 'center' });

            doc.setFontSize(11);
            doc.setFont('helvetica', 'italic');
            doc.setTextColor(100);
            doc.text(`Sesuai Kerangka SNI SRN KMSAH-001`, pageWidth / 2, pageHeight / 2 + 5, { align: 'center' });
            doc.text(`Tanggal Laporan: ${new Date().toLocaleDateString('id-ID')}`, pageWidth / 2, pageHeight / 2 + 12, { align: 'center' });
            
            // --- PAGE 2: SUMMARY & MAP ---
            doc.addPage();
            yPos = margin + 5;
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(45);
            doc.text('1. Ringkasan Eksekutif & Peta Lokasi', margin, yPos);
            yPos += 8;

            autoTable(doc, {
                startY: yPos,
                body: [
                    { title: 'Area Analisis (AOI)', value: selectedBoundaryName },
                    { title: 'Jenis Proyek', value: carbonProjectAnalysisResult.projectType },
                    { title: 'Estimasi Lokasi', value: carbonProjectAnalysisResult.summary.location },
                    { title: 'Luas Area (Estimasi)', value: `${Math.round(carbonProjectAnalysisResult.summary.areaHa).toLocaleString('id-ID')} Ha` },
                    { title: 'Estimasi Stok Karbon Awal', value: `${Math.round(carbonProjectAnalysisResult.summary.estimatedInitialStock_tCO2e).toLocaleString('id-ID')} tCO₂e` },
                    { title: 'Potensi Kelayakan', value: carbonProjectAnalysisResult.summary.feasibilityPotential },
                ],
                columns: [{ header: 'Item', dataKey: 'title' }, { header: 'Value', dataKey: 'value' }],
                theme: 'striped',
                headStyles: { fillColor: '#10b981' },
                styles: { fontSize: 10 },
                columnStyles: { title: { fontStyle: 'bold' } },
            });
            yPos = (doc as any).lastAutoTable.finalY + 10;
            
            doc.setFontSize(12);
            doc.setFont('helvetica', 'bold');
            doc.text('Peta Area Proyek (AOI)', margin, yPos);
            yPos += 6;

            const mapEl = document.getElementById('analysis-map-container');
            if (mapEl) {
                const mapCanvas = await html2canvas(mapEl, { useCORS: true, logging: false });
                const mapImgData = mapCanvas.toDataURL('image/png');
                const mapAspectRatio = mapCanvas.width / mapCanvas.height;
                const mapHeight = (pageWidth - margin * 2) / mapAspectRatio;
                doc.addImage(mapImgData, 'PNG', margin, yPos, pageWidth - margin * 2, mapHeight);
                yPos += mapHeight + 5;
            }
            
            // --- PAGE 3: ANALYSIS ---
            doc.addPage();
            yPos = margin + 5;
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.text('2. Analisis Mendalam', margin, yPos);
            yPos += 10;
            
            doc.setFontSize(12);
            doc.setFont('helvetica', 'bold');
            doc.text('2.1. Distribusi Tutupan Lahan', margin, yPos);
            yPos += 5;
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.text('Analisis ini menunjukkan komposisi tutupan lahan di dalam area proyek, yang menjadi dasar untuk estimasi stok karbon.', margin, yPos, { maxWidth: pageWidth - margin * 2 });
            yPos += 12;

            const pieChartEl = document.getElementById('land-cover-pie-chart');
            if(pieChartEl) {
                const chartCanvas = await html2canvas(pieChartEl, { backgroundColor: null });
                const chartImgData = chartCanvas.toDataURL('image/png');
                const chartAspectRatio = chartCanvas.width / chartCanvas.height;
                const chartWidth = 80;
                const chartHeight = chartWidth / chartAspectRatio;
                doc.addImage(chartImgData, 'PNG', margin, yPos, chartWidth, chartHeight);
            }
            
            autoTable(doc, {
                startY: yPos,
                body: carbonProjectAnalysisResult.landCoverDistribution.map(item => [item.className, `${item.percentage.toFixed(2)} %`]),
                columns: [{ header: 'Kelas Tutupan Lahan' }, { header: 'Persentase Area' }],
                theme: 'grid',
                headStyles: { fillColor: '#10b981' },
                styles: { fontSize: 9 },
                margin: { left: margin + 90 }
            });
            yPos = (doc as any).lastAutoTable.finalY + 15;
            
            doc.setFontSize(12);
            doc.setFont('helvetica', 'bold');
            doc.text('2.2. Potensi Kredit Karbon', margin, yPos);
            yPos += 5;
            doc.setFont('helvetica', 'normal');
            doc.text('Estimasi ini dihitung berdasarkan jenis proyek dan data tutupan lahan yang disimulasikan. Angka ini mewakili potensi pendapatan dari kredit karbon per tahun.', margin, yPos, { maxWidth: pageWidth - margin * 2 });
            yPos += 12;
            
            autoTable(doc, {
                startY: yPos,
                body: [
                    [carbonProjectAnalysisResult.creditPotential.metricName, carbonProjectAnalysisResult.creditPotential.value],
                    ['Estimasi Kredit Dihasilkan', `${Math.round(carbonProjectAnalysisResult.creditPotential.estimatedCredits_tCO2e_per_year).toLocaleString('id-ID')} tCO₂e / tahun`],
                ],
                theme: 'grid',
                headStyles: { fillColor: '#10b981' },
                styles: { fontSize: 10 },
                columnStyles: { 0: { fontStyle: 'bold' } },
            });
            yPos = (doc as any).lastAutoTable.finalY + 10;
            
            // --- PAGE 4: SRN CHECKLIST ---
            doc.addPage();
            yPos = margin + 5;
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.text('3. Penilaian Awal Kriteria SNI SRN KMSAH-001', margin, yPos);
            yPos += 8;
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.text('Tabel ini merangkum penilaian awal terhadap pilar utama dari Standar Nasional Indonesia (SRN) untuk proyek karbon. Penilaian ini dihasilkan oleh AI berdasarkan data yang disimulasikan dan memberikan indikasi awal area yang memerlukan verifikasi lebih lanjut.', margin, yPos, { maxWidth: pageWidth - margin * 2 });
            yPos += 15;
            
            autoTable(doc, {
                startY: yPos,
                head: [['Kriteria', 'Status', 'Penilaian AI']],
                body: carbonProjectAnalysisResult.srnChecklist.map(item => [item.criterion, item.status, item.assessment]),
                theme: 'grid',
                headStyles: { fillColor: '#10b981', textColor: 255 },
                styles: { fontSize: 9, cellPadding: 2, valign: 'middle' },
                columnStyles: { 2: { cellWidth: 'auto' } },
                didDrawCell: (data) => {
                    if (data.column.index === 1 && data.cell.section === 'body') {
                        let color;
                        switch (data.cell.text[0]) {
                            case 'Pass': color = '#dcfce7'; break; // green-100
                            case 'Warning': color = '#fef3c7'; break; // yellow-100
                            case 'Needs Verification': color = '#f3f4f6'; break; // gray-100
                            default: color = '#ffffff';
                        }
                        doc.setFillColor(color);
                        doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, 'F');
                    }
                }
            });

            addHeaderFooter(`Laporan Pra-Kelayakan: ${carbonProjectAnalysisResult.projectName}`);
            doc.save(`Laporan_Pra-Kelayakan_${carbonProjectAnalysisResult.projectName.replace(/\s+/g, '_')}.pdf`);

        } catch (err) {
            console.error("Failed to generate PDF:", err);
            alert("Gagal membuat PDF. Silakan coba lagi.");
        } finally {
            setIsDownloading(false);
            setLoading(false);
        }
    };
    
    const isFormLocked = isAnalyzing || !!analysisResult;
    const isRunButtonDisabled = !selectedBoundaryName || !startDate || !endDate || isAnalyzing;
    
    const tabBaseClasses = "px-4 py-2.5 text-sm font-medium rounded-t-lg flex items-center gap-2 border-b-2 transition-colors";
    const tabActiveClasses = "border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10";
    const tabInactiveClasses = "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:border-gray-300 dark:hover:border-gray-600";

    const currentIcon = 
        analysisType === 'evi' ? <LeafIcon className="w-8 h-8"/> :
        analysisType === 'ndvi' ? <SatelliteIcon className="w-8 h-8"/> :
        analysisType === 'landCover' ? <LandcoverIcon className="w-8 h-8"/> :
        <SparklesIcon className="w-8 h-8"/>;
                      
    const currentTitle = 
        analysisType === 'evi' ? "EVI (Kesehatan Vegetasi)" :
        analysisType === 'ndvi' ? "NDVI (Kerapatan Vegetasi)" :
        analysisType === 'landCover' ? "Perubahan Tutupan Lahan" :
        "Kelayakan Proyek Karbon";

    return (
        <div className="space-y-12">
            <div className="text-center">
                <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">Pusat Analisis</h2>
                <p className="mt-4 text-lg leading-8 text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
                    Lakukan analisis spasial pada data satelit untuk mendapatkan wawasan mendalam.
                </p>
                <p className="mt-4 text-sm inline-flex items-center gap-x-2 text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-sky-500 font-semibold">
                    <SparklesIcon className="w-5 h-5 text-emerald-500" />
                    Didukung oleh AI untuk memberikan interpretasi yang lebih dalam.
                </p>
            </div>
            
            <div className="flex justify-center flex-wrap mb-6 border-b border-gray-200 dark:border-gray-700">
                <button onClick={() => setAnalysisType('carbonProject')} className={`${tabBaseClasses} ${analysisType === 'carbonProject' ? tabActiveClasses : tabInactiveClasses}`}>
                    <SparklesIcon className="w-5 h-5"/> Proyek Karbon
                </button>
                <button onClick={() => setAnalysisType('evi')} className={`${tabBaseClasses} ${analysisType === 'evi' ? tabActiveClasses : tabInactiveClasses}`}>
                    <LeafIcon className="w-5 h-5"/> Analisis EVI
                </button>
                <button onClick={() => setAnalysisType('ndvi')} className={`${tabBaseClasses} ${analysisType === 'ndvi' ? tabActiveClasses : tabInactiveClasses}`}>
                    <SatelliteIcon className="w-5 h-5"/> Analisis NDVI
                </button>
                <button onClick={() => setAnalysisType('landCover')} className={`${tabBaseClasses} ${analysisType === 'landCover' ? tabActiveClasses : tabInactiveClasses}`}>
                    <LandcoverIcon className="w-5 h-5"/> Tutupan Lahan
                </button>
            </div>

            <SectionCard
                icon={currentIcon}
                title={`Konfigurasi Analisis ${currentTitle}`}
                description={`Pilih layer batas dan rentang tanggal untuk memulai analisis Anda.`}
            >
                {uniqueBoundaryNames.length === 0 ? (
                     <div className="text-center py-10 px-6 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
                        <ExclamationTriangleIcon className="w-12 h-12 mx-auto text-yellow-500"/>
                        <h3 className="mt-2 text-lg font-medium text-yellow-800 dark:text-yellow-300">Layer Batas Tidak Ditemukan</h3>
                        <p className="mt-1 text-sm text-yellow-700 dark:text-yellow-400">
                          Silakan ke halaman "Kelola Data" untuk mengunggah layer batas sebelum menjalankan analisis.
                        </p>
                      </div>
                ) : (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                           
                            <div className="md:col-span-1">
                                <label htmlFor="boundary-select" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Area Analisis (AOI)</label>
                                <select id="boundary-select" value={selectedBoundaryName} onChange={e => setSelectedBoundaryName(e.target.value)} disabled={isFormLocked} className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm rounded-md disabled:bg-gray-200 dark:disabled:bg-gray-800 disabled:cursor-not-allowed">
                                    {uniqueBoundaryNames.map(name => <option key={name} value={name}>{name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="start-date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Tanggal Mulai</label>
                                <input type="date" id="start-date" value={startDate} onChange={e => setStartDate(e.target.value)} disabled={isFormLocked} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm disabled:bg-gray-200 dark:disabled:bg-gray-800 disabled:cursor-not-allowed"/>
                            </div>
                             <div>
                                <label htmlFor="end-date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Tanggal Selesai</label>
                                <input type="date" id="end-date" value={endDate} onChange={e => setEndDate(e.target.value)} disabled={isFormLocked} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm disabled:bg-gray-200 dark:disabled:bg-gray-800 disabled:cursor-not-allowed"/>
                            </div>
                             {analysisType === 'carbonProject' && (
                                <>
                                    <div className="lg:col-span-1">
                                        <label htmlFor="project-name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Nama Proyek</label>
                                        <input type="text" id="project-name" value={projectName} onChange={e => setProjectName(e.target.value)} disabled={isFormLocked} placeholder="cth: Proyek Karbon Hutan Lindung" className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm disabled:bg-gray-200 dark:disabled:bg-gray-800 disabled:cursor-not-allowed"/>
                                    </div>
                                    <div className="lg:col-span-2">
                                        <label htmlFor="project-type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Jenis Proyek Karbon</label>
                                        <select id="project-type" value={projectType} onChange={e => setProjectType(e.target.value as any)} disabled={isFormLocked} className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm rounded-md disabled:bg-gray-200 dark:disabled:bg-gray-800 disabled:cursor-not-allowed">
                                            <option value="REDD+">REDD+ (Menghindari Deforestasi)</option>
                                            <option value="A/R">Aforestasi/Reforestasi (Penanaman Kembali)</option>
                                            <option value="SFM">Pengelolaan Hutan Berkelanjutan</option>
                                        </select>
                                    </div>
                                </>
                            )}
                        </div>
                        {analysisType === 'carbonProject' && (
                            <div className="md:col-span-2 lg:col-span-3 mt-4">
                                <div className="flex items-start gap-x-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-md border border-blue-200 dark:border-blue-700">
                                    <ShieldCheckIcon className="w-8 h-6 text-blue-500 flex-shrink-0 mt-0.5" />
                                    <p className="text-xs text-blue-800 dark:text-blue-300">
                                        Analisis kelayakan ini disimulasikan oleh AI dan mengacu pada kerangka kerja <strong>SNI SRN KMSAH-001</strong> untuk memberikan penilaian awal yang komprehensif.
                                    </p>
                                </div>
                            </div>
                        )}
                        <div className="flex justify-end pt-2">
                             {isFormLocked ? (
                                <motion.button initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} onClick={handleClearAnalysis} className="inline-flex items-center justify-center gap-x-2 bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-red-500">
                                    <TrashIcon className="w-5 h-5" /> Hapus Analisis & Mulai Ulang
                                </motion.button>
                             ) : (
                                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={handleRunAnalysis} disabled={isRunButtonDisabled} className="inline-flex items-center justify-center min-w-[150px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-6 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-emerald-500 disabled:bg-gray-400 dark:disabled:bg-gray-600 disabled:cursor-not-allowed">
                                    {isAnalyzing ? <LoaderIcon className="w-6 h-6" /> : `Jalankan Analisis`}
                                </motion.button>
                             )}
                        </div>
                    </div>
                )}
            </SectionCard>

            <AnimatePresence>
            {isGeneratingInterpretation ? (
                 <motion.div initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0}}>
                    <div className="flex flex-col items-center justify-center text-center py-10 px-6 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                        <LoaderIcon className="w-12 h-12" />
                        <h3 className="mt-4 text-lg font-medium text-blue-800 dark:text-blue-300">AI sedang menganalisis...</h3>
                        <p className="mt-1 text-sm text-blue-700 dark:text-blue-400">
                           Mohon tunggu sejenak sementara kami menghasilkan wawasan dari data Anda.
                        </p>
                    </div>
                 </motion.div>
            ) : analysisResult ? (
                <motion.div initial={{opacity: 0, y: 20}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: 20}} className="space-y-8">
                    
                    {analysisType === 'carbonProject' && carbonProjectAnalysisResult && (
                        <>
                            <div className="flex justify-between items-center">
                                <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Hasil Analisis: {carbonProjectAnalysisResult.projectName}</h3>
                                <motion.button onClick={handleDownloadReport} disabled={isDownloading} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold text-sm hover:bg-blue-700 transition-colors disabled:bg-blue-400 disabled:cursor-wait">
                                    {isDownloading ? <LoaderIcon className="w-5 h-5"/> : <DownloadIcon className="w-5 h-5"/>} {isDownloading ? 'Membuat...' : 'Unduh Laporan'}
                                </motion.button>
                            </div>

                            {carbonProjectAnalysisResult.summary && (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                   <StatCard title="Luas Area" value={`${Math.round(carbonProjectAnalysisResult.summary.areaHa ?? 0).toLocaleString('id-ID')} Ha`} icon={<LandcoverIcon className="w-8 h-8 text-emerald-500"/>} />
                                   <StatCard title="Lokasi" value={carbonProjectAnalysisResult.summary.location ?? 'N/A'} icon={<CompassIcon className="w-8 h-8 text-emerald-500"/>} />
                                   <StatCard title="Estimasi Stok Karbon" value={`${Math.round(carbonProjectAnalysisResult.summary.estimatedInitialStock_tCO2e ?? 0).toLocaleString('id-ID')} tCO₂e`} icon={<SparklesIcon className="w-8 h-8 text-emerald-500"/>} />
                                   <StatCard title="Potensi Kelayakan" value={carbonProjectAnalysisResult.summary.feasibilityPotential ?? 'N/A'} icon={<ShieldCheckIcon className="w-8 h-8 text-emerald-500"/>} />
                                </div>
                            )}

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                {carbonProjectAnalysisResult.landCoverDistribution && (
                                    <SectionCard icon={<LandcoverIcon className="w-8 h-8" />} title="Analisis Tutupan Lahan" description="Distribusi tutupan lahan di dalam area proyek.">
                                        <div id="land-cover-pie-chart" className="h-80">
                                          <VegetationPieChart data={carbonProjectAnalysisResult.landCoverDistribution.map(d => ({ ...d, areaPercentage: d.percentage }))} colorMap={LAND_COVER_COLORS} />
                                        </div>
                                    </SectionCard>
                                )}
                                {carbonProjectAnalysisResult.creditPotential ? (
                                    <SectionCard icon={<SparklesIcon className="w-8 h-8" />} title="Potensi Kredit Karbon" description={`Estimasi berdasarkan jenis proyek ${carbonProjectAnalysisResult.projectType}.`}>
                                        <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                                            <p className="text-sm text-gray-500 dark:text-gray-400">{carbonProjectAnalysisResult.creditPotential.metricName}</p>
                                            <p className="text-2xl font-bold text-gray-800 dark:text-white">{carbonProjectAnalysisResult.creditPotential.value}</p>
                                            <div className="bg-emerald-100 dark:bg-emerald-900/50 p-4 rounded-lg">
                                                <p className="text-sm text-emerald-800 dark:text-emerald-300">Estimasi Kredit yang Dihasilkan</p>
                                                <p className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">{Math.round(carbonProjectAnalysisResult.creditPotential.estimatedCredits_tCO2e_per_year ?? 0).toLocaleString('id-ID')} tCO₂e / tahun</p>
                                            </div>
                                        </div>
                                    </SectionCard>
                                ) : (
                                     <SectionCard icon={<SparklesIcon className="w-8 h-8" />} title="Potensi Kredit Karbon" description={`Estimasi berdasarkan jenis proyek ${carbonProjectAnalysisResult.projectType}.`}>
                                        <div className="flex items-center justify-center h-full text-gray-500 dark:text-gray-400">
                                            Data potensi kredit tidak tersedia.
                                        </div>
                                     </SectionCard>
                                )}
                            </div>
                            
                            {carbonProjectAnalysisResult.srnChecklist && (
                                <SectionCard icon={<ShieldCheckIcon className="w-8 h-8" />} title="Pemeriksaan Awal Kriteria SRN" description="Penilaian awal berdasarkan standar nasional untuk memberikan gambaran kelayakan.">
                                    <div className="space-y-4">
                                    {carbonProjectAnalysisResult.srnChecklist.map(item => {
                                        const statusConfig = {
                                            'Pass': { icon: <ShieldCheckIcon className="w-6 h-6 text-green-500"/>, color: 'text-green-800 dark:text-green-300', bgColor: 'bg-green-50 dark:bg-green-900/30' },
                                            'Warning': { icon: <ExclamationTriangleIcon className="w-6 h-6 text-yellow-500"/>, color: 'text-yellow-800 dark:text-yellow-300', bgColor: 'bg-yellow-50 dark:bg-yellow-900/30' },
                                            'Needs Verification': { icon: <CompassIcon className="w-6 h-6 text-gray-500"/>, color: 'text-gray-800 dark:text-gray-300', bgColor: 'bg-gray-100 dark:bg-gray-700/30' }
                                        };
                                        const config = statusConfig[item.status] || statusConfig['Needs Verification'];
                                        return (
                                            <div key={item.criterion} className={`p-4 rounded-lg flex items-start gap-4 ${config.bgColor}`}>
                                                <div className="flex-shrink-0">{config.icon}</div>
                                                <div>
                                                    <h4 className={`font-bold ${config.color}`}>{item.criterion} - {item.status}</h4>
                                                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{item.assessment}</p>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    </div>
                                </SectionCard>
                            )}
                        </>
                    )}

                    {analysisType === 'ndvi' && ndviAnalysisResult && (
                      <div className="space-y-8">
                        <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Hasil Analisis: NDVI (Kerapatan Vegetasi)</h3>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                          <SectionCard icon={<SatelliteIcon className="w-8 h-8"/>} title="Sebaran Kelas Vegetasi" description="Persentase area yang dicakup oleh setiap kelas kerapatan vegetasi.">
                             <VegetationPieChart data={ndviAnalysisResult.vegetationClasses} colorMap={VEGETATION_CLASS_COLORS_NDVI}/>
                          </SectionCard>
                          <SectionCard icon={<LeafIcon className="w-8 h-8"/>} title="Skor Kesehatan Vegetasi" description="Skor dari 0 (kerapatan sangat rendah) hingga 100 (sangat tinggi).">
                             <HealthScoreChart data={ndviAnalysisResult.healthScoreDistribution}/>
                          </SectionCard>
                        </div>
                        <AiInsightList title="Temuan Kunci (AI)" items={ndviAnalysisResult.keyFindings} icon={<LightBulbIcon className="w-8 h-8"/>}/>
                        <AiInsightList title="Potensi Penyebab (AI)" items={ndviAnalysisResult.potentialCauses} icon={<CompassIcon className="w-8 h-8"/>}/>
                        <AiInsightList title="Rekomendasi (AI)" items={ndviAnalysisResult.recommendations} icon={<ClipboardListIcon className="w-8 h-8"/>}/>
                        {ndviAnalysisResult.glossary && (
                          <SectionCard icon={<BookOpenIcon className="w-8 h-8"/>} title="Glosarium (AI)" description="Definisi untuk istilah-istilah kunci dalam analisis ini.">
                            <dl className="space-y-3 text-sm">
                                {ndviAnalysisResult.glossary.map(item => (
                                    <div key={item.term}>
                                        <dt className="font-semibold text-gray-800 dark:text-gray-200">{item.term}</dt>
                                        <dd className="text-gray-600 dark:text-gray-400">{item.definition}</dd>
                                    </div>
                                ))}
                            </dl>
                          </SectionCard>
                        )}
                      </div>
                    )}
                    
                    {analysisType === 'evi' && eviAnalysisResult && (
                       <div className="space-y-8">
                        <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Hasil Analisis: EVI (Kesehatan Vegetasi)</h3>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                          <SectionCard icon={<SatelliteIcon className="w-8 h-8"/>} title="Sebaran Kelas Vegetasi" description="Persentase area yang dicakup oleh setiap kelas kesehatan vegetasi.">
                             <VegetationPieChart data={eviAnalysisResult.vegetationClasses} colorMap={VEGETATION_CLASS_COLORS_EVI}/>
                          </SectionCard>
                           <SectionCard icon={<LeafIcon className="w-8 h-8"/>} title="Skor Kesehatan Vegetasi" description="Skor dari 0 (sangat stres/jarang) hingga 100 (sangat sehat/lebat).">
                             <HealthScoreChart data={eviAnalysisResult.healthScoreDistribution}/>
                          </SectionCard>
                        </div>
                        <AiInsightList title="Temuan Kunci (AI)" items={eviAnalysisResult.keyFindings} icon={<LightBulbIcon className="w-8 h-8"/>}/>
                        <AiInsightList title="Potensi Stresor (AI)" items={eviAnalysisResult.potentialStressors} icon={<CompassIcon className="w-8 h-8"/>}/>
                        <AiInsightList title="Rekomendasi (AI)" items={eviAnalysisResult.recommendations} icon={<ClipboardListIcon className="w-8 h-8"/>}/>
                        {eviAnalysisResult.glossary && (
                          <SectionCard icon={<BookOpenIcon className="w-8 h-8"/>} title="Glosarium (AI)" description="Definisi untuk istilah-istilah kunci dalam analisis ini.">
                            <dl className="space-y-3 text-sm">
                                {eviAnalysisResult.glossary.map(item => (
                                    <div key={item.term}>
                                        <dt className="font-semibold text-gray-800 dark:text-gray-200">{item.term}</dt>
                                        <dd className="text-gray-600 dark:text-gray-400">{item.definition}</dd>
                                    </div>
                                ))}
                            </dl>
                          </SectionCard>
                        )}
                      </div>
                    )}

                    {analysisType === 'landCover' && landCoverAnalysisResult && (
                      <div className="space-y-8">
                        <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Hasil Analisis: Perubahan Tutupan Lahan</h3>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <SectionCard icon={<LandcoverIcon className="w-8 h-8" />} title={`Distribusi Awal (${startDate})`} description="Komposisi tutupan lahan pada awal periode.">
                               <VegetationPieChart data={landCoverAnalysisResult.initialDistribution} colorMap={LAND_COVER_COLORS} />
                            </SectionCard>
                            <SectionCard icon={<LandcoverIcon className="w-8 h-8" />} title={`Distribusi Akhir (${endDate})`} description="Komposisi tutupan lahan pada akhir periode.">
                                <VegetationPieChart data={landCoverAnalysisResult.finalDistribution} colorMap={LAND_COVER_COLORS} />
                            </SectionCard>
                        </div>
                        <SectionCard icon={<SparklesIcon className="w-8 h-8" />} title="Matriks Perubahan Tutupan Lahan" description="Visualisasi perubahan dari satu kelas tutupan lahan ke kelas lain antara dua periode.">
                          <ChangeSankeyChart changeMatrix={landCoverAnalysisResult.changeMatrix}/>
                        </SectionCard>
                        <AiInsightList title="Temuan Kunci (AI)" items={landCoverAnalysisResult.keyFindings} icon={<LightBulbIcon className="w-8 h-8"/>}/>
                        <AiInsightList title="Potensi Pendorong Perubahan (AI)" items={landCoverAnalysisResult.potentialDrivers} icon={<CompassIcon className="w-8 h-8"/>}/>
                        <AiInsightList title="Rekomendasi (AI)" items={landCoverAnalysisResult.recommendations} icon={<ClipboardListIcon className="w-8 h-8"/>}/>
                        {landCoverAnalysisResult.glossary && (
                          <SectionCard icon={<BookOpenIcon className="w-8 h-8"/>} title="Glosarium (AI)" description="Definisi untuk istilah-istilah kunci dalam analisis ini.">
                             <dl className="space-y-3 text-sm">
                                {landCoverAnalysisResult.glossary.map(item => (
                                    <div key={item.term}>
                                        <dt className="font-semibold text-gray-800 dark:text-gray-200">{item.term}</dt>
                                        <dd className="text-gray-600 dark:text-gray-400">{item.definition}</dd>
                                    </div>
                                ))}
                            </dl>
                          </SectionCard>
                        )}
                      </div>
                    )}

                    <div className="space-y-4">
                        <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Peta Area Analisis</h3>
                        <AnalysisMap boundaryFeatures={analysisResult.boundaryFeature} analysisParams={activeAnalysisParams}/>
                    </div>
                </motion.div>
            ) : (
              <div className="text-center py-10 px-6 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg border border-emerald-200 dark:border-emerald-800">
                <div className="flex justify-center mb-4">{currentIcon}</div>
                <h3 className="mt-2 text-lg font-medium text-emerald-800 dark:text-emerald-300">Menunggu Analisis</h3>
                <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-400">
                    Hasil analisis Anda akan muncul di sini setelah Anda menjalankan konfigurasi di atas.
                </p>
            </div>
            )}
            </AnimatePresence>
            
            {analysisError && (
                 <div className="mt-6 text-center py-4 px-6 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                    <p className="text-sm text-red-700 dark:text-red-300 font-medium">{analysisError}</p>
                </div>
            )}
        </div>
    );
};

export default AnalysisPage;