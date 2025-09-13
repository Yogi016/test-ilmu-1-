import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line,
} from 'recharts';
import { motion, Variants } from 'framer-motion';
import { BiodiversityGeoJSON, ChartDataPoint, StatusDataPoint, BoundaryLayerGeoJSON, BoundaryLayerFeature, BiodiversityFeature } from '../types';
import InteractiveMap, { MapHandle } from './InteractiveMap';
import StatCard from './StatCard';
import SearchBar from './SearchBar';
import SectionCard from './SectionCard';
import LeafIcon from './icons/LeafIcon';


const COLORS = ['#10b981', '#3b82f6', '#f97316', '#ef4444', '#8b5cf6', '#eab308'];
const BAR_COLORS_SPECIES = ['#a7f3d0', '#6ee7b7', '#34d399', '#10b981', '#059669', '#047857'];
const BAR_COLORS_INDEX = ['#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8'];


interface DashboardProps {
  data: {
    speciesCount: ChartDataPoint[];
    statusData: StatusDataPoint[];
    totalSpecies: number;
    totalPlots: number;
    filteredGeoJSON: BiodiversityGeoJSON;
    uniqueYears: number[];
    survivalRateData: { yearRange: string; rate: number }[];
  };
  theme: 'light' | 'dark';
  boundaryLayerData: BoundaryLayerGeoJSON | null;
  onEditBoundaryFeature: (feature: BoundaryLayerFeature) => void;
  isAuthenticated: boolean;
  onEdit: (feature: BiodiversityFeature) => void;
  allFeatures: BiodiversityFeature[];
  allBoundaries: BoundaryLayerFeature[];
}

const CustomTooltip = ({ active, payload, label, theme }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className={`p-2 border rounded-md shadow-lg backdrop-blur-sm ${theme === 'dark' ? 'bg-gray-700/80 text-white border-gray-600' : 'bg-white/80 text-gray-800 border-gray-200'}`}>
                <p className="label font-bold">{`${label}`}</p>
                {payload.map((pld: any) => (
                    <p key={pld.dataKey} style={{ color: pld.color || pld.stroke }}>{`${pld.name}: ${pld.value}${pld.unit || ''}`}</p>
                ))}
            </div>
        );
    }
    return null;
};

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants: Variants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: {
      type: "spring",
      stiffness: 100,
    },
  },
};

const Dashboard: React.FC<DashboardProps> = ({ data, theme, boundaryLayerData, onEditBoundaryFeature, isAuthenticated, onEdit, allFeatures, allBoundaries }) => {
  const { speciesCount, statusData, totalSpecies, totalPlots, filteredGeoJSON, uniqueYears, survivalRateData } = data;
  const gridStroke = theme === 'dark' ? '#374151' : '#e5e7eb'; // gray-700 vs gray-200
  const axisStroke = theme === 'dark' ? '#9ca3af' : '#4b5563'; // gray-400 vs gray-600
  const mapRef = React.useRef<MapHandle>(null);

  const legendFormatter = (value: string) => <span style={{ color: axisStroke }}>{value}</span>;
  
  const handleSearchResultSelect = (feature: BiodiversityFeature | BoundaryLayerFeature) => {
    if (mapRef.current) {
        mapRef.current.zoomToFeature(feature);
        // Add a slight delay to open popup after zoom animation starts
        setTimeout(() => {
            mapRef.current?.openFeaturePopup(feature);
        }, 1200);
    }
  };

  return (
    <motion.div 
      className="space-y-8"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <motion.div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" variants={containerVariants}>
        <StatCard title="Total Plots" value={totalPlots} icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>} />
        <StatCard title="Total Species" value={totalSpecies} icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>} />
        <StatCard title="Endangered Species" value={statusData.find(s => s.name === 'Endangered')?.value || 0} icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>} />
        <StatCard title="Endemic Species" value={statusData.find(s => s.name === 'Endemic')?.value || 0} icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l-3 3m5.657 5.657l-3 3M4.343 4.343l3 3m-3 5.657l3 3m12.314-2.428l-3-3-3 3 3 3 3-3z" /></svg>} />
      </motion.div>
      
      <motion.div className="mb-8" variants={itemVariants}>
        <SearchBar 
            allFeatures={allFeatures}
            allBoundaries={allBoundaries}
            onResultSelect={handleSearchResultSelect}
        />
      </motion.div>

      <motion.div className="grid grid-cols-1 lg:grid-cols-3 gap-8" variants={containerVariants}>
        <motion.div className="lg:col-span-2 bg-white dark:bg-gray-800 p-4 rounded-xl shadow-lg h-[600px] relative z-10" variants={itemVariants}>
           <InteractiveMap 
              ref={mapRef}
              geojsonData={filteredGeoJSON} 
              boundaryLayerData={boundaryLayerData} 
              theme={theme} 
              onEditBoundaryFeature={onEditBoundaryFeature}
              isAuthenticated={isAuthenticated}
              onEdit={onEdit}
            />
        </motion.div>
        <motion.div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-lg flex flex-col justify-center" variants={itemVariants}>
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4 text-center">Species Status</h3>
            <ResponsiveContainer width="100%" height={400}>
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={120} label={{ fill: axisStroke }}>
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip theme={theme} />} />
                <Legend formatter={legendFormatter}/>
              </PieChart>
            </ResponsiveContainer>
        </motion.div>
      </motion.div>
      
      <motion.div className="grid grid-cols-1 gap-8" variants={containerVariants}>
        <motion.div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-lg" variants={itemVariants}>
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Permanent Plot Species</h3>
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={speciesCount} margin={{ top: 5, right: 20, left: -10, bottom: 75 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="name" angle={-45} textAnchor="end" stroke={axisStroke} interval={0} height={90} tick={{ fontSize: 12, fill: axisStroke, dy: 10, dx: -5 }} />
              <YAxis stroke={axisStroke} tick={{ fill: axisStroke }} />
              <Tooltip content={<CustomTooltip theme={theme} />} cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }}/>
              <Legend formatter={legendFormatter} />
              {uniqueYears.map((year, index) => (
                <Bar 
                  key={year} 
                  dataKey={String(year)} 
                  fill={BAR_COLORS_SPECIES[index % BAR_COLORS_SPECIES.length]} 
                  name={`Jumlah Spesies (${year})`} 
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </motion.div>

      {survivalRateData && survivalRateData.length > 0 && (
        <motion.div className="mt-8" variants={itemVariants}>
            <SectionCard
              icon={<LeafIcon className="w-8 h-8 text-emerald-500" />}
              title="Tingkat Kelangsungan Hidup Flora"
              description="Memantau persentase tanaman yang bertahan dari satu periode pemantauan ke periode berikutnya."
            >
                <ResponsiveContainer width="100%" height={400}>
                  <LineChart data={survivalRateData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="yearRange" stroke={axisStroke} tick={{ fill: axisStroke }} />
                    <YAxis stroke={axisStroke} tick={{ fill: axisStroke }} domain={[0, 100]} unit="%" />
                    <Tooltip content={<CustomTooltip theme={theme} />} />
                    <Legend formatter={legendFormatter} verticalAlign="top" wrapperStyle={{ paddingBottom: '20px' }} />
                    <Line type="monotone" dataKey="rate" name="Tingkat Kelangsungan Hidup" unit="%" stroke="#10b981" strokeWidth={2} activeDot={{ r: 8 }} />
                  </LineChart>
                </ResponsiveContainer>
            </SectionCard>
        </motion.div>
      )}
    </motion.div>
  );
};

export default Dashboard;