import React from 'react';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { PlanStatus } from '../../types/trikuma';

interface StatusTextProps {
  status: PlanStatus;
}

export const StatusText: React.FC<StatusTextProps> = ({ status }) => {
  if (status === 'Reviewed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5D664B] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#899078] shrink-0" />
        <span>Reviewed</span>
      </span>
    );
  }

  if (status === 'In Review') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B5E46] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 text-[#C9785D] shrink-0" />
        <span>In Review</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E625A] whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 text-[#8B5E46] shrink-0" />
      <span>Draft · Pending Workflow</span>
    </span>
  );
};
