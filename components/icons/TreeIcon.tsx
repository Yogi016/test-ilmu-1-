import React from 'react';

const TreeIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 32 46" xmlns="http://www.w3.org/2000/svg" {...props}>
    {/* Removed drop-shadow filter for better html2canvas compatibility */}
    <g>
      <path d="M16 0C7.163 0 0 7.163 0 16c0 8.053 12.8 26.25 16 30 3.2-3.75 16-21.947 16-30C32 7.163 24.837 0 16 0z" fill="#10B981"/>
      <path d="M16.5 20h-1v-2.5c0-.28-.22-.5-.5-.5h-2c-.28 0-.5.22-.5.5V20h-1c-1.1 0-2 .9-2 2v.5h2.5v-.5c0-.28.22-.5.5-.5h2c.28 0 .5.22.5.5v.5H20v-.5c0-1.1-.9-2-2-2z M22 13c0-3.31-2.69-6-6-6s-6 2.69-6 6h12z" fill="#FFFFFF"/>
    </g>
  </svg>
);

export default TreeIcon;