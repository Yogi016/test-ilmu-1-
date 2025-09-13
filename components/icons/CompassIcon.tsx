import React from 'react';

const CompassIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9 9 0 100-18 9 9 0 000 18z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="m15.042 21.458-2.08-6.936-6.936-2.08 2.08 6.936 6.936 2.08z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="m12 12 2.08-6.936" />
  </svg>
);

export default CompassIcon;
