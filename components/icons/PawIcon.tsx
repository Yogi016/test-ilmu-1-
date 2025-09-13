import React from 'react';

const PawIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 32 46" xmlns="http://www.w3.org/2000/svg" {...props}>
    {/* Removed drop-shadow filter for better html2canvas compatibility */}
    <g>
      <path d="M16 0C7.163 0 0 7.163 0 16c0 8.053 12.8 26.25 16 30 3.2-3.75 16-21.947 16-30C32 7.163 24.837 0 16 0z" fill="#3B82F6"/>
      <g transform="scale(0.9) translate(1.8, 2.5)" fill="#FFFFFF">
        <path d="M12 11.5c-2.1 0-3.8-1.7-3.8-3.8S9.9 4 12 4s3.8 1.7 3.8 3.8-1.7 3.7-3.8 3.7z"/>
        <path d="M5.1 11.1c-1.4 0-2.6-1.2-2.6-2.6s1.2-2.6 2.6-2.6 2.6 1.2 2.6 2.6-1.2 2.6-2.6 2.6zM18.9 11.1c-1.4 0-2.6-1.2-2.6-2.6s1.2-2.6 2.6-2.6 2.6 1.2 2.6 2.6-1.1 2.6-2.6 2.6z"/>
        <path d="M6.3 17.9c-1.4 0-2.6-1.2-2.6-2.6s1.2-2.6 2.6-2.6 2.6 1.2 2.6 2.6-1.2 2.6-2.6 2.6zM17.7 17.9c-1.4 0-2.6-1.2-2.6-2.6s1.2-2.6 2.6-2.6 2.6 1.2 2.6 2.6-1.2 2.6-2.6 2.6z"/>
      </g>
    </g>
  </svg>
);

export default PawIcon;