import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  id: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  id,
}) => {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="text-sm font-medium text-[#38302B] cursor-pointer block"
        >
          {label}
        </label>
        {description && (
          <p className="text-xs text-[#6E625A] mt-0.5 leading-relaxed">{description}</p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9785D] ${
          checked
            ? 'bg-[#C9785D] border-[#C9785D]'
            : 'bg-[#E8D8C8]/70 border-[#38302B]/15'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-[#FFFDF9] shadow-xs transition-transform duration-150 ${
            checked ? 'translate-x-5.5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
};
