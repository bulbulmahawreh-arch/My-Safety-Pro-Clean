export type SeverityLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type RecordStatus = 'Open' | 'In Progress' | 'Closed';

export type SectorKey =
  | 'general'
  | 'construction'
  | 'office'
  | 'agriculture'
  | 'industrial';

export type ClinicCaseType =
  | 'First Aid'
  | 'Emergency Drill'
  | 'Medical Check'
  | 'Supply Stock';

export type ClinicStatus = 'Resolved' | 'Follow-up' | 'Escalated';

export type MainMenuKey =
  | 'safety_risk'
  | 'clinic_emergency'
  | 'permits_equipment'
  | 'training_awareness'
  | 'risk_analysis'
  | 'settings_zones';

export interface SafetyAttachment {
  name: string;
  type: 'image' | 'video';
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export interface SafetyRecord {
  id: string;
  createdAt: string;
  dueDate?: string;
  referenceCode: string;
  zoneName: string;
  departmentName?: string;
  sector?: SectorKey;
  hazardTitle: string;
  severity: SeverityLevel;
  status: RecordStatus;
  correctiveAction: string;
  piAuthRef?: string;
  attachment?: SafetyAttachment;
}

export interface ClinicEmergencyEntry {
  id: string;
  createdAt: string;
  followUpDate?: string;
  caseCode: string;
  incidentType: ClinicCaseType;
  locationZone: string;
  employeeCode?: string;
  prescriptionDetails?: string;
  referralDetails?: string;
  firstAidProcedure?: string;
  summary: string;
  firstAidGiven: string;
  status: ClinicStatus;
  piAuthRef?: string;
  attachment?: SafetyAttachment;
}

export interface PiSessionInfo {
  connected: boolean;
  username?: string;
  uid?: string;
}

export interface DepartmentItem {
  id: string;
  name: string;
  code?: string;
  sector?: SectorKey;
  description?: string;
  isActive: boolean;
}

export interface ZoneItem {
  id: string;
  departmentId: string;
  name: string;
  tourOrder: number;
  notes?: string;
  isActive: boolean;
}

export interface WorkPermitEntry {
  id: string;
  referenceCode: string;
  createdAt: string;
  departmentName: string;
  zoneName: string;
  permitType: string;
  executorType: 'internal' | 'external';
  executorName: string;
  hazardsIdentified: string;
  safetyPrecautions: string;
  startAt: string;
  endAt?: string;
  status: 'pending' | 'approved' | 'in_progress' | 'closed';
}

export interface FireAlarmEntry {
  id: string;
  referenceCode: string;
  createdAt: string;
  panelName: string;
  isMainPanel: boolean;
  isAddressable: boolean;
  pointAddress?: string;
  loopNumber?: string;
  programmedLocation?: string;
  panelReadTime?: string;
  issueDisplayed?: string;
  screenPhotoUrl?: string;
  status: 'ok' | 'needs_maintenance' | 'faulty' | 'out_of_service';
  notes?: string;
}

export type VehicleCategory = 'freight_distribution' | 'service' | 'administrative';
export type LoadStatus = 'normal' | 'overweight' | 'erroneous_load' | 'both';
export type RoadWorthiness = 'fit' | 'conditional' | 'unfit';

export interface VehicleInspectionEntry {
  id: string;
  referenceCode: string;
  inspectedAt: string;
  departmentName: string;
  zoneName: string;
  inspectorCode: string;
  odometerKm?: string;
  vehicleCategory: VehicleCategory;
  vehicleIdentifier: string;
  exteriorBodyOk: boolean;
  lightingIndicatorsOk: boolean;
  glassMirrorsOk: boolean;
  wipersWasherOk: boolean;
  newDamageNotes?: string;
  hornOk: boolean;
  serviceHandBrakeOk: boolean;
  seatbeltsAirbagsOk: boolean;
  reverseAlarmOk: boolean;
  tiresPressureOk: boolean;
  spareTireOk: boolean;
  tireRepairKitOk: boolean;
  loadStatus: LoadStatus;
  loadNotes?: string;
  fireExtinguisherOk: boolean;
  firstAidKitOk: boolean;
  warningTriangleOk: boolean;
  noFluidLeaksOk: boolean;
  exhaustEmissionsOk: boolean;
  roadWorthiness: RoadWorthiness;
  correctiveNotes?: string;
  attachment?: SafetyAttachment;
}

export interface TrainingSessionEntry {
  id: string;
  referenceCode: string;
  sessionDate: string;
  departmentName: string;
  zoneName: string;
  sessionType: 'awareness' | 'practical_training' | 'briefing';
  topicTitle: string;
  providerType: 'internal' | 'external';
  providerDescription: string;
  targetGroup: string;
  attendeesCount: number;
  durationMinutes: number;
  notes?: string;
  attachment?: SafetyAttachment;
}

export interface RiskAssessmentEntry {
  id: string;
  referenceCode: string;
  createdAt: string;
  assessmentScope: 'general' | 'industrial' | 'construction' | 'office' | 'agriculture';
  departmentName: string;
  zoneName: string;
  activityOrTask: string;
  hazardType: string;
  likelihood: number;
  severity: number;
  riskScore: number;
  riskLevel: SeverityLevel;
  controlMeasures: string;
  industrialDetails?: string;
}
