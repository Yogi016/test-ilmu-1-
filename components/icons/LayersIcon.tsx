
import React from 'react';

const LayersIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5l7 7-7 7-7-7 7-7z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12l7 7 7-7" />
  </svg>
);

export default LayersIcon;
