import React from 'react';

export default function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center p-4">
      <div className="relative">
        {/* Outer pulse */}
        <div className="w-12 h-12 rounded-full border-4 border-aeroblue/20 animate-pulse"></div>
        {/* Inner spinner */}
        <div className="absolute top-0 left-0 w-12 h-12 rounded-full border-4 border-transparent border-t-aeroblue animate-spin"></div>
        {/* Center airplane icon or symbol */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xs">✈️</span>
        </div>
      </div>
    </div>
  );
}
