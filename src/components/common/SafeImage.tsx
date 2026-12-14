import React from 'react';
import { ImageOff } from 'lucide-react';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  alt: string;
  fallback?: React.ReactNode;
  fallbackClassName?: string;
  missingLabel?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  fallback,
  fallbackClassName,
  missingLabel,
  className,
  onError,
  ...rest
}) => {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    if (fallback) {
      return <>{fallback}</>;
    }
    return (
      <div
        className={
          fallbackClassName ||
          'flex h-full w-full flex-col items-center justify-center gap-1 bg-[#0E141F] text-slate-500'
        }
        title={missingLabel || 'Image unavailable'}
      >
        <ImageOff className="h-4 w-4 shrink-0" />
        {missingLabel && (
          <span className="px-1 text-center text-[10px] text-slate-400">
            {missingLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={(e) => {
        setFailed(true);
        onError?.(e);
      }}
      {...rest}
    />
  );
};
