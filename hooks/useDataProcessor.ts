import { useMemo } from 'react';
import { BiodiversityGeoJSON, BiodiversityType, ChartDataPoint, ProcessedData, BiodiversityFeature } from '../types';

const useDataProcessor = (
  geojsonData: BiodiversityGeoJSON | null,
  selectedType: BiodiversityType
): ProcessedData | null => {
  return useMemo(() => {
    if (!geojsonData || !geojsonData.features) {
      return null;
    }

    const filteredFeatures = geojsonData.features.filter(
      (feature) => feature.properties.type === selectedType
    );

    const filteredGeoJSON: BiodiversityGeoJSON = {
      type: 'FeatureCollection',
      features: filteredFeatures,
    };

    const plots = new Map<string, Map<number, any[]>>();
    const allSpecies = new Set<string>();
    const statusCounts = new Map<string, number>();
    const uniqueYears = new Set<number>();

    for (const feature of filteredFeatures) {
      const { plot_name, year, species_name, status } = feature.properties;
      
      allSpecies.add(species_name);
      uniqueYears.add(year);

      if (!plots.has(plot_name)) {
        plots.set(plot_name, new Map<number, any[]>());
      }

      const yearMap = plots.get(plot_name);
      if (yearMap) {
        if (!yearMap.has(year)) {
          yearMap.set(year, []);
        }
        yearMap.get(year)?.push(feature.properties);
      }

      statusCounts.set(status, (statusCounts.get(status) || 0) + 1);
    }
    
    const sortedYears = Array.from(uniqueYears).sort((a, b) => a - b);
    const speciesCount: ChartDataPoint[] = [];
    const sortedPlots = Array.from(plots.keys()).sort();

    for (const plotName of sortedPlots) {
        const plotData = plots.get(plotName);
        if (plotData) {
            const speciesRow: ChartDataPoint = { name: plotName };

            for (const year of sortedYears) {
                const yearData = plotData.get(year) || [];
                
                // Calculate species count for the year
                const speciesSet = new Set(yearData.map(p => p.species_name));
                speciesRow[year] = speciesSet.size;
            }

            speciesCount.push(speciesRow);
        }
    }
    
    const statusData = Array.from(statusCounts.entries()).map(([name, value]) => ({ name, value }));

    const survivalRateData: { yearRange: string; rate: number }[] = [];

    if (selectedType === BiodiversityType.Flora && sortedYears.length > 1) {
      for (let i = 0; i < sortedYears.length - 1; i++) {
        const yearA = sortedYears[i];
        const yearB = sortedYears[i+1];

        const getPlantId = (p: BiodiversityFeature['properties']) => `${p.plot_name}|${p.species_name}`;

        const plantsInYearA = new Set(
          filteredFeatures
            .filter(f => f.properties.year === yearA)
            .map(f => getPlantId(f.properties))
        );
        
        if (plantsInYearA.size === 0) continue;

        const plantsInYearB = new Set(
          filteredFeatures
            .filter(f => f.properties.year === yearB)
            .map(f => getPlantId(f.properties))
        );

        const survivedCount = [...plantsInYearA].filter(plantId => plantsInYearB.has(plantId)).length;
        
        const rate = (survivedCount / plantsInYearA.size) * 100;
        
        survivalRateData.push({
          yearRange: `${yearA} - ${yearB}`,
          rate: parseFloat(rate.toFixed(1)),
        });
      }
    }

    return {
      speciesCount,
      statusData,
      totalSpecies: allSpecies.size,
      totalPlots: plots.size,
      filteredGeoJSON,
      uniqueYears: sortedYears,
      survivalRateData,
    };
  }, [geojsonData, selectedType]);
};

export default useDataProcessor;