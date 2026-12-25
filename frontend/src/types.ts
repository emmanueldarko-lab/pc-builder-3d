export type Mode = "practice" | "advanced";

export type CameraPreset =
  | "default" | "front" | "rear" | "left" | "right" | "top" | "internal" | "closeup"
  | "bench" | "desk" | "frontpanel";

/** Guided-workshop progress stored inside the build state (state.guide). */
export interface GuideState {
  confirmed: string[];
  stages: Record<string, string>;
  postResult?: string;
  boot?: string;
}

export interface HardwareSpecs {
  [key: string]: any;
}

export interface Component {
  id: string;
  category: string;
  name: string;
  manufacturer: string;
  model: string;
  price?: number | null;
  image?: string | null;
  model_file?: string | null;
  specs: HardwareSpecs;
  compatibility_rules?: Record<string, any>;
  installation_points?: any[];
  power_connectors?: any[];
  status?: string;
}

export interface InstalledInfo {
  slot: string;
  rotation?: number;
  installedAt?: string;
}

export interface Connection {
  id: string;
  type: string;
  from: string;
  to: string;
  connectedAt?: string;
}

export interface AdvancedSettings {
  guidance: boolean;
  alignment: boolean;
  snapping: boolean;
  cableGuidance: boolean;
  compatibilityWarnings: boolean;
  troubleshooting: boolean;
}

export interface BuildState {
  installed: Record<string, InstalledInfo>;
  connections: Connection[];
  caseOpen: boolean;
  powerSwitch: boolean;
  advanced: AdvancedSettings;
  stats: {
    mistakes: number;
    installs: number;
    removals: number;
    connectionErrors: number;
    compatibilityErrors: number;
    startedAt: string;
    elapsedSeconds: number;
  };
  history: any[];
  positions?: Record<string, number[]>;
  held?: Record<string, { rotation: number }>;
  allowed_components?: string[];
  challengeId?: string;
  guide?: GuideState;
}

export interface BuildSummary {
  id: string;
  name: string;
  mode: Mode;
  status: string;
  challengeId?: string | null;
  installedCount: number;
  connectionCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompatResult {
  rule: string;
  title: string;
  status: "COMPATIBLE" | "INCOMPATIBLE" | "WARNING" | "UNKNOWN";
  components: string[];
  message: string;
  suggestion?: string | null;
}

export interface Compatibility {
  overall: string;
  results: CompatResult[];
  counts?: Record<string, number>;
  summary: string;
}

export interface PowerBreakdownItem {
  component: string;
  category: string;
  normal_watts: number;
  peak_watts: number;
}

export interface Power {
  normal_watts: number;
  peak_watts: number;
  recommended_psu_watts: number;
  psu_wattage: number;
  psu_name: string | null;
  psu_id: string | null;
  headroom_watts: number | null;
  status: "OK" | "WARNING" | "CRITICAL" | "NO_PSU";
  breakdown: PowerBreakdownItem[];
  warnings: string[];
  connector_check: { status: string; issues: string[] };
  note: string;
}

export interface Thermal {
  cpu_temp_c: number | null;
  gpu_temp_c: number | null;
  airflow_score: number;
  airflow_percent: number;
  case_fans_installed: number;
  case_fans_connected: number;
  cooler_type: string | null;
  cooler_capacity_watts: number | null;
  cooler_connected: boolean;
  thermal_paste_applied: boolean;
  status: string;
  warnings: string[];
  note: string;
}

export interface CableRequirement {
  cable_type: string;
  label: string;
  from: string;
  to: string;
  required: boolean;
  purpose: string;
  connected: boolean;
  possible?: boolean;
}

export interface CableStatus {
  requirements: CableRequirement[];
  required_total: number;
  required_connected: number;
  missing_required: CableRequirement[];
  missing_optional: CableRequirement[];
  connections: Connection[];
}

export interface Progress {
  percent: number;
  installed: string[];
  missing: string[];
}

export interface Diagnostic {
  code: string;
  title: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFORMATIONAL" | "WARNING";
  stage: string;
  category: string;
  component_id: string | null;
  component_label: string | null;
  cause: string;
  evidence: string;
  solution: string[];
  location: string;
  blocks_post: boolean;
  status: string;
  id?: string;
}

export interface BuildPayload {
  build: BuildSummary;
  state: BuildState;
  compatibility: Compatibility;
  power: Power;
  thermal: Thermal;
  cables: CableStatus;
  progress: Progress;
  allowed_components?: string[] | null;
}

export interface PostStage {
  id: string;
  label: string;
  description: string;
  status: "PASS" | "WARN" | "FAIL";
  checks: { code: string; title: string; status: string; severity: string; message: string }[];
  message: string;
}

export interface BiosInfo {
  firmware: string;
  cpu: { model: string | null; cores?: number; threads?: number; socket?: string; boost_ghz?: number };
  memory: { total_gb: number; speed_mts: number | null; modules: number; type: string | null };
  graphics: string;
  storage: { name: string; interface: string; capacity_gb: number }[];
  temperatures: { cpu_c: number | null; gpu_c: number | null };
  fans: { case_fans_installed: number; case_fans_connected: number; cooler_connected: boolean; cooler_type: string | null };
  boot_order: string[];
  power_status: { psu: string | null; estimated_peak_watts: number; status: string };
  warnings: string[];
}

export interface PostResult {
  result: "SUCCESS" | "SUCCESS_WITH_WARNINGS" | "FAILED";
  summary: string;
  stages: PostStage[];
  diagnostics: Diagnostic[];
  bios: BiosInfo | null;
  boot: { status: "BOOTED" | "NO_BOOTABLE_DEVICE" | "BLOCKED_BY_POST_FAILURE"; device: any; message: string };
  power: Power;
  thermal: Thermal;
  cables: CableRequirement[];
  ran_at: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  createdAt?: string;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  difficulty: string;
  mode: Mode;
  timeLimitSeconds: number | null;
  conditions: Record<string, any>;
  orderIndex: number;
  completions: { score: number; timeSeconds: number; completedAt: string }[];
}

export interface LessonSummary {
  id: string;
  orderIndex: number;
  title: string;
  summary: string;
  quizCount: number;
  completed: boolean;
  quizScore: number | null;
  completedAt: string | null;
}

export interface Lesson {
  id: string;
  orderIndex: number;
  title: string;
  summary: string;
  content: { sections: { heading: string; body: string }[]; key_terms?: { term: string; definition: string }[] };
  quiz: { question: string; options: string[]; answer: number }[];
  completed: boolean;
  quizScore: number | null;
}

export interface DiagnosticEvent {
  id: string;
  code: string;
  title: string;
  severity: string;
  componentId: string | null;
  componentLabel: string | null;
  cause: string;
  evidence: string;
  solution: string[];
  location: { anchor: string; stage: string; category: string; blocks_post: boolean };
  status: "OPEN" | "RESOLVED";
  createdAt: string | null;
  resolvedAt: string | null;
}

export interface ReportData {
  build: { id: string; name: string; mode: string; status: string; user: string; generated_at: string; elapsed_seconds: number; completion_status: string };
  hardware: Record<string, { id: string; name: string; manufacturer: string; model: string; slot: string; price?: number | null; specs?: any }[]>;
  hardware_total_price: number;
  compatibility: { overall: string; counts?: Record<string, number>; results: CompatResult[] };
  power: Power;
  cooling: Thermal;
  cables: { required_total: number; required_connected: number; missing_required: CableRequirement[]; missing_optional: CableRequirement[]; connections: Connection[] };
  post: { result: string; summary: string; stages: PostStage[] };
  boot: { status: string; device: any; message: string };
  diagnostics: { code: string; title: string; severity: string; status: string }[];
  performance: { score: number; max_score: number; deductions: { reason: string; points: number }[]; mistakes: number; successful_installs: number; connection_errors: number; compatibility_errors: number; elapsed_seconds: number };
  score: number;
}
