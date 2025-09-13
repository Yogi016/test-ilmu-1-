import React from 'react';

const SatelliteIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.288 15.045A5.25 5.25 0 017.5 15.252" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.288 15.045a5.25 5.25 0 017.424 0M8.288 15.045L6.75 16.5m1.538-1.455L6.75 16.5m0 0l-1.06-1.06c-.622-.622-1.636-.622-2.258 0l-.62 1.636a2.25 2.25 0 003.32 3.32l1.636-.62c.622-.246.622-1.636 0-2.258L6.75 16.5z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v.008" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 10.5a5.25 5.25 0 015.25-5.25 5.25 5.25 0 015.25 5.25" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 4.5a5.25 5.25 0 015.25 5.25" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5a2.25 2.25 0 012.25 2.25" />
    </svg>
);
export default SatelliteIcon;