import React from 'react';
import type { OrderStatus } from '../types/foodflow.ts';

const STATUS_STYLE: Record<OrderStatus, string> = {
  NEW: 'bg-amber-100 text-amber-900 border-amber-200',
  BRANCH_ACCEPTED: 'bg-sky-100 text-sky-900 border-sky-200',
  KITCHEN_QUEUED: 'bg-orange-100 text-orange-900 border-orange-200',
  PREPARING: 'bg-orange-200 text-orange-950 border-orange-300',
  READY: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  READY_FOR_PICKUP: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  OUT_FOR_DELIVERY: 'bg-blue-100 text-blue-900 border-blue-200',
  DELIVERED: 'bg-emerald-700 text-white border-emerald-800',
  COLLECTED: 'bg-emerald-700 text-white border-emerald-800',
  REJECTED: 'bg-red-100 text-red-900 border-red-200',
  CANCELLED: 'bg-stone-200 text-stone-700 border-stone-300',
  REFUND_PENDING: 'bg-amber-100 text-amber-900 border-amber-300',
  REFUNDED: 'bg-stone-800 text-white border-stone-900',
};

export const StatusLabel: React.FC<{ status: OrderStatus; dark?: boolean }> = ({ status, dark }) => {
  const cls = STATUS_STYLE[status] || 'bg-stone-100 text-stone-800 border-stone-200';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide border whitespace-nowrap ${
        dark && status === 'PREPARING' ? 'bg-orange-600 text-white border-orange-500' : cls
      }`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
};
