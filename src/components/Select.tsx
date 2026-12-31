import React from 'react';
import { ChevronDown } from 'lucide-react';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  compact?: boolean;
  wrapperClassName?: string;
}

export const Select: React.FC<SelectProps> = ({
  compact = false,
  wrapperClassName = '',
  className = '',
  style,
  children,
  ...rest
}) => {
  return (
    <div className={`relative inline-flex items-center ${wrapperClassName}`}>
      <select
        {...rest}
        className={`appearance-none w-full outline-none cursor-pointer ${
          compact ? 'pl-2.5 pr-7 py-1 text-xs rounded-lg' : 'pl-3 pr-9 py-2 text-sm rounded-xl'
        } border ${className}`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border)',
          color: 'var(--text)',
          ...style,
        }}
      >
        {children}
      </select>
      <ChevronDown
        className={`pointer-events-none absolute ${
          compact ? 'right-2 w-3.5 h-3.5' : 'right-3 w-4 h-4'
        }`}
        style={{ color: 'var(--text-faint)' }}
      />
    </div>
  );
};
