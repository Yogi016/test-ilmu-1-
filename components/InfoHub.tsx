import React from 'react';
import DocumentIcon from './icons/DocumentIcon';

interface InfoCardProps {
  title: string;
  description: string;
  onViewClick: () => void;
  imageUrl: string;
}

const InfoCard: React.FC<InfoCardProps> = ({ title, description, onViewClick, imageUrl }) => (
  <div className="group bg-white dark:bg-gray-800 rounded-lg shadow-lg overflow-hidden transform hover:-translate-y-1 transition-transform duration-300">
    <div className="h-40 overflow-hidden">
      <img src={imageUrl} alt={title} className="w-full h-full object-cover transition-transform duration-500 ease-in-out group-hover:scale-110" />
    </div>
    <div className="p-6 flex flex-col">
      <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">{title}</h3>
      <p className="text-gray-600 dark:text-gray-400 mb-4 text-sm flex-grow" style={{ minHeight: '3.5rem' }}>{description}</p>
      <button
        onClick={onViewClick}
        className="block text-center w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-2 px-4 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-emerald-500 mt-auto"
      >
        View
      </button>
    </div>
  </div>
);

interface InfoHubProps {
  onViewPdf: (url: string) => void;
}

const InfoHub: React.FC<InfoHubProps> = ({ onViewPdf }) => {
  const baselineUrl = "https://drive.google.com/file/d/1T1oDkeoxeGuaTSUqJ9HB1q5Ue8EOwMyH/preview";
  const floraUrl = "https://drive.google.com/file/d/1AbMExPm6GgX-y_xGBbg4TcrqBxJfMvmx/preview";
  const faunaUrl = "https://drive.google.com/file/d/1gBwMESnkJbRyfWCy8I4odxDDwXeDvQlD/preview";

  const baselineImageUrl = "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?q=80&w=2070&auto=format&fit=crop";
  const floraImageUrl = "https://images.unsplash.com/photo-1455218873509-8097305ee378?q=80&w=1974&auto=format&fit=crop";
  const faunaImageUrl = "https://images.unsplash.com/photo-1474511320723-9a56873867b5?q=80&w=2072&auto=format&fit=crop";

  return (
    <div className="mt-12">
      <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-6 flex items-center">
        <DocumentIcon className="w-8 h-8 mr-3 text-emerald-500" />
        Hasil Monitoring Keanekaragamanhayati
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <InfoCard
          title="Baseline Kehati"
          description="Dokumen ini menggambarkan data baseline keanekaragamanhayati di kawasan tambang."
          onViewClick={() => onViewPdf(baselineUrl)}
          imageUrl={baselineImageUrl}
        />
        <InfoCard
          title="Monitoring Flora"
          description="Dokumen ini menggambarkan keragaman flora yang dijumpai di kawasan reklamasi."
          onViewClick={() => onViewPdf(floraUrl)}
          imageUrl={floraImageUrl}
        />
        <InfoCard
          title="Monitoring Fauna"
          description="Dokumen ini menggambarkan keragaman fauna yang dijumpai di kawasan reklamasi."
          onViewClick={() => onViewPdf(faunaUrl)}
          imageUrl={faunaImageUrl}
        />
      </div>
    </div>
  );
};

export default InfoHub;