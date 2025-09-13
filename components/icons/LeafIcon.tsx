import React from 'react';

const LeafIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 00-3.065 1.09l-2.074 2.074a3 3 0 004.242 4.242l2.074-2.074a3 3 0 00-1.09-3.065l-2.19-1.226zM15.938 12.378a3 3 0 01-1.226-2.19l-2.074-2.074a3 3 0 014.242-4.242l2.074 2.074a3 3 0 01-3.065 1.09l-1.226-2.19zM9.53 16.122L12.378 15.938m0 0L15.938 12.378M9.53 16.122l-2.858 2.858m2.858-2.858l2.858-2.858" />
  </svg>
);

export default LeafIcon;