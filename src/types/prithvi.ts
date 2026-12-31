export type ProvenanceLabel = 'OBSERVED' | 'INFERRED' | 'SIMULATED' | 'PLANNED';

export type UserRole =
  | 'super_admin'
  | 'disaster_authority'
  | 'district_admin'
  | 'emergency_response'
  | 'hospital_admin'
  | 'env_researcher'
  | 'citizen'
  | 'research_viewer';

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Administrator',
  disaster_authority: 'Disaster Management Authority',
  district_admin: 'District Administrator',
  emergency_response: 'Emergency Response Team',
  hospital_admin: 'Hospital Administrator',
  env_researcher: 'Environmental Researcher',
  citizen: 'Citizen',
  research_viewer: 'Research Viewer',
};

export type AlertSeverity = 'Informational' | 'Advisory' | 'Watch' | 'Warning' | 'Critical';

export type HazardCategory =
  | 'Flood'
  | 'Flash Flood'
  | 'Cyclone'
  | 'Storm Surge'
  | 'Heavy Rainfall'
  | 'Earthquake'
  | 'Landslide'
  | 'Drought'
  | 'Heatwave'
  | 'Wildfire'
  | 'Lightning'
  | 'Extreme Weather'
  | 'Air Pollution'
  | 'Water Contamination'
  | 'Coastal Erosion'
  | 'Industrial Hazard';

export type NavSectionId =
  | 'overview'
  | 'hazards'
  | 'geospatial'
  | 'math'
  | 'operations'
  | 'citizen'
  | 'environment'
  | 'analytics'
  | 'admin';

export type RouteId =
  // A. Overview
  | 'command-centre'
  | 'global-overview'
  | 'situation-intel'
  // B. Hazard Intelligence
  | 'multi-hazard'
  | 'weather-climate'
  | 'flood-intel'
  | 'cyclone-intel'
  | 'earthquake-intel'
  | 'landslide-intel'
  | 'fire-heatwave'
  | 'pollution-intel'
  | 'cascading-hazards'
  // C. Geospatial Intelligence
  | 'live-gis'
  | 'vulnerability-map'
  | 'critical-infra'
  | 'population-exposure'
  | 'risk-heatmaps'
  | 'digital-twin-4d'
  // D. Mathematical Intelligence
  | 'pmie-dashboard'
  | 'bayesian-fusion'
  | 'kalman-filter'
  | 'physics-pde'
  | 'monte-carlo'
  | 'graph-analytics'
  | 'uncertainty-analysis'
  // E. Resilience Operations
  | 'emergency-response'
  | 'ambulance-router'
  | 'evacuation-planner'
  | 'hospital-coord'
  | 'shelter-mgmt'
  | 'infra-monitoring'
  | 'self-healing'
  // F. Citizen Intelligence
  | 'citizen-reports'
  | 'community-risk'
  | 'report-verification'
  | 'public-alerts'
  // G. Environment
  | 'air-quality'
  | 'water-quality'
  | 'biodiversity'
  | 'land-forest'
  | 'climate-risk'
  | 'waste-pollution'
  // H. Analytics
  | 'risk-forecasting'
  | 'resilience-index'
  | 'statistical-analysis'
  | 'simulation-lab'
  | 'research-reports'
  // I. Administration
  | 'user-management'
  | 'data-management'
  | 'sensor-management'
  | 'alert-config'
  | 'audit-logs'
  | 'system-health'
  | 'settings';

export interface GeoRegion {
  id: string;
  name: string;
  type: 'urban' | 'rural' | 'riverine';
  center: [number, number];
  populationEst: number; // Illustrative aggregated estimate
  elevationM: number;
  drainageIndex: number; // 0-1
  vulnerabilityIndex: number; // 0-1
  exposureIndex: number; // 0-1
  resilienceBase: number; // 0-100
  dataSource: string;
  provenance: ProvenanceLabel;
  boundsPolygon: [number, number][];
}

export interface HazardEvent {
  id: string;
  title: string;
  category: HazardCategory;
  regionId: string;
  regionName: string;
  coordinates: [number, number];
  severity: AlertSeverity;
  probability: number; // 0-1 normalized screening indicator
  exposure: number; // 0-1
  vulnerability: number; // 0-1
  consequence: number; // 0-1
  riskScore: number; // 0-1 composite
  forecastTimeline: string;
  recommendedIntervention: string;
  status: 'Active' | 'Monitoring' | 'Contained' | 'Simulated';
  provenance: ProvenanceLabel;
  updatedAt: string;
  source: string;
}

export interface Hospital {
  id: string;
  name: string;
  nodeId: string;
  coordinates: [number, number];
  regionId: string;
  type: 'Tertiary' | 'District' | 'Community' | 'PHC';
  emergencyAvailable: boolean;
  totalBeds: number;
  availableBeds: number;
  icuTotal: number;
  icuAvailable: number;
  ambulancesAvailable: number;
  services: string[];
  contact: string;
  status: 'Operational' | 'High Load' | 'Restricted';
  provenance: ProvenanceLabel;
  updatedAt: string;
}

export interface Shelter {
  id: string;
  name: string;
  nodeId: string;
  coordinates: [number, number];
  regionId: string;
  capacity: number;
  occupied: number;
  elevationM: number;
  status: 'Open' | 'Near Capacity' | 'Full' | 'Standby';
  amenities: string[];
  provenance: ProvenanceLabel;
}

export interface SensorNode {
  id: string;
  deviceId: string;
  name: string;
  regionId: string;
  coordinates: [number, number];
  type: 'water_level' | 'rainfall' | 'temp_humidity' | 'soil_moisture' | 'air_quality' | 'water_quality';
  status: 'online' | 'stale' | 'fault' | 'buffered';
  lastReading: number;
  unit: string;
  lastHeartbeat: string;
  sequenceNumber: number;
  maeCalibrationCm?: number;
  batteryPct: number;
  provenance: ProvenanceLabel;
}

export interface RoadNode {
  id: string;
  label: string;
  coordinates: [number, number];
  kind: 'junction' | 'hospital' | 'shelter' | 'village' | 'bridge' | 'depot';
}

export interface RoadEdge {
  id: string;
  from: string;
  to: string;
  name: string;
  distanceKm: number;
  baseTravelMin: number;
  floodDepthCm: number; // 0 = dry
  congestionFactor: number; // 1.0 = free flow
  damageScore: number; // 0-1
  closed: boolean;
  isBridge: boolean;
  emergencyPriority: number; // 1=arterial, 2=secondary, 3=local
  provenance: ProvenanceLabel;
}

export type ReportStatus =
  | 'Submitted'
  | 'Under verification'
  | 'Verified'
  | 'Forwarded to authority'
  | 'Action initiated'
  | 'Resolved'
  | 'Rejected';

export type ReportCategory =
  | 'Flood'
  | 'Road blockage'
  | 'Fallen tree'
  | 'Damaged building'
  | 'Landslide'
  | 'Fire incident'
  | 'Water contamination'
  | 'Power outage'
  | 'Missing facility'
  | 'Medical emergency'
  | 'Environmental hazard';

export interface CitizenReport {
  id: string;
  category: ReportCategory;
  description: string;
  locality: string;
  coordinates: [number, number];
  observedAt: string;
  submittedAt: string;
  severity: 'Low' | 'Moderate' | 'High' | 'Urgent';
  anonymous: boolean;
  hasPhoto: boolean;
  consentGiven: boolean;
  status: ReportStatus;
  evidenceConfidence: number; // 0-1 (separate from priority)
  responsePriority: number; // 0-1 (separate from confidence)
  duplicateClusterId?: string;
  corroboratingCount: number;
  verificationNotes: string;
  authorUid?: string;
  provenance: ProvenanceLabel;
}

export type SelfHealingState =
  | 'NORMAL'
  | 'DEGRADED'
  | 'FAULT DETECTED'
  | 'RECOVERY ATTEMPT'
  | 'VERIFIED RECOVERY'
  | 'RECOVERY FAILED';

export interface ServiceHealthItem {
  id: string;
  name: string;
  layer: 'Sensor/Edge' | 'Network/Transport' | 'Backend API' | 'Data Layer' | 'GIS Tiles';
  state: SelfHealingState;
  lastHeartbeat: string;
  faultsDetected: number;
  recoveryAttempts: number;
  recoverySuccessRate: number; // 0-100
  downtimeSec: number;
  retryLimit: number;
  requiresHumanApproval: boolean;
  lastAction: string;
}

export interface RecoveryTask {
  id: string;
  assetName: string;
  assetType: 'Road' | 'Bridge' | 'Drainage' | 'Electricity' | 'Water' | 'Hospital' | 'School' | 'Comms';
  regionId: string;
  damageLevel: 'Minor' | 'Moderate' | 'Severe' | 'Critical';
  priorityScore: number; // 0-100
  estimatedCostInr: number;
  restorationProgress: number; // 0-100
  approvalStatus: 'Pending Review' | 'Approved' | 'In Progress' | 'Completed';
  recommendedAction: string;
  approvedBy?: string;
  provenance: ProvenanceLabel;
}

export interface AlertRecord {
  id: string;
  title: string;
  regionName: string;
  hazardCategory: HazardCategory;
  severity: AlertSeverity;
  message: string;
  thresholdRule: string;
  status: 'Draft' | 'Awaiting Approval' | 'Active' | 'Acknowledged' | 'Resolved';
  requiresApproval: boolean;
  approvedBy?: string;
  createdAt: string;
  provenance: ProvenanceLabel;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: UserRole;
  actorLabel: string;
  action: string;
  target: string;
  outcome: 'Success' | 'Denied' | 'Escalated';
  details: string;
}

export interface IncidentTimelineItem {
  id: string;
  time: string;
  stage: string;
  title: string;
  detail: string;
  module: string;
  provenance: ProvenanceLabel;
}

export interface WaterQualityReading {
  station: string;
  ph: number;
  turbidityNtu: number;
  tempC: number;
  dissolvedOxygenMgL: number;
  conductivityUsCm: number;
  status: 'Safe' | 'Watch' | 'Alert';
  provenance: ProvenanceLabel;
}

export interface AirQualityReading {
  station: string;
  aqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  so2: number;
  o3: number;
  co: number;
  status: 'Good' | 'Moderate' | 'Poor';
  provenance: ProvenanceLabel;
}
