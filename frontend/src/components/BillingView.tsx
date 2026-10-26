import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Card,
  Tabs,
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
  Statistic,
  message,
  Tooltip,
  Modal,
  DatePicker,
  AutoComplete,
  Alert,
  Radio,
  Spin,
} from 'antd';
import {
  FileTextOutlined,
  SearchOutlined,
  PlusOutlined,
  DeleteOutlined,
  PrinterOutlined,
  EyeOutlined,
  OrderedListOutlined,
  CloseCircleOutlined,
  ExperimentOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  MedicineBoxOutlined,
  CalendarOutlined,
  EditOutlined,
  RollbackOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { LabTest, LabTestParameter, Doctor, Patient, Bill, PrintTemplate } from '../api/client';
import {
  getLabTests,
  getDoctors,
  getPatients,
  getNextBillNumber,
  createBill,
  updateBill,
  getBills,
  cancelBill,
  deleteBill,
  getPrintTemplates,
} from '../api/client';
import { AgeInputPopover, formatAge } from './AgeInputPopover';
import { PrintDocumentRenderer } from './PrintDocumentRenderer';

const { Text } = Typography;

interface BillLineItem {
  key: string;
  testId: number;
  testCode: string;
  testName: string;
  testClass: string;
  rate: number;
  parametersCount: number;
  parameters: LabTestParameter[];
}

interface BillingViewProps {
  isAdmin: boolean;
  onNavigateToResults?: (billId: number) => void;
}

export const BillingView: React.FC<BillingViewProps> = ({ isAdmin, onNavigateToResults }) => {
  const [activeTab, setActiveTab] = useState('new-bill');

  // Master Data
  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [doctorsList, setDoctorsList] = useState<Doctor[]>([]);
  const [nextBillNo, setNextBillNo] = useState<number>(20260001);

  // Settings State (Read from localStorage, managed in dedicated Settings sidebar tab)
  const [allowPastBillDate, setAllowPastBillDate] = useState<boolean>(() => {
    return localStorage.getItem('betterlab_allow_past_date') === 'true';
  });
  const [enableSyringeCharge, setEnableSyringeCharge] = useState<boolean>(() => {
    const val = localStorage.getItem('betterlab_enable_syringe');
    return val === null ? true : val === 'true';
  });
  const [genderOptions, setGenderOptions] = useState<string[]>(() => {
    const saved = localStorage.getItem('betterlab_gender_options');
    return saved ? JSON.parse(saved) : ['Female', 'Male', 'Prefer not to disclose'];
  });

  // Editing Mode State
  const [editingBillId, setEditingBillId] = useState<number | null>(null);
  const [editingBillNo, setEditingBillNo] = useState<number | null>(null);

  // Form State for Bill (Defaults to null per user request)
  const [patientName, setPatientName] = useState('');
  const [patientId, setPatientId] = useState<number | undefined>(undefined);
  const [patientSearchOptions, setPatientSearchOptions] = useState<{ value: string; patient: Patient }[]>([]);
  const [ageYears, setAgeYears] = useState<number | null>(null);
  const [ageMonths, setAgeMonths] = useState<number | null>(null);
  const [ageDays, setAgeDays] = useState<number | null>(null);
  const [gender, setGender] = useState('Female');
  const [phone, setPhone] = useState('');
  const [phoneSearchOptions, setPhoneSearchOptions] = useState<{ value: string; patient: Patient }[]>([]);

  const [selectedDoctorId, setSelectedDoctorId] = useState<number | undefined>(undefined);
  const [billDate, setBillDate] = useState<Dayjs>(dayjs());

  const [billItems, setBillItems] = useState<BillLineItem[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<number | undefined>(undefined);

  // Financial Amounts (Default received is null per user request)
  const [syringeAmount, setSyringeAmount] = useState<number>(0);
  const [discount, setDiscount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<string>('Cash'); // Default Cash
  const [paidAmount, setPaidAmount] = useState<number | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [closeConfirmVisible, setCloseConfirmVisible] = useState(false);

  // Saved Bill State (Preview is disabled unless save is done!)
  const [savedBill, setSavedBill] = useState<Bill | null>(null);

  // Registry / Manage Bills State
  const [bills, setBills] = useState<Bill[]>([]);
  const [billsLoading, setBillsLoading] = useState(false);
  const [registrySearch, setRegistrySearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [registryStatus, setRegistryStatus] = useState<string | undefined>(undefined);
  const [registryDateRange, setRegistryDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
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

  // Cancellation Modal
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [billToCancel, setBillToCancel] = useState<Bill | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Bill Slip Print / Preview Modal
  const [previewModalVisible, setPreviewModalVisible] = useState(false);
  const [billToPreview, setBillToPreview] = useState<any | null>(null);
  const [billTemplates, setBillTemplates] = useState<PrintTemplate[]>([]);
  const [selectedBillTemplate, setSelectedBillTemplate] = useState<PrintTemplate | null>(null);
  const [stationeryOverride, setStationeryOverride] = useState<boolean | undefined>(undefined);

  const loadBillTemplates = async () => {
    try {
      const list = await getPrintTemplates('bill');
      setBillTemplates(list);
      const active = list.find((t) => t.is_default) || list[0] || null;
      setSelectedBillTemplate(active);
    } catch (err) {
      console.error('Failed to load bill print templates', err);
    }
  };

  useEffect(() => {
    loadBillTemplates();
  }, []);

  // Keyboard navigation refs
  const patientNameRef = useRef<any>(null);
  const genderRef = useRef<any>(null);
  const ageInputRef = useRef<any>(null);
  const phoneRef = useRef<any>(null);
  const doctorRef = useRef<any>(null);
  const testSearchRef = useRef<any>(null);
  const syringeRef = useRef<any>(null);
  const discountRef = useRef<any>(null);
  const paymentModeRef = useRef<any>(null);
  const paidAmountRef = useRef<any>(null);
  const saveBtnRef = useRef<any>(null);

  // Auto-focus on Patient Name & reload settings whenever activeTab is 'new-bill'
  useEffect(() => {
    if (activeTab === 'new-bill') {
      setAllowPastBillDate(localStorage.getItem('betterlab_allow_past_date') === 'true');
      const sVal = localStorage.getItem('betterlab_enable_syringe');
      setEnableSyringeCharge(sVal === null ? true : sVal === 'true');
      const gVal = localStorage.getItem('betterlab_gender_options');
      if (gVal) {
        try {
          const parsed = JSON.parse(gVal);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setGenderOptions(parsed);
          }
        } catch {
          // silent
        }
      }
      setTimeout(() => {
        patientNameRef.current?.focus();
      }, 100);
    }
  }, [activeTab]);

  // Load masters & next bill number
  const loadInitialData = async () => {
    try {
      const [tests, docs, nextNum] = await Promise.all([
        getLabTests(),
        getDoctors({ active_only: true }),
        getNextBillNumber(),
      ]);
      setLabTests(tests);
      setDoctorsList(docs);
      setNextBillNo(nextNum.next_bill_no);

      const selfDoc = docs.find((d) => d.name.toUpperCase() === 'SELF');
      if (selfDoc) {
        setSelectedDoctorId(selfDoc.id);
      }
    } catch {
      message.error('Failed to load billing masters');
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Autocomplete patient search by name
  const handlePatientNameSearch = async (query: string) => {
    setPatientName(query);
    setPatientId(undefined); // user is modifying name, reset patientId
    setSavedBill(null); // invalidate saved bill
    if (query.trim().length >= 2) {
      try {
        const matches = await getPatients({ search: query.trim(), limit: 10 });
        setPatientSearchOptions(
          matches.map((p) => ({
            value: p.name,
            patient: p,
          }))
        );
      } catch {
        // silent
      }
    } else {
      setPatientSearchOptions([]);
    }
  };

  // Autocomplete patient search by phone
  const handlePhoneSearch = async (query: string) => {
    setPhone(query);
    setSavedBill(null);
    if (query.trim().length >= 3) {
      try {
        const matches = await getPatients({ search: query.trim(), limit: 10 });
        setPhoneSearchOptions(
          matches.map((p) => ({
            value: p.phone || '',
            patient: p,
          }))
        );
      } catch {
        // silent
      }
    } else {
      setPhoneSearchOptions([]);
    }
  };

  // Auto-populate when an existing customer is selected
  const handleSelectExistingPatient = (selectedPatient: Patient) => {
    setPatientName(selectedPatient.name);
    setPatientId(selectedPatient.id);
    setAgeYears(selectedPatient.age_years || null);
    setAgeMonths(selectedPatient.age_months || null);
    setAgeDays(selectedPatient.age_days || null);
    if (genderOptions.includes(selectedPatient.gender)) {
      setGender(selectedPatient.gender);
    }
    setPhone(selectedPatient.phone || '');
    setSavedBill(null);
    message.success(`Loaded existing patient record: ${selectedPatient.name}`);
  };

  // Financial Calculations
  const subTotal = billItems.reduce((acc, item) => acc + item.rate, 0);
  const activeSyringeAmount = enableSyringeCharge ? Math.max(0, syringeAmount || 0) : 0;
  const activeDiscount = Math.max(0, discount || 0);
  const totalPayable = Math.max(0, subTotal + activeSyringeAmount - activeDiscount);

  // User enters received amount (null by default)
  const actualReceived = paidAmount ?? 0;
  const changeToReturn = actualReceived > totalPayable ? actualReceived - totalPayable : 0;
  const dueAmount = actualReceived < totalPayable ? totalPayable - actualReceived : 0;

  // Add Test to Line Items (With included parameters)
  const handleAddTest = (testId: number) => {
    const test = labTests.find((t) => t.id === testId);
    if (!test) return;

    if (billItems.some((i) => i.testId === test.id)) {
      message.warning(`"${test.test_name}" is already included on this bill.`);
      return;
    }

    const newItem: BillLineItem = {
      key: `${test.id}-${Date.now()}`,
      testId: test.id,
      testCode: test.test_code,
      testName: test.test_name,
      testClass: test.test_class,
      rate: test.total_amount,
      parametersCount: test.parameters?.length || 0,
      parameters: test.parameters || [],
    };

    setBillItems((prev) => [...prev, newItem]);
    setSelectedTestId(undefined);
    setSavedBill(null); // invalidate saved state

    // Keep focus in testSearchRef so next test can be entered immediately
    setTimeout(() => {
      testSearchRef.current?.focus();
    }, 60);
  };

  const handleRemoveItem = (key: string) => {
    setBillItems((prev) => prev.filter((item) => item.key !== key));
    setSavedBill(null);
  };

  // Reset/Clear Form
  const resetForm = async () => {
    setEditingBillId(null);
    setEditingBillNo(null);
    setPatientName('');
    setPatientId(undefined);
    setAgeYears(null);
    setAgeMonths(null);
    setAgeDays(null);
    setGender(genderOptions[0] || 'Female');
    setPhone('');
    setBillDate(dayjs());
    setBillItems([]);
    setSyringeAmount(0);
    setDiscount(0);
    setPaymentMode('Cash');
    setPaidAmount(null);
    setSavedBill(null);

    try {
      const nextNum = await getNextBillNumber();
      setNextBillNo(nextNum.next_bill_no);
    } catch {
      // silent
    }
  };

  // Close Action with Confirmation if Dirty
  const handleCloseForm = () => {
    const hasData = patientName.trim() !== '' || billItems.length > 0 || phone.trim() !== '';
    if (hasData) {
      setCloseConfirmVisible(true);
    } else {
      resetForm();
    }
  };

  // Save / Update Bill Action
  const handleSaveBill = async (andPrintDirect: boolean = false): Promise<Bill | null> => {
    if (!patientName.trim()) {
      message.error('Please enter the patient name.');
      patientNameRef.current?.focus();
      return null;
    }
    if (!selectedDoctorId) {
      message.error('Please select a referring doctor (or SELF).');
      return null;
    }
    if (billItems.length === 0) {
      message.error('Please add at least one test to the bill.');
      return null;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        patient_id: patientId,
        patient: {
          name: patientName.trim(),
          age_years: ageYears || 0,
          age_months: ageMonths || 0,
          age_days: ageDays || 0,
          gender: gender,
          phone: phone.trim(),
          address: '',
        },
        doctor_id: selectedDoctorId,
        bill_date: allowPastBillDate ? billDate.toISOString() : undefined,
        items: billItems.map((i) => ({
          lab_test_id: i.testId,
          rate: i.rate,
        })),
        syringe_amount: activeSyringeAmount,
        discount: activeDiscount,
        tendered_amount: actualReceived,
        paid_amount: Math.min(actualReceived, totalPayable),
        payment_mode: paymentMode,
        user_name: isAdmin ? 'Admin' : 'Staff',
      };

      let resultBill: Bill;
      if (editingBillId) {
        // Update existing bill
        resultBill = await updateBill(editingBillId, payload);
        message.success(`Bill #${resultBill.bill_no} updated successfully!`);
      } else {
        // Create new bill
        resultBill = await createBill(payload);
        message.success(`Bill #${resultBill.bill_no} registered successfully!`);
      }

      // Mark as saved so Preview is now enabled!
      setSavedBill(resultBill);
      setBillToPreview(resultBill);

      if (andPrintDirect) {
        setStationeryOverride(undefined);
        await loadBillTemplates();
        setPreviewModalVisible(true);
        setTimeout(() => window.print(), 350);
      }

      loadBills();
      return resultBill;
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to save laboratory bill');
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  // Preview Bill (Enabled only once save is done!)
  const handleOpenPreviewModal = async () => {
    if (!savedBill) {
      message.warning('Please save the bill first before previewing.');
      return;
    }
    setBillToPreview(savedBill);
    setStationeryOverride(undefined);
    await loadBillTemplates();
    setPreviewModalVisible(true);
  };

  // Start Editing Existing Bill from Registry
  const handleStartEditBill = (bill: Bill) => {
    if (bill.is_locked) {
      Modal.warning({
        title: 'Cannot Edit Bill',
        content: `Diagnostic results have already been generated for Bill #${bill.bill_no}. You must delete the result report before test selections or billing details can be altered.`,
      });
      return;
    }

    if (bill.is_cancelled) {
      message.error(`Cannot edit Bill #${bill.bill_no}: this bill is cancelled.`);
      return;
    }

    // Populate billing form
    setEditingBillId(bill.id);
    setEditingBillNo(bill.bill_no);
    setPatientName(bill.patient?.name || '');
    setPatientId(bill.patient_id);
    setAgeYears(bill.patient?.age_years || null);
    setAgeMonths(bill.patient?.age_months || null);
    setAgeDays(bill.patient?.age_days || null);
    if (genderOptions.includes(bill.patient?.gender || '')) {
      setGender(bill.patient?.gender || 'Female');
    }
    setPhone(bill.patient?.phone || '');
    setSelectedDoctorId(bill.doctor_id);
    if (bill.bill_date || bill.created_at) {
      setBillDate(dayjs(bill.bill_date || bill.created_at));
    }

    // Map line items with parameters
    const mappedItems: BillLineItem[] = bill.items.map((it) => {
      const fullTest = labTests.find((t) => t.id === it.lab_test_id);
      return {
        key: `${it.lab_test_id}-${Date.now()}-${Math.random()}`,
        testId: it.lab_test_id,
        testCode: it.test_code,
        testName: it.test_name,
        testClass: it.test_class,
        rate: it.rate,
        parametersCount: fullTest?.parameters?.length || 0,
        parameters: fullTest?.parameters || [],
      };
    });
    setBillItems(mappedItems);

    setSyringeAmount(bill.syringe_amount || 0);
    setDiscount(bill.discount || 0);
    setPaymentMode(bill.payment_mode || 'Cash');
    setPaidAmount(bill.paid_amount);

    setSavedBill(bill); // existing bill is saved
    setActiveTab('new-bill');
    message.info(`Loaded Bill #${bill.bill_no} for editing.`);
  };

  // Load Bills Registry
  const loadBills = async (page = registryPage, pageSize = registryPageSize) => {
    try {
      setBillsLoading(true);
      const fromDate = registryDateRange?.[0] ? registryDateRange[0].format('YYYY-MM-DD') : undefined;
      const toDate = registryDateRange?.[1] ? registryDateRange[1].format('YYYY-MM-DD') : undefined;
      const res = await getBills({
        search: debouncedSearch.trim() || undefined,
        status: registryStatus || undefined,
        from_date: fromDate,
        to_date: toDate,
        include_cancelled: true,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      });
      setBills(res.items);
      setRegistryTotal(res.total);
    } catch {
      message.error('Failed to load registered bills');
    } finally {
      setBillsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'registry') {
      loadBills(registryPage, registryPageSize);
    }
  }, [activeTab, debouncedSearch, registryStatus, registryDateRange, registryPage, registryPageSize]);


  // Cancellation Execution
  const handleConfirmCancel = async () => {
    if (!billToCancel) return;
    if (!cancelReason.trim()) {
      message.error('Cancellation reason is required.');
      return;
    }
    try {
      await cancelBill(billToCancel.id, {
        reason: cancelReason.trim(),
        user_name: isAdmin ? 'Admin' : 'Staff',
      });
      message.success(`Bill #${billToCancel.bill_no} successfully cancelled.`);
      setCancelModalVisible(false);
      setBillToCancel(null);
      setCancelReason('');
      loadBills();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to cancel bill');
    }
  };

  // Sequence-Safe Hard Deletion Execution
  const handleConfirmDelete = async (billId: number) => {
    try {
      const res = await deleteBill(billId, isAdmin ? 'Admin' : 'Staff');
      message.success(res.message);
      loadBills();
      const nextNum = await getNextBillNumber();
      setNextBillNo(nextNum.next_bill_no);
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to delete bill');
    }
  };

  // Global Keyboard Shortcuts for Billing View
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if modals are open
      if (cancelModalVisible || previewModalVisible) return;

      if (e.key === 'F5') {
        e.preventDefault();
        resetForm();
        setTimeout(() => patientNameRef.current?.focus(), 80);
      } else if (e.key === 'F2' || (e.ctrlKey && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        testSearchRef.current?.focus();
      } else if (e.key === 'F12') {
        e.preventDefault();
        patientNameRef.current?.focus();
      } else if (e.key === 'F6') {
        e.preventDefault();
        if (billItems.length > 0 && !isSubmitting) {
          handleSaveBill(true);
        }
      } else if (e.ctrlKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (billItems.length > 0 && !isSubmitting) {
          handleSaveBill(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [billItems, isSubmitting, cancelModalVisible, previewModalVisible]);

  // Crisp Table Columns for Line Items (Bordered layout & Parameters listing)
  const itemColumns = [
    {
      title: 'Sl',
      key: 'sl',
      width: 45,
      align: 'center' as const,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: 'Test Code',
      dataIndex: 'testCode',
      key: 'testCode',
      width: 95,
      render: (code: string) => <Tag color="blue" style={{ fontWeight: 600 }}>{code}</Tag>,
    },
    {
      title: 'Investigation / Test Profile',
      dataIndex: 'testName',
      key: 'testName',
      render: (name: string, record: BillLineItem) => (
        <div style={{ padding: '2px 0' }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{name}</div>

          {/* Sub-items with individual prices */}
          {record.parameters && record.parameters.length > 0 && (
            <div style={{ marginTop: 2, paddingLeft: 8, fontSize: 12, color: '#475569' }}>
              {record.parameters.map((p, idx) => (
                <div
                  key={p.id || idx}
                  style={{
                    padding: '1px 0',
                    lineHeight: '20px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span>- {p.parameter || (p as any).parameter_name}</span>
                  {isAdmin && (
                    <span style={{ color: '#0284c7', fontSize: 11, fontWeight: 600 }}>
                      (₹{(p.rate ?? 0).toFixed(2)})
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Rate (₹)',
      dataIndex: 'rate',
      key: 'rate',
      width: 120,
      align: 'right' as const,
      render: (rate: number, record: BillLineItem) => (
        <div style={{ padding: '2px 0' }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
            {isAdmin ? `₹${rate.toFixed(2)}` : '₹ •••'}
          </div>
          {record.parameters && record.parameters.length > 0 && (
            <div style={{ marginTop: 2, fontSize: 12, color: '#64748b' }}>
              {record.parameters.map((p, idx) => (
                <div key={p.id || idx} style={{ padding: '1px 0', lineHeight: '20px' }}>
                  {isAdmin ? `₹${(p.rate ?? 0).toFixed(2)}` : '•••'}
                </div>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      width: 65,
      align: 'center' as const,
      render: (_: any, record: BillLineItem) => (
        <Button
          type="text"
          danger
          size="small"
          icon={<DeleteOutlined />}
          onClick={() => handleRemoveItem(record.key)}
          title="Remove investigation from bill"
        />
      ),
    },
  ];

  // Bills Registry Table Columns
  const registryColumns = [
    {
      title: 'Bill #',
      dataIndex: 'bill_no',
      key: 'bill_no',
      width: 110,
      render: (no: number, record: Bill) => (
        <Text strong code style={{ textDecoration: record.is_cancelled ? 'line-through' : 'none' }}>
          #{no}
        </Text>
      ),
    },
    {
      title: 'Date & Time',
      key: 'bill_date',
      width: 140,
      render: (_: any, record: Bill) => {
        const rawDate = record.bill_date || record.created_at;
        if (!rawDate) return '-';
        const d = dayjs(rawDate);
        return (
          <div>
            <div style={{ fontWeight: 500 }}>{d.format('DD-MMM-YYYY')}</div>
            <div style={{ fontSize: 11, color: '#64748b' }}>{d.format('hh:mm A')}</div>
          </div>
        );
      },
    },
    {
      title: 'Patient Name',
      key: 'patient',
      render: (_: any, record: Bill) => (
        <div>
          <Text strong>{record.patient?.name || 'Walk-in'}</Text>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {record.patient?.age_display} • {record.patient?.gender}
          </div>
        </div>
      ),
    },
    { title: 'Ref Doctor', dataIndex: 'doctor_name', key: 'doctor_name', width: 140 },
    {
      title: 'Tests Included',
      key: 'items',
      render: (_: any, record: Bill) => (
        <span style={{ fontSize: 12 }}>
          {record.items.map((i) => i.test_name).join(', ') || '-'}
        </span>
      ),
    },
    {
      title: 'Total (₹)',
      dataIndex: 'total_amount',
      key: 'total_amount',
      width: 100,
      render: (amt: number, record: Bill) => {
        if (!isAdmin) return <Tag color="default">₹ •••</Tag>;
        return (
          <Text strong style={{ color: record.is_cancelled ? '#94a3b8' : '#059669' }}>
            ₹{amt.toFixed(2)}
          </Text>
        );
      },
    },
    {
      title: 'Status',
      key: 'status',
      width: 105,
      render: (_: any, record: Bill) => {
        if (record.is_cancelled) return <Tag color="error">CANCELLED</Tag>;
        const colors: Record<string, string> = { Paid: 'green', Partial: 'gold', Due: 'red' };
        return <Tag color={colors[record.status] || 'default'}>{record.status}</Tag>;
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 190,
      render: (_: any, record: Bill) => (
        <Space size="small">
          {/* Requirement 8: Edit Bill */}
          {!record.is_cancelled && (
            <Tooltip title={record.is_locked ? 'Results generated (Delete results to edit)' : 'Edit Bill'}>
              <Button
                type="text"
                size="small"
                disabled={record.is_locked}
                icon={<EditOutlined style={{ color: record.is_locked ? '#94a3b8' : '#0284c7' }} />}
                onClick={() => handleStartEditBill(record)}
              />
            </Tooltip>
          )}

          {/* Preview / Print */}
          <Tooltip title="Preview & Print Receipt">
            <Button
              type="text"
              size="small"
              icon={<PrinterOutlined />}
              onClick={async () => {
                setBillToPreview(record);
                setStationeryOverride(undefined);
                await loadBillTemplates();
                setPreviewModalVisible(true);
              }}
            />
          </Tooltip>

          {/* Enter Results */}
          {!record.is_cancelled && onNavigateToResults && (
            <Tooltip title="Enter Diagnostic Results">
              <Button
                type="text"
                size="small"
                icon={<ExperimentOutlined style={{ color: '#0284c7' }} />}
                onClick={() => onNavigateToResults(record.id)}
              />
            </Tooltip>
          )}

          {/* Cancel Bill */}
          {!record.is_cancelled && (
            <Tooltip title="Cancel Bill (Sequence Safe)">
              <Button
                type="text"
                size="small"
                icon={<CloseCircleOutlined style={{ color: '#f59e0b' }} />}
                onClick={() => {
                  setBillToCancel(record);
                  setCancelModalVisible(true);
                }}
              />
            </Tooltip>
          )}

          {/* Hard Delete */}
          {isAdmin && (
            <Tooltip title="Hard Delete (Allowed ONLY for latest annual bill)">
              <Button
                type="text"
                danger
                size="small"
                icon={<DeleteOutlined />}
                onClick={() => handleConfirmDelete(record.id)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="betterlab-fluid-container">
      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k)}
        items={[
          {
            key: 'new-bill',
            label: (
              <Space>
                {editingBillId ? <EditOutlined /> : <PlusOutlined />}
                <span>{editingBillId ? `Editing Bill #${editingBillNo}` : 'New Lab Bill (F5)'}</span>
              </Space>
            ),
            children: (
              <>
                {/* Editing Mode Alert Banner */}
                {editingBillId && (
                  <Alert
                    type="info"
                    showIcon
                    icon={<EditOutlined />}
                    message={
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>
                          Currently modifying generated <strong>Bill #{editingBillNo}</strong>. Changes will be recorded in the Activity Monitor upon updating.
                        </span>
                        <Button
                          size="small"
                          icon={<RollbackOutlined />}
                          onClick={resetForm}
                        >
                          Cancel Editing & Start New Bill
                        </Button>
                      </div>
                    }
                    style={{ marginBottom: 16 }}
                  />
                )}

                <Row gutter={[20, 20]}>
                  {/* Left Column: Patient Demographics & Test Selector */}
                  <Col xs={24} lg={16}>
                    {/* Bill Header & Patient Demographics (Fields 1-6) */}
                    <Card
                      className="betterlab-card-primary"
                      title={
                        <Row justify="space-between" align="middle" style={{ width: '100%' }}>
                          <Col>
                            <Space>
                              <FileTextOutlined style={{ color: '#0284c7', fontSize: 16 }} />
                              <span style={{ fontWeight: 700, color: '#0369a1' }}>Patient Registration & Investigation Booking</span>
                            </Space>
                          </Col>
                          <Col>
                            <Space size="middle">
                              <span style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>Bill Number:</span>
                              <Tag color="cyan" style={{ fontSize: 15, fontWeight: 800, padding: '2px 12px', border: '1px solid #0284c7' }}>
                                #{editingBillNo || nextBillNo}
                              </Tag>
                            </Space>
                          </Col>
                        </Row>
                      }
                      style={{ marginBottom: 16 }}
                    >
                      <div className="betterlab-field-group">
                      <Row gutter={16}>
                        {/* 2. Patient Name with Autocomplete */}
                        <Col xs={24} sm={12}>
                          <div style={{ marginBottom: 4 }}>
                            <Text strong>Patient Name: *</Text>
                            {patientId && (
                              <Tag color="green" style={{ marginLeft: 8, fontSize: 11 }}>
                                Returning Patient #{patientId}
                              </Tag>
                            )}
                          </div>
                          <AutoComplete
                            ref={patientNameRef}
                            value={patientName}
                            options={patientSearchOptions}
                            onChange={(val) => handlePatientNameSearch(val)}
                            onSelect={(_, option) => handleSelectExistingPatient(option.patient)}
                            placeholder="Type patient name (e.g. Sivan, Rohit)..."
                            style={{ width: '100%' }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                genderRef.current?.focus();
                              }
                            }}
                          >
                            <Input size="large" prefix={<SearchOutlined style={{ color: '#94a3b8' }} />} />
                          </AutoComplete>
                        </Col>

                        {/* 3. Gender Dropdown */}
                        <Col xs={12} sm={6}>
                          <div style={{ marginBottom: 4 }}>
                            <Text strong>Gender: *</Text>
                          </div>
                          <Select
                            ref={genderRef}
                            value={gender}
                            onChange={(v) => {
                              setGender(v);
                              setSavedBill(null);
                            }}
                            onSelect={(v) => {
                              setGender(v);
                              setSavedBill(null);
                              setTimeout(() => {
                                ageInputRef.current?.focus();
                              }, 60);
                            }}
                            style={{ width: '100%' }}
                            size="large"
                            options={genderOptions.map((opt) => ({ label: opt, value: opt }))}
                          />
                        </Col>

                        {/* 4. Age with Popover (Null by default, full words format) */}
                        <Col xs={12} sm={6}>
                          <div style={{ marginBottom: 4 }}>
                            <Text strong>Age (Years / Months / Days): *</Text>
                          </div>
                          <AgeInputPopover
                            inputRef={ageInputRef}
                            years={ageYears}
                            months={ageMonths}
                            days={ageDays}
                            onChange={(y, m, d) => {
                              setAgeYears(y);
                              setAgeMonths(m);
                              setAgeDays(d);
                              setSavedBill(null);
                            }}
                            onComplete={() => {
                              phoneRef.current?.focus();
                            }}
                          />
                        </Col>
                      </Row>

                      <Row gutter={16} style={{ marginTop: 14 }}>
                        {/* Mobile Number with Autocomplete */}
                        <Col xs={24} sm={10}>
                          <div style={{ marginBottom: 4 }}>
                            <Text strong>Mobile Phone:</Text>
                          </div>
                          <AutoComplete
                            ref={phoneRef}
                            value={phone}
                            options={phoneSearchOptions}
                            onChange={(val) => handlePhoneSearch(val)}
                            onSelect={(_, option) => handleSelectExistingPatient(option.patient)}
                            placeholder="Contact mobile number"
                            style={{ width: '100%' }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                doctorRef.current?.focus();
                              }
                            }}
                          >
                            <Input size="large" />
                          </AutoComplete>
                        </Col>

                        {/* 5. Doctor Selection Dropdown */}
                        <Col xs={24} sm={14}>
                          <div style={{ marginBottom: 4 }}>
                            <Text strong>Referring Doctor: *</Text>
                          </div>
                          <Select
                            ref={doctorRef}
                            showSearch
                            style={{ width: '100%' }}
                            size="large"
                            value={selectedDoctorId}
                            onChange={(v) => {
                              setSelectedDoctorId(v);
                              setSavedBill(null);
                            }}
                            onSelect={(v) => {
                              setSelectedDoctorId(v);
                              setSavedBill(null);
                              setTimeout(() => {
                                testSearchRef.current?.focus();
                              }, 60);
                            }}
                            placeholder="Select referring doctor..."
                            filterOption={(input, option) =>
                              (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
                            }
                            options={doctorsList.map((d) => ({
                              label: d.hospital ? `${d.name} (${d.hospital})` : d.name,
                              value: d.id,
                            }))}
                          />
                        </Col>
                      </Row>

                      {/* Date & Time (Past Date Selection if enabled in settings) */}
                      {allowPastBillDate && (
                        <Row gutter={16} style={{ marginTop: 14 }}>
                          <Col xs={24} sm={12}>
                            <div style={{ marginBottom: 4 }}>
                              <Text strong>
                                <CalendarOutlined style={{ marginRight: 6, color: '#0284c7' }} />
                                Bill Date (Past Date Allowed):
                              </Text>
                            </div>
                            <DatePicker
                              style={{ width: '100%' }}
                              size="large"
                              value={billDate}
                              onChange={(val) => {
                                if (val) setBillDate(val);
                                setSavedBill(null);
                              }}
                              disabledDate={(current) => current && current > dayjs().endOf('day')}
                              showTime={{ format: 'HH:mm' }}
                              format="YYYY-MM-DD HH:mm"
                            />
                          </Col>
                        </Row>
                      )}
                      </div>
                    </Card>

                    {/* Test Selection Region */}
                    <Card
                      className="betterlab-card-secondary"
                      title={
                        <Space>
                          <MedicineBoxOutlined style={{ color: '#0284c7', fontSize: 16 }} />
                          <span style={{ fontWeight: 700, color: '#0f172a' }}>Investigation / Test Selection</span>
                        </Space>
                      }
                      style={{ marginBottom: 16 }}
                    >
                      <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 8, padding: 12, display: 'flex', gap: 12 }}>
                        <Select
                          ref={testSearchRef}
                          showSearch
                          size="large"
                          placeholder="Type Code (e.g. 'SUG', 'LFT') or Test Name (e.g. 'Sugar', 'Lipid')..."
                          value={selectedTestId}
                          onChange={(v) => setSelectedTestId(v)}
                          onSelect={(testId: number) => {
                            handleAddTest(testId);
                            setSelectedTestId(undefined);
                          }}
                          onInputKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const inputElem = e.target as HTMLInputElement;
                              if (!inputElem.value && billItems.length > 0) {
                                e.preventDefault();
                                if (enableSyringeCharge) {
                                  syringeRef.current?.focus();
                                } else {
                                  discountRef.current?.focus();
                                }
                              }
                            }
                          }}
                          style={{ flex: 1 }}
                          filterOption={(input, option) =>
                            (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
                          }
                          options={labTests.map((t) => ({
                            label: `${t.test_code} - ${t.test_name} (₹${t.total_amount.toFixed(2)})`,
                            value: t.id,
                          }))}
                        />
                        <Button
                          type="primary"
                          size="large"
                          icon={<PlusOutlined />}
                          disabled={!selectedTestId}
                          onClick={() => selectedTestId && handleAddTest(selectedTestId)}
                          style={{ background: '#0284c7' }}
                        >
                          Add Test
                        </Button>
                      </div>

                      <Divider style={{ margin: '16px 0 12px' }} />

                      {/* Requirement 7: High-Contrast Crisp Table Border and Layout */}
                      <Table
                        bordered
                        className="betterlab-table-bordered"
                        dataSource={billItems}
                        columns={itemColumns}
                        pagination={false}
                        size="middle"
                        scroll={{ x: 'max-content' }}
                        style={{ borderRadius: 6, overflow: 'hidden' }}
                        locale={{ emptyText: 'No investigations added yet. Search and select tests above.' }}
                      />
                    </Card>
                  </Col>

                  {/* Right Column: Invoice Region & Actions (Fields 7-9 & Flow) */}
                  <Col xs={24} lg={8}>
                    <Card
                      className="betterlab-card-invoice"
                      title={
                        <Space>
                          <FileTextOutlined style={{ color: '#059669', fontSize: 16 }} />
                          <span style={{ fontWeight: 700, color: '#065f46' }}>Invoice & Settlement</span>
                        </Space>
                      }
                      style={{ position: 'sticky', top: 88 }}
                    >
                      <div style={{ marginBottom: 12 }}>
                        <Row justify="space-between" align="middle" style={{ marginBottom: 8 }}>
                          <Text strong>Rate Total (Tests Alone):</Text>
                          <Text strong style={{ fontSize: 16 }}>
                            {isAdmin ? `₹${subTotal.toFixed(2)}` : '₹ •••'}
                          </Text>
                        </Row>

                        {/* 7. Disposable Syringe Charge (if enabled in settings) */}
                        {enableSyringeCharge && (
                          <Row justify="space-between" align="middle" style={{ marginBottom: 8 }}>
                            <Text>Disposable Syringe (₹):</Text>
                            {isAdmin ? (
                              <Input
                                ref={syringeRef}
                                type="number"
                                min={0}
                                value={syringeAmount === 0 ? '' : syringeAmount}
                                placeholder="0"
                                onChange={(e) => {
                                  setSyringeAmount(Math.max(0, Number(e.target.value) || 0));
                                  setSavedBill(null);
                                }}
                                style={{ width: 110, textAlign: 'right' }}
                                prefix="₹"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    discountRef.current?.focus();
                                  }
                                }}
                              />
                            ) : (
                              <Text strong>₹ •••</Text>
                            )}
                          </Row>
                        )}

                        {/* 8. Discount Box */}
                        <Row justify="space-between" align="middle" style={{ marginBottom: 8 }}>
                          <Text>Discount (₹):</Text>
                          {isAdmin ? (
                            <Input
                              ref={discountRef}
                              type="number"
                              min={0}
                              max={subTotal + activeSyringeAmount}
                              value={discount === 0 ? '' : discount}
                              placeholder="0"
                              onChange={(e) => {
                                setDiscount(Math.max(0, Number(e.target.value) || 0));
                                setSavedBill(null);
                              }}
                              style={{ width: 110, textAlign: 'right' }}
                              prefix="₹"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  paymentModeRef.current?.focus();
                                }
                              }}
                            />
                          ) : (
                            <Text strong>₹ •••</Text>
                          )}
                        </Row>
                      </div>

                      <Divider style={{ margin: '12px 0' }} />

                      {/* Net Amount in a soft emerald/sky gradient container */}
                      <div
                        style={{
                          background: 'linear-gradient(135deg, #f0fdf4 0%, #e0f2fe 100%)',
                          border: '1px solid #a7f3d0',
                          padding: '12px 16px',
                          borderRadius: 8,
                          marginBottom: 16,
                        }}
                      >
                        <Statistic
                          title={<Text strong style={{ fontSize: 13, color: '#065f46', letterSpacing: 0.5 }}>NET AMOUNT</Text>}
                          value={isAdmin ? totalPayable : 0}
                          precision={2}
                          prefix={isAdmin ? '₹' : ''}
                          valueRender={(node) => (
                            <span style={{ color: '#0284c7', fontWeight: 800, fontSize: 26 }}>
                              {isAdmin ? node : '₹ •••'}
                            </span>
                          )}
                        />
                      </div>

                      {/* Payment & Cash in a subtle field group */}
                      <div className="betterlab-field-group" style={{ marginBottom: 16 }}>

                      {/* Payment Mode Selection Dropdown (Cash, UPI, Card) */}
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ marginBottom: 4 }}>
                          <Text strong>Payment Mode: *</Text>
                        </div>
                        <Select
                          ref={paymentModeRef}
                          value={paymentMode}
                          onChange={(v) => {
                            setPaymentMode(v);
                            setSavedBill(null);
                          }}
                          onSelect={(v) => {
                            setPaymentMode(v);
                            setSavedBill(null);
                            setTimeout(() => {
                              paidAmountRef.current?.focus();
                            }, 60);
                          }}
                          style={{ width: '100%' }}
                          size="large"
                          options={[
                            { label: 'Cash (Default)', value: 'Cash' },
                            { label: 'UPI (GPay / PhonePe)', value: 'UPI' },
                            { label: 'Card (Debit / Credit)', value: 'Card' },
                          ]}
                        />
                      </div>

                      {/* 9. Received Cash and Balance / Change Amount */}
                      <Row gutter={8} style={{ marginBottom: 12 }}>
                        <Col span={12}>
                          <div style={{ marginBottom: 4 }}>
                            <Text strong>Received Cash (₹): *</Text>
                          </div>
                          {isAdmin ? (
                            <Input
                              ref={paidAmountRef}
                              type="number"
                              min={0}
                              placeholder="0.00"
                              value={paidAmount === null ? '' : paidAmount}
                              onChange={(e) => {
                                const val = e.target.value === '' ? null : Math.max(0, Number(e.target.value) || 0);
                                setPaidAmount(val);
                                setSavedBill(null);
                              }}
                              prefix="₹"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  saveBtnRef.current?.focus();
                                }
                              }}
                            />
                          ) : (
                            <Input value="•••" disabled />
                          )}
                        </Col>

                        {/* Requirement 1: If more amount is given, show Change to Return in Green/Yellow */}
                        <Col span={12}>
                          <div style={{ marginBottom: 4 }}>
                            <Text strong>
                              {changeToReturn > 0 ? 'Change to Return (₹):' : 'Balance Due (₹):'}
                            </Text>
                          </div>
                          <div
                            style={{
                              height: 38,
                              display: 'flex',
                              alignItems: 'center',
                              padding: '0 10px',
                              background:
                                changeToReturn > 0
                                  ? '#fefce8' // Yellow notification for change to return
                                  : dueAmount > 0
                                  ? '#fef2f2' // Red for balance due
                                  : '#f0fdf4', // Green for fully paid
                              borderRadius: 6,
                              border: `1px solid ${
                                changeToReturn > 0
                                  ? '#facc15'
                                  : dueAmount > 0
                                  ? '#fca5a5'
                                  : '#bbf7d0'
                              }`,
                            }}
                          >
                            <Text
                              strong
                              style={{
                                color:
                                  changeToReturn > 0
                                    ? '#854d0e'
                                    : dueAmount > 0
                                    ? '#dc2626'
                                    : '#16a34a',
                                fontSize: 15,
                              }}
                            >
                              {isAdmin
                                ? `₹${(changeToReturn > 0 ? changeToReturn : dueAmount).toFixed(2)}`
                                : '₹ •••'}
                            </Text>
                          </div>
                        </Col>
                      </Row>
                      </div>

                      {/* Requirement 1 Visual Alert for Return Change */}
                      {changeToReturn > 0 && isAdmin && (
                        <div
                          style={{
                            background: '#fef9c3',
                            border: '1px solid #fde047',
                            padding: '6px 12px',
                            borderRadius: 6,
                            marginBottom: 16,
                            color: '#713f12',
                            fontSize: 12,
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <ExclamationCircleOutlined style={{ color: '#ca8a04' }} />
                          <span>Give Back Change: ₹{changeToReturn.toFixed(2)}</span>
                        </div>
                      )}

                      {/* Action Buttons: Save, Preview, Print, Close */}
                      <Space direction="vertical" style={{ width: '100%' }} size="middle">
                        <Row gutter={8}>
                          <Col span={12}>
                            <Button
                              ref={saveBtnRef}
                              type="primary"
                              size="large"
                              block
                              icon={<CheckCircleOutlined />}
                              loading={isSubmitting}
                              disabled={billItems.length === 0}
                              onClick={() => handleSaveBill(false)}
                              style={{
                                background: '#0284c7',
                                fontWeight: 700,
                              }}
                            >
                              {editingBillId ? 'Update Bill' : 'Save'}
                            </Button>
                          </Col>

                          {/* Requirement 6: Preview disabled unless save is done */}
                          <Col span={12}>
                            <Tooltip title={!savedBill ? 'Please Save the bill first to enable Preview' : 'Preview official bill slip'}>
                              <Button
                                size="large"
                                block
                                icon={<EyeOutlined />}
                                disabled={!savedBill}
                                onClick={handleOpenPreviewModal}
                              >
                                Preview
                              </Button>
                            </Tooltip>
                          </Col>
                        </Row>

                        <Row gutter={8}>
                          <Col span={16}>
                            <Button
                              type="dashed"
                              size="large"
                              block
                              icon={<PrinterOutlined />}
                              disabled={billItems.length === 0}
                              loading={isSubmitting}
                              onClick={() => handleSaveBill(true)}
                            >
                              {editingBillId ? 'Update & Print' : 'Save & Direct Print'}
                            </Button>
                          </Col>
                          <Col span={8}>
                            <Button size="large" block danger onClick={handleCloseForm}>
                              Close
                            </Button>
                          </Col>
                        </Row>
                      </Space>
                    </Card>
                  </Col>
                </Row>
              </>
            ),
          },
          {
            key: 'registry',
            label: (
              <Space>
                <FileTextOutlined />
                <span>Bills Registry & Manage</span>
              </Space>
            ),
            children: (
              <div>
                <Card bordered={false} style={{ marginBottom: 16 }}>
                  <Row gutter={[16, 16]} justify="space-between" align="middle">
                    <Col xs={24} md={20}>
                      <Space wrap>
                        <Input
                          placeholder="Search Bill #, Patient Name, Phone..."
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
                          style={{ width: 130 }}
                          value={registryStatus}
                          onChange={(v) => {
                            setRegistryStatus(v);
                            setRegistryPage(1);
                          }}
                          options={[
                            { label: 'Paid', value: 'Paid' },
                            { label: 'Partial', value: 'Partial' },
                            { label: 'Due', value: 'Due' },
                            { label: 'Cancelled', value: 'Cancelled' },
                          ]}
                        />
                        <Button icon={<ReloadOutlined />} onClick={() => loadBills(registryPage, registryPageSize)} title="Refresh Bills" />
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
                  </Row>
                </Card>

                <Card bordered={false}>
                  <Table
                    rowKey="id"
                    bordered
                    className="betterlab-table-bordered"
                    dataSource={bills}
                    columns={registryColumns}
                    loading={billsLoading}
                    scroll={{ x: 'max-content' }}
                    pagination={{
                      current: registryPage,
                      pageSize: registryPageSize,
                      total: registryTotal,
                      showSizeChanger: true,
                      pageSizeOptions: registryPageSizeOptions,
                      showTotal: (total, range) => `${range[0]}-${range[1]} of ${total.toLocaleString()} bills`,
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
                  />
                </Card>
              </div>
            ),

          },
        ]}
      />

      {/* Close Confirmation Dialog */}
      <Modal
        title={
          <Space>
            <ExclamationCircleOutlined style={{ color: '#f59e0b' }} />
            <span>Unsaved Bill Changes</span>
          </Space>
        }
        open={closeConfirmVisible}
        onOk={() => {
          setCloseConfirmVisible(false);
          resetForm();
        }}
        onCancel={() => setCloseConfirmVisible(false)}
        okText="Yes, Close & Clear"
        okButtonProps={{ danger: true }}
      >
        <p>You have entered patient or test data on this bill. Are you sure you want to close and clear without saving?</p>
      </Modal>



      {/* Bill Cancellation Modal */}
      <Modal
        title={
          <Space>
            <ExclamationCircleOutlined style={{ color: '#f59e0b' }} />
            <span>Cancel Bill #{billToCancel?.bill_no}</span>
          </Space>
        }
        open={cancelModalVisible}
        onOk={handleConfirmCancel}
        onCancel={() => {
          setCancelModalVisible(false);
          setBillToCancel(null);
        }}
        okText="Confirm Cancellation"
        okButtonProps={{ danger: true }}
      >
        <p>
          Cancelling will zero out financial balances while keeping the bill number on record
          so that sequential numbering remains continuous and audit-compliant.
        </p>
        <div style={{ marginBottom: 8 }}>
          <Text strong>Cancellation Reason: *</Text>
        </div>
        <Input.TextArea
          rows={3}
          placeholder="State reason (e.g., patient cancelled before sample collection, duplicate entry)..."
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
        />
      </Modal>

      {/* Official Bill Receipt Print Preview Modal (Powered by Dynamic Print Template Designer) */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <PrinterOutlined style={{ color: '#0284c7', fontSize: 18 }} />
            <span style={{ fontWeight: 700 }}>Official Bill Receipt Print Preview</span>
            {selectedBillTemplate && (
              <Tag color={selectedBillTemplate.is_preprinted ? 'gold' : 'blue'}>
                {selectedBillTemplate.is_preprinted ? 'Stationery Mode' : 'Plain Paper Mode'}
              </Tag>
            )}
          </div>
        }
        open={previewModalVisible}
        onCancel={() => setPreviewModalVisible(false)}
        width={880}
        footer={[
          <Button key="close" onClick={() => setPreviewModalVisible(false)}>
            Close
          </Button>,
          <Button
            key="print"
            type="primary"
            icon={<PrinterOutlined />}
            onClick={() => window.print()}
            style={{ background: '#0284c7' }}
          >
            Print Receipt
          </Button>,
        ]}
      >
        {/* Template Selector & Pre-printed Switch Toolbar */}
        <div
          className="no-print"
          style={{
            marginBottom: 16,
            padding: '10px 14px',
            background: '#f8fafc',
            borderRadius: 8,
            border: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <Space wrap align="center">
            <Text strong style={{ fontSize: 12 }}>
              Template Preset:
            </Text>
            <Select
              size="small"
              style={{ width: 260 }}
              value={selectedBillTemplate?.id}
              onChange={(id) => {
                const found = billTemplates.find((t) => t.id === id);
                if (found) {
                  setSelectedBillTemplate(found);
                  setStationeryOverride(undefined);
                }
              }}
              options={billTemplates.map((t) => ({
                label: (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span>{t.name}</span>
                    {t.is_default && (
                      <Tag color="blue" style={{ fontSize: 10, margin: 0 }}>
                        Active
                      </Tag>
                    )}
                  </div>
                ),
                value: t.id,
              }))}
            />
            {selectedBillTemplate && (
              <Tag color="cyan">
                {selectedBillTemplate.paper_size} {selectedBillTemplate.orientation} (
                {selectedBillTemplate.width_mm}×{selectedBillTemplate.height_mm}mm)
              </Tag>
            )}
          </Space>

          <Space wrap align="center">
            <Text style={{ fontSize: 12 }}>Print Mode:</Text>
            <Radio.Group
              size="small"
              value={
                stationeryOverride !== undefined
                  ? stationeryOverride
                  : selectedBillTemplate?.is_preprinted
              }
              onChange={(e: any) => setStationeryOverride(e.target.value)}
              optionType="button"
              buttonStyle="solid"
            >
              <Radio.Button value={true}>Pre-printed Stationery</Radio.Button>
              <Radio.Button value={false}>Plain White Paper</Radio.Button>
            </Radio.Group>
          </Space>
        </div>

        {billToPreview && selectedBillTemplate ? (
          <div
            style={{
              maxHeight: '65vh',
              overflowY: 'auto',
              overflowX: 'auto',
              background: '#f1f5f9',
              padding: '20px 10px',
              borderRadius: 8,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <PrintDocumentRenderer
              template={selectedBillTemplate}
              isPreprintedOverride={stationeryOverride}
              isAdmin={isAdmin}
              billData={{
                bill_no: billToPreview.bill_no,
                date: `${new Date(
                  billToPreview.created_at || new Date()
                ).toLocaleDateString([], {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })} ${new Date(
                  billToPreview.created_at || new Date()
                ).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`,
                patient_name: billToPreview.patient?.name || 'Walk-in',
                age_gender: `${
                  billToPreview.patient?.age_display ||
                  formatAge(
                    billToPreview.patient?.age_years,
                    billToPreview.patient?.age_months,
                    billToPreview.patient?.age_days
                  )
                } • ${billToPreview.patient?.gender || '-'}`,
                doctor_name: billToPreview.doctor_name || 'SELF',
                hospital_name: billToPreview.hospital || 'TDC Paravur',
                total_amount: billToPreview.total_amount ?? 0,
                paid_amount: billToPreview.paid_amount ?? 0,
                due_amount: billToPreview.due_amount ?? 0,
                payment_mode: billToPreview.payment_mode || 'Cash',
                syringe_amount: billToPreview.syringe_amount ?? 0,
                discount: billToPreview.discount ?? 0,
                lab_name: 'TDC Laboratory',
                lab_address: 'Krishna Building, Thonniyakavu, N.Paravur - 683513',
                lab_phone: 'Ph: 0484-2449405, 9447209405',
              }}
              billItems={
                billToPreview.items?.map((it: any, idx: number) => ({
                  sr: idx + 1,
                  test_name: it.test_name,
                  rate: it.rate,
                  amount: it.rate,
                })) || []
              }
            />
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin tip="Loading Bill Print Preview..." />
          </div>
        )}
      </Modal>
    </div>
  );
};
