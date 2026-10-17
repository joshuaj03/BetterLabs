import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Card,
  Row,
  Col,
  Input,
  Select,
  Button,
  Table,
  Typography,
  Space,
  Tag,
  Divider,
  message,
  Tooltip,
  Modal,
  Badge,
  Alert,
  Spin,
  Tabs,
  Checkbox,
  Radio,
  AutoComplete,
  Progress,
  DatePicker,
} from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import {
  ExperimentOutlined,
  SaveOutlined,
  PrinterOutlined,
  UnlockOutlined,
  LockOutlined,
  DeleteOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  SearchOutlined,
  EditOutlined,
  CheckOutlined,
  EyeOutlined,
  OrderedListOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  TeamOutlined,
  CloseCircleOutlined,
  MedicineBoxOutlined,
  PlusOutlined,
  ThunderboltOutlined,
  ClearOutlined,
  CheckSquareOutlined,
  BorderOutlined,
  ClockCircleFilled,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import type { Bill, LabResult, Employee, LabCultureSensitivityItem } from '../api/client';
import {
  getBills,
  getResults,
  getPendingResultBills,
  getResultForBill,
  saveResult,
  printResult,
  deleteResult,
  getEmployees,
} from '../api/client';

const { Title, Text } = Typography;
const { TextArea } = Input;

interface ResultsViewProps {
  isAdmin: boolean;
  initialBillId?: number | null;
  onNavigateToBilling?: () => void;
}

interface EditableObservation {
  parameter_id: number;
  parameter_name: string;
  test_name: string;
  department_id?: number;
  department_name?: string;
  unit: string;
  ref_range: string;
  result_value: string;
  is_abnormal: boolean;
  is_locked?: boolean;
  remarks: string;
}

// Department Color Palette mapping for rich UI distinction
const getDepartmentColor = (dept?: string): string => {
  if (!dept) return '#64748b';
  const d = dept.toLowerCase();
  if (d.includes('bio')) return '#0284c7'; // Sky Blue
  if (d.includes('hem')) return '#7c3aed'; // Purple
  if (d.includes('hormone') || d.includes('endo') || d.includes('thyroid')) return '#059669'; // Emerald
  if (d.includes('path') || d.includes('urine')) return '#d97706'; // Amber
  if (d.includes('micro') || d.includes('ser')) return '#db2777'; // Pink/Rose
  return '#475569';
};

// Legacy LabBiz V3.6 default antibiotic sensitivity panel with CLSI breakpoints
export const DEFAULT_ANTIBIOTICS: Omit<LabCultureSensitivityItem, 'id'>[] = [
  { order_idx: 1, antibiotic_name: 'AMIKACIN', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '17', diameter_ms: '15-16', diameter_r: '14' },
  { order_idx: 2, antibiotic_name: 'AMPICILLIN/SULBACTAM', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '18', diameter_ms: '14-15', diameter_r: '13' },
  { order_idx: 3, antibiotic_name: 'CEFIXIME', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '17', diameter_ms: '13-16', diameter_r: '12' },
  { order_idx: 4, antibiotic_name: 'CEFOTAXIME', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '18', diameter_ms: '17-12', diameter_r: '11' },
  { order_idx: 5, antibiotic_name: 'CEFTIZOXIME', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '20', diameter_ms: '-', diameter_r: '19' },
  { order_idx: 6, antibiotic_name: 'CEFTRIAXONE', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '19', diameter_ms: '14-18', diameter_r: '13' },
  { order_idx: 7, antibiotic_name: 'CEPHALEXIN', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '18', diameter_ms: '15-17', diameter_r: '14' },
  { order_idx: 8, antibiotic_name: 'CHLORAMPHENICOL', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '18', diameter_ms: '13-17', diameter_r: '12' },
  { order_idx: 9, antibiotic_name: 'CIPROFLOXACIN', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '21', diameter_ms: '16-20', diameter_r: '15' },
  { order_idx: 10, antibiotic_name: 'CO-TRIMOXAZOLE', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '16', diameter_ms: '11-15', diameter_r: '10' },
  { order_idx: 11, antibiotic_name: 'GATIFLOXACIN', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '15', diameter_ms: '-', diameter_r: '14' },
  { order_idx: 12, antibiotic_name: 'GENTAMICIN', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '15', diameter_ms: '13-14', diameter_r: '12' },
  { order_idx: 13, antibiotic_name: 'MEROPENEM', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '16', diameter_ms: '14-15', diameter_r: '13' },
  { order_idx: 14, antibiotic_name: 'NITROFURANTOIN', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '17', diameter_ms: '15-16', diameter_r: '14' },
  { order_idx: 15, antibiotic_name: 'NORFLOXACIN', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '17', diameter_ms: '13-16', diameter_r: '12' },
  { order_idx: 16, antibiotic_name: 'PIPERACILLIN/TAZOBACTAM', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '21', diameter_ms: '18-20', diameter_r: '17' },
  { order_idx: 17, antibiotic_name: 'LEVOFLOXACIN', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '17', diameter_ms: '14-16', diameter_r: '13' },
  { order_idx: 18, antibiotic_name: 'LINEZOLID', sensitivity_pattern_1: '', zone_of_inhibition_1: '', diameter_s: '21', diameter_ms: '-', diameter_r: '20' },
];

export const COMMON_ANTIBIOTIC_OPTIONS = [
  'AMIKACIN',
  'AMPICILLIN/SULBACTAM',
  'CEFIXIME',
  'CEFOTAXIME',
  'CEFTIZOXIME',
  'CEFTRIAXONE',
  'CEPHALEXIN',
  'CHLORAMPHENICOL',
  'CIPROFLOXACIN',
  'CO-TRIMOXAZOLE',
  'GATIFLOXACIN',
  'GENTAMICIN',
  'MEROPENEM',
  'NITROFURANTOIN',
  'NORFLOXACIN',
  'PIPERACILLIN/TAZOBACTAM',
  'LEVOFLOXACIN',
  'LINEZOLID',
  'AMOXICILLIN/CLAVULANIC ACID',
  'AZITHROMYCIN',
  'CEFEPIME',
  'CEFUROXIME',
  'CLINDAMYCIN',
  'COLISTIN',
  'DOXYCYCLINE',
  'ERTAPENEM',
  'ERYTHROMYCIN',
  'IMIPENEM',
  'NETILMICIN',
  'OFLOXACIN',
  'POLYMYXIN B',
  'TEICOPLANIN',
  'TOBRAMYCIN',
  'VANCOMYCIN',
];

export const ResultsView: React.FC<ResultsViewProps> = ({
  isAdmin,
  initialBillId,
  onNavigateToBilling,
}) => {
  // Navigation Tab State
  const [activeTab, setActiveTab] = useState<'entry' | 'registry'>('entry');

  // Sub-Tab Switcher in Result Entry (General vs Medicines)
  const [entrySubTab, setEntrySubTab] = useState<'general' | 'medicines'>('general');

  // Culture & Sensitivity (Medicines Tab) State
  const [cultureSpecimen, setCultureSpecimen] = useState<string>('');
  const [cultureGrowth, setCultureGrowth] = useState<string>('');
  const [cultureColonyCount, setCultureColonyCount] = useState<string>('');
  const [cultureOrganism1, setCultureOrganism1] = useState<string>('');
  const [cultureOrganism2, setCultureOrganism2] = useState<string>('');
  const [cultureOrganism3, setCultureOrganism3] = useState<string>('');
  const [sensitivities, setSensitivities] = useState<LabCultureSensitivityItem[]>([]);

  // Print Medicines Modal State
  const [printMedicineModalVisible, setPrintMedicineModalVisible] = useState(false);
  const printMedicineAreaRef = useRef<HTMLDivElement>(null);

  // ==========================================
  // Bill Selection & Pending Queue State
  // ==========================================
  const [bills, setBills] = useState<Bill[]>([]);
  const [pendingOnly, setPendingOnly] = useState(true);
  const [selectedBillId, setSelectedBillId] = useState<number | undefined>(
    initialBillId || undefined
  );
  const [billSearch, setBillSearch] = useState('');
  const [loadingBills, setLoadingBills] = useState(false);
  const [pendingQueueCount, setPendingQueueCount] = useState<number>(0);

  // ==========================================
  // Result Entry State
  // ==========================================
  const [currentResult, setCurrentResult] = useState<LabResult | null>(null);
  const [observations, setObservations] = useState<EditableObservation[]>([]);
  const [notes, setNotes] = useState('');
  const [technicianName, setTechnicianName] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [selectedTestName, setSelectedTestName] = useState<string>('All');
  const [showTestSidebar, setShowTestSidebar] = useState<boolean>(true);
  const [testFilterQuery, setTestFilterQuery] = useState<string>('');
  const [loadingResult, setLoadingResult] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Staff / Employee Directory for Technician Dropdown
  const [staffList, setStaffList] = useState<Employee[]>([]);

  // Locking & Amendment Override State
  const [isUnlockedForAmendment, setIsUnlockedForAmendment] = useState(false);
  const [amendModalVisible, setAmendModalVisible] = useState(false);

  // ==========================================
  // Result Registry State
  // ==========================================
  const [registryResults, setRegistryResults] = useState<LabResult[]>([]);
  const [registryLoading, setRegistryLoading] = useState(false);
  const [registrySearch, setRegistrySearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [registryStatus, setRegistryStatus] = useState<string | undefined>(undefined);
  const [registryDateRange, setRegistryDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [queueDateRange, setQueueDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [registryPage, setRegistryPage] = useState(1);
  const [registryPageSize, setRegistryPageSize] = useState(12);
  const [registryTotal, setRegistryTotal] = useState(0);

  // Broad page size options with dynamic inclusion of total when <= 5000
  const registryPageSizeOptions = useMemo(() => {
    const defaults = [12, 25, 50, 100, 250, 500, 1000, 2000, 5000];
    if (registryTotal > 12 && registryTotal <= 5000 && !defaults.includes(registryTotal)) {
      return Array.from(new Set([...defaults, registryTotal])).sort((a, b) => a - b).map(String);
    }
    return defaults.map(String);
  }, [registryTotal]);

  // Debounce search input by 300ms
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(registrySearch);
      setRegistryPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [registrySearch]);

  // ==========================================
  // Print & Preview Modal State
  // ==========================================
  const [printModalVisible, setPrintModalVisible] = useState(false);
  const [printDepartment, setPrintDepartment] = useState<string>('All');
  const printAreaRef = useRef<HTMLDivElement>(null);

  // Delete Result Modal
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [resultToDeleteId, setResultToDeleteId] = useState<number | null>(null);

  // Format Date and Time helper
  const formatDateTime = (dateStr?: string | Date | null) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '-';
    return (
      d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }) +
      ' ' +
      d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
    );
  };

  // Load Staff Directory
  const loadStaff = async () => {
    try {
      const res = await getEmployees({ active_only: true });
      setStaffList(res);
    } catch {
      // Graceful fallback to default technicians
      setStaffList([
        { id: 1, name: 'Sunitha', designation: 'Lab Technician', is_active: true },
        { id: 2, name: 'Anju', designation: 'Lab Technician', is_active: true },
      ]);
    }
  };

  useEffect(() => {
    loadStaff();
  }, []);

  const loadingBillRef = useRef<number | null>(null);

  // ==========================================
  // Load Bills for Result Entry Dropdown & Accurate Pending Count
  // ==========================================
  const loadBillsList = async () => {
    try {
      setLoadingBills(true);
      const fromDate = queueDateRange?.[0] ? queueDateRange[0].format('YYYY-MM-DD') : undefined;
      const toDate = queueDateRange?.[1] ? queueDateRange[1].format('YYYY-MM-DD') : undefined;
      if (pendingOnly) {
        // Fetch only bills with unentered or pending/draft results
        const res = await getPendingResultBills({ from_date: fromDate, to_date: toDate, limit: 100 });
        const billList = Array.isArray(res) ? res : (res.items || []);
        const totalCount = Array.isArray(res) ? res.length : (res.total ?? billList.length);
        setBills(billList);
        setPendingQueueCount(totalCount);
        // Only select default if no bill is currently chosen
        if (!selectedBillId && billList.length > 0) {
          setSelectedBillId(billList[0].id);
        }
      } else {
        // Fetch all non-cancelled bills
        const res = await getBills({ from_date: fromDate, to_date: toDate, include_cancelled: false, limit: 100 });
        const billList = Array.isArray(res) ? res : (res.items || []);
        setBills(billList);
        if (!selectedBillId && billList.length > 0) {
          setSelectedBillId(billList[0].id);
        }
        // Keep pending & incomplete badge strictly accurate
        try {
          const pendingRes = await getPendingResultBills({ limit: 1 });
          const count = Array.isArray(pendingRes) ? pendingRes.length : (pendingRes.total ?? 0);
          setPendingQueueCount(count);
        } catch {
          // silent
        }
      }
    } catch (err: any) {
      console.error('Failed to load laboratory bills:', err);
    } finally {
      setLoadingBills(false);
    }
  };

  useEffect(() => {
    loadBillsList();
  }, [pendingOnly, queueDateRange]);

  // Update selected bill if initialBillId prop changes
  useEffect(() => {
    if (initialBillId) {
      setSelectedBillId(initialBillId);
      setActiveTab('entry');
    }
  }, [initialBillId]);

  // ==========================================
  // Load Result for Selected Bill
  // ==========================================
  const loadResultForBill = async (billId: number) => {
    if (!billId) return;
    // Prevent duplicate concurrent loads for the same bill
    if (loadingBillRef.current === billId) {
      return;
    }
    loadingBillRef.current = billId;
    try {
      setLoadingResult(true);
      setIsUnlockedForAmendment(false);
      const res = await getResultForBill(billId);
      setCurrentResult(res);
      setNotes(res.notes || '');
      setTechnicianName(res.technician_name || '');
      setSelectedDept('All');
      setSelectedTestName('All');
      setTestFilterQuery('');

      setCultureSpecimen(res.culture_specimen || '');
      setCultureGrowth(res.culture_growth || '');
      setCultureColonyCount(res.culture_colony_count || '');
      setCultureOrganism1(res.culture_organism_1 || '');
      setCultureOrganism2(res.culture_organism_2 || '');
      setCultureOrganism3(res.culture_organism_3 || '');
      setSensitivities(res.sensitivities || []);

      const editableItems: EditableObservation[] = (res.items || []).map((it) => ({
        parameter_id: it.parameter_id,
        parameter_name: it.parameter_name,
        test_name: it.test_name || '',
        department_id: it.department_id,
        department_name: it.department_name || 'General',
        unit: it.unit || '',
        ref_range: it.ref_range || '',
        result_value: it.result_value || '',
        is_abnormal: it.is_abnormal || false,
        is_locked: it.is_locked || false,
        remarks: it.remarks || '',
      }));
      setObservations(editableItems);
    } catch (err: any) {
      console.error('Failed to load result template:', err);
      const detail = err.response?.data?.detail || err.message;
      if (detail && detail !== 'canceled') {
        message.error('Failed to load result template: ' + detail);
      }
      setCurrentResult(null);
      setObservations([]);
      setSelectedDept('All');
      setSelectedTestName('All');
      setTestFilterQuery('');
      setCultureSpecimen('');
      setCultureGrowth('');
      setCultureColonyCount('');
      setCultureOrganism1('');
      setCultureOrganism2('');
      setCultureOrganism3('');
      setSensitivities([]);
    } finally {
      loadingBillRef.current = null;
      setLoadingResult(false);
    }
  };

  useEffect(() => {
    if (selectedBillId) {
      if (currentResult?.bill_id !== selectedBillId) {
        loadResultForBill(selectedBillId);
      }
    } else {
      setCurrentResult(null);
      setObservations([]);
      setSelectedDept('All');
      setSelectedTestName('All');
      setTestFilterQuery('');
      setCultureSpecimen('');
      setCultureGrowth('');
      setCultureColonyCount('');
      setCultureOrganism1('');
      setCultureOrganism2('');
      setCultureOrganism3('');
      setSensitivities([]);
    }
  }, [selectedBillId]);

  // ==========================================
  // Load Results Registry
  // ==========================================
  const loadResultsRegistry = async (page = registryPage, pageSize = registryPageSize) => {
    try {
      setRegistryLoading(true);
      const fromDate = registryDateRange?.[0] ? registryDateRange[0].format('YYYY-MM-DD') : undefined;
      const toDate = registryDateRange?.[1] ? registryDateRange[1].format('YYYY-MM-DD') : undefined;
      const res = await getResults({
        search: debouncedSearch.trim() || undefined,
        status: registryStatus || undefined,
        from_date: fromDate,
        to_date: toDate,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      });
      setRegistryResults(res.items);
      setRegistryTotal(res.total);
    } catch (err: any) {
      message.error('Failed to load result registry: ' + (err.message || 'Error'));
    } finally {
      setRegistryLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'registry') {
      loadResultsRegistry(registryPage, registryPageSize);
    }
  }, [activeTab, debouncedSearch, registryStatus, registryDateRange, registryPage, registryPageSize]);


  // Auto-detect if this bill contains Culture / Sensitivity tests
  const hasCultureTest = useMemo(() => {
    return observations.some((o) => {
      const text = `${o.test_name} ${o.parameter_name} ${o.department_name || ''}`.toLowerCase();
      return (
        text.includes('culture') ||
        text.includes('sensitivity') ||
        text.includes('c/s') ||
        text.includes('microbiology') ||
        text.includes('pus') ||
        text.includes('sputum') ||
        text.includes('urine c/s') ||
        text.includes('wound') ||
        text.includes('swab') ||
        text.includes('antibiotic')
      );
    });
  }, [observations]);

  // ==========================================
  // Observation Item Edits (Instance-Level)
  // ==========================================
  const handleValueChange = (paramId: number, val: string) => {
    setObservations((prev) =>
      prev.map((item) =>
        item.parameter_id === paramId ? { ...item, result_value: val } : item
      )
    );
  };

  const handleAbnormalToggle = (paramId: number) => {
    setObservations((prev) =>
      prev.map((item) =>
        item.parameter_id === paramId ? { ...item, is_abnormal: !item.is_abnormal } : item
      )
    );
  };

  // Editable Unit for this instance
  const handleUnitChange = (paramId: number, val: string) => {
    setObservations((prev) =>
      prev.map((item) => (item.parameter_id === paramId ? { ...item, unit: val } : item))
    );
  };

  // Editable Reference Range for this instance
  const handleRefRangeChange = (paramId: number, val: string) => {
    setObservations((prev) =>
      prev.map((item) =>
        item.parameter_id === paramId ? { ...item, ref_range: val } : item
      )
    );
  };

  const handleRemarksChange = (paramId: number, val: string) => {
    setObservations((prev) =>
      prev.map((item) =>
        item.parameter_id === paramId ? { ...item, remarks: val } : item
      )
    );
  };

  // Available unique departments for the current bill
  const departments = Array.from(
    new Set(observations.map((o) => o.department_name || 'General'))
  ).filter(Boolean);

  // Filtered observations based on chosen department and test
  const displayedObservations = useMemo(() => {
    return observations.filter((o) => {
      const matchDept = selectedDept === 'All' || (o.department_name || 'General') === selectedDept;
      const matchTest = selectedTestName === 'All' || (o.test_name || o.parameter_name) === selectedTestName;
      return matchDept && matchTest;
    });
  }, [observations, selectedDept, selectedTestName]);

  // Is editing currently locked for the active selection?
  const isCurrentDeptLocked =
    !isUnlockedForAmendment &&
    (currentResult?.is_locked ||
      (selectedDept !== 'All' || selectedTestName !== 'All'
        ? displayedObservations.length > 0 && displayedObservations.every((o) => o.is_locked)
        : observations.length > 0 && observations.every((o) => o.is_locked)));

  // Navigation Data: Group tests by department with real-time entry and progress metrics
  interface SidebarTestItem {
    test_name: string;
    department_name: string;
    total_params: number;
    entered_params: number;
    is_locked: boolean;
    is_completed: boolean;
    is_partial: boolean;
  }

  interface SidebarDeptGroup {
    department_name: string;
    color: string;
    total_tests: number;
    completed_tests: number;
    total_params: number;
    entered_params: number;
    is_locked: boolean;
    tests: SidebarTestItem[];
  }

  const testNavigationData = useMemo(() => {
    const deptMap = new Map<string, Map<string, EditableObservation[]>>();

    observations.forEach((obs) => {
      const dept = obs.department_name || 'General';
      const test = obs.test_name || obs.parameter_name || 'General Test';

      if (!deptMap.has(dept)) {
        deptMap.set(dept, new Map());
      }
      const testMap = deptMap.get(dept)!;
      if (!testMap.has(test)) {
        testMap.set(test, []);
      }
      testMap.get(test)!.push(obs);
    });

    let overallTotalParams = 0;
    let overallEnteredParams = 0;
    let overallTotalTests = 0;
    let overallCompletedTests = 0;

    const deptGroups: SidebarDeptGroup[] = [];

    deptMap.forEach((testMap, deptName) => {
      const tests: SidebarTestItem[] = [];
      let deptTotalParams = 0;
      let deptEnteredParams = 0;
      let deptCompletedTests = 0;

      testMap.forEach((params, testName) => {
        const total_params = params.length;
        const entered_params = params.filter((p) => (p.result_value || '').trim() !== '').length;
        const is_locked = total_params > 0 && params.every((p) => p.is_locked);
        const is_completed = is_locked || (total_params > 0 && entered_params === total_params);
        const is_partial = !is_completed && entered_params > 0;

        if (is_completed) deptCompletedTests++;

        deptTotalParams += total_params;
        deptEnteredParams += entered_params;

        tests.push({
          test_name: testName,
          department_name: deptName,
          total_params,
          entered_params,
          is_locked,
          is_completed,
          is_partial,
        });
      });

      overallTotalParams += deptTotalParams;
      overallEnteredParams += deptEnteredParams;
      overallTotalTests += tests.length;
      overallCompletedTests += deptCompletedTests;

      const isDeptLocked = deptTotalParams > 0 && tests.every((t) => t.is_locked);

      deptGroups.push({
        department_name: deptName,
        color: getDepartmentColor(deptName),
        total_tests: tests.length,
        completed_tests: deptCompletedTests,
        total_params: deptTotalParams,
        entered_params: deptEnteredParams,
        is_locked: isDeptLocked,
        tests,
      });
    });

    const overallPercentage =
      overallTotalParams > 0
        ? Math.round((overallEnteredParams / overallTotalParams) * 100)
        : 0;

    return {
      deptGroups,
      overallTotalParams,
      overallEnteredParams,
      overallTotalTests,
      overallCompletedTests,
      overallPercentage,
    };
  }, [observations]);

  // ==========================================
  // Culture & Sensitivity (Medicines) Handlers
  // ==========================================
  const handleLoadStandardAntibiotics = () => {
    if (sensitivities.length > 0) {
      Modal.confirm({
        title: 'Load Standard Antibiotics Panel?',
        content:
          'This will replace your current antibiotic rows with the standard TDC CLSI panel (18 antibiotics). Do you want to proceed?',
        okText: 'Yes, Load Panel',
        onOk: () => {
          setSensitivities(
            DEFAULT_ANTIBIOTICS.map((item, idx) => ({
              ...item,
              order_idx: idx + 1,
            }))
          );
          message.success('Standard antibiotic sensitivity panel loaded.');
        },
      });
    } else {
      setSensitivities(
        DEFAULT_ANTIBIOTICS.map((item, idx) => ({
          ...item,
          order_idx: idx + 1,
        }))
      );
      message.success('Standard antibiotic sensitivity panel loaded.');
    }
  };

  const handleAddAntibiotic = () => {
    setSensitivities((prev) => [
      ...prev,
      {
        order_idx: prev.length + 1,
        antibiotic_name: '',
        sensitivity_pattern_1: '',
        sensitivity_pattern_2: '',
        sensitivity_pattern_3: '',
        zone_of_inhibition_1: '',
        zone_of_inhibition_2: '',
        zone_of_inhibition_3: '',
        diameter_s: '',
        diameter_ms: '',
        diameter_r: '',
      },
    ]);
  };

  const handleRemoveAntibiotic = (index: number) => {
    setSensitivities((prev) =>
      prev
        .filter((_, i) => i !== index)
        .map((item, idx) => ({ ...item, order_idx: idx + 1 }))
    );
  };

  const handleClearAntibiotics = () => {
    if (sensitivities.length === 0) return;
    Modal.confirm({
      title: 'Clear Antibiotics List?',
      content: 'Are you sure you want to clear all antibiotic sensitivity entries?',
      okText: 'Yes, Clear',
      okButtonProps: { danger: true },
      onOk: () => {
        setSensitivities([]);
        message.info('Antibiotics list cleared.');
      },
    });
  };

  const handleSensitivityCellChange = (
    index: number,
    field: keyof LabCultureSensitivityItem,
    value: string
  ) => {
    setSensitivities((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handlePatternQuickSelect = (
    index: number,
    patternField: 'sensitivity_pattern_1' | 'sensitivity_pattern_2' | 'sensitivity_pattern_3',
    code: 'S' | 'MS' | 'R'
  ) => {
    setSensitivities((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const current = (item[patternField] || '').toUpperCase();
        const nextVal = current === code ? '' : code;
        return { ...item, [patternField]: nextVal };
      })
    );
  };

  const handleSaveMedicines = async () => {
    if (!selectedBillId) return;
    try {
      setIsSaving(true);
      const payload = {
        items: observations.map((o) => ({
          parameter_id: o.parameter_id,
          result_value: o.result_value,
          unit: o.unit,
          ref_range: o.ref_range,
          is_abnormal: o.is_abnormal,
          remarks: o.remarks,
        })),
        technician_name: technicianName.trim(),
        notes: notes,
        status: currentResult?.status || 'Draft',
        user_name: isAdmin ? 'Admin' : 'Staff',
        force_override: isUnlockedForAmendment,
        culture_specimen: cultureSpecimen,
        culture_growth: cultureGrowth,
        culture_colony_count: cultureColonyCount,
        culture_organism_1: cultureOrganism1,
        culture_organism_2: cultureOrganism2,
        culture_organism_3: cultureOrganism3,
        sensitivities: sensitivities,
      };
      const updated = await saveResult(selectedBillId, payload);
      setCurrentResult(updated);
      message.success('Culture & Antibiotic Sensitivity (Medicines) saved successfully!');
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to save Medicines data');
    } finally {
      setIsSaving(false);
    }
  };

  // ==========================================
  // Save Observations (Draft vs Completed)
  // ==========================================
  const handleSaveResult = async (status: 'Draft' | 'Completed') => {
    if (!selectedBillId) return;

    try {
      setIsSaving(true);
      const payload = {
        items: observations.map((o) => ({
          parameter_id: o.parameter_id,
          result_value: o.result_value,
          unit: o.unit,
          ref_range: o.ref_range,
          is_abnormal: o.is_abnormal,
          remarks: o.remarks,
        })),
        technician_name: technicianName.trim(),
        notes: notes,
        status: status,
        user_name: isAdmin ? 'Admin' : 'Staff',
        force_override: isUnlockedForAmendment,
        culture_specimen: cultureSpecimen,
        culture_growth: cultureGrowth,
        culture_colony_count: cultureColonyCount,
        culture_organism_1: cultureOrganism1,
        culture_organism_2: cultureOrganism2,
        culture_organism_3: cultureOrganism3,
        sensitivities: sensitivities,
      };

      const updated = await saveResult(selectedBillId, payload);
      setCurrentResult(updated);
      setIsUnlockedForAmendment(false);

      if (updated.items) {
        const lockedMap = new Map(updated.items.map((it) => [it.parameter_id, it.is_locked]));
        setObservations((prev) =>
          prev.map((o) => ({
            ...o,
            is_locked: lockedMap.get(o.parameter_id) ?? o.is_locked,
          }))
        );
      }

      if (status === 'Completed') {
        if (updated.status === 'Completed' || updated.status === 'Printed') {
          message.success(
            `All results completed successfully! Bill #${updated.bill_no} moved to Registry.`
          );
        } else {
          message.success(
            `Results saved! Remaining departments on Bill #${updated.bill_no} are still in pending queue.`
          );
        }
        await loadBillsList();
      } else {
        message.success(`Draft results saved without locking. Bill remains in queue.`);
        await loadBillsList();
      }
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to save diagnostic results');
    } finally {
      setIsSaving(false);
    }
  };

  // ==========================================
  // Preview Report (Without saving / locking)
  // ==========================================
  const handlePreviewReport = () => {
    setPrintDepartment(selectedDept);
    setPrintModalVisible(true);
  };

  // ==========================================
  // Trigger Print / Lock
  // Even if locked, printing is ALWAYS permitted!
  // ==========================================
  const handlePrintReport = async (deptToPrint?: string) => {
    if (!currentResult || !selectedBillId) return;

    const dept = deptToPrint || selectedDept;
    setPrintDepartment(dept);

    // Check if this department or all is already locked
    const deptItems =
      dept === 'All'
        ? observations
        : observations.filter((o) => (o.department_name || 'General') === dept);
    const isAlreadyLocked =
      (deptItems.length > 0 && deptItems.every((o) => o.is_locked)) || currentResult.is_locked;

    // If already locked, do NOT attempt re-saving; simply open print preview directly!
    if (isAlreadyLocked && !isUnlockedForAmendment) {
      setPrintModalVisible(true);
      message.info(`Opening official report print preview for locked ${dept === 'All' ? 'report' : dept}.`);
      return;
    }

    // Auto-save any entered values first and lock upon print for the chosen department
    try {
      setIsSaving(true);
      await saveResult(selectedBillId, {
        items: observations.map((o) => ({
          parameter_id: o.parameter_id,
          result_value: o.result_value,
          unit: o.unit,
          ref_range: o.ref_range,
          is_abnormal: o.is_abnormal,
          remarks: o.remarks,
        })),
        technician_name: technicianName.trim(),
        notes: notes,
        status: 'Completed',
        user_name: isAdmin ? 'Admin' : 'Staff',
        force_override: isUnlockedForAmendment,
        culture_specimen: cultureSpecimen,
        culture_growth: cultureGrowth,
        culture_colony_count: cultureColonyCount,
        culture_organism_1: cultureOrganism1,
        culture_organism_2: cultureOrganism2,
        culture_organism_3: cultureOrganism3,
        sensitivities: sensitivities,
      });

      // Mark as printed & locked for this specific department in backend
      const printed = await printResult(
        currentResult.id,
        isAdmin ? 'Admin' : 'Staff',
        dept
      );
      setCurrentResult(printed);
      setIsUnlockedForAmendment(false);

      if (printed.items) {
        const lockedMap = new Map(printed.items.map((it) => [it.parameter_id, it.is_locked]));
        setObservations((prev) =>
          prev.map((o) => ({
            ...o,
            is_locked: lockedMap.get(o.parameter_id) ?? o.is_locked,
          }))
        );
      }

      // Open print preview modal
      setPrintModalVisible(true);
      if (printed.is_locked) {
        message.success(
          `All departments printed! Bill #${printed.bill_no} is fully completed and locked.`
        );
      } else {
        message.success(
          `Report for ${
            dept === 'All' ? 'all departments' : dept
          } printed and locked. Remaining departments are open for entry.`
        );
      }

      // Refresh pending queue
      await loadBillsList();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Error finalizing print report');
    } finally {
      setIsSaving(false);
    }
  };

  // Confirm Unlock for Amendment
  const handleConfirmAmendment = () => {
    setIsUnlockedForAmendment(true);
    setAmendModalVisible(false);
    message.warning(
      'Report unlocked for amendment. All modifications will be logged in the Activity Monitor.'
    );
  };

  // Delete Result Report
  const handleConfirmDelete = async () => {
    const idToDelete = resultToDeleteId || currentResult?.id;
    if (!idToDelete) return;
    try {
      await deleteResult(idToDelete, isAdmin ? 'Admin' : 'Staff');
      message.success('Result report deleted. Bill unlocked for editing.');
      setDeleteModalVisible(false);
      setResultToDeleteId(null);
      if (activeTab === 'registry') {
        loadResultsRegistry();
      }
      if (selectedBillId) {
        loadResultForBill(selectedBillId);
      }
      loadBillsList();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to delete report');
    }
  };

  // Browser Print trigger
  const triggerBrowserPrint = () => {
    window.print();
  };

  // Open result from registry in entry tab
  const handleOpenResultFromRegistry = async (billId: number) => {
    setPendingOnly(false); // Uncheck "Pending Only" so completed / locked results can be viewed & selected in queue
    setSelectedBillId(billId);
    setActiveTab('entry');
    await loadResultForBill(billId);
  };

  // Print directly from registry
  const handlePrintFromRegistry = async (record: LabResult) => {
    setSelectedBillId(record.bill_id);
    await loadResultForBill(record.bill_id);
    setPrintDepartment('All');
    setPrintModalVisible(true);
  };

  // Memoized bill list including the currently loaded result if not already present in bills
  const displayBills = useMemo(() => {
    const list = [...bills];
    if (currentResult && !list.some((b) => b.id === currentResult.bill_id)) {
      list.unshift({
        id: currentResult.bill_id,
        bill_no: currentResult.bill_no,
        patient_id: currentResult.patient?.id || 0,
        patient: currentResult.patient,
        doctor_id: 1,
        doctor_name: currentResult.doctor_name || 'SELF',
        sub_total: 0,
        syringe_amount: 0,
        discount: 0,
        total_amount: 0,
        paid_amount: 0,
        due_amount: 0,
        payment_mode: 'Cash',
        status: currentResult.status,
        is_cancelled: false,
        is_locked: currentResult.is_locked,
        items: [],
        created_at: currentResult.created_at || new Date().toISOString(),
      } as Bill);
    }
    return list;
  }, [bills, currentResult]);

  // Filter bills in dropdown
  const filteredBills = displayBills.filter((b) => {
    const q = billSearch.toLowerCase();
    return (
      b.bill_no.toString().includes(q) ||
      (b.patient?.name || '').toLowerCase().includes(q) ||
      (b.patient?.phone || '').includes(q)
    );
  });

  const activeBill = displayBills.find((b) => b.id === selectedBillId);
  const activePatient = currentResult?.patient || activeBill?.patient;
  const activeBillNo = currentResult?.bill_no || activeBill?.bill_no;
  const activeDoctorName = currentResult?.doctor_name || activeBill?.doctor_name || 'SELF';
  const activeCreatedAt = currentResult?.received_at || currentResult?.created_at || activeBill?.created_at;

  // ==========================================
  // Result Entry Table Columns
  // Requirement 4: Name of test, Result, Referance range, Unit
  // Requirement 5: Abnormal bold with same black color (NO RED)
  // ==========================================
  const entryColumns = [
    {
      title: 'Sl',
      key: 'sl',
      width: 45,
      render: (_: any, __: any, idx: number) => (
        <Text strong style={{ fontSize: 12, color: '#64748b' }}>
          {idx + 1}
        </Text>
      ),
    },
    {
      title: 'Name of Test',
      key: 'parameter',
      render: (_: any, record: EditableObservation) => {
        const deptColor = getDepartmentColor(record.department_name);
        return (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Text strong style={{ fontSize: 14, color: '#0f172a' }}>
                {record.parameter_name}
              </Text>
              {record.department_name && (
                <Tag
                  style={{
                    color: deptColor,
                    borderColor: `${deptColor}40`,
                    background: `${deptColor}10`,
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '0 6px',
                    borderRadius: 4,
                  }}
                >
                  {record.department_name}
                </Tag>
              )}
              {record.is_locked && (
                <Tag
                  color="purple"
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '0 6px',
                    borderRadius: 4,
                  }}
                >
                  <LockOutlined style={{ marginRight: 3 }} /> Locked
                </Tag>
              )}
            </div>
            {record.test_name && record.test_name !== record.parameter_name && (
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                Panel: <span style={{ fontWeight: 500 }}>{record.test_name}</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Result *',
      key: 'result_value',
      width: 290,
      render: (_: any, record: EditableObservation) => {
        const isRowLocked = (record.is_locked || currentResult?.is_locked) && !isUnlockedForAmendment;
        return (
          <Space.Compact style={{ width: '100%' }}>
            <Input
              size="middle"
              value={record.result_value}
              disabled={isRowLocked}
              placeholder="Enter result..."
              onChange={(e) => handleValueChange(record.parameter_id, e.target.value)}
              style={{
                fontWeight: record.is_abnormal ? 800 : 500,
                color: '#000000', // Requirement 5: strictly black, bold when abnormal
                borderColor: record.is_abnormal ? '#0f172a' : '#cbd5e1',
                background: '#ffffff',
                borderRadius: '6px 0 0 6px',
              }}
            />
            <Tooltip title="Toggle abnormal / normal flag for this observation">
              <Button
                size="middle"
                disabled={isRowLocked}
                onClick={() => handleAbnormalToggle(record.parameter_id)}
                style={{
                  borderRadius: '0 6px 6px 0',
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: 0.5,
                  background: record.is_abnormal ? '#0f172a' : '#f8fafc',
                  color: record.is_abnormal ? '#ffffff' : '#475569',
                  borderColor: record.is_abnormal ? '#0f172a' : '#cbd5e1',
                  minWidth: 95,
                }}
              >
                {record.is_abnormal ? 'ABNORMAL' : 'NORMAL'}
              </Button>
            </Tooltip>
          </Space.Compact>
        );
      },
    },
    {
      title: 'Referance Range',
      key: 'ref_range',
      width: 220,
      render: (_: any, record: EditableObservation) => {
        const isRowLocked = (record.is_locked || currentResult?.is_locked) && !isUnlockedForAmendment;
        return (
          <Input
            size="middle"
            value={record.ref_range}
            disabled={isRowLocked}
            placeholder="Ref range"
            onChange={(e) => handleRefRangeChange(record.parameter_id, e.target.value)}
            style={{
              fontSize: 12,
              color: '#334155',
              borderRadius: 6,
              background: '#ffffff',
              borderColor: '#e2e8f0',
            }}
            title="Editable for this instance without affecting master parameter"
          />
        );
      },
    },
    {
      title: 'Unit',
      key: 'unit',
      width: 120,
      render: (_: any, record: EditableObservation) => {
        const isRowLocked = (record.is_locked || currentResult?.is_locked) && !isUnlockedForAmendment;
        return (
          <Input
            size="middle"
            value={record.unit}
            disabled={isRowLocked}
            placeholder="Unit"
            onChange={(e) => handleUnitChange(record.parameter_id, e.target.value)}
            style={{
              fontFamily: 'monospace',
              fontSize: 12,
              color: '#475569',
              borderRadius: 6,
              background: '#ffffff',
              borderColor: '#e2e8f0',
            }}
            title="Editable for this instance without affecting master parameter"
          />
        );
      },
    },
    {
      title: 'Remarks / Notes',
      key: 'remarks',
      width: 180,
      render: (_: any, record: EditableObservation) => {
        const isRowLocked = (record.is_locked || currentResult?.is_locked) && !isUnlockedForAmendment;
        return (
          <Input
            size="middle"
            placeholder="Optional remarks"
            value={record.remarks}
            disabled={isRowLocked}
            onChange={(e) => handleRemarksChange(record.parameter_id, e.target.value)}
            style={{ borderRadius: 6, borderColor: '#e2e8f0' }}
          />
        );
      },
    },
  ];

  // ==========================================
  // Result Registry Table Columns
  // ==========================================
  const registryColumns = [
    {
      title: 'Bill #',
      dataIndex: 'bill_no',
      key: 'bill_no',
      width: 130,
      render: (no: number) => (
        <Text strong style={{ fontFamily: 'monospace', color: '#0284c7', fontSize: 14 }}>
          #{no}
        </Text>
      ),
    },
    {
      title: 'Patient Name',
      key: 'patient',
      render: (_: any, record: LabResult) => (
        <div>
          <Text strong style={{ fontSize: 14, color: '#0f172a' }}>
            {record.patient?.name || 'Walk-in'}
          </Text>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            {record.patient?.age_display || '-'} • {record.patient?.gender || '-'}
            {record.patient?.phone && ` • ${record.patient.phone}`}
          </div>
        </div>
      ),
    },
    {
      title: 'Referring Doctor',
      dataIndex: 'doctor_name',
      key: 'doctor_name',
      width: 160,
      render: (doc: string) => <Text style={{ color: '#334155' }}>{doc || 'SELF'}</Text>,
    },
    {
      title: 'Tests Included',
      key: 'tests',
      render: (_: any, record: LabResult) => {
        const testNames = Array.from(
          new Set(record.items.map((it) => it.test_name).filter(Boolean))
        );
        return (
          <Space wrap size={[4, 4]}>
            {testNames.map((t, i) => (
              <Tag key={i} color="blue" style={{ fontSize: 11, borderRadius: 4 }}>
                {t}
              </Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: 'Report Status',
      key: 'status',
      width: 140,
      render: (_: any, record: LabResult) => {
        if (record.is_locked) {
          return (
            <Tag icon={<LockOutlined />} color="purple" style={{ borderRadius: 12, fontWeight: 600 }}>
              Printed & Locked
            </Tag>
          );
        }
        if (record.status === 'Completed') {
          return (
            <Tag icon={<CheckCircleOutlined />} color="green" style={{ borderRadius: 12, fontWeight: 600 }}>
              Completed
            </Tag>
          );
        }
        return (
          <Tag icon={<ExperimentOutlined />} color="gold" style={{ borderRadius: 12, fontWeight: 600 }}>
            Draft (Pending)
          </Tag>
        );
      },
    },
    {
      title: 'Technician',
      dataIndex: 'technician_name',
      key: 'technician_name',
      width: 130,
      render: (tech: string) => (
        <Text style={{ fontSize: 12, fontWeight: tech ? 600 : 400, color: '#334155' }}>
          {tech || '-'}
        </Text>
      ),
    },
    {
      title: 'Report Date / Time',
      key: 'report_datetime',
      width: 170,
      render: (_: any, record: LabResult) => {
        const rawDate = record.bill_date || record.updated_at || record.created_at;
        if (!rawDate) return '-';
        const d = dayjs(rawDate);
        return (
          <div>
            <div style={{ fontWeight: 500, color: '#1e293b' }}>{d.format('DD-MMM-YYYY')}</div>
            <div style={{ fontSize: 11, color: '#64748b' }}>{d.format('hh:mm A')}</div>
          </div>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 170,
      render: (_: any, record: LabResult) => (
        <Space size="small">
          <Button
            size="small"
            type="primary"
            icon={<EditOutlined />}
            onClick={() => handleOpenResultFromRegistry(record.bill_id)}
          >
            Open
          </Button>
          <Button
            size="small"
            icon={<PrinterOutlined />}
            onClick={() => handlePrintFromRegistry(record)}
          />
          {isAdmin && (
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => {
                setResultToDeleteId(record.id);
                setDeleteModalVisible(true);
              }}
            />
          )}
        </Space>
      ),
    },
  ];

  // Printed observations (filtered by printDepartment if not 'All')
  const printedObservations =
    printDepartment === 'All'
      ? observations
      : observations.filter((o) => (o.department_name || 'General') === printDepartment);

  return (
    <div style={{ maxWidth: 1400, margin: '0 auto' }}>
      {/* ======================================================== */}
      {/* 1. Top Header Card with Rich Clinical Styling            */}
      {/* ======================================================== */}
      <Card
        bordered={false}
        style={{
          marginBottom: 16,
          boxShadow: '0 2px 8px 0 rgba(0, 0, 0, 0.06)',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          borderRadius: 10,
        }}
      >
        <Row gutter={[16, 16]} align="middle" justify="space-between">
          <Col xs={24} md={12}>
            <Space align="center" size="middle">
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontSize: 24,
                  boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.4)',
                }}
              >
                <ExperimentOutlined />
              </div>
              <div>
                <Title level={4} style={{ margin: 0, color: '#ffffff', letterSpacing: 0.5 }}>
                  Diagnostic Result Entry & Laboratory Reports
                </Title>
                <Text style={{ fontSize: 13, color: '#94a3b8' }}>
                  Enter observations, department validation, and generate official TDC lab reports
                </Text>
              </div>
            </Space>
          </Col>

          {/* Quick Tab Switcher Button & New Bill shortcut */}
          <Col xs={24} md={12} style={{ textAlign: 'right' }}>
            <Space wrap>
              {activeTab === 'entry' ? (
                <Button
                  type="primary"
                  icon={<FileTextOutlined />}
                  size="large"
                  onClick={() => setActiveTab('registry')}
                  style={{
                    background: '#7c3aed',
                    borderColor: '#7c3aed',
                    fontWeight: 600,
                    boxShadow: '0 2px 4px rgba(124, 58, 237, 0.3)',
                  }}
                >
                  Results Registry & Manage
                </Button>
              ) : (
                <Button
                  type="primary"
                  icon={<ExperimentOutlined />}
                  size="large"
                  onClick={() => setActiveTab('entry')}
                  style={{
                    background: '#0284c7',
                    borderColor: '#0284c7',
                    fontWeight: 600,
                    boxShadow: '0 2px 4px rgba(2, 132, 199, 0.3)',
                  }}
                >
                  + Result Entry
                </Button>
              )}

              {onNavigateToBilling && (
                <Button
                  type="default"
                  size="large"
                  onClick={onNavigateToBilling}
                  style={{
                    fontWeight: 600,
                    background: '#334155',
                    borderColor: '#475569',
                    color: '#ffffff',
                  }}
                >
                  + New Bill (F5)
                </Button>
              )}
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Tabs Bar */}
      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as 'entry' | 'registry')}
        style={{ marginBottom: 12 }}
        items={[
          {
            key: 'entry',
            label: (
              <Space>
                <ExperimentOutlined />
                <span style={{ fontWeight: 600 }}>Result Entry Queue</span>
                {pendingQueueCount > 0 && (
                  <Badge count={pendingQueueCount} style={{ backgroundColor: '#0284c7' }} />
                )}
              </Space>
            ),
          },
          {
            key: 'registry',
            label: (
              <Space>
                <FileTextOutlined />
                <span style={{ fontWeight: 600 }}>Results Registry & Manage</span>
              </Space>
            ),

          },
        ]}
      />

      {/* ======================================================== */}
      {/* TAB 1: RESULT ENTRY                                     */}
      {/* ======================================================== */}
      {activeTab === 'entry' && (
        <>
          {/* Bill Selector Bar with Visual Separation */}
          <Card
            bordered={false}
            style={{
              marginBottom: 16,
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: 8,
              boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.04)',
            }}
          >
            <Row gutter={[16, 12]} align="middle" justify="space-between">
              <Col xs={24} md={18}>
                <Space wrap align="center" style={{ width: '100%' }}>
                  <Text strong style={{ color: '#0f172a', fontSize: 13 }}>
                    Patient Bill Queue:
                  </Text>
                  <Select
                    showSearch
                    placeholder="Search Bill # / Patient Name / Phone..."
                    loading={loadingBills}
                    value={selectedBillId}
                    onChange={(val) => setSelectedBillId(val)}
                    filterOption={false}
                    onSearch={(v) => setBillSearch(v)}
                    style={{ minWidth: 320 }}
                    size="middle"
                    options={filteredBills.map((b) => ({
                      value: b.id,
                      label: `#${b.bill_no} - ${b.patient?.name || 'Walk-in'} (${
                        b.patient?.age_display || ''
                      }, ${b.patient?.gender || ''})`,
                    }))}
                  />

                  {/* Date Filter for Bill Queue */}
                  <DatePicker.RangePicker
                    allowClear
                    placeholder={['From Date', 'To Date']}
                    value={queueDateRange}
                    onChange={(d) => setQueueDateRange(d as any)}
                    style={{ width: 230 }}
                  />

                  {/* Toggle: Only Pending Results */}
                  <Checkbox
                    checked={pendingOnly}
                    onChange={(e) => setPendingOnly(e.target.checked)}
                    style={{ fontWeight: 600, color: '#0369a1' }}
                  >
                    Pending / Unentered Only
                  </Checkbox>

                  <Button
                    icon={<ReloadOutlined />}
                    size="middle"
                    onClick={() => {
                      loadBillsList();
                      if (selectedBillId) loadResultForBill(selectedBillId);
                    }}
                    title="Refresh pending bills queue"
                  />
                </Space>
              </Col>

              <Col xs={24} md={8} style={{ textAlign: 'right' }}>
                {(activeBill || currentResult) && (
                  <Tag
                    color="blue"
                    style={{
                      fontSize: 13,
                      padding: '4px 10px',
                      borderRadius: 6,
                      fontWeight: 600,
                    }}
                  >
                    Selected: #{activeBillNo}
                  </Tag>
                )}
              </Col>
            </Row>
          </Card>

          {/* Loading or Empty State */}
          {loadingResult ? (
            <Card style={{ textAlign: 'center', padding: '60px 0' }} bordered={false}>
              <Spin size="large" />
              <div style={{ marginTop: 16, color: '#64748b' }}>
                Loading diagnostic parameters for selected bill...
              </div>
            </Card>
          ) : (!activeBill && !currentResult) ? (
            <Card style={{ textAlign: 'center', padding: '60px 0' }} bordered={false}>
              <ExperimentOutlined style={{ fontSize: 48, color: '#94a3b8', marginBottom: 16 }} />
              <Title level={4} style={{ color: '#475569' }}>
                No Laboratory Bill Selected
              </Title>
              <Text type="secondary">
                Select an active patient bill from the queue above, or view completed reports in the Results Registry.
              </Text>
            </Card>
          ) : (
            <>
              {/* ======================================================== */}
              {/* Patient Banner with Sky Blue Medical Card Accents       */}
              {/* Requirement 6: Reg No, Received Time, Report Time        */}
              {/* ======================================================== */}
              <Card
                bordered={false}
                style={{
                  marginBottom: 16,
                  background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
                  border: '1px solid #7dd3fc',
                  borderTop: '3px solid #0284c7',
                  borderRadius: 8,
                  boxShadow: '0 2px 4px rgba(2, 132, 199, 0.08)',
                }}
              >
                <Row gutter={[16, 12]} align="middle">
                  <Col xs={24} sm={12} md={6}>
                    <div style={{ fontSize: 11, color: '#0369a1', textTransform: 'uppercase', fontWeight: 700 }}>
                      Patient Demographics
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
                      {activePatient?.name || 'Walk-in'}
                    </div>
                    <div style={{ fontSize: 13, color: '#334155' }}>
                      Age: <Text strong>{activePatient?.age_display || '-'}</Text> • Gender:{' '}
                      <Text strong>{activePatient?.gender || '-'}</Text>
                    </div>
                  </Col>

                  <Col xs={12} sm={6} md={4}>
                    <div style={{ fontSize: 11, color: '#0369a1', textTransform: 'uppercase', fontWeight: 700 }}>
                      Registration No
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#0284c7', fontFamily: 'monospace' }}>
                      #{activeBillNo}
                    </div>
                    <div style={{ fontSize: 12, color: '#475569' }}>
                      Doctor: <Text strong>{activeDoctorName}</Text>
                    </div>
                  </Col>

                  {/* Requirement 6: Received Time and Date */}
                  <Col xs={12} sm={6} md={5}>
                    <div style={{ fontSize: 11, color: '#0369a1', textTransform: 'uppercase', fontWeight: 700 }}>
                      Received Time (Sample)
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                      <CalendarOutlined style={{ marginRight: 6, color: '#0284c7' }} />
                      {formatDateTime(activeCreatedAt)}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      Sample Receipt Timestamp
                    </div>
                  </Col>

                  {/* Requirement 6: Report Time and Date */}
                  <Col xs={12} sm={6} md={5}>
                    <div style={{ fontSize: 11, color: '#0369a1', textTransform: 'uppercase', fontWeight: 700 }}>
                      Report Time
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                      <ClockCircleOutlined style={{ marginRight: 6, color: '#0284c7' }} />
                      {formatDateTime(
                        currentResult?.updated_at || currentResult?.created_at || new Date()
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      Result Entry / Save Time
                    </div>
                  </Col>

                  <Col xs={12} sm={6} md={4} style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 11, color: '#0369a1', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>
                      Report Status
                    </div>
                    <div>
                      {currentResult?.is_locked ? (
                        <Tag
                          icon={<LockOutlined />}
                          color="purple"
                          style={{ padding: '4px 12px', fontSize: 12, borderRadius: 12, fontWeight: 700 }}
                        >
                          Printed & Locked
                        </Tag>
                      ) : (currentResult?.status === 'Partial' || (currentResult?.printed_departments && currentResult.printed_departments.length > 0)) ? (
                        <Tag
                          icon={<ClockCircleOutlined />}
                          color="cyan"
                          style={{ padding: '4px 12px', fontSize: 12, borderRadius: 12, fontWeight: 700 }}
                        >
                          Partial ({currentResult?.printed_departments || 'In Progress'})
                        </Tag>
                      ) : currentResult?.status === 'Completed' ? (
                        <Tag
                          icon={<CheckCircleOutlined />}
                          color="green"
                          style={{ padding: '4px 12px', fontSize: 12, borderRadius: 12, fontWeight: 700 }}
                        >
                          Completed
                        </Tag>
                      ) : (
                        <Tag
                          icon={<ExperimentOutlined />}
                          color="gold"
                          style={{ padding: '4px 12px', fontSize: 12, borderRadius: 12, fontWeight: 700 }}
                        >
                          Draft (Pending)
                        </Tag>
                      )}
                    </div>
                  </Col>
                </Row>

                {/* Locked Banner Notification */}
                {isCurrentDeptLocked && !isUnlockedForAmendment && (
                  <Alert
                    style={{ marginTop: 12, background: '#faf5ff', borderColor: '#d8b4fe' }}
                    type="info"
                    showIcon
                    icon={<LockOutlined style={{ color: '#7c3aed' }} />}
                    message={
                      <strong style={{ color: '#6b21a8' }}>
                        {currentResult?.is_locked
                          ? 'Report is Locked Against Accidental Edits (All Departments Printed)'
                          : `${selectedDept} Department is Locked (Printed)`}
                      </strong>
                    }
                    description={
                      <Space
                        orientation="horizontal"
                        align="center"
                        style={{ width: '100%', justifyContent: 'space-between' }}
                      >
                        <span style={{ color: '#4c1d95', fontSize: 12 }}>
                          {currentResult?.is_locked
                            ? `This report was printed on ${formatDateTime(currentResult.printed_at)} by ${currentResult.printed_by || 'Staff'}. All tests are finalized.`
                            : `Results for ${selectedDept} have been printed and locked. Other departments on this bill remain unlocked and editable.`}
                          {' '}You can still print anytime, or unlock to amend.
                        </span>
                        <Button
                          size="small"
                          type="primary"
                          icon={<UnlockOutlined />}
                          onClick={() => setAmendModalVisible(true)}
                          style={{ background: '#7c3aed', borderColor: '#7c3aed', fontWeight: 600 }}
                        >
                          Unlock for Amendment
                        </Button>
                      </Space>
                    }
                  />
                )}

                {isUnlockedForAmendment && (
                  <Alert
                    style={{ marginTop: 12 }}
                    type="warning"
                    showIcon
                    message="Amendment Mode Active"
                    description="Modifications will be stamped with an audit trail in the Activity Monitor upon saving."
                  />
                )}
              </Card>

              {/* ======================================================== */}
              {/* Sub-Tabs: General Observations vs Medicines (Antibiotics)*/}
              {/* Matches LabBiz V3.6: General | Solution | Medicines      */}
              {/* ======================================================== */}
              <div
                style={{
                  marginBottom: 16,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <Radio.Group
                  value={entrySubTab}
                  onChange={(e) => setEntrySubTab(e.target.value)}
                  buttonStyle="solid"
                  size="middle"
                >
                  <Radio.Button value="general">
                    <Space>
                      <ExperimentOutlined />
                      <span>General Observations</span>
                      <Badge count={observations.length} style={{ backgroundColor: '#0284c7' }} />
                    </Space>
                  </Radio.Button>
                  <Radio.Button value="medicines">
                    <Space>
                      <MedicineBoxOutlined />
                      <span>Medicines (Antibiotic Sensitivity)</span>
                      {hasCultureTest && (
                        <Tag color="purple" style={{ margin: 0, fontSize: 10, fontWeight: 700 }}>
                          Culture Test
                        </Tag>
                      )}
                      {sensitivities.length > 0 && (
                        <Badge count={sensitivities.length} style={{ backgroundColor: '#7c3aed' }} />
                      )}
                    </Space>
                  </Radio.Button>
                </Radio.Group>

                {hasCultureTest && entrySubTab === 'general' && (
                  <Alert
                    type="info"
                    showIcon
                    style={{ padding: '4px 12px', borderRadius: 6, fontSize: 12 }}
                    message={
                      <span>
                        Culture / Sensitivity test detected on this bill.{' '}
                        <a
                          style={{ fontWeight: 700, color: '#7c3aed', marginLeft: 4 }}
                          onClick={() => setEntrySubTab('medicines')}
                        >
                          Switch to Medicines Tab &rarr;
                        </a>
                      </span>
                    }
                  />
                )}
              </div>

              {/* ======================================================== */}
              {/* SUB-TAB 1: GENERAL OBSERVATIONS (ROUTINE WORKFLOW)       */}
              {/* ======================================================== */}
              {entrySubTab === 'general' && (
                <>
                  {/* Department Scoped Selector & Actions Bar (Requirement 3) */}
                  <Card
                    bordered={false}
                    style={{
                      marginBottom: 16,
                      boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: 8,
                    }}
                  >
                    <Row gutter={[16, 12]} align="middle" justify="space-between">
                      {/* Department Buttons with Rich Color Chips */}
                      <Col xs={24} md={13}>
                        <Space align="center" wrap size="small">
                          <Text strong style={{ color: '#1e293b', fontSize: 13, marginRight: 4 }}>
                            Department:
                          </Text>
                          <Button
                            type={selectedDept === 'All' && selectedTestName === 'All' ? 'primary' : 'default'}
                            onClick={() => {
                              setSelectedDept('All');
                              setSelectedTestName('All');
                            }}
                            style={{
                              borderRadius: 6,
                              fontWeight: 600,
                              background: selectedDept === 'All' && selectedTestName === 'All' ? '#0f172a' : '#ffffff',
                              borderColor: selectedDept === 'All' && selectedTestName === 'All' ? '#0f172a' : '#cbd5e1',
                            }}
                          >
                            All Departments ({observations.length})
                          </Button>

                          {departments.map((dept) => {
                            const deptItems = observations.filter(
                              (o) => (o.department_name || 'General') === dept
                            );
                            const count = deptItems.length;
                            const isSelected = selectedDept === dept && selectedTestName === 'All';
                            const color = getDepartmentColor(dept);
                            const isDeptLocked = deptItems.length > 0 && deptItems.every((o) => o.is_locked);
                            return (
                              <Button
                                key={dept}
                                type={isSelected ? 'primary' : 'default'}
                                icon={isDeptLocked ? <LockOutlined /> : undefined}
                                onClick={() => {
                                  setSelectedDept(dept);
                                  setSelectedTestName('All');
                                }}
                                style={{
                                  borderRadius: 6,
                                  fontWeight: 600,
                                  background: isSelected ? color : '#ffffff',
                                  borderColor: isSelected ? color : isDeptLocked ? '#a855f7' : '#cbd5e1',
                                  color: isSelected ? '#ffffff' : color,
                                }}
                              >
                                {dept} ({count}) {isDeptLocked ? '• Locked' : ''}
                              </Button>
                            );
                          })}
                        </Space>
                      </Col>

                      {/* Actions Command Bar with Distinct Visual Colors */}
                      <Col xs={24} md={11} style={{ textAlign: 'right' }}>
                        <Space wrap size="small">
                          {/* Unlock to Edit / Amend (When locked) */}
                          {isCurrentDeptLocked && (
                            <Tooltip title="Unlock this locked report to amend observations (recorded in audit log)">
                              <Button
                                type="primary"
                                icon={<UnlockOutlined />}
                                onClick={() => setAmendModalVisible(true)}
                                style={{
                                  background: '#7c3aed',
                                  borderColor: '#7c3aed',
                                  color: '#ffffff',
                                  fontWeight: 600,
                                  boxShadow: '0 2px 4px rgba(124, 58, 237, 0.3)',
                                }}
                              >
                                Unlock to Edit / Amend
                              </Button>
                            </Tooltip>
                          )}

                          {/* Cancel Amendment (When actively in amendment mode) */}
                          {isUnlockedForAmendment && (
                            <Button
                              icon={<CloseCircleOutlined />}
                              onClick={() => {
                                setIsUnlockedForAmendment(false);
                                if (selectedBillId) loadResultForBill(selectedBillId);
                              }}
                              style={{ fontWeight: 600 }}
                            >
                              Cancel Amendment
                            </Button>
                          )}

                          {/* Save Draft */}
                          <Tooltip title="Save observations without locking. Keeps bill in pending queue.">
                            <Button
                              icon={<SaveOutlined />}
                              loading={isSaving}
                              disabled={isCurrentDeptLocked}
                              onClick={() => handleSaveResult('Draft')}
                              style={{
                                background: '#fffbeb',
                                borderColor: '#f59e0b',
                                color: '#b45309',
                                fontWeight: 600,
                              }}
                            >
                              Save Draft
                            </Button>
                          </Tooltip>

                          {/* Save (Completed) */}
                          <Tooltip title={isUnlockedForAmendment ? 'Save amended results with audit trail' : 'Complete results and save.'}>
                            <Button
                              type="primary"
                              icon={<CheckOutlined />}
                              loading={isSaving}
                              disabled={isCurrentDeptLocked}
                              onClick={() => handleSaveResult('Completed')}
                              style={{
                                background: '#059669',
                                borderColor: '#059669',
                                fontWeight: 600,
                                boxShadow: '0 2px 4px rgba(5, 150, 105, 0.25)',
                              }}
                            >
                              {isUnlockedForAmendment ? 'Save Changes (Amend)' : 'Save (Completed)'}
                            </Button>
                          </Tooltip>

                          {/* Preview Report */}
                          <Tooltip title="Preview official report without saving or locking.">
                            <Button
                              type="default"
                              icon={<EyeOutlined />}
                              onClick={handlePreviewReport}
                              style={{
                                background: '#f0f9ff',
                                borderColor: '#0284c7',
                                color: '#0284c7',
                                fontWeight: 600,
                              }}
                            >
                              Preview
                            </Button>
                          </Tooltip>

                          {/* Print Report (Always available anytime!) */}
                          <Tooltip title="Print official report and lock against unauthorized edits.">
                            <Button
                              type="primary"
                              icon={<PrinterOutlined />}
                              loading={isSaving}
                              onClick={() => handlePrintReport(selectedDept)}
                              style={{
                                background: '#4f46e5',
                                borderColor: '#4f46e5',
                                fontWeight: 600,
                                boxShadow: '0 2px 4px rgba(79, 70, 229, 0.3)',
                              }}
                            >
                              Print {selectedDept !== 'All' ? selectedDept : 'Report'}
                            </Button>
                          </Tooltip>

                          {/* Delete Report (Admin Only) */}
                          {isAdmin && currentResult && (
                            <Tooltip title="Delete Report to unlock bill">
                              <Button
                                danger
                                icon={<DeleteOutlined />}
                                onClick={() => {
                                  setResultToDeleteId(currentResult.id);
                                  setDeleteModalVisible(true);
                                }}
                              />
                            </Tooltip>
                          )}
                        </Space>
                      </Col>
                    </Row>
                  </Card>

                  {/* Two-Column Layout: Left = Lab Tests & Status Sidebar, Right = Observations Table */}
                  <Row gutter={[16, 16]}>
                    {/* LEFT COLUMN: Lab Tests & Department Status Navigator (Legacy LabBiz style) */}
                    {showTestSidebar && (
                      <Col xs={24} lg={8} xl={7}>
                        <Card
                          bordered={false}
                          style={{
                            background: '#ffffff',
                            border: '1px solid #cbd5e1',
                            borderRadius: 8,
                            boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
                          }}
                          bodyStyle={{ padding: 12 }}
                        >
                          {/* Header matching legacy screenshot: "Lab Tests:" */}
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginBottom: 10,
                              borderBottom: '2px solid #0284c7',
                              paddingBottom: 6,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Text strong style={{ fontSize: 14, color: '#0f172a', textDecoration: 'underline' }}>
                                Lab Tests:
                              </Text>
                              <Tag color="cyan" style={{ fontSize: 10, fontWeight: 700, margin: 0 }}>
                                {testNavigationData.overallTotalTests} Tests
                              </Tag>
                            </div>
                            <Tag
                              color={testNavigationData.overallPercentage === 100 ? 'green' : 'blue'}
                              style={{ margin: 0, fontWeight: 700, fontSize: 11 }}
                            >
                              {testNavigationData.overallCompletedTests}/{testNavigationData.overallTotalTests} Done
                            </Tag>
                          </div>

                          {/* Overall Bill Status Bar */}
                          <div
                            style={{
                              marginBottom: 12,
                              background: '#f8fafc',
                              padding: '8px 10px',
                              borderRadius: 6,
                              border: '1px solid #e2e8f0',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                              <span style={{ fontWeight: 600, color: '#334155' }}>Bill Completion:</span>
                              <span
                                style={{
                                  fontWeight: 700,
                                  color: testNavigationData.overallPercentage === 100 ? '#059669' : '#0284c7',
                                }}
                              >
                                {testNavigationData.overallPercentage}%
                              </span>
                            </div>
                            <Progress
                              percent={testNavigationData.overallPercentage}
                              size="small"
                              strokeColor={testNavigationData.overallPercentage === 100 ? '#059669' : '#0284c7'}
                              showInfo={false}
                            />
                            <div
                              style={{
                                fontSize: 10,
                                color: '#64748b',
                                marginTop: 4,
                                display: 'flex',
                                justifyContent: 'space-between',
                              }}
                            >
                              <span>{testNavigationData.overallEnteredParams} of {testNavigationData.overallTotalParams} params</span>
                              <span>{testNavigationData.overallCompletedTests} of {testNavigationData.overallTotalTests} tests</span>
                            </div>
                          </div>

                          {/* Quick Search if more than 3 tests */}
                          {testNavigationData.overallTotalTests > 3 && (
                            <Input
                              size="small"
                              placeholder="Search test..."
                              prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                              value={testFilterQuery}
                              onChange={(e) => setTestFilterQuery(e.target.value)}
                              allowClear
                              style={{ marginBottom: 8, borderRadius: 4 }}
                            />
                          )}

                          {/* "All Departments & Tests" option */}
                          <div
                            onClick={() => {
                              setSelectedDept('All');
                              setSelectedTestName('All');
                            }}
                            style={{
                              padding: '7px 10px',
                              borderRadius: 5,
                              cursor: 'pointer',
                              background: selectedDept === 'All' && selectedTestName === 'All' ? '#0284c7' : '#f8fafc',
                              color: selectedDept === 'All' && selectedTestName === 'All' ? '#ffffff' : '#1e293b',
                              fontWeight: 700,
                              fontSize: 12,
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginBottom: 8,
                              border:
                                selectedDept === 'All' && selectedTestName === 'All'
                                  ? '1px solid #0284c7'
                                  : '1px solid #e2e8f0',
                              transition: 'all 0.15s ease-in-out',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <AppstoreOutlined style={{ fontSize: 13 }} />
                              <span>All Tests ({observations.length})</span>
                            </div>
                            <Tag
                              style={{
                                margin: 0,
                                fontSize: 10,
                                fontWeight: 700,
                                padding: '0 4px',
                                color: selectedDept === 'All' && selectedTestName === 'All' ? '#0284c7' : '#64748b',
                                background: selectedDept === 'All' && selectedTestName === 'All' ? '#ffffff' : '#e2e8f0',
                              }}
                            >
                              {testNavigationData.overallCompletedTests === testNavigationData.overallTotalTests &&
                              testNavigationData.overallTotalTests > 0
                                ? '✓ Complete'
                                : `${testNavigationData.overallCompletedTests}/${testNavigationData.overallTotalTests}`}
                            </Tag>
                          </div>

                          {/* Departments & Tests List Box (matching legacy screenshot) */}
                          <div
                            style={{
                              maxHeight: 520,
                              overflowY: 'auto',
                              border: '1px solid #cbd5e1',
                              borderRadius: 6,
                              background: '#ffffff',
                              padding: 4,
                            }}
                          >
                            {testNavigationData.deptGroups.map((group) => {
                              const isDeptSelected = selectedDept === group.department_name && selectedTestName === 'All';
                              const filteredGroupTests = group.tests.filter((t) =>
                                t.test_name.toLowerCase().includes(testFilterQuery.toLowerCase())
                              );

                              if (testFilterQuery && filteredGroupTests.length === 0) return null;

                              return (
                                <div key={group.department_name} style={{ marginBottom: 8 }}>
                                  {/* Department Header */}
                                  <div
                                    onClick={() => {
                                      setSelectedDept(group.department_name);
                                      setSelectedTestName('All');
                                    }}
                                    style={{
                                      padding: '6px 8px',
                                      borderRadius: 4,
                                      cursor: 'pointer',
                                      background: isDeptSelected ? group.color : `${group.color}15`,
                                      color: isDeptSelected ? '#ffffff' : group.color,
                                      fontWeight: 700,
                                      fontSize: 11,
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      border: `1px solid ${isDeptSelected ? group.color : `${group.color}35`}`,
                                      marginBottom: 4,
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                      {group.is_locked ? (
                                        <LockOutlined style={{ fontSize: 11 }} />
                                      ) : (
                                        <div
                                          style={{
                                            width: 7,
                                            height: 7,
                                            borderRadius: '50%',
                                            background: isDeptSelected ? '#ffffff' : group.color,
                                          }}
                                        />
                                      )}
                                      <span style={{ textTransform: 'uppercase', letterSpacing: 0.4 }}>
                                        {group.department_name}
                                      </span>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                      {group.is_locked ? (
                                        <Tag color="purple" style={{ margin: 0, fontSize: 9, padding: '0 3px' }}>
                                          Locked
                                        </Tag>
                                      ) : group.completed_tests === group.total_tests && group.total_tests > 0 ? (
                                        <Tag color="green" style={{ margin: 0, fontSize: 9, padding: '0 3px' }}>
                                          ✓ {group.completed_tests}/{group.total_tests}
                                        </Tag>
                                      ) : (
                                        <Tag style={{ margin: 0, fontSize: 9, padding: '0 3px' }}>
                                          {group.completed_tests}/{group.total_tests}
                                        </Tag>
                                      )}
                                    </div>
                                  </div>

                                  {/* Tests List under Department */}
                                  <div style={{ paddingLeft: 4 }}>
                                    {filteredGroupTests.map((t) => {
                                      const isTestSelected =
                                        (selectedDept === t.department_name || selectedDept === 'All') &&
                                        selectedTestName === t.test_name;
                                      return (
                                        <div
                                          key={t.test_name}
                                          onClick={() => {
                                            setSelectedDept(t.department_name);
                                            setSelectedTestName(t.test_name);
                                          }}
                                          style={{
                                            padding: '5px 8px',
                                            margin: '2px 0',
                                            borderRadius: 4,
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            background: isTestSelected ? '#0284c7' : '#ffffff',
                                            color: isTestSelected ? '#ffffff' : '#0f172a',
                                            fontWeight: isTestSelected ? 700 : 500,
                                            fontSize: 12,
                                            border: isTestSelected ? '1px solid #0284c7' : '1px solid #f1f5f9',
                                            boxShadow: isTestSelected ? '0 2px 4px rgba(2, 132, 199, 0.3)' : 'none',
                                            transition: 'all 0.15s ease-in-out',
                                          }}
                                        >
                                          {/* Left: Checkbox Icon + Test Name */}
                                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden' }}>
                                            {t.is_locked ? (
                                              <LockOutlined
                                                style={{ color: isTestSelected ? '#ffffff' : '#7c3aed', fontSize: 13 }}
                                              />
                                            ) : t.is_completed ? (
                                              <CheckSquareOutlined
                                                style={{ color: isTestSelected ? '#ffffff' : '#059669', fontSize: 13 }}
                                              />
                                            ) : t.is_partial ? (
                                              <ClockCircleFilled
                                                style={{ color: isTestSelected ? '#ffffff' : '#d97706', fontSize: 12 }}
                                              />
                                            ) : (
                                              <BorderOutlined
                                                style={{ color: isTestSelected ? '#ffffff' : '#94a3b8', fontSize: 13 }}
                                              />
                                            )}
                                            <span
                                              style={{
                                                whiteSpace: 'nowrap',
                                                textOverflow: 'ellipsis',
                                                overflow: 'hidden',
                                              }}
                                            >
                                              {t.test_name}
                                            </span>
                                          </div>

                                          {/* Right: Parameter Count & Status Tag */}
                                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                                            {t.is_completed ? (
                                              <Tag
                                                style={{
                                                  margin: 0,
                                                  fontSize: 10,
                                                  fontWeight: 700,
                                                  padding: '0 4px',
                                                  color: isTestSelected ? '#0284c7' : '#059669',
                                                  background: isTestSelected ? '#ffffff' : '#ecfdf5',
                                                  borderColor: isTestSelected ? '#ffffff' : '#a7f3d0',
                                                }}
                                              >
                                                ✓ {t.entered_params}/{t.total_params}
                                              </Tag>
                                            ) : t.is_partial ? (
                                              <Tag
                                                style={{
                                                  margin: 0,
                                                  fontSize: 10,
                                                  fontWeight: 700,
                                                  padding: '0 4px',
                                                  color: isTestSelected ? '#0284c7' : '#d97706',
                                                  background: isTestSelected ? '#ffffff' : '#fffbeb',
                                                  borderColor: isTestSelected ? '#ffffff' : '#fde68a',
                                                }}
                                              >
                                                ⏳ {t.entered_params}/{t.total_params}
                                              </Tag>
                                            ) : (
                                              <Tag
                                                style={{
                                                  margin: 0,
                                                  fontSize: 10,
                                                  padding: '0 4px',
                                                  color: isTestSelected ? '#ffffff' : '#64748b',
                                                  background: isTestSelected ? '#0369a1' : '#f1f5f9',
                                                  borderColor: isTestSelected ? '#0369a1' : '#e2e8f0',
                                                }}
                                              >
                                                0/{t.total_params}
                                              </Tag>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </Card>
                      </Col>
                    )}

                    {/* RIGHT COLUMN: Observations Table & Remarks */}
                    <Col xs={24} lg={showTestSidebar ? 16 : 24} xl={showTestSidebar ? 17 : 24}>
                      <Card
                        bordered={false}
                        title={
                          <Row justify="space-between" align="middle" style={{ width: '100%' }}>
                            <Col>
                              <Space wrap>
                                <ExperimentOutlined style={{ color: '#0284c7' }} />
                                {selectedTestName !== 'All' ? (
                                  <>
                                    <span style={{ fontWeight: 700, color: '#0f172a' }}>
                                      Test: <span style={{ color: '#0284c7' }}>{selectedTestName}</span>
                                    </span>
                                    <Tag color={getDepartmentColor(selectedDept)} style={{ fontWeight: 600 }}>
                                      {selectedDept}
                                    </Tag>
                                    <Badge
                                      count={displayedObservations.length}
                                      style={{ backgroundColor: getDepartmentColor(selectedDept) }}
                                    />
                                    <Button
                                      size="small"
                                      type="link"
                                      onClick={() => setSelectedTestName('All')}
                                      style={{ padding: '0 4px', fontWeight: 600 }}
                                    >
                                      Show all in {selectedDept}
                                    </Button>
                                  </>
                                ) : selectedDept !== 'All' ? (
                                  <>
                                    <span style={{ fontWeight: 700, color: '#0f172a' }}>
                                      {selectedDept} Department Parameters
                                    </span>
                                    <Badge
                                      count={displayedObservations.length}
                                      style={{ backgroundColor: getDepartmentColor(selectedDept) }}
                                    />
                                    <Button
                                      size="small"
                                      type="link"
                                      onClick={() => {
                                        setSelectedDept('All');
                                        setSelectedTestName('All');
                                      }}
                                      style={{ padding: '0 4px', fontWeight: 600 }}
                                    >
                                      Show all departments
                                    </Button>
                                  </>
                                ) : (
                                  <>
                                    <span style={{ fontWeight: 700, color: '#0f172a' }}>
                                      Diagnostic Test Parameters & Observations
                                    </span>
                                    <Badge
                                      count={displayedObservations.length}
                                      style={{ backgroundColor: '#0284c7' }}
                                    />
                                  </>
                                )}
                              </Space>
                            </Col>
                            <Col>
                              <Button
                                size="small"
                                icon={showTestSidebar ? <MenuFoldOutlined /> : <MenuUnfoldOutlined />}
                                onClick={() => setShowTestSidebar(!showTestSidebar)}
                                style={{ fontSize: 11 }}
                              >
                                {showTestSidebar ? 'Hide Lab Tests' : 'Show Lab Tests'}
                              </Button>
                            </Col>
                          </Row>
                        }
                        style={{
                          marginBottom: 16,
                          boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
                          border: '1px solid #e2e8f0',
                          borderRadius: 8,
                        }}
                      >
                        <Table
                          rowKey="parameter_id"
                          dataSource={displayedObservations}
                          columns={entryColumns}
                          pagination={false}
                          size="middle"
                          className="betterlab-table-bordered"
                          locale={{ emptyText: 'No parameters found for the selected test / department.' }}
                        />

                        {/* Technician & Pathologist Remarks (Requirements 6, 7) */}
                        <Divider style={{ margin: '20px 0 16px' }} />
                        <Card
                          bordered={false}
                          style={{
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderLeft: '4px solid #6366f1',
                            borderRadius: 6,
                          }}
                        >
                          <Row gutter={[24, 16]}>
                            {/* Requirement 7: Technician Selection from Staff Directory */}
                            <Col xs={24} md={8}>
                              <Space align="center" style={{ marginBottom: 6 }}>
                                <TeamOutlined style={{ color: '#6366f1' }} />
                                <Text strong style={{ fontSize: 13, color: '#334155' }}>
                                  Technician / Staff Name:
                                </Text>
                              </Space>
                              <div>
                                <Select
                                  allowClear
                                  showSearch
                                  disabled={currentResult?.is_locked && !isUnlockedForAmendment}
                                  style={{ width: '100%' }}
                                  placeholder="Select technician from staff directory..."
                                  value={technicianName || undefined}
                                  onChange={(val) => setTechnicianName(val || '')}
                                  options={staffList.map((e) => ({
                                    value: e.name,
                                    label: `${e.name} (${e.designation})`,
                                  }))}
                                />
                                <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 4 }}>
                                  Managed in Staff & Employee directory. Printed above signature line.
                                </Text>
                              </div>
                            </Col>

                            {/* Notes / Clinical Remarks */}
                            <Col xs={24} md={16}>
                              <Text strong style={{ fontSize: 13, color: '#334155' }}>
                                Technician / Pathologist Notes & Remarks:
                              </Text>
                              <TextArea
                                rows={2}
                                disabled={currentResult?.is_locked && !isUnlockedForAmendment}
                                placeholder="e.g. Specimen fasting, slightly hemolyzed, clinical correlation suggested..."
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                style={{ marginTop: 6, borderRadius: 6 }}
                              />
                            </Col>
                          </Row>
                        </Card>
                      </Card>
                    </Col>
                  </Row>
                </>
              )}

              {/* ======================================================== */}
              {/* SUB-TAB 2: MEDICINES (ANTIBIOTIC SENSITIVITY WORKSTATION) */}
              {/* ======================================================== */}
              {entrySubTab === 'medicines' && (
                <>
                  {/* Culture Examination Findings Card */}
                  <Card
                    bordered={false}
                    title={
                      <Space>
                        <MedicineBoxOutlined style={{ color: '#7c3aed', fontSize: 18 }} />
                        <span style={{ fontWeight: 700, color: '#0f172a' }}>
                          Microbiological Examination & Culture Findings
                        </span>
                        <Tag color="purple">Culture & Sensitivity</Tag>
                      </Space>
                    }
                    style={{
                      marginBottom: 16,
                      boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
                      border: '1px solid #e2e8f0',
                      borderRadius: 8,
                    }}
                  >
                    <Row gutter={[16, 12]}>
                      <Col xs={24} md={6}>
                        <Text strong style={{ fontSize: 12, color: '#334155' }}>
                          Specimen / Source:
                        </Text>
                        <AutoComplete
                          style={{ width: '100%', marginTop: 4 }}
                          placeholder="e.g. Urine, Pus, Sputum, Blood..."
                          value={cultureSpecimen}
                          onChange={(v) => setCultureSpecimen(v)}
                          options={[
                            { value: 'Urine (Midstream Clean Catch)' },
                            { value: 'Pus / Wound Exudate' },
                            { value: 'Sputum' },
                            { value: 'Blood' },
                            { value: 'High Vaginal Swab (HVS)' },
                            { value: 'Endocervical Swab' },
                            { value: 'Throat Swab' },
                            { value: 'Stool' },
                            { value: 'Synovial Fluid' },
                            { value: 'Pleural Fluid' },
                            { value: 'Ear Swab' },
                            { value: 'CSF' },
                          ]}
                        />
                      </Col>

                      <Col xs={24} md={12}>
                        <Text strong style={{ fontSize: 12, color: '#334155' }}>
                          Growth Observation:
                        </Text>
                        <AutoComplete
                          style={{ width: '100%', marginTop: 4 }}
                          placeholder="e.g. Significant growth of pathogen isolated..."
                          value={cultureGrowth}
                          onChange={(v) => setCultureGrowth(v)}
                          options={[
                            { value: 'Significant growth of pathogen isolated' },
                            { value: 'No growth of pathogenic organisms after 48 hours of aerobic incubation at 37°C' },
                            { value: 'Sterile after 48 hours of aerobic incubation at 37°C' },
                            { value: 'Scanty growth of skin commensals only' },
                            { value: 'Polymicrobial growth isolated' },
                          ]}
                        />
                      </Col>

                      <Col xs={24} md={6}>
                        <Text strong style={{ fontSize: 12, color: '#334155' }}>
                          Colony Count (CFU/mL):
                        </Text>
                        <AutoComplete
                          style={{ width: '100%', marginTop: 4 }}
                          placeholder="e.g. > 10^5 CFU/mL..."
                          value={cultureColonyCount}
                          onChange={(v) => setCultureColonyCount(v)}
                          options={[
                            { value: '> 10^5 CFU/mL (Significant bacteriuria)' },
                            { value: '10^4 - 10^5 CFU/mL (Repeat sample recommended)' },
                            { value: '< 10^4 CFU/mL (Not significant)' },
                            { value: 'N/A' },
                          ]}
                        />
                      </Col>

                      <Col xs={24} md={8}>
                        <Text strong style={{ fontSize: 12, color: '#334155' }}>
                          Organism 1 (Primary Pathogen):
                        </Text>
                        <AutoComplete
                          style={{ width: '100%', marginTop: 4 }}
                          placeholder="Search or enter primary organism..."
                          value={cultureOrganism1}
                          onChange={(v) => setCultureOrganism1(v)}
                          options={[
                            { value: 'Escherichia coli (E. coli)' },
                            { value: 'Klebsiella pneumoniae' },
                            { value: 'Pseudomonas aeruginosa' },
                            { value: 'Staphylococcus aureus (MRSA)' },
                            { value: 'Staphylococcus aureus (MSSA)' },
                            { value: 'Enterococcus faecalis' },
                            { value: 'Proteus mirabilis' },
                            { value: 'Acinetobacter baumannii' },
                            { value: 'Candida albicans' },
                            { value: 'Streptococcus pneumoniae' },
                            { value: 'Citrobacter koseri' },
                          ]}
                        />
                      </Col>

                      <Col xs={24} md={8}>
                        <Text strong style={{ fontSize: 12, color: '#334155' }}>
                          Organism 2 (Optional Co-Pathogen):
                        </Text>
                        <Input
                          style={{ marginTop: 4 }}
                          placeholder="Optional secondary organism..."
                          value={cultureOrganism2}
                          onChange={(e) => setCultureOrganism2(e.target.value)}
                        />
                      </Col>

                      <Col xs={24} md={8}>
                        <Text strong style={{ fontSize: 12, color: '#334155' }}>
                          Organism 3 (Optional):
                        </Text>
                        <Input
                          style={{ marginTop: 4 }}
                          placeholder="Optional tertiary organism..."
                          value={cultureOrganism3}
                          onChange={(e) => setCultureOrganism3(e.target.value)}
                        />
                      </Col>
                    </Row>
                  </Card>

                  {/* Antibiotic Sensitivity Matrix Card */}
                  <Card
                    bordered={false}
                    title={
                      <Row justify="space-between" align="middle" style={{ width: '100%' }}>
                        <Col>
                          <Space>
                            <ExperimentOutlined style={{ color: '#0284c7' }} />
                            <span style={{ fontWeight: 700, color: '#0f172a' }}>
                              Antibiotic Sensitivity Matrix (Zone of Inhibition & CLSI Breakpoints)
                            </span>
                            <Badge count={sensitivities.length} style={{ backgroundColor: '#7c3aed' }} />
                          </Space>
                        </Col>
                      </Row>
                    }
                    extra={
                      <Space wrap size="small">
                        <Button
                          icon={<PlusOutlined />}
                          onClick={handleAddAntibiotic}
                          style={{ fontWeight: 600 }}
                        >
                          + Add Antibiotic
                        </Button>
                        <Button
                          icon={<ThunderboltOutlined />}
                          onClick={handleLoadStandardAntibiotics}
                          style={{
                            background: '#f5f3ff',
                            borderColor: '#7c3aed',
                            color: '#6d28d9',
                            fontWeight: 600,
                          }}
                        >
                          Load Standard Panel
                        </Button>
                        <Button
                          icon={<ClearOutlined />}
                          danger
                          onClick={handleClearAntibiotics}
                          disabled={sensitivities.length === 0}
                        >
                          Clear
                        </Button>
                        <Button
                          type="primary"
                          icon={<SaveOutlined />}
                          loading={isSaving}
                          onClick={handleSaveMedicines}
                          style={{ background: '#059669', borderColor: '#059669', fontWeight: 600 }}
                        >
                          Save Sensitivity
                        </Button>
                        <Button
                          type="primary"
                          icon={<PrinterOutlined />}
                          onClick={() => setPrintMedicineModalVisible(true)}
                          style={{
                            background: '#7c3aed',
                            borderColor: '#7c3aed',
                            fontWeight: 600,
                            boxShadow: '0 2px 4px rgba(124, 58, 237, 0.3)',
                          }}
                        >
                          Print Medicine Report
                        </Button>
                      </Space>
                    }
                    style={{
                      marginBottom: 16,
                      boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
                      border: '1px solid #e2e8f0',
                      borderRadius: 8,
                    }}
                  >
                    {sensitivities.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '40px 0' }}>
                        <MedicineBoxOutlined style={{ fontSize: 40, color: '#cbd5e1', marginBottom: 12 }} />
                        <div style={{ color: '#64748b', fontSize: 14, marginBottom: 16 }}>
                          No antibiotic sensitivity entries yet. Click <strong>Load Standard Panel</strong> to load standard TDC antibiotics, or <strong>+ Add Antibiotic</strong> to create rows.
                        </div>
                        <Space>
                          <Button
                            type="primary"
                            icon={<ThunderboltOutlined />}
                            onClick={handleLoadStandardAntibiotics}
                            style={{ background: '#7c3aed', borderColor: '#7c3aed', fontWeight: 600 }}
                          >
                            Load Standard Panel (18 Antibiotics)
                          </Button>
                          <Button icon={<PlusOutlined />} onClick={handleAddAntibiotic}>
                            + Add Single Row
                          </Button>
                        </Space>
                      </div>
                    ) : (
                      <div style={{ overflowX: 'auto' }}>
                        <table
                          className="betterlab-table-bordered"
                          style={{
                            width: '100%',
                            borderCollapse: 'collapse',
                            fontSize: 12,
                          }}
                        >
                          <thead>
                            <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                              <th style={{ padding: '8px 6px', width: 45, textAlign: 'center' }}>No</th>
                              <th style={{ padding: '8px 6px', minWidth: 200 }}>Antibiotics</th>
                              <th style={{ padding: '8px 6px', width: 220 }}>Sensitivity Pattern 1</th>
                              <th style={{ padding: '8px 6px', width: 130 }}>Zone Of Inhibition 1</th>
                              <th style={{ padding: '8px 6px', width: 140 }}>Sensitivity Pattern 2</th>
                              <th style={{ padding: '8px 6px', width: 130 }}>Zone Of Inhibition 2</th>
                              <th style={{ padding: '8px 6px', width: 90, textAlign: 'center' }}>Diameter S</th>
                              <th style={{ padding: '8px 6px', width: 90, textAlign: 'center' }}>Diameter MS</th>
                              <th style={{ padding: '8px 6px', width: 90, textAlign: 'center' }}>Diameter R</th>
                              <th style={{ padding: '8px 6px', width: 50, textAlign: 'center' }}></th>
                            </tr>
                          </thead>
                          <tbody>
                            {sensitivities.map((row, idx) => {
                              const p1 = (row.sensitivity_pattern_1 || '').toUpperCase();
                              const p2 = (row.sensitivity_pattern_2 || '').toUpperCase();
                              return (
                                <tr
                                  key={idx}
                                  style={{
                                    borderBottom: '1px solid #e2e8f0',
                                    background: idx % 2 === 0 ? '#ffffff' : '#fbfcfd',
                                  }}
                                >
                                  {/* Index */}
                                  <td style={{ padding: '6px', textAlign: 'center', fontWeight: 700, color: '#64748b' }}>
                                    {idx + 1}
                                  </td>

                                  {/* Antibiotic Name with AutoComplete */}
                                  <td style={{ padding: '6px' }}>
                                    <AutoComplete
                                      style={{ width: '100%' }}
                                      size="small"
                                      value={row.antibiotic_name}
                                      onChange={(val) => handleSensitivityCellChange(idx, 'antibiotic_name', val)}
                                      options={COMMON_ANTIBIOTIC_OPTIONS.map((name) => ({ value: name }))}
                                      placeholder="Antibiotic Name"
                                    />
                                  </td>

                                  {/* Sensitivity Pattern 1 (Interactive S/MS/R buttons + display) */}
                                  <td style={{ padding: '6px' }}>
                                    <Space.Compact style={{ width: '100%' }}>
                                      <Button
                                        size="small"
                                        onClick={() => handlePatternQuickSelect(idx, 'sensitivity_pattern_1', 'S')}
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          background: p1 === 'S' || (p1.includes('SENSITIVE') && !p1.includes('MOD')) ? '#059669' : '#ffffff',
                                          color: p1 === 'S' || (p1.includes('SENSITIVE') && !p1.includes('MOD')) ? '#ffffff' : '#059669',
                                          borderColor: '#059669',
                                        }}
                                      >
                                        S
                                      </Button>
                                      <Button
                                        size="small"
                                        onClick={() => handlePatternQuickSelect(idx, 'sensitivity_pattern_1', 'MS')}
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          background: p1 === 'MS' || p1.includes('MOD') || p1 === 'I' ? '#d97706' : '#ffffff',
                                          color: p1 === 'MS' || p1.includes('MOD') || p1 === 'I' ? '#ffffff' : '#d97706',
                                          borderColor: '#d97706',
                                        }}
                                      >
                                        MS
                                      </Button>
                                      <Button
                                        size="small"
                                        onClick={() => handlePatternQuickSelect(idx, 'sensitivity_pattern_1', 'R')}
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          background: p1 === 'R' || p1.includes('RESISTANT') ? '#dc2626' : '#ffffff',
                                          color: p1 === 'R' || p1.includes('RESISTANT') ? '#ffffff' : '#dc2626',
                                          borderColor: '#dc2626',
                                        }}
                                      >
                                        R
                                      </Button>
                                      <Input
                                        size="small"
                                        value={row.sensitivity_pattern_1}
                                        onChange={(e) => handleSensitivityCellChange(idx, 'sensitivity_pattern_1', e.target.value)}
                                        placeholder="Pattern 1"
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          color: p1 === 'R' ? '#dc2626' : p1 === 'S' ? '#059669' : p1 === 'MS' ? '#d97706' : '#0f172a',
                                        }}
                                      />
                                    </Space.Compact>
                                  </td>

                                  {/* Zone of Inhibition 1 */}
                                  <td style={{ padding: '6px' }}>
                                    <Input
                                      size="small"
                                      value={row.zone_of_inhibition_1}
                                      onChange={(e) => handleSensitivityCellChange(idx, 'zone_of_inhibition_1', e.target.value)}
                                      placeholder="mm"
                                      style={{ textAlign: 'center' }}
                                    />
                                  </td>

                                  {/* Sensitivity Pattern 2 (Optional) */}
                                  <td style={{ padding: '6px' }}>
                                    <Space.Compact style={{ width: '100%' }}>
                                      <Button
                                        size="small"
                                        onClick={() => handlePatternQuickSelect(idx, 'sensitivity_pattern_2', 'S')}
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          background: p2 === 'S' ? '#059669' : '#ffffff',
                                          color: p2 === 'S' ? '#ffffff' : '#059669',
                                          borderColor: '#059669',
                                        }}
                                      >
                                        S
                                      </Button>
                                      <Button
                                        size="small"
                                        onClick={() => handlePatternQuickSelect(idx, 'sensitivity_pattern_2', 'MS')}
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          background: p2 === 'MS' ? '#d97706' : '#ffffff',
                                          color: p2 === 'MS' ? '#ffffff' : '#d97706',
                                          borderColor: '#d97706',
                                        }}
                                      >
                                        MS
                                      </Button>
                                      <Button
                                        size="small"
                                        onClick={() => handlePatternQuickSelect(idx, 'sensitivity_pattern_2', 'R')}
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          background: p2 === 'R' ? '#dc2626' : '#ffffff',
                                          color: p2 === 'R' ? '#ffffff' : '#dc2626',
                                          borderColor: '#dc2626',
                                        }}
                                      >
                                        R
                                      </Button>
                                      <Input
                                        size="small"
                                        value={row.sensitivity_pattern_2}
                                        onChange={(e) => handleSensitivityCellChange(idx, 'sensitivity_pattern_2', e.target.value)}
                                        placeholder="P2"
                                        style={{ fontSize: 11, fontWeight: 700 }}
                                      />
                                    </Space.Compact>
                                  </td>

                                  {/* Zone of Inhibition 2 */}
                                  <td style={{ padding: '6px' }}>
                                    <Input
                                      size="small"
                                      value={row.zone_of_inhibition_2}
                                      onChange={(e) => handleSensitivityCellChange(idx, 'zone_of_inhibition_2', e.target.value)}
                                      placeholder="mm"
                                      style={{ textAlign: 'center' }}
                                    />
                                  </td>

                                  {/* Diameter S */}
                                  <td style={{ padding: '6px' }}>
                                    <Input
                                      size="small"
                                      value={row.diameter_s}
                                      onChange={(e) => handleSensitivityCellChange(idx, 'diameter_s', e.target.value)}
                                      placeholder="S"
                                      style={{ textAlign: 'center', fontFamily: 'monospace' }}
                                    />
                                  </td>

                                  {/* Diameter MS */}
                                  <td style={{ padding: '6px' }}>
                                    <Input
                                      size="small"
                                      value={row.diameter_ms}
                                      onChange={(e) => handleSensitivityCellChange(idx, 'diameter_ms', e.target.value)}
                                      placeholder="MS"
                                      style={{ textAlign: 'center', fontFamily: 'monospace' }}
                                    />
                                  </td>

                                  {/* Diameter R */}
                                  <td style={{ padding: '6px' }}>
                                    <Input
                                      size="small"
                                      value={row.diameter_r}
                                      onChange={(e) => handleSensitivityCellChange(idx, 'diameter_r', e.target.value)}
                                      placeholder="R"
                                      style={{ textAlign: 'center', fontFamily: 'monospace' }}
                                    />
                                  </td>

                                  {/* Delete Row Action */}
                                  <td style={{ padding: '6px', textAlign: 'center' }}>
                                    <Button
                                      size="small"
                                      type="text"
                                      danger
                                      icon={<DeleteOutlined />}
                                      onClick={() => handleRemoveAntibiotic(idx)}
                                      title="Remove antibiotic row"
                                    />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>
                </>
              )}
            </>
          )}
        </>
      )}

      {/* ======================================================== */}
      {/* TAB 2: RESULTS REGISTRY & MANAGE (Requirement 1)         */}
      {/* ======================================================== */}
      {activeTab === 'registry' && (
        <div>
          <Card bordered={false} style={{ marginBottom: 16, border: '1px solid #e2e8f0', borderRadius: 8 }}>
            <Row gutter={[16, 16]} justify="space-between" align="middle">
              <Col xs={24} md={18}>
                <Space wrap>
                  <Input
                    placeholder="Search Bill #, Patient Name, Phone, Doctor..."
                    prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                    value={registrySearch}
                    onChange={(e) => setRegistrySearch(e.target.value)}
                    allowClear
                    style={{ width: 280 }}
                  />
                  <DatePicker.RangePicker
                    allowClear
                    placeholder={['From Date', 'To Date']}
                    value={registryDateRange}
                    onChange={(dates) => {
                      setRegistryDateRange(dates as any);
                      setRegistryPage(1);
                    }}
                    style={{ width: 250 }}
                  />
                  <Select
                    placeholder="All Statuses"
                    allowClear
                    style={{ width: 160 }}
                    value={registryStatus}
                    onChange={(v) => {
                      setRegistryStatus(v);
                      setRegistryPage(1);
                    }}
                    options={[
                      { label: 'Printed & Locked', value: 'Printed' },
                      { label: 'Completed', value: 'Completed' },
                      { label: 'Draft (Pending)', value: 'Draft' },
                    ]}
                  />
                  <Button icon={<ReloadOutlined />} onClick={() => loadResultsRegistry(registryPage, registryPageSize)} title="Refresh Results" />
                  {registryTotal > 12 && registryTotal <= 5000 && (
                    registryPageSize >= registryTotal ? (
                      <Button
                        icon={<OrderedListOutlined />}
                        onClick={() => {
                          setRegistryPage(1);
                          setRegistryPageSize(12);
                        }}
                      >
                        Paginate (12 / page)
                      </Button>
                    ) : (
                      <Button
                        type="dashed"
                        icon={<EyeOutlined />}
                        onClick={() => {
                          setRegistryPage(1);
                          setRegistryPageSize(registryTotal);
                        }}
                      >
                        View All on 1 Page ({registryTotal.toLocaleString()})
                      </Button>
                    )
                  )}
                </Space>
              </Col>

              <Col xs={24} md={6} style={{ textAlign: 'right' }}>
                <Button
                  type="primary"
                  icon={<ExperimentOutlined />}
                  onClick={() => setActiveTab('entry')}
                  style={{ background: '#0284c7' }}
                >
                  Go to Result Entry
                </Button>
              </Col>
            </Row>
          </Card>

          <Card bordered={false} style={{ border: '1px solid #e2e8f0', borderRadius: 8 }}>
            <Table
              rowKey="id"
              dataSource={registryResults}
              columns={registryColumns}
              loading={registryLoading}
              pagination={{
                current: registryPage,
                pageSize: registryPageSize,
                total: registryTotal,
                showSizeChanger: true,
                pageSizeOptions: registryPageSizeOptions,
                showTotal: (total, range) => `${range[0]}-${range[1]} of ${total.toLocaleString()} results`,
                onShowSizeChange: (_current, size) => {
                  setRegistryPage(1);
                  setRegistryPageSize(size);
                },
                onChange: (page, pageSize) => {
                  if (pageSize !== registryPageSize) {
                    setRegistryPage(1);
                    setRegistryPageSize(pageSize);
                  } else {
                    setRegistryPage(page);
                  }
                },
              }}
              size="middle"
              className="betterlab-table-bordered"
            />
          </Card>
        </div>
      )}


      {/* ======================================================== */}
      {/* MODALS: Amendment Override, Delete, Official Report Print */}
      {/* ======================================================== */}

      {/* Unlock / Amendment Override Warning Modal */}
      <Modal
        title={
          <Space>
            <ExclamationCircleOutlined style={{ color: '#f59e0b' }} />
            <span>Confirm Report Amendment</span>
          </Space>
        }
        open={amendModalVisible}
        onOk={handleConfirmAmendment}
        onCancel={() => setAmendModalVisible(false)}
        okText="Yes, Unlock & Amend"
        okButtonProps={{ danger: true }}
      >
        <p>
          This laboratory report has already been marked as <strong>PRINTED & LOCKED</strong>.
        </p>
        <p>
          Clinical lab compliance requires that revisions made after report delivery are
          strictly audited. If you proceed:
        </p>
        <ul>
          <li>The report will become temporarily editable.</li>
          <li>All previous vs. new values will be recorded in the Activity Monitor.</li>
          <li>The report will be re-locked upon subsequent save or print.</li>
        </ul>
        <p>Do you wish to unlock this report?</p>
      </Modal>

      {/* Delete Result Confirmation Modal */}
      <Modal
        title={
          <Space>
            <DeleteOutlined style={{ color: '#ef4444' }} />
            <span>Delete Laboratory Result Report</span>
          </Space>
        }
        open={deleteModalVisible}
        onOk={handleConfirmDelete}
        onCancel={() => {
          setDeleteModalVisible(false);
          setResultToDeleteId(null);
        }}
        okText="Yes, Delete Result"
        okButtonProps={{ danger: true }}
      >
        <p>
          Deleting this diagnostic report will unlock the bill, allowing you to modify test selections or cancel the bill if needed.
        </p>
        <p>All recorded parameter values for this report will be deleted. Are you sure?</p>
      </Modal>

      {/* Official TDC Lab Test Report Print Modal */}
      <Modal
        title={
          <Space>
            <span>Official Laboratory Test Report Preview</span>
            {printDepartment !== 'All' && (
              <Tag color="cyan">Department: {printDepartment}</Tag>
            )}
          </Space>
        }
        open={printModalVisible}
        onCancel={() => setPrintModalVisible(false)}
        width={850}
        footer={[
          <Button key="close" onClick={() => setPrintModalVisible(false)}>
            Close
          </Button>,
          <Select
            key="dept-select"
            value={printDepartment}
            onChange={(val) => setPrintDepartment(val)}
            style={{ width: 170, marginRight: 8 }}
            options={[
              { label: 'All Departments', value: 'All' },
              ...departments.map((d) => ({ label: d, value: d })),
            ]}
          />,
          <Button
            key="print"
            type="primary"
            icon={<PrinterOutlined />}
            onClick={triggerBrowserPrint}
            style={{ background: '#0284c7' }}
          >
            Print Report
          </Button>,
        ]}
      >
        <div
          ref={printAreaRef}
          style={{
            background: '#ffffff',
            padding: 32,
            border: '1px solid #e2e8f0',
            fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            color: '#0f172a',
          }}
        >
          {/* Header matching TDC layout */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '2px solid #0284c7',
              paddingBottom: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    fontSize: 28,
                    fontWeight: 900,
                    color: '#dc2626',
                    letterSpacing: 1,
                  }}
                >
                  TDC
                </span>
                <span
                  style={{
                    fontSize: 24,
                    fontWeight: 700,
                    color: '#0369a1',
                  }}
                >
                  Laboratory
                </span>
              </div>
              <div
                style={{
                  display: 'inline-block',
                  border: '1px solid #dc2626',
                  color: '#dc2626',
                  fontSize: 10,
                  fontWeight: 600,
                  padding: '1px 6px',
                  marginBottom: 4,
                }}
              >
                Sincere and Accurate
              </div>
              <div style={{ fontSize: 12, color: '#334155' }}>
                Near Thoniyakavu Temple, Krishna Building, N. Paravur - 683 513
              </div>
              <div style={{ fontSize: 12, color: '#334155' }}>
                Phone : 0484-2449405, Mob : 9447209405
              </div>
            </div>

            {/* TDC Logo Graphic */}
            <div
              style={{
                width: 90,
                height: 54,
                border: '3px solid #dc2626',
                background: '#0284c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: 22,
                letterSpacing: 2,
              }}
            >
              tdc
            </div>
          </div>

          {/* Report Title */}
          <div
            style={{
              textAlign: 'center',
              fontWeight: 800,
              fontSize: 16,
              letterSpacing: 1.5,
              textDecoration: 'underline',
              marginBottom: 16,
            }}
          >
            LABORATORY TEST REPORT
          </div>

          {/* Patient Details Banner matching image format */}
          <div
            style={{
              border: '1px solid #cbd5e1',
              padding: '8px 12px',
              fontSize: 13,
              marginBottom: 16,
              lineHeight: 1.7,
            }}
          >
            <Row>
              <Col span={8}>
                <strong>Patient :</strong> {activePatient?.name || 'Walk-in'}
              </Col>
              <Col span={8}>
                <strong>Age / Gender :</strong> {activePatient?.age_display || '-'} /{' '}
                {activePatient?.gender || '-'}
              </Col>
              <Col span={8}>
                <strong>Reg No :</strong> #{activeBillNo}
              </Col>
            </Row>
            <Row>
              <Col span={8}>
                <strong>Doctor :</strong> {activeDoctorName}
              </Col>
              <Col span={8}>
                <strong>Received :</strong> {formatDateTime(activeCreatedAt)}
              </Col>
              <Col span={8}>
                <strong>Report :</strong>{' '}
                {formatDateTime(
                  currentResult?.updated_at || currentResult?.created_at || new Date()
                )}
              </Col>
            </Row>
          </div>

          {/* Department Header */}
          <div
            style={{
              textAlign: 'center',
              fontWeight: 700,
              fontSize: 13,
              letterSpacing: 1,
              textDecoration: 'underline',
              marginBottom: 12,
            }}
          >
            DEPARTMENT OF{' '}
            {printDepartment === 'All'
              ? departments.length === 1
                ? departments[0].toUpperCase()
                : 'BIOCHEMISTRY & CLINICAL PATHOLOGY'
              : printDepartment.toUpperCase()}
          </div>

          {/* Report Observations Table */}
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 13,
              marginBottom: 24,
            }}
          >
            <thead>
              <tr style={{ borderBottom: '2px solid #0f172a', textAlign: 'left' }}>
                <th style={{ padding: '6px 4px', width: '40%' }}>Name of Test</th>
                <th style={{ padding: '6px 4px', width: '24%' }}>Result</th>
                <th style={{ padding: '6px 4px', width: '24%' }}>Referance Range</th>
                <th style={{ padding: '6px 4px', width: '12%' }}>Unit</th>
              </tr>
            </thead>
            <tbody>
              {printedObservations.map((item, idx) => (
                <tr
                  key={idx}
                  style={{
                    borderBottom: '1px dotted #e2e8f0',
                    background: 'transparent',
                  }}
                >
                  <td style={{ padding: '8px 4px', fontWeight: 600 }}>
                    {item.parameter_name}
                  </td>
                  <td
                    style={{
                      padding: '8px 4px',
                      fontWeight: item.is_abnormal ? 800 : 500,
                      color: '#000000',
                    }}
                  >
                    : {item.result_value || 'Pending'}
                  </td>
                  <td style={{ padding: '8px 4px', color: '#334155', fontSize: 12 }}>
                    {item.ref_range || '-'}
                  </td>
                  <td style={{ padding: '8px 4px', color: '#64748b', fontSize: 12, fontFamily: 'monospace' }}>
                    {item.unit || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {notes && (
            <div style={{ fontSize: 12, fontStyle: 'italic', marginBottom: 20 }}>
              <strong>Remarks:</strong> {notes}
            </div>
          )}

          {/* End of report & Signature line */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              marginTop: 40,
              paddingTop: 20,
            }}
          >
            <div style={{ fontSize: 11, color: '#64748b' }}>
              --- End of Diagnostic Report ---
            </div>
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  fontWeight: 700,
                  fontStyle: 'italic',
                  color: '#0369a1',
                  minHeight: 20,
                  fontSize: 14,
                }}
              >
                {technicianName || currentResult?.technician_name || ''}
              </div>
              <div
                style={{
                  borderTop: '1px solid #94a3b8',
                  width: 140,
                  paddingTop: 4,
                  fontSize: 12,
                }}
              >
                Technician
              </div>
            </div>
          </div>

          {/* Footer strip */}
          <div
            style={{
              borderTop: '2px solid #0284c7',
              marginTop: 30,
              paddingTop: 8,
              fontSize: 11,
              display: 'flex',
              justifyContent: 'space-between',
              color: '#334155',
            }}
          >
            <div>
              Working Hours : 6.00 AM to 6.00 PM, Sunday 6.30 AM to 12.00 noon
            </div>
            <div>Email : tdc.nparavur@gmail.com</div>
          </div>
        </div>
      </Modal>

      {/* ======================================================== */}
      {/* Official Microbiology / Culture & Sensitivity Print Modal*/}
      {/* Requirement: Print button for this page separately       */}
      {/* ======================================================== */}
      <Modal
        title={
          <Space>
            <MedicineBoxOutlined style={{ color: '#7c3aed' }} />
            <span>Official Microbiology Culture & Sensitivity Report Preview</span>
            <Tag color="purple">Microbiology</Tag>
          </Space>
        }
        open={printMedicineModalVisible}
        onCancel={() => setPrintMedicineModalVisible(false)}
        width={850}
        footer={[
          <Button key="close" onClick={() => setPrintMedicineModalVisible(false)}>
            Close
          </Button>,
          <Button
            key="print"
            type="primary"
            icon={<PrinterOutlined />}
            onClick={() => window.print()}
            style={{ background: '#7c3aed', borderColor: '#7c3aed' }}
          >
            Print Culture & Sensitivity Report
          </Button>,
        ]}
      >
        <div
          ref={printMedicineAreaRef}
          style={{
            background: '#ffffff',
            padding: 32,
            border: '1px solid #e2e8f0',
            fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            color: '#0f172a',
          }}
        >
          {/* Header matching TDC layout */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '2px solid #7c3aed',
              paddingBottom: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    fontSize: 28,
                    fontWeight: 900,
                    color: '#dc2626',
                    letterSpacing: 1,
                  }}
                >
                  TDC
                </span>
                <span
                  style={{
                    fontSize: 24,
                    fontWeight: 700,
                    color: '#7c3aed',
                  }}
                >
                  Laboratory
                </span>
              </div>
              <div
                style={{
                  display: 'inline-block',
                  border: '1px solid #dc2626',
                  color: '#dc2626',
                  fontSize: 10,
                  fontWeight: 600,
                  padding: '1px 6px',
                  marginBottom: 4,
                }}
              >
                Sincere and Accurate
              </div>
              <div style={{ fontSize: 12, color: '#334155' }}>
                Near Thoniyakavu Temple, Krishna Building, N. Paravur - 683 513
              </div>
              <div style={{ fontSize: 12, color: '#334155' }}>
                Phone : 0484-2449405, Mob : 9447209405
              </div>
            </div>

            {/* TDC Logo Graphic */}
            <div
              style={{
                width: 90,
                height: 54,
                border: '3px solid #dc2626',
                background: '#7c3aed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: 22,
                letterSpacing: 2,
              }}
            >
              tdc
            </div>
          </div>

          {/* Department and Report Title */}
          <div
            style={{
              textAlign: 'center',
              fontWeight: 700,
              fontSize: 13,
              letterSpacing: 1.5,
              color: '#6d28d9',
              marginBottom: 4,
            }}
          >
            DEPARTMENT OF CLINICAL MICROBIOLOGY
          </div>
          <div
            style={{
              textAlign: 'center',
              fontWeight: 800,
              fontSize: 16,
              letterSpacing: 1.5,
              textDecoration: 'underline',
              marginBottom: 16,
            }}
          >
            CULTURE & ANTIBIOTIC SUSCEPTIBILITY REPORT
          </div>

          {/* Patient Details Banner */}
          <div
            style={{
              border: '1px solid #cbd5e1',
              padding: '8px 12px',
              fontSize: 13,
              marginBottom: 16,
              lineHeight: 1.7,
            }}
          >
            <Row>
              <Col span={8}>
                <strong>Patient :</strong> {activePatient?.name || 'Walk-in'}
              </Col>
              <Col span={8}>
                <strong>Age / Gender :</strong> {activePatient?.age_display || '-'} /{' '}
                {activePatient?.gender || '-'}
              </Col>
              <Col span={8}>
                <strong>Reg No :</strong> #{activeBillNo}
              </Col>
            </Row>
            <Row>
              <Col span={8}>
                <strong>Doctor :</strong> {activeDoctorName}
              </Col>
              <Col span={8}>
                <strong>Received :</strong> {formatDateTime(activeCreatedAt)}
              </Col>
              <Col span={8}>
                <strong>Report :</strong>{' '}
                {formatDateTime(
                  currentResult?.updated_at || currentResult?.created_at || new Date()
                )}
              </Col>
            </Row>
          </div>

          {/* Specimen and Examination Details */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              padding: '10px 14px',
              borderRadius: 4,
              marginBottom: 16,
              fontSize: 13,
              lineHeight: 1.8,
            }}
          >
            <Row>
              <Col span={12}>
                <strong>Specimen :</strong> {cultureSpecimen || 'Not Specified'}
              </Col>
              <Col span={12}>
                <strong>Incubation :</strong> Aerobic at 37°C for 48 Hours
              </Col>
            </Row>
            <Row>
              <Col span={12}>
                <strong>Colony Count :</strong> {cultureColonyCount || '-'}
              </Col>
              <Col span={12}>
                <strong>Culture Growth :</strong> {cultureGrowth || 'Significant Growth'}
              </Col>
            </Row>
            <Row style={{ marginTop: 4 }}>
              <Col span={24}>
                <strong>Organism(s) Isolated :</strong>{' '}
                <span style={{ fontWeight: 700, color: '#0f172a' }}>
                  {[cultureOrganism1, cultureOrganism2, cultureOrganism3].filter(Boolean).join(' • ') || 'No organism specified'}
                </span>
              </Col>
            </Row>
          </div>

          {/* Antibiotic Sensitivity Table */}
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8, color: '#334155' }}>
            ANTIBIOTIC SUSCEPTIBILITY TEST (CLSI Breakpoints):
          </div>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 12,
              marginBottom: 20,
            }}
          >
            <thead>
              <tr style={{ borderBottom: '2px solid #0f172a', textAlign: 'left', background: '#f8fafc' }}>
                <th style={{ padding: '6px 4px', width: '6%', textAlign: 'center' }}>Sl</th>
                <th style={{ padding: '6px 4px', width: '32%' }}>Antibiotic</th>
                <th style={{ padding: '6px 4px', width: '22%' }}>Sensitivity Result</th>
                <th style={{ padding: '6px 4px', width: '16%', textAlign: 'center' }}>Zone of Inhibition</th>
                <th style={{ padding: '6px 4px', width: '24%', textAlign: 'center' }}>CLSI Diameters (S | MS | R)</th>
              </tr>
            </thead>
            <tbody>
              {sensitivities.map((item, idx) => {
                const pat = (item.sensitivity_pattern_1 || '').toUpperCase();
                let badgeColor = '#475569';
                let label = pat || '-';
                if (pat === 'S' || (pat.includes('SENSITIVE') && !pat.includes('MOD'))) {
                  badgeColor = '#059669';
                  label = 'SENSITIVE (S)';
                } else if (pat === 'MS' || pat.includes('MOD') || pat === 'I') {
                  badgeColor = '#d97706';
                  label = 'MOD. SENSITIVE (MS)';
                } else if (pat === 'R' || pat.includes('RESISTANT')) {
                  badgeColor = '#dc2626';
                  label = 'RESISTANT (R)';
                }

                return (
                  <tr
                    key={idx}
                    style={{
                      borderBottom: '1px dotted #e2e8f0',
                    }}
                  >
                    <td style={{ padding: '6px 4px', textAlign: 'center', color: '#64748b' }}>
                      {idx + 1}
                    </td>
                    <td style={{ padding: '6px 4px', fontWeight: 600 }}>
                      {item.antibiotic_name}
                    </td>
                    <td style={{ padding: '6px 4px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '2px 8px',
                          borderRadius: 4,
                          fontWeight: 700,
                          fontSize: 11,
                          color: '#ffffff',
                          background: badgeColor,
                        }}
                      >
                        {label}
                      </span>
                    </td>
                    <td style={{ padding: '6px 4px', textAlign: 'center', fontFamily: 'monospace' }}>
                      {item.zone_of_inhibition_1 ? `${item.zone_of_inhibition_1} mm` : '-'}
                    </td>
                    <td style={{ padding: '6px 4px', textAlign: 'center', color: '#64748b', fontSize: 11, fontFamily: 'monospace' }}>
                      {item.diameter_s || '-'} | {item.diameter_ms || '-'} | {item.diameter_r || '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Clinical Method Disclaimer */}
          <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.6, marginBottom: 24 }}>
            <div>* Method: Kirby-Bauer Disc Diffusion Technique conforming to CLSI (Clinical and Laboratory Standards Institute) guidelines.</div>
            <div>* S: Sensitive | MS / I: Moderately Sensitive (Intermediate) | R: Resistant.</div>
            <div>* Advised to correlate with clinical presentation, site of infection, and dosage before administration of antibiotics.</div>
          </div>

          {/* End of report & Signature line */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              marginTop: 30,
              paddingTop: 16,
            }}
          >
            <div style={{ fontSize: 11, color: '#64748b' }}>
              --- End of Microbiology Report ---
            </div>
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  fontWeight: 700,
                  fontStyle: 'italic',
                  color: '#7c3aed',
                  minHeight: 20,
                  fontSize: 14,
                }}
              >
                {technicianName || currentResult?.technician_name || ''}
              </div>
              <div
                style={{
                  borderTop: '1px solid #94a3b8',
                  width: 160,
                  paddingTop: 4,
                  fontSize: 12,
                }}
              >
                Medical Microbiologist / Pathologist
              </div>
            </div>
          </div>

          {/* Footer strip */}
          <div
            style={{
              borderTop: '2px solid #7c3aed',
              marginTop: 30,
              paddingTop: 8,
              fontSize: 11,
              display: 'flex',
              justifyContent: 'space-between',
              color: '#334155',
            }}
          >
            <div>Working Hours : 6.00 AM to 6.00 PM, Sunday 6.30 AM to 12.00 noon</div>
            <div>Email : tdc.nparavur@gmail.com</div>
          </div>
        </div>
      </Modal>
    </div>
  );
};
