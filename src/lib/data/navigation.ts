import type { NavSectionId, RouteId } from '../../types/prithvi';

export interface NavItem {
  id: RouteId;
  label: string;
}

export interface NavSection {
  id: NavSectionId;
  title: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'overview',
    title: 'Overview',
    items: [
      { id: 'command-centre', label: 'Command Centre' },
      { id: 'global-overview', label: 'Global Resilience Overview' },
      { id: 'situation-intel', label: 'Situation Intelligence' },
    ],
  },
  {
    id: 'hazards',
    title: 'Hazard Intelligence',
    items: [
      { id: 'multi-hazard', label: 'Multi-Hazard Monitoring' },
      { id: 'weather-climate', label: 'Weather & Climate Intel' },
      { id: 'flood-intel', label: 'Flood Intelligence' },
      { id: 'cyclone-intel', label: 'Cyclone Intelligence' },
      { id: 'earthquake-intel', label: 'Earthquake Intelligence' },
      { id: 'landslide-intel', label: 'Landslide Intelligence' },
      { id: 'fire-heatwave', label: 'Fire & Heatwave Intel' },
      { id: 'pollution-intel', label: 'Pollution Intelligence' },
      { id: 'cascading-hazards', label: 'Cascading Hazard Analysis' },
    ],
  },
  {
    id: 'geospatial',
    title: 'Geospatial Intelligence',
    items: [
      { id: 'live-gis', label: 'Live GIS Map' },
      { id: 'vulnerability-map', label: 'Vulnerability Mapping' },
      { id: 'critical-infra', label: 'Critical Infrastructure' },
      { id: 'population-exposure', label: 'Population Exposure' },
      { id: 'risk-heatmaps', label: 'Risk Heatmaps' },
      { id: 'digital-twin-4d', label: '4D Digital Twin' },
    ],
  },
  {
    id: 'math',
    title: 'Mathematical Intelligence',
    items: [
      { id: 'pmie-dashboard', label: 'PMIE Dashboard' },
      { id: 'bayesian-fusion', label: 'Bayesian Evidence Fusion' },
      { id: 'kalman-filter', label: 'Kalman Filtering' },
      { id: 'physics-pde', label: 'Physics-Informed PDE' },
      { id: 'monte-carlo', label: 'Monte Carlo Simulation' },
      { id: 'graph-analytics', label: 'Network & Graph Analytics' },
      { id: 'uncertainty-analysis', label: 'Uncertainty Analysis' },
    ],
  },
  {
    id: 'operations',
    title: 'Resilience Operations',
    items: [
      { id: 'emergency-response', label: 'Emergency Response' },
      { id: 'ambulance-router', label: 'Ambulance Route Optimizer' },
      { id: 'evacuation-planner', label: 'Evacuation Planner' },
      { id: 'hospital-coord', label: 'Hospital Coordination' },
      { id: 'shelter-mgmt', label: 'Shelter Management' },
      { id: 'infra-monitoring', label: 'Infrastructure Monitoring' },
      { id: 'self-healing', label: 'Self-Healing & Recovery' },
    ],
  },
  {
    id: 'citizen',
    title: 'Citizen Intelligence',
    items: [
      { id: 'citizen-reports', label: 'Citizen Reports' },
      { id: 'community-risk', label: 'Community Risk Intel' },
      { id: 'report-verification', label: 'Report Verification' },
      { id: 'public-alerts', label: 'Public Safety Alerts' },
    ],
  },
  {
    id: 'environment',
    title: 'Environment',
    items: [
      { id: 'air-quality', label: 'Air Quality' },
      { id: 'water-quality', label: 'Water Quality' },
      { id: 'biodiversity', label: 'Biodiversity' },
      { id: 'land-forest', label: 'Land & Forest Monitoring' },
      { id: 'climate-risk', label: 'Climate Risk (1.5°C)' },
      { id: 'waste-pollution', label: 'Waste & Pollution' },
    ],
  },
  {
    id: 'analytics',
    title: 'Analytics',
    items: [
      { id: 'risk-forecasting', label: 'Risk Forecasting' },
      { id: 'resilience-index', label: 'Resilience Index' },
      { id: 'statistical-analysis', label: 'Statistical Analysis' },
      { id: 'simulation-lab', label: 'Simulation Laboratory' },
      { id: 'research-reports', label: 'Research Reports' },
    ],
  },
  {
    id: 'admin',
    title: 'Administration',
    items: [
      { id: 'user-management', label: 'User Management' },
      { id: 'data-management', label: 'Data Management' },
      { id: 'sensor-management', label: 'Sensor Management' },
      { id: 'alert-config', label: 'Alert Configuration' },
      { id: 'audit-logs', label: 'Audit Logs' },
      { id: 'system-health', label: 'System Health' },
      { id: 'settings', label: 'Settings' },
    ],
  },
];

export function findNavSection(routeId: RouteId): { section: NavSection; item: NavItem } {
  for (const section of NAV_SECTIONS) {
    const item = section.items.find((i) => i.id === routeId);
    if (item) return { section, item };
  }
  return { section: NAV_SECTIONS[0], item: NAV_SECTIONS[0].items[0] };
}
