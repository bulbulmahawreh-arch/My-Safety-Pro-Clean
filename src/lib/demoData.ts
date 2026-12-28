export interface DemoClinicLog {
  id: string;
  employeeName: string;
  department: string;
  visitType: string;
  status: 'completed' | 'follow-up';
  time: string;
}

export interface DemoWorkPermit {
  id: string;
  title: string;
  zone: string;
  shift: 'morning' | 'evening' | 'night';
  status: 'active' | 'pending';
}

export const DEMO_CLINIC_LOGS: DemoClinicLog[] = [
  {
    id: 'CL-101',
    employeeName: 'Packing Line Operator',
    department: 'Production',
    visitType: 'BP & fatigue check',
    status: 'completed',
    time: '08:15',
  },
  {
    id: 'CL-102',
    employeeName: 'Forklift Driver',
    department: 'Warehouses',
    visitType: 'Minor cut & FEFO dispensing',
    status: 'follow-up',
    time: '09:40',
  },
];

export const DEMO_WORK_PERMITS: DemoWorkPermit[] = [
  {
    id: 'PTW-204',
    title: 'Fire alarm panels & gas detector check',
    zone: 'Zone B',
    shift: 'morning',
    status: 'active',
  },
  {
    id: 'PTW-205',
    title: 'Isolation verification before electrical maintenance',
    zone: 'Feed Warehouses',
    shift: 'morning',
    status: 'pending',
  },
];
