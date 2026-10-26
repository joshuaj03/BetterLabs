import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Attach authenticated Admin Bearer token if present
apiClient.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('betterlab_admin_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const verifyAdminPasscode = async (passcode: string): Promise<{ token: string; role: string }> => {
  const res = await apiClient.post<{ success: boolean; token: string; role: string }>('/auth/verify-admin', { passcode });
  if (res.data?.token) {
    sessionStorage.setItem('betterlab_admin_token', res.data.token);
  }
  return res.data;
};

export const checkAdminSession = async (): Promise<boolean> => {
  const token = sessionStorage.getItem('betterlab_admin_token');
  if (!token) return false;
  try {
    const res = await apiClient.get<{ is_admin: boolean }>('/auth/check-admin');
    return res.data.is_admin;
  } catch {
    sessionStorage.removeItem('betterlab_admin_token');
    return false;
  }
};

export const clearAdminSession = (): void => {
  sessionStorage.removeItem('betterlab_admin_token');
};

export const getSystemHealth = async () => {
  try {
    const res = await apiClient.get('/health', { timeout: 6000 });
    return res.data;
  } catch {
    const host = typeof window !== 'undefined' ? window.location.hostname : '127.0.0.1';
    const fallbackUrl = import.meta.env.VITE_API_URL
      ? `${import.meta.env.VITE_API_URL}/health`
      : `http://${host}:8000/api/health`;
    const res = await axios.get(fallbackUrl, { timeout: 6000 });
    return res.data;
  }
};

export interface Department {
  id: number;
  name: string;
  description?: string;
}

export interface LabTestParameter {
  id: number;
  parameter: string;
  rate: number;
  unit: string;
  department_id: number;
  department_name?: string;
  ref_range: string;
  created_at?: string;
  updated_at?: string;
}

export interface LabTest {
  id: number;
  test_code: string;
  test_name: string;
  department_id: number;
  department_name?: string;
  test_class: 'Routine test' | 'Special test';
  hide_test_name_in_result: boolean;
  total_amount: number;
  parameters: LabTestParameter[];
  created_at?: string;
  updated_at?: string;
}

// Department API
export const getDepartments = async (): Promise<Department[]> => {
  const res = await apiClient.get<Department[]>('/departments');
  return res.data;
};

// Parameter API
export const getParameters = async (params?: { search?: string; department_id?: number }): Promise<LabTestParameter[]> => {
  const res = await apiClient.get<LabTestParameter[]>('/parameters', { params });
  return res.data;
};

export const createParameter = async (data: Omit<LabTestParameter, 'id' | 'department_name' | 'created_at' | 'updated_at'>): Promise<LabTestParameter> => {
  const res = await apiClient.post<LabTestParameter>('/parameters', data);
  return res.data;
};

export const updateParameter = async (id: number, data: Partial<LabTestParameter>): Promise<LabTestParameter> => {
  const res = await apiClient.put<LabTestParameter>(`/parameters/${id}`, data);
  return res.data;
};

export const deleteParameter = async (id: number): Promise<void> => {
  await apiClient.delete(`/parameters/${id}`);
};

// Lab Test API
export const getLabTests = async (params?: { search?: string; department_id?: number; test_class?: string }): Promise<LabTest[]> => {
  const res = await apiClient.get<LabTest[]>('/tests', { params });
  return res.data;
};

export const createLabTest = async (data: {
  test_code: string;
  test_name: string;
  department_id: number;
  test_class: string;
  hide_test_name_in_result: boolean;
  total_amount: number;
  parameter_ids: number[];
}): Promise<LabTest> => {
  const res = await apiClient.post<LabTest>('/tests', data);
  return res.data;
};

export const updateLabTest = async (
  id: number,
  data: Partial<{
    test_code: string;
    test_name: string;
    department_id: number;
    test_class: string;
    hide_test_name_in_result: boolean;
    total_amount: number;
    parameter_ids: number[];
  }>
): Promise<LabTest> => {
  const res = await apiClient.put<LabTest>(`/tests/${id}`, data);
  return res.data;
};

export const deleteLabTest = async (id: number): Promise<void> => {
  await apiClient.delete(`/tests/${id}`);
};

// Doctor API
export interface Doctor {
  id: number;
  name: string;
  department?: string;
  hospital?: string;
  phone?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export const getDoctors = async (params?: { search?: string; active_only?: boolean }): Promise<Doctor[]> => {
  const res = await apiClient.get<Doctor[]>('/doctors', { params });
  return res.data;
};

export const getDoctor = async (id: number): Promise<Doctor> => {
  const res = await apiClient.get<Doctor>(`/doctors/${id}`);
  return res.data;
};

export const createDoctor = async (data: {
  name: string;
  department?: string;
  hospital?: string;
  phone?: string;
  is_active?: boolean;
}): Promise<Doctor> => {
  const res = await apiClient.post<Doctor>('/doctors', data);
  return res.data;
};

export const updateDoctor = async (
  id: number,
  data: Partial<{
    name: string;
    department?: string;
    hospital?: string;
    phone?: string;
    is_active?: boolean;
  }>
): Promise<Doctor> => {
  const res = await apiClient.put<Doctor>(`/doctors/${id}`, data);
  return res.data;
};

export const deleteDoctor = async (id: number): Promise<void> => {
  await apiClient.delete(`/doctors/${id}`);
};

// Patient & Billing API
export interface Patient {
  id: number;
  name: string;
  age_years: number;
  age_months: number;
  age_days: number;
  age_display: string;
  gender: string;
  phone?: string;
  address?: string;
  created_at?: string;
}

export const getPatients = async (params?: { search?: string; limit?: number }): Promise<Patient[]> => {
  const res = await apiClient.get<Patient[]>('/patients', { params });
  return res.data;
};

export interface BillItem {
  id: number;
  lab_test_id: number;
  test_code: string;
  test_name: string;
  test_class: string;
  rate: number;
}

export interface Bill {
  id: number;
  bill_no: number;
  patient_id: number;
  patient?: Patient;
  doctor_id: number;
  doctor_name: string;
  department_id?: number;
  department_name?: string;
  bill_date?: string;
  sub_total: number;
  syringe_amount: number;
  discount: number;
  total_amount: number;
  tendered_amount?: number;
  paid_amount: number;
  change_returned?: number;
  due_amount: number;
  payment_mode: string;
  status: string;
  is_cancelled: boolean;
  cancellation_reason?: string;
  is_locked: boolean;
  items: BillItem[];
  created_at: string;
  updated_at?: string;
}

export const getNextBillNumber = async (): Promise<{ next_bill_no: number }> => {
  const res = await apiClient.get<{ next_bill_no: number }>('/bills/next-number');
  return res.data;
};

export interface PaginatedList<T> {
  items: T[];
  total: number;
}

export const getBills = async (params?: {
  search?: string;
  status?: string;
  include_cancelled?: boolean;
  from_date?: string;
  to_date?: string;
  limit?: number;
  offset?: number;
}): Promise<PaginatedList<Bill>> => {
  const res = await apiClient.get<Bill[]>('/bills', { params });
  const totalHeader = res.headers['x-total-count'];
  const total = totalHeader ? parseInt(totalHeader, 10) : res.data.length;
  return { items: res.data, total };
};

export const getBill = async (id: number): Promise<Bill> => {
  const res = await apiClient.get<Bill>(`/bills/${id}`);
  return res.data;
};

export const createBill = async (data: {
  patient?: {
    name: string;
    age_years: number;
    age_months: number;
    age_days: number;
    gender: string;
    phone?: string;
    address?: string;
  };
  patient_id?: number;
  doctor_id: number;
  department_id?: number;
  department_name?: string;
  bill_date?: string;
  items: { lab_test_id: number; rate: number }[];
  syringe_amount?: number;
  discount: number;
  paid_amount: number;
  payment_mode: string;
  user_name?: string;
}): Promise<Bill> => {
  const res = await apiClient.post<Bill>('/bills', data);
  return res.data;
};

export const updateBill = async (
  id: number,
  data: {
    patient?: {
      name?: string;
      age_years?: number;
      age_months?: number;
      age_days?: number;
      gender?: string;
      phone?: string;
      address?: string;
    };
    doctor_id?: number;
    department_id?: number;
    department_name?: string;
    bill_date?: string;
    items?: { lab_test_id: number; rate: number }[];
    syringe_amount?: number;
    discount?: number;
    paid_amount?: number;
    payment_mode?: string;
    user_name?: string;
  }
): Promise<Bill> => {
  const res = await apiClient.put<Bill>(`/bills/${id}`, data);
  return res.data;
};

export const cancelBill = async (id: number, data: { reason: string; user_name?: string }): Promise<Bill> => {
  const res = await apiClient.post<Bill>(`/bills/${id}/cancel`, data);
  return res.data;
};

export const deleteBill = async (id: number, user_name?: string): Promise<{ status: string; message: string }> => {
  const res = await apiClient.delete<{ status: string; message: string }>(`/bills/${id}`, {
    params: { user_name },
  });
  return res.data;
};

// Result API
export interface LabResultItem {
  id: number;
  lab_test_id: number;
  test_name?: string;
  department_id?: number;
  department_name?: string;
  parameter_id: number;
  parameter_name: string;
  unit: string;
  ref_range: string;
  result_value: string;
  is_abnormal: boolean;
  is_locked?: boolean;
  remarks: string;
}

export interface LabCultureSensitivityItem {
  id?: number;
  order_idx: number;
  antibiotic_name: string;
  sensitivity_pattern_1?: string;
  sensitivity_pattern_2?: string;
  sensitivity_pattern_3?: string;
  zone_of_inhibition_1?: string;
  zone_of_inhibition_2?: string;
  zone_of_inhibition_3?: string;
  diameter_s?: string;
  diameter_ms?: string;
  diameter_r?: string;
}

export interface LabResult {
  id: number;
  bill_id: number;
  bill_no: number;
  patient?: Patient;
  doctor_name?: string;
  status: string;
  is_locked: boolean;
  printed_at?: string;
  printed_by?: string;
  technician_name?: string;
  printed_departments?: string;
  culture_specimen?: string;
  culture_growth?: string;
  culture_colony_count?: string;
  culture_organism_1?: string;
  culture_organism_2?: string;
  culture_organism_3?: string;
  received_at?: string;
  notes?: string;
  items: LabResultItem[];
  sensitivities?: LabCultureSensitivityItem[];
  bill_date?: string;
  created_at?: string;
  updated_at?: string;
}

export const getResults = async (params?: {
  search?: string;
  status?: string;
  from_date?: string;
  to_date?: string;
  limit?: number;
  offset?: number;
}): Promise<PaginatedList<LabResult>> => {
  const res = await apiClient.get<LabResult[]>('/results', { params });
  const totalHeader = res.headers['x-total-count'];
  const total = totalHeader ? parseInt(totalHeader, 10) : res.data.length;
  return { items: res.data, total };
};


export const getPendingResultBills = async (params?: {
  search?: string;
  from_date?: string;
  to_date?: string;
  limit?: number;
}): Promise<PaginatedList<Bill>> => {
  const res = await apiClient.get<Bill[]>('/results/pending-bills', { params });
  const totalHeader = res.headers['x-total-count'];
  const total = totalHeader ? parseInt(totalHeader, 10) : res.data.length;
  return { items: res.data, total };
};

export const getResultForBill = async (billId: number): Promise<LabResult> => {
  const res = await apiClient.get<LabResult>(`/results/bill/${billId}`);
  return res.data;
};

export const saveResult = async (
  billId: number,
  data: {
    items?: {
      parameter_id: number;
      result_value: string;
      unit?: string;
      ref_range?: string;
      is_abnormal: boolean;
      remarks?: string;
    }[];
    technician_name?: string;
    notes?: string;
    status?: string;
    user_name?: string;
    force_override?: boolean;
    culture_specimen?: string;
    culture_growth?: string;
    culture_colony_count?: string;
    culture_organism_1?: string;
    culture_organism_2?: string;
    culture_organism_3?: string;
    sensitivities?: LabCultureSensitivityItem[];
  }
): Promise<LabResult> => {
  const res = await apiClient.post<LabResult>(`/results/bill/${billId}`, data);
  return res.data;
};

export const printResult = async (
  resultId: number,
  user_name?: string,
  department?: string
): Promise<LabResult> => {
  const res = await apiClient.post<LabResult>(`/results/${resultId}/print`, null, {
    params: { user_name, department: department && department !== 'All' ? department : undefined },
  });
  return res.data;
};

export const deleteResult = async (resultId: number, user_name?: string): Promise<{ status: string; message: string }> => {
  const res = await apiClient.delete<{ status: string; message: string }>(`/results/${resultId}`, {
    params: { user_name },
  });
  return res.data;
};

// Audit Log API
export interface AuditLog {
  id: number;
  entity_type: string;
  entity_id: number;
  action: string;
  user_name: string;
  details: string;
  old_data?: string;
  new_data?: string;
  timestamp: string;
}

export const getAuditLogs = async (params?: {
  entity_type?: string;
  entity_id?: number;
  action?: string;
  limit?: number;
}): Promise<AuditLog[]> => {
  const res = await apiClient.get<AuditLog[]>('/audit', { params });
  return res.data;
};

// Employee / Staff Directory API
export interface Employee {
  id: number;
  name: string;
  designation: string;
  phone?: string;
  dob?: string;
  date_of_joining?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export const getEmployees = async (params?: {
  search?: string;
  active_only?: boolean;
}): Promise<Employee[]> => {
  const res = await apiClient.get<Employee[]>('/employees', { params });
  return res.data;
};

export const createEmployee = async (data: {
  name: string;
  designation: string;
  phone?: string;
  dob?: string;
  date_of_joining?: string;
  is_active?: boolean;
}): Promise<Employee> => {
  const res = await apiClient.post<Employee>('/employees', data);
  return res.data;
};

export const updateEmployee = async (
  id: number,
  data: {
    name?: string;
    designation?: string;
    phone?: string;
    dob?: string;
    date_of_joining?: string;
    is_active?: boolean;
  }
): Promise<Employee> => {
  const res = await apiClient.put<Employee>(`/employees/${id}`, data);
  return res.data;
};

export const deleteEmployee = async (id: number): Promise<{ status: string; message: string }> => {
  const res = await apiClient.delete<{ status: string; message: string }>(`/employees/${id}`);
  return res.data;
};

// ==========================================
// BACKUP & RESTORATION APIS
// ==========================================
export interface BackupStatus {
  is_up_to_date: boolean;
  has_unbacked_changes: boolean;
  last_backup_time: string | null;
  last_change_time: string | null;
  bills_today: number;
  results_today: number;
  message: string;
}

export interface BackupRecord {
  filename: string;
  filepath: string;
  type: 'Daily Snapshot' | 'Quarterly Archive';
  quarter: string;
  created_at: string;
  size_bytes: number;
  size_formatted: string;
  checksum: string;
  notes?: string;
  google_drive_synced?: boolean;
  secondary_synced?: boolean;
  exists_on_disk?: boolean;
}

export const getBackupStatus = async (): Promise<BackupStatus> => {
  const res = await apiClient.get<BackupStatus>('/backups/status');
  return res.data;
};

export const createBackup = async (params?: {
  force?: boolean;
  notes?: string;
  is_quarterly?: boolean;
}): Promise<{
  success: boolean;
  already_up_to_date: boolean;
  message: string;
  backup?: BackupRecord;
}> => {
  const res = await apiClient.post('/backups/create', null, { params });
  return res.data;
};

export const getBackups = async (): Promise<{ backups: BackupRecord[] }> => {
  const res = await apiClient.get<{ backups: BackupRecord[] }>('/backups');
  return res.data;
};

export const pruneBackups = async (): Promise<{
  pruned_files_count: number;
  quarterly_archives_preserved: number;
  total_active_backups: number;
}> => {
  const res = await apiClient.post('/backups/prune');
  return res.data;
};

export const restoreLocalBackup = async (filename: string): Promise<{ success: boolean; message: string }> => {
  const res = await apiClient.post(`/backups/restore-local?filename=${encodeURIComponent(filename)}`, null, {
    timeout: 180000,
  });
  return res.data;
};

export const uploadAndRestoreBackup = async (file: File): Promise<{ success: boolean; message: string }> => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiClient.post('/backups/restore-upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return res.data;
};

export interface LegacyPreviewResult {
  valid: boolean;
  source_system?: string;
  file_size?: string;
  detected_tables?: string[];
  mapped_tables_count?: number;
  ignored_hospital_tables_count?: number;
  message?: string;
  error?: string;
}

export const previewLegacyBackup = async (file: File): Promise<LegacyPreviewResult> => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiClient.post('/backups/preview-legacy', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return res.data;
};

export interface LegacyFileItem {
  filename: string;
  filepath: string;
  size_mb: string;
  modified: string;
}

export const listLegacyFiles = async (): Promise<{ files: LegacyFileItem[] }> => {
  const res = await apiClient.get<{ files: LegacyFileItem[] }>('/backups/legacy-files');
  return res.data;
};

export interface LegacyMigrationResult {
  success: boolean;
  source_file?: string;
  imported?: {
    patients: number;
    bills: number;
    results: number;
    tests: number;
    parameters: number;
    doctors: number;
    antibiotics: number;
  };
  message: string;
}

export const executeLegacyMigration = async (params?: { filename?: string; max_bills?: number }): Promise<LegacyMigrationResult> => {
  const queryParams = {
    max_bills: 0,
    ...(params || {}),
  };
  const res = await apiClient.post<LegacyMigrationResult>('/backups/execute-legacy-migration', null, {
    params: queryParams,
    timeout: 300000,
  });
  return res.data;
};

export interface LegacyProgress {
  active: boolean;
  stage: string;
  percent: number;
  message: string;
  current_page: number;
  total_pages: number;
  current_bill: number;
  total_bills: number;
  imported_patients: number;
  imported_bills: number;
  imported_results: number;
  error: string | null;
  completed: boolean;
}

export const getLegacyRestoreProgress = async (): Promise<LegacyProgress> => {
  const res = await apiClient.get<LegacyProgress>('/backups/legacy-progress', {
    timeout: 10000,
  });
  return res.data;
};

export const resetLegacyRestoreProgress = async (): Promise<void> => {
  await apiClient.post('/backups/reset-legacy-progress', null, { timeout: 10000 });
};

export const uploadAndRestoreLegacyBackup = async (file: File): Promise<LegacyMigrationResult> => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiClient.post<LegacyMigrationResult>('/backups/restore-legacy-upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  });
  return res.data;
};

export const clearTestData = async (include_masters: boolean = true): Promise<{ success: boolean; message: string; cleared_tables: string[] }> => {
  const res = await apiClient.post<{ success: boolean; message: string; cleared_tables: string[] }>('/backups/clear-test-data', null, {
    params: { include_masters },
  });
  return res.data;
};

export interface CloudConfig {
  enabled: boolean;
  target_folder: string;
  last_sync_time?: string | null;
}

export const getCloudConfig = async (): Promise<CloudConfig> => {
  const res = await apiClient.get<CloudConfig>('/backups/cloud-config');
  return res.data;
};

export const updateCloudConfig = async (enabled: boolean, target_folder: string): Promise<{ success: boolean; message: string; config: CloudConfig }> => {
  const res = await apiClient.post('/backups/cloud-config', null, {
    params: { enabled, target_folder },
  });
  return res.data;
};

export const syncBackupToCloud = async (filename: string): Promise<{ success: boolean; message: string; destination?: string }> => {
  const res = await apiClient.post(`/backups/sync-cloud/${encodeURIComponent(filename)}`);
  return res.data;
};

export const syncLatestBackupToCloud = async (): Promise<{ success: boolean; message: string; destination?: string }> => {
  const res = await apiClient.post('/backups/sync-cloud-latest');
  return res.data;
};

// ==========================================
// MASTER SETTINGS & COMPANY PROFILE APIS
// ==========================================
export interface FolderBrowseResult {
  current_path: string;
  parent_path: string | null;
  drives: string[];
  folders: { name: string; path: string }[];
}

export const listSystemFolders = async (path?: string): Promise<FolderBrowseResult> => {
  const res = await apiClient.get<FolderBrowseResult>('/settings/list-folders', {
    params: path ? { path } : {},
  });
  return res.data;
};

export const createSystemFolder = async (path: string): Promise<{ success: boolean; path: string }> => {
  const res = await apiClient.post<{ success: boolean; path: string }>('/settings/create-folder', null, {
    params: { path },
  });
  return res.data;
};

export const browseFolderNative = async (initial_path?: string): Promise<{ selected_path: string | null; error?: string }> => {
  const res = await apiClient.post<{ selected_path: string | null; error?: string }>('/settings/browse-folder-native', null, {
    params: initial_path ? { initial_path } : {},
  });
  return res.data;
};
export interface LabSetting {
  id?: number;
  company_name: string;
  short_name: string;
  tagline?: string;
  address?: string;
  phone?: string;
  telephone?: string;
  mobile?: string;
  email?: string;
  license_no?: string;
  registration_no?: string;
  logo_svg?: string;
  logo_url?: string;
  report_header_text?: string;
  report_footer_text?: string;
  backup_storage_path?: string;
  secondary_backup_path?: string;
  secondary_backup_enabled?: boolean;
  google_drive_folder?: string;
  google_drive_enabled?: boolean;
  google_drive_auth_email?: string;
  retention_daily_days?: number;
  retention_quarterly_count?: number;
  retention_auto_prune?: boolean;
  daily_backup_time?: string;
  daily_backup_auto_prompt?: boolean;
  created_at?: string;
  updated_at?: string;
}

export const getSettings = async (): Promise<LabSetting> => {
  const res = await apiClient.get<LabSetting>('/settings');
  return res.data;
};

export const updateSettings = async (data: Partial<LabSetting>): Promise<LabSetting> => {
  const res = await apiClient.put<LabSetting>('/settings', data);
  return res.data;
};

export const verifyFolderPath = async (folder_path: string): Promise<{ valid: boolean; message: string; absolute_path?: string }> => {
  const res = await apiClient.post('/settings/verify-folder', null, { params: { folder_path } });
  return res.data;
};

export const authenticateGoogleDrive = async (email: string, action: 'connect' | 'disconnect' = 'connect'): Promise<{ success: boolean; message: string; setting: LabSetting }> => {
  const res = await apiClient.post('/settings/google-drive-auth', null, { params: { email, action } });
  return res.data;
};

// ==============================================================================
// REPORTS & ANALYTICS API (PHASE 5)
// ==============================================================================

export interface BillSummaryItem {
  id: number;
  bill_no: number;
  created_at: string;
  patient_id: number;
  patient_name: string;
  age_display: string;
  gender: string;
  phone: string;
  doctor_id?: number | null;
  doctor_name: string;
  sub_total: number;
  syringe_amount: number;
  discount: number;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  payment_mode: string;
  status: string;
  tests_count: number;
  test_names_summary: string;
}

export interface BillSummaryReport {
  start_date?: string | null;
  end_date?: string | null;
  total_bills: number;
  total_gross: number;
  total_discount: number;
  total_syringe: number;
  total_net: number;
  total_paid: number;
  total_due: number;
  cash_total: number;
  upi_total: number;
  card_total: number;
  due_total: number;
  items: BillSummaryItem[];
}

export interface BillDetailConstituentTest {
  test_code: string;
  test_name: string;
  test_class: string;
  department_name: string;
  rate: number;
}

export interface BillDetailItem {
  id: number;
  bill_no: number;
  created_at: string;
  patient_id: number;
  patient_name: string;
  age_display: string;
  gender: string;
  phone: string;
  doctor_name: string;
  payment_mode: string;
  sub_total: number;
  syringe_amount: number;
  discount: number;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  status: string;
  tests: BillDetailConstituentTest[];
}

export interface BillDetailsReport {
  start_date?: string | null;
  end_date?: string | null;
  total_bills: number;
  total_tests_conducted: number;
  total_gross: number;
  total_discount: number;
  total_net: number;
  total_paid: number;
  total_due: number;
  items: BillDetailItem[];
}

export interface TestWiseItem {
  test_id: number;
  test_code: string;
  test_name: string;
  department_id?: number | null;
  department_name: string;
  test_class: string;
  unit_rate: number;
  count: number;
  total_revenue: number;
}

export interface TestWiseReport {
  start_date?: string | null;
  end_date?: string | null;
  total_tests_count: number;
  routine_tests_count: number;
  special_tests_count: number;
  total_test_revenue: number;
  routine_revenue: number;
  special_revenue: number;
  items: TestWiseItem[];
}

export interface DoctorWiseItem {
  doctor_id: number;
  doctor_name: string;
  hospital_clinic: string;
  patient_count: number;
  total_billed_amount: number;
  routine_count: number;
  special_count: number;
}

export interface DoctorWiseReport {
  start_date?: string | null;
  end_date?: string | null;
  total_doctors_count: number;
  total_patients_referred: number;
  total_referred_revenue: number;
  items: DoctorWiseItem[];
}

export interface PatientClinicalObservation {
  parameter_name: string;
  result_value: string;
  unit: string;
  ref_range: string;
  is_abnormal: boolean;
}

export interface PatientVisitHistory {
  bill_id: number;
  bill_no: number;
  bill_date: string;
  doctor_name: string;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  payment_mode: string;
  tests_summary: string;
  has_results: boolean;
  result_status?: string | null;
  technician_name?: string | null;
  abnormal_count: number;
  observations: PatientClinicalObservation[];
}

export interface PatientSummaryPeriodItem {
  patient_id: number;
  patient_name: string;
  age_display: string;
  gender: string;
  phone: string;
  total_visits: number;
  total_tests: number;
  total_billed: number;
  first_visit?: string | null;
  last_visit?: string | null;
}

export interface PatientWiseReport {
  start_date?: string | null;
  end_date?: string | null;
  search?: string | null;
  selected_patient?: {
    id: number;
    name: string;
    age_display: string;
    gender: string;
    phone: string;
    address: string;
    blood_group: string;
  } | null;
  total_visits: number;
  total_spent: number;
  visits: PatientVisitHistory[];
  patients_summary: PatientSummaryPeriodItem[];
}

export interface DashboardLiveStats {
  today_billed: number;
  today_collection: number;
  today_due: number;
  pending_results: number;
  outsourced_tests: number;
  recent_bills: Array<{
    key: string;
    billNo: string;
    time: string;
    date: string;
    patient: string;
    doctor: string;
    tests: string;
    amount: number;
    status: string;
  }>;
}

export const getBillSummaryReport = async (params?: {
  start_date?: string;
  end_date?: string;
  doctor_id?: number;
  payment_mode?: string;
  is_due_only?: boolean;
  limit?: number;
}): Promise<BillSummaryReport> => {
  const res = await apiClient.get<BillSummaryReport>('/reports/bill-summary', { params });
  return res.data;
};

export const getBillDetailsReport = async (params?: {
  start_date?: string;
  end_date?: string;
  doctor_id?: number;
  department_id?: number;
  test_class?: string;
  payment_mode?: string;
  limit?: number;
}): Promise<BillDetailsReport> => {
  const res = await apiClient.get<BillDetailsReport>('/reports/bill-details', { params });
  return res.data;
};

export const getTestWiseReport = async (params?: {
  start_date?: string;
  end_date?: string;
  test_id?: number;
  department_id?: number;
  test_class?: string;
}): Promise<TestWiseReport> => {
  const res = await apiClient.get<TestWiseReport>('/reports/test-wise', { params });
  return res.data;
};

export const getDoctorWiseReport = async (params?: {
  start_date?: string;
  end_date?: string;
  doctor_id?: number;
}): Promise<DoctorWiseReport> => {
  const res = await apiClient.get<DoctorWiseReport>('/reports/doctor-wise', { params });
  return res.data;
};

export const getPatientWiseReport = async (params?: {
  start_date?: string;
  end_date?: string;
  search?: string;
  patient_id?: number;
}): Promise<PatientWiseReport> => {
  const res = await apiClient.get<PatientWiseReport>('/reports/patient-wise', { params });
  return res.data;
};

export const getDashboardLiveStats = async (): Promise<DashboardLiveStats> => {
  const res = await apiClient.get<DashboardLiveStats>('/reports/dashboard-stats');
  return res.data;
};

export const exportReportExcel = async (
  reportType: 'bill-summary' | 'test-wise' | 'doctor-wise',
  params?: Record<string, any>
): Promise<Blob> => {
  const res = await apiClient.get(`/reports/${reportType}/export`, {
    params,
    responseType: 'blob',
  });
  return res.data;
};

// ==============================================================================
// REMINDERS, QC/EQAS ALERTS & TASKS API (PHASE 7)
// ==============================================================================

export interface LabReminder {
  id: number;
  title: string;
  category: string;
  description?: string;
  due_date: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'Pending' | 'In Progress' | 'Completed' | 'Dismissed';
  recurrence: 'None' | 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly';
  assigned_to?: string;
  notify_days_before: number;
  completed_at?: string;
  completed_by?: string;
  notes?: string;
  days_until_due: number;
  is_overdue: boolean;
  is_due_today: boolean;
  is_alert_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface DashboardAlerts {
  overdue_count: number;
  due_today_count: number;
  upcoming_count: number;
  total_active_alerts: number;
  alerts: LabReminder[];
}

export const getReminders = async (params?: {
  category?: string;
  status?: string;
  priority?: string;
  search?: string;
}): Promise<LabReminder[]> => {
  const res = await apiClient.get<LabReminder[]>('/reminders', { params });
  return res.data;
};

export const getDashboardAlerts = async (): Promise<DashboardAlerts> => {
  const res = await apiClient.get<DashboardAlerts>('/reminders/alerts');
  return res.data;
};

export const createReminder = async (data: {
  title: string;
  category?: string;
  description?: string;
  due_date: string;
  priority?: string;
  recurrence?: string;
  assigned_to?: string;
  notify_days_before?: number;
  notes?: string;
}): Promise<LabReminder> => {
  const res = await apiClient.post<LabReminder>('/reminders', data);
  return res.data;
};

export const updateReminder = async (id: number, data: Partial<LabReminder>): Promise<LabReminder> => {
  const res = await apiClient.put<LabReminder>(`/reminders/${id}`, data);
  return res.data;
};

export const updateReminderStatus = async (
  id: number,
  status: string,
  completed_by?: string,
  notes?: string
): Promise<LabReminder> => {
  const res = await apiClient.patch<LabReminder>(`/reminders/${id}/status`, {
    status,
    completed_by,
    notes,
  });
  return res.data;
};

export const deleteReminder = async (id: number): Promise<void> => {
  await apiClient.delete(`/reminders/${id}`);
};

// ==============================================================================
// IN-APP SELF-UPDATER API (PHASE 7)
// ==============================================================================

export interface SystemVersionInfo {
  current_version: string;
  latest_version: string;
  has_update: boolean;
  release_name?: string;
  release_notes?: string;
  published_at?: string;
  download_url?: string;
  html_url?: string;
  checked_at: string;
  status: 'up-to-date' | 'update-available' | 'offline-error';
  message: string;
}

export const checkSystemUpdate = async (): Promise<SystemVersionInfo> => {
  const res = await apiClient.get<SystemVersionInfo>('/system/check-update');
  return res.data;
};

export const applySystemUpdate = async (target_version?: string): Promise<{
  success: boolean;
  message: string;
  restart_required: boolean;
  downloaded_path?: string;
}> => {
  const res = await apiClient.post('/system/apply-update', { target_version });
  return res.data;
};

// ==============================================================================
// PRINT TEMPLATE DESIGNER APIS (PHASE 8)
// ==============================================================================

export interface PrintTemplateElement {
  id: string;
  type: 'text' | 'dynamic_token' | 'table' | 'logo' | 'line' | 'box';
  field_key?: string;
  static_text?: string;
  label?: string;
  x_mm: number;
  y_mm: number;
  width_mm: number;
  height_mm: number;
  style?: {
    fontSize?: number;
    fontWeight?: 'normal' | 'bold' | string;
    fontStyle?: 'normal' | 'italic' | string;
    textDecoration?: 'none' | 'underline' | string;
    textAlign?: 'left' | 'center' | 'right' | string;
    color?: string;
    backgroundColor?: string;
    background?: string;
    border?: string;
    borderTop?: string;
    borderBottom?: string;
    borderLeft?: string;
    borderRight?: string;
    borderColor?: string;
    borderWidth?: number | string;
    borderRadius?: number;
    padding?: number | string;
    rowHeight?: number;
  };
  visibility?: boolean;
}

export interface PrintTableColumn {
  key: string;
  title: string;
  width_pct: number;
  align?: 'left' | 'center' | 'right';
}

export interface PrintTableConfig {
  columns?: PrintTableColumn[];
  font_size_pt?: number;
  row_height_mm?: number;
  border_style?: 'grid' | 'horizontal_lines' | 'none';
  header_background?: string;
  show_header?: boolean;
}

export interface PrintTemplate {
  id: number;
  template_type: 'bill' | 'result';
  name: string;
  description?: string;
  is_default: boolean;
  paper_size: 'A4' | 'A5' | 'Letter' | 'Custom';
  width_mm: number;
  height_mm: number;
  orientation: 'portrait' | 'landscape';
  margin_top_mm: number;
  margin_bottom_mm: number;
  margin_left_mm: number;
  margin_right_mm: number;
  is_preprinted: boolean;
  preprinted_header_height_mm: number;
  preprinted_footer_height_mm: number;
  max_rows_per_page: number;
  elements: PrintTemplateElement[];
  table_config: PrintTableConfig;
  created_at?: string;
  updated_at?: string;
}

export const getPrintTemplates = async (templateType?: 'bill' | 'result'): Promise<PrintTemplate[]> => {
  const params = templateType ? { template_type: templateType } : undefined;
  const res = await apiClient.get<PrintTemplate[]>('/print-templates', { params });
  return res.data;
};

export const getActivePrintTemplate = async (templateType: 'bill' | 'result'): Promise<PrintTemplate> => {
  const res = await apiClient.get<PrintTemplate>(`/print-templates/active/${templateType}`);
  return res.data;
};

export const getPrintTemplateById = async (id: number): Promise<PrintTemplate> => {
  const res = await apiClient.get<PrintTemplate>(`/print-templates/${id}`);
  return res.data;
};

export const createPrintTemplate = async (data: Partial<PrintTemplate>): Promise<PrintTemplate> => {
  const res = await apiClient.post<PrintTemplate>('/print-templates', data);
  return res.data;
};

export const updatePrintTemplate = async (id: number, data: Partial<PrintTemplate>): Promise<PrintTemplate> => {
  const res = await apiClient.put<PrintTemplate>(`/print-templates/${id}`, data);
  return res.data;
};

export const setDefaultPrintTemplate = async (id: number): Promise<PrintTemplate> => {
  const res = await apiClient.patch<PrintTemplate>(`/print-templates/${id}/set-default`);
  return res.data;
};

export const resetFactoryPrintTemplates = async (): Promise<PrintTemplate[]> => {
  const res = await apiClient.post<PrintTemplate[]>('/print-templates/reset-defaults');
  return res.data;
};

export const deletePrintTemplate = async (id: number): Promise<void> => {
  await apiClient.delete(`/print-templates/${id}`);
};

// ==========================================
// Roles & Profiles (Gmail-Style Account Switching)
// ==========================================

export interface RoleProfile {
  id: number;
  name: string;
  code: string;
  description?: string;
  requires_password: boolean;
  can_view_financials: boolean;
  can_modify_settings: boolean;
  can_manage_backups: boolean;
  can_delete_bills: boolean;
  is_system: boolean;
  avatar_color: string;
  avatar_initials: string;
  created_at?: string;
  updated_at?: string;
}

export interface RoleSwitchResponse {
  success: boolean;
  role: RoleProfile;
  token?: string | null;
  is_admin: boolean;
  message: string;
}

export const getRoles = async (): Promise<RoleProfile[]> => {
  const res = await apiClient.get<RoleProfile[]>('/roles');
  return res.data;
};

export const switchProfile = async (roleId: number, passcode?: string): Promise<RoleSwitchResponse> => {
  const res = await apiClient.post<RoleSwitchResponse>('/roles/switch', {
    role_id: roleId,
    passcode: passcode || '',
  });
  if (res.data?.token) {
    sessionStorage.setItem('betterlab_admin_token', res.data.token);
  } else if (!res.data.is_admin) {
    sessionStorage.removeItem('betterlab_admin_token');
  }
  return res.data;
};

export const createRole = async (data: Partial<RoleProfile> & { password?: string }): Promise<RoleProfile> => {
  const res = await apiClient.post<RoleProfile>('/roles', data);
  return res.data;
};

export const updateRole = async (id: number, data: Partial<RoleProfile> & { password?: string }): Promise<RoleProfile> => {
  const res = await apiClient.put<RoleProfile>(`/roles/${id}`, data);
  return res.data;
};

export const deleteRole = async (id: number): Promise<{ status: string; message: string }> => {
  const res = await apiClient.delete<{ status: string; message: string }>(`/roles/${id}`);
  return res.data;
};


