export const EMERGENCY_NUMBER = import.meta.env.VITE_EMERGENCY_NUMBER || '112';

export const INCIDENT_CATEGORIES = [
  {
    code: 'MEDICAL_ASSISTANCE',
    label: 'Medical Assistance',
    group: 'Emergency',
    departmentCode: 'MEDICAL',
    defaultPriority: 'P0',
    isEmergency: true,
    requiresAuthorizedStaff: true,
  },
  {
    code: 'AMBULANCE_ASSISTANCE',
    label: 'Ambulance Assistance',
    group: 'Emergency',
    departmentCode: 'MEDICAL',
    defaultPriority: 'P0',
    isEmergency: true,
    requiresAuthorizedStaff: true,
  },
  {
    code: 'STRETCHER_ASSISTANCE',
    label: 'Stretcher Assistance',
    group: 'Emergency',
    departmentCode: 'MEDICAL',
    defaultPriority: 'P0',
    isEmergency: true,
    requiresAuthorizedStaff: true,
  },
  {
    code: 'BLOCKED_ENTRY_EXIT',
    label: 'Blocked Entry or Exit',
    group: 'Crowd Management',
    departmentCode: 'CROWD',
    defaultPriority: 'P1',
    isEmergency: false,
    requiresAuthorizedStaff: false,
  },
  {
    code: 'BARRICADE_DAMAGE',
    label: 'Barricade Damage',
    group: 'Crowd Management',
    departmentCode: 'CROWD',
    defaultPriority: 'P2',
    isEmergency: false,
    requiresAuthorizedStaff: true,
  },
  {
    code: 'TOILET_OVERFLOW',
    label: 'Toilet Overflow or Damage',
    group: 'Sanitation',
    departmentCode: 'SANITATION',
    defaultPriority: 'P1',
    isEmergency: false,
    requiresAuthorizedStaff: true,
  },
  {
    code: 'TOILET_CLEANING',
    label: 'Toilet Cleaning Required',
    group: 'Sanitation',
    departmentCode: 'SANITATION',
    defaultPriority: 'P3',
    isEmergency: false,
    requiresAuthorizedStaff: false,
  },
  {
    code: 'GARBAGE_ACCUMULATION',
    label: 'Garbage Accumulation',
    group: 'Sanitation',
    departmentCode: 'WASTE',
    defaultPriority: 'P2',
    isEmergency: false,
    requiresAuthorizedStaff: false,
  },
  {
    code: 'DRINKING_WATER_SHORTAGE',
    label: 'Drinking-Water Shortage',
    group: 'Public Utilities',
    departmentCode: 'WATER',
    defaultPriority: 'P2',
    isEmergency: false,
    requiresAuthorizedStaff: false,
  },
  {
    code: 'WATER_LEAKAGE',
    label: 'Water Leakage',
    group: 'Public Utilities',
    departmentCode: 'WATER',
    defaultPriority: 'P2',
    isEmergency: false,
    requiresAuthorizedStaff: true,
  },
  {
    code: 'FOOD_DISTRIBUTION_ISSUE',
    label: 'Food or Distribution Issue',
    group: 'Public Utilities',
    departmentCode: 'FOOD',
    defaultPriority: 'P2',
    isEmergency: false,
    requiresAuthorizedStaff: false,
  },
  {
    code: 'ACCESSIBILITY_ASSISTANCE',
    label: 'Accessibility Assistance',
    group: 'Accessibility',
    departmentCode: 'ACCESSIBILITY',
    defaultPriority: 'P2',
    isEmergency: false,
    requiresAuthorizedStaff: false,
  },
  {
    code: 'WHEELCHAIR_ASSISTANCE',
    label: 'Wheelchair Assistance',
    group: 'Accessibility',
    departmentCode: 'ACCESSIBILITY',
    defaultPriority: 'P2',
    isEmergency: false,
    requiresAuthorizedStaff: false,
  },
  {
    code: 'GENERAL_INFRASTRUCTURE',
    label: 'General Infrastructure / Electrical Repair',
    group: 'Maintenance',
    departmentCode: 'MAINTENANCE',
    defaultPriority: 'P3',
    isEmergency: false,
    requiresAuthorizedStaff: true,
  },
  {
    code: 'OTHER',
    label: 'Other Issue',
    group: 'Maintenance',
    departmentCode: 'MAINTENANCE',
    defaultPriority: 'P3',
    isEmergency: false,
    requiresAuthorizedStaff: false,
  },
];

export const CATEGORY_BY_CODE = Object.fromEntries(
  INCIDENT_CATEGORIES.map((c) => [c.code, c])
);

export const PRIORITIES = {
  P0: {
    code: 'P0',
    label: 'P0 — Emergency',
    shortLabel: 'P0 Emergency',
    badgeClass: 'bg-red-100 text-red-800 border-red-300',
    markerColor: '#dc2626',
  },
  P1: {
    code: 'P1',
    label: 'P1 — Critical',
    shortLabel: 'P1 Critical',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    markerColor: '#dc2626',
  },
  P2: {
    code: 'P2',
    label: 'P2 — High',
    shortLabel: 'P2 High',
    badgeClass: 'bg-orange-100 text-orange-800 border-orange-300',
    markerColor: '#ea580c',
  },
  P3: {
    code: 'P3',
    label: 'P3 — Normal',
    shortLabel: 'P3 Normal',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    markerColor: '#eab308',
  },
};

export const INCIDENT_STATUSES = [
  'NEW',
  'UNDER_REVIEW',
  'VERIFIED',
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
  'REJECTED',
  'DUPLICATE',
  'ESCALATED',
  'REOPENED',
];

export const LIFECYCLE_STEPS = [
  'NEW',
  'UNDER_REVIEW',
  'VERIFIED',
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
];

export const STATUS_META = {
  NEW: { label: 'New', badgeClass: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  UNDER_REVIEW: { label: 'Under Review', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300' },
  VERIFIED: { label: 'Verified', badgeClass: 'bg-sky-100 text-sky-800 border-sky-300' },
  ASSIGNED: { label: 'Assigned', badgeClass: 'bg-blue-100 text-blue-800 border-blue-300' },
  ACCEPTED: { label: 'Accepted', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300' },
  IN_PROGRESS: { label: 'In Progress', badgeClass: 'bg-blue-100 text-blue-900 border-blue-400' },
  RESOLVED: { label: 'Resolved', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  CLOSED: { label: 'Closed', badgeClass: 'bg-stone-200 text-stone-700 border-stone-300' },
  REJECTED: { label: 'Rejected', badgeClass: 'bg-stone-200 text-stone-600 border-stone-300' },
  DUPLICATE: { label: 'Duplicate', badgeClass: 'bg-purple-100 text-purple-800 border-purple-300' },
  ESCALATED: { label: 'Escalated', badgeClass: 'bg-red-100 text-red-800 border-red-300' },
  REOPENED: { label: 'Reopened', badgeClass: 'bg-rose-100 text-rose-800 border-rose-300' },
};

export const WORKER_AVAILABILITY = [
  { value: 'AVAILABLE', label: 'Available', badgeClass: 'bg-emerald-100 text-emerald-800' },
  { value: 'ASSIGNED', label: 'Assigned', badgeClass: 'bg-blue-100 text-blue-800' },
  { value: 'WORKING', label: 'Working', badgeClass: 'bg-indigo-100 text-indigo-800' },
  { value: 'TEMPORARILY_UNAVAILABLE', label: 'Temporarily Unavailable', badgeClass: 'bg-amber-100 text-amber-800' },
  { value: 'OFF_DUTY', label: 'Off Duty', badgeClass: 'bg-stone-200 text-stone-700' },
];

export const FACILITY_TYPE_LABELS = {
  SANITATION: 'Sanitation',
  PUBLIC_UTILITY: 'Public Utility',
  CROWD_MANAGEMENT: 'Crowd Management',
  ACCESSIBILITY: 'Accessibility',
  EMERGENCY: 'Emergency Assistance',
};

export function getMarkerColorForIncident(incident) {
  if (incident.status === 'RESOLVED' || incident.status === 'CLOSED') return '#16a34a';
  if (incident.priority === 'P0' || incident.priority === 'P1' || incident.status === 'ESCALATED') {
    return '#dc2626';
  }
  if (['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(incident.status)) return '#2563eb';
  if (incident.priority === 'P2') return '#ea580c';
  return '#eab308';
}
