import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 5000,
});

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
