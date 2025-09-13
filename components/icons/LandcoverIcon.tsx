import React from 'react';

const LandcoverIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M4.501 20.118a7.5 7.5 0 0114.998 0" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 10.5h19.5" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 10.5s-2.25-3.75-5.25-3.75-5.25 3.75-5.25 3.75" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 10.5s2.25-3.75 5.25-3.75 5.25 3.75 5.25 3.75" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 15.75l-1.5 4.5" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 15.75l1.5 4.5" />
  </svg>
);

export default LandcoverIcon;
