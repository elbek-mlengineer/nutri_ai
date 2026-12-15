import React from 'react';

interface NutriLogoProps {
  className?: string;
  alt?: string;
  variant?: 'wordmark' | 'icon';
}

export const NutriLogo: React.FC<NutriLogoProps> = ({
  className = 'h-8',
  alt = 'Nutri',
  variant = 'wordmark',
}) => {
  if (variant === 'icon') {
    return (
      <img
        src="/nutri-icon.png"
        alt={alt}
        className={`${className} w-auto object-contain select-none`}
        draggable={false}
      />
    );
  }

  return (
    <span className="inline-flex items-center select-none">
      <img
        src="/nutri-logo-light.png"
        alt={alt}
        className={`${className} w-auto object-contain dark:hidden`}
        draggable={false}
      />
      <img
        src="/nutri-logo-dark.png"
        alt={alt}
        className={`${className} w-auto object-contain hidden dark:block`}
        draggable={false}
      />
    </span>
  );
};
