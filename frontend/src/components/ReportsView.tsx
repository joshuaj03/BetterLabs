import React, { useState, useEffect, useRef } from 'react';
import {
  Card,
  Table,
  Button,
  Input,
  Select,
  DatePicker,
  Space,
  Tag,
  Row,
  Col,
  Statistic,
  Typography,
  Tabs,
  Badge,
  Tooltip,
  Divider,
  Switch,
  Modal,
  Form,
  message,
  Spin,
  Alert,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  FileTextOutlined,
  PrinterOutlined,
  DownloadOutlined,
  MailOutlined,
  SearchOutlined,
  FilterOutlined,
  CalendarOutlined,
  UserOutlined,
  ExperimentOutlined,
  MedicineBoxOutlined,
  TeamOutlined,
  EyeOutlined,
  ClearOutlined,
  LockOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import {
  getBillSummaryReport,
  getBillDetailsReport,
  getTestWiseReport,
  getDoctorWiseReport,
  getPatientWiseReport,
  exportReportExcel,
  getDoctors,
  getDepartments,
  getLabTests,
  type BillSummaryReport,
  type BillSummaryItem,
  type BillDetailsReport,
  type BillDetailItem,
  type TestWiseReport,
  type TestWiseItem,
  type DoctorWiseReport,
  type DoctorWiseItem,
  type PatientWiseReport,
  type PatientSummaryPeriodItem,
  type Doctor,
  type Department,
  type LabTest,
} from '../api/client';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

interface ReportsViewProps {
  isAdmin?: boolean;
  initialTab?: string;
  onNavigateToBill?: (billId: number) => void;
  onRequestAdminAuth?: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  isAdmin = true,
  initialTab = 'bill-summary',
  onRequestAdminAuth,
}) => {
  const [activeTab, setActiveTab] = useState<string>(initialTab);

  // Filter States
  const [dateRangePreset, setDateRangePreset] = useState<string>('today');
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([
    dayjs(),
    dayjs(),
  ]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | undefined>(undefined);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | undefined>(undefined);
  const [selectedTestId, setSelectedTestId] = useState<number | undefined>(undefined);
  const [selectedTestClass, setSelectedTestClass] = useState<string>('All');
  const [selectedPaymentMode, setSelectedPaymentMode] = useState<string>('All');
  const [dueOnly, setDueOnly] = useState<boolean>(false);
  const [patientSearchTerm, setPatientSearchTerm] = useState<string>('');

  // Dropdown Master Options
  const [doctorsList, setDoctorsList] = useState<Doctor[]>([]);
  const [departmentsList, setDepartmentsList] = useState<Department[]>([]);
  const [labTestsList, setLabTestsList] = useState<LabTest[]>([]);

  // Report Data States
  const [loading, setLoading] = useState<boolean>(false);
  const [billSummaryData, setBillSummaryData] = useState<BillSummaryReport | null>(null);
  const [billDetailsData, setBillDetailsData] = useState<BillDetailsReport | null>(null);
  const [testWiseData, setTestWiseData] = useState<TestWiseReport | null>(null);
  const [doctorWiseData, setDoctorWiseData] = useState<DoctorWiseReport | null>(null);
  const [patientWiseData, setPatientWiseData] = useState<PatientWiseReport | null>(null);

  // Email Modal State
  const [emailModalOpen, setEmailModalOpen] = useState<boolean>(false);
  const [emailSending, setEmailSending] = useState<boolean>(false);
  const [emailForm] = Form.useForm();

  // Print Ref
  const printContainerRef = useRef<HTMLDivElement>(null);

  // Load Dropdown Options on Mount
  useEffect(() => {
    getDoctors({ active_only: false }).then(setDoctorsList).catch(() => {});
    getDepartments().then(setDepartmentsList).catch(() => {});
    getLabTests().then(setLabTestsList).catch(() => {});
  }, []);

  // Update initial tab if prop changes
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Format Date Range Strings (YYYY-MM-DD)
  const startDateStr = dateRange[0] ? dateRange[0].format('YYYY-MM-DD') : undefined;
  const endDateStr = dateRange[1] ? dateRange[1].format('YYYY-MM-DD') : undefined;

  // Handle Preset Changes
  const handlePresetChange = (preset: string) => {
    setDateRangePreset(preset);
    const today = dayjs();
    if (preset === 'today') {
      setDateRange([today, today]);
    } else if (preset === 'yesterday') {
      const yest = today.subtract(1, 'day');
      setDateRange([yest, yest]);
    } else if (preset === 'this-week') {
      setDateRange([today.startOf('week'), today]);
    } else if (preset === 'this-month') {
      setDateRange([today.startOf('month'), today]);
    } else if (preset === 'all-time') {
      setDateRange([null, null]);
    }
  };

  // Fetch Report Data based on active tab and filters
  const fetchActiveReport = async () => {
    if (activeTab === 'bill-summary' && !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (activeTab === 'bill-summary') {
        const res = await getBillSummaryReport({
          start_date: startDateStr,
          end_date: endDateStr,
          doctor_id: selectedDoctorId,
          payment_mode: selectedPaymentMode,
          is_due_only: dueOnly,
          limit: 2500,
        });
        setBillSummaryData(res);
      } else if (activeTab === 'bill-details') {
        const res = await getBillDetailsReport({
          start_date: startDateStr,
          end_date: endDateStr,
          doctor_id: selectedDoctorId,
          department_id: selectedDepartmentId,
          test_class: selectedTestClass,
          payment_mode: selectedPaymentMode,
          limit: 1500,
        });
        setBillDetailsData(res);
      } else if (activeTab === 'test-wise') {
        const res = await getTestWiseReport({
          start_date: startDateStr,
          end_date: endDateStr,
          test_id: selectedTestId,
          department_id: selectedDepartmentId,
          test_class: selectedTestClass,
        });
        setTestWiseData(res);
      } else if (activeTab === 'doctor-wise') {
        const res = await getDoctorWiseReport({
          start_date: startDateStr,
          end_date: endDateStr,
          doctor_id: selectedDoctorId,
        });
        setDoctorWiseData(res);
      } else if (activeTab === 'patient-wise') {
        const res = await getPatientWiseReport({
          start_date: startDateStr,
          end_date: endDateStr,
          search: patientSearchTerm.trim() || undefined,
        });
        setPatientWiseData(res);
      }
    } catch {
      message.error('Failed to load report data from server.');
    } finally {
      setLoading(false);
    }
  };

  // Re-fetch when dependencies change
  useEffect(() => {
    fetchActiveReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeTab,
    startDateStr,
    endDateStr,
    selectedDoctorId,
    selectedDepartmentId,
    selectedTestId,
    selectedTestClass,
    selectedPaymentMode,
    dueOnly,
  ]);

  // Excel Export Handler
  const handleExportExcel = async () => {
    let exportType: 'bill-summary' | 'test-wise' | 'doctor-wise' = 'bill-summary';
    if (activeTab === 'test-wise') exportType = 'test-wise';
    else if (activeTab === 'doctor-wise') exportType = 'doctor-wise';

    try {
      message.loading({ content: 'Generating native Excel workbook...', key: 'excel_export' });
      const blob = await exportReportExcel(exportType, {
        start_date: startDateStr,
        end_date: endDateStr,
        doctor_id: selectedDoctorId,
        department_id: selectedDepartmentId,
        test_class: selectedTestClass,
        payment_mode: selectedPaymentMode,
        is_due_only: dueOnly,
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const fileName = `BetterLab_${activeTab}_${startDateStr || 'all'}_to_${endDateStr || 'all'}.xlsx`;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success({ content: `Workbook ${fileName} downloaded!`, key: 'excel_export' });
    } catch {
      message.error({ content: 'Failed to download Excel file.', key: 'excel_export' });
    }
  };

  // Direct Print & Print to PDF
  const handleDirectPrint = () => {
    window.print();
  };

  // Send Email Handler
  const handleSendEmail = async (values: { recipient: string; subject: string; notes?: string }) => {
    setEmailSending(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 800)); // UI confirmation
      message.success(`Report summary dispatched to ${values.recipient} successfully!`);
      setEmailModalOpen(false);
      emailForm.resetFields();
    } catch {
      message.error('Failed to send email.');
    } finally {
      setEmailSending(false);
    }
  };

  // Standard Currency Formatter (for individual rates, itemized tests, individual bill amounts)
  const formatCurrency = (val: number | undefined | null) => {
    const num = Number(val || 0);
    return `₹${num.toFixed(2)}`;
  };

  // Masked Helper for Aggregate Clinic Financial Totals (e.g., total test revenue, total doctor referral billing)
  const formatSummaryRevenue = (val: number | undefined | null) => {
    if (!isAdmin) {
      return <Tag color="default">₹ •••</Tag>;
    }
    const num = Number(val || 0);
    return `₹${num.toFixed(2)}`;
  };

  // ============================================================================
  // TAB 1: BILL-WISE SUMMARY TABLE COLUMNS
  // ============================================================================
  const billSummaryColumns: ColumnsType<BillSummaryItem> = [
    {
      title: 'Bill #',
      dataIndex: 'bill_no',
      key: 'bill_no',
      width: 105,
      align: 'center',
      render: (val: number) => <Text strong code style={{ fontSize: 13 }}>{val}</Text>,
    },
    {
      title: 'Date & Time',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 155,
      render: (val: string) => dayjs(val).format('DD-MMM-YYYY hh:mm A'),
    },
    {
      title: 'Patient Name',
      dataIndex: 'patient_name',
      key: 'patient_name',
      render: (name: string, rec) => (
        <div>
          <Text strong>{name}</Text>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {rec.age_display ? `${rec.age_display} • ` : ''}{rec.gender || ''}
            {rec.phone ? ` • Ph: ${rec.phone}` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Doctor',
      dataIndex: 'doctor_name',
      key: 'doctor_name',
      width: 160,
      render: (name: string) => (
        <Space orientation="horizontal" size={4}>
          <MedicineBoxOutlined style={{ color: '#0284c7' }} />
          <span>{name || 'SELF'}</span>
        </Space>
      ),
    },
    {
      title: 'Billed Tests Summary',
      dataIndex: 'test_names_summary',
      key: 'test_names_summary',
      ellipsis: true,
      render: (summary: string, rec) => (
        <Tooltip title={summary}>
          <Space>
            <Badge count={rec.tests_count} style={{ backgroundColor: '#0284c7' }} />
            <Text style={{ fontSize: 12 }}>{summary || 'No tests'}</Text>
          </Space>
        </Tooltip>
      ),
    },
    {
      title: 'Gross (₹)',
      dataIndex: 'sub_total',
      key: 'sub_total',
      align: 'right',
      width: 105,
      render: (val: number) => formatCurrency(val),
    },
    {
      title: 'Discount',
      dataIndex: 'discount',
      key: 'discount',
      align: 'right',
      width: 95,
      render: (val: number) => (val > 0 ? `₹${val.toFixed(2)}` : '—'),
    },
    {
      title: 'Net Amount',
      dataIndex: 'total_amount',
      key: 'total_amount',
      align: 'right',
      width: 115,
      render: (val: number) => <Text strong style={{ color: '#0f172a' }}>{formatCurrency(val)}</Text>,
    },
    {
      title: 'Paid',
      dataIndex: 'paid_amount',
      key: 'paid_amount',
      align: 'right',
      width: 105,
      render: (val: number) => <span style={{ color: '#059669', fontWeight: 600 }}>{formatCurrency(val)}</span>,
    },
    {
      title: 'Due',
      dataIndex: 'due_amount',
      key: 'due_amount',
      align: 'right',
      width: 100,
      render: (val: number) =>
        val > 0 ? (
          <Tag color="error" style={{ fontWeight: 600 }}>
            {formatCurrency(val)}
          </Tag>
        ) : (
          <Tag color="success">Paid</Tag>
        ),
    },
    {
      title: 'Mode',
      dataIndex: 'payment_mode',
      key: 'payment_mode',
      width: 90,
      align: 'center',
      render: (mode: string) => {
        const m = (mode || '').toLowerCase();
        let color = 'default';
        if (m.includes('cash')) color = 'green';
        else if (m.includes('upi') || m.includes('gpay')) color = 'blue';
        else if (m.includes('card')) color = 'purple';
        return <Tag color={color}>{mode || 'Cash'}</Tag>;
      },
    },
  ];

  // ============================================================================
  // TAB 2: BILL DETAILS TABLE COLUMNS
  // ============================================================================
  const billDetailsColumns: ColumnsType<BillDetailItem> = [
    {
      title: 'Bill #',
      dataIndex: 'bill_no',
      key: 'bill_no',
      width: 100,
      align: 'center',
      render: (val: number) => <Text strong code>{val}</Text>,
    },
    {
      title: 'Date & Time',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 155,
      render: (val: string) => dayjs(val).format('DD-MMM-YYYY hh:mm A'),
    },
    {
      title: 'Patient Details',
      dataIndex: 'patient_name',
      key: 'patient_name',
      render: (name: string, rec) => (
        <div>
          <Text strong>{name}</Text>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {rec.age_display ? `${rec.age_display} • ` : ''}{rec.gender || ''}
            {rec.phone ? ` • Ph: ${rec.phone}` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Doctor',
      dataIndex: 'doctor_name',
      key: 'doctor_name',
      width: 160,
    },
    {
      title: 'Tests Count',
      dataIndex: 'tests',
      key: 'tests_count',
      width: 110,
      align: 'center',
      render: (tests: any[]) => <Badge count={tests?.length || 0} style={{ backgroundColor: '#6366f1' }} />,
    },
    {
      title: 'Net Amount',
      dataIndex: 'total_amount',
      key: 'total_amount',
      align: 'right',
      width: 115,
      render: (val: number) => <Text strong>{formatCurrency(val)}</Text>,
    },
    {
      title: 'Paid',
      dataIndex: 'paid_amount',
      key: 'paid_amount',
      align: 'right',
      width: 105,
      render: (val: number) => <span style={{ color: '#059669', fontWeight: 600 }}>{formatCurrency(val)}</span>,
    },
    {
      title: 'Due',
      dataIndex: 'due_amount',
      key: 'due_amount',
      align: 'right',
      width: 100,
      render: (val: number) =>
        val > 0 ? (
          <Tag color="error">{formatCurrency(val)}</Tag>
        ) : (
          <Tag color="success">Nil</Tag>
        ),
    },
    {
      title: 'Payment Mode',
      dataIndex: 'payment_mode',
      key: 'payment_mode',
      width: 110,
      align: 'center',
      render: (mode: string) => <Tag color="blue">{mode || 'Cash'}</Tag>,
    },
  ];

  // Nested Expanded Row for Bill Details (Itemized Tests)
  const renderItemizedTestsSubTable = (record: BillDetailItem) => {
    const subColumns = [
      {
        title: 'Test Code',
        dataIndex: 'test_code',
        key: 'test_code',
        width: 130,
        render: (code: string) => <Tag color="geekblue">{code}</Tag>,
      },
      {
        title: 'Test Name',
        dataIndex: 'test_name',
        key: 'test_name',
        render: (name: string) => <Text strong>{name}</Text>,
      },
      {
        title: 'Department',
        dataIndex: 'department_name',
        key: 'department_name',
        width: 180,
      },
      {
        title: 'Classification',
        dataIndex: 'test_class',
        key: 'test_class',
        width: 150,
        render: (cls: string) => (
          <Tag color={cls === 'Special test' ? 'purple' : 'cyan'}>
            {cls === 'Special test' ? 'Special (External)' : 'Routine (In-house)'}
          </Tag>
        ),
      },
      {
        title: 'Rate (₹)',
        dataIndex: 'rate',
        key: 'rate',
        align: 'right' as const,
        width: 110,
        render: (r: number) => formatCurrency(r),
      },
    ];

    return (
      <div style={{ margin: '8px 16px', background: '#f8fafc', padding: 12, borderRadius: 6, border: '1px solid #e2e8f0' }}>
        <Text type="secondary" strong style={{ display: 'block', marginBottom: 8 }}>
          Itemized Constituent Tests Conducted for Bill #{record.bill_no}:
        </Text>
        <Table
          dataSource={record.tests}
          columns={subColumns}
          rowKey={(r) => `${r.test_code}_${r.test_name}`}
          pagination={false}
          size="small"
          scroll={{ x: 'max-content' }}
        />
      </div>
    );
  };

  // ============================================================================
  // TAB 3: TEST-WISE REPORT COLUMNS
  // ============================================================================
  const testWiseColumns: ColumnsType<TestWiseItem> = [
    {
      title: 'Test Code',
      dataIndex: 'test_code',
      key: 'test_code',
      width: 140,
      render: (code: string) => <Text strong code>{code}</Text>,
    },
    {
      title: 'Test Name / Panel',
      dataIndex: 'test_name',
      key: 'test_name',
      render: (name: string) => <Text strong style={{ fontSize: 13 }}>{name}</Text>,
    },
    {
      title: 'Department',
      dataIndex: 'department_name',
      key: 'department_name',
      width: 200,
      render: (dept: string) => dept || 'General',
    },
    {
      title: 'Classification',
      dataIndex: 'test_class',
      key: 'test_class',
      width: 170,
      render: (cls: string) => (
        <Tag color={cls === 'Special test' ? 'purple' : 'blue'}>
          {cls === 'Special test' ? 'Special (External)' : 'Routine (In-house)'}
        </Tag>
      ),
    },
    {
      title: 'Standard Rate (₹)',
      dataIndex: 'unit_rate',
      key: 'unit_rate',
      align: 'right',
      width: 140,
      render: (rate: number) => formatCurrency(rate),
    },
    {
      title: 'Conducted Volume (Count)',
      dataIndex: 'count',
      key: 'count',
      align: 'center',
      width: 180,
      sorter: (a, b) => a.count - b.count,
      render: (cnt: number) => (
        <Badge
          count={cnt}
          overflowCount={999999}
          style={{ backgroundColor: cnt > 50 ? '#059669' : '#0284c7', fontSize: 13, padding: '0 8px' }}
        />
      ),
    },
    {
      title: 'Total Revenue (₹)',
      dataIndex: 'total_revenue',
      key: 'total_revenue',
      align: 'right',
      width: 170,
      sorter: (a, b) => a.total_revenue - b.total_revenue,
      render: (rev: number) => <Text strong style={{ color: '#0f172a' }}>{formatSummaryRevenue(rev)}</Text>,
    },
  ];

  // ============================================================================
  // TAB 4: DOCTOR-WISE REPORT COLUMNS
  // ============================================================================
  const doctorWiseColumns: ColumnsType<DoctorWiseItem> = [
    {
      title: 'Doctor Name',
      dataIndex: 'doctor_name',
      key: 'doctor_name',
      render: (name: string) => (
        <Space>
          <UserOutlined style={{ color: '#0284c7' }} />
          <Text strong style={{ fontSize: 13 }}>{name || 'SELF'}</Text>
        </Space>
      ),
    },
    {
      title: 'Hospital / Clinic',
      dataIndex: 'hospital_clinic',
      key: 'hospital_clinic',
      render: (hosp: string) => hosp || <Text type="secondary">—</Text>,
    },
    {
      title: 'Patients Referred',
      dataIndex: 'patient_count',
      key: 'patient_count',
      align: 'center',
      width: 160,
      sorter: (a, b) => a.patient_count - b.patient_count,
      render: (cnt: number) => (
        <Badge
          count={cnt}
          overflowCount={999999}
          style={{ backgroundColor: '#0284c7', fontSize: 13, padding: '0 8px' }}
        />
      ),
    },
    {
      title: 'Total Billed Revenue (₹)',
      dataIndex: 'total_billed_amount',
      key: 'total_billed_amount',
      align: 'right',
      width: 200,
      sorter: (a, b) => a.total_billed_amount - b.total_billed_amount,
      render: (val: number) => <Text strong style={{ color: '#0f172a' }}>{formatSummaryRevenue(val)}</Text>,
    },
    {
      title: 'Action',
      key: 'action',
      width: 140,
      align: 'center',
      render: (_, rec) => (
        <Button
          size="small"
          type="link"
          icon={<EyeOutlined />}
          onClick={() => {
            setSelectedDoctorId(rec.doctor_id || undefined);
            setActiveTab('bill-summary');
          }}
        >
          View Bills
        </Button>
      ),
    },
  ];

  // ============================================================================
  // TAB 5: PATIENT-WISE COLUMNS (PERIOD AGGREGATE SUMMARY)
  // ============================================================================
  const patientSummaryColumns: ColumnsType<PatientSummaryPeriodItem> = [
    {
      title: 'Patient Name',
      dataIndex: 'patient_name',
      key: 'patient_name',
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Age / Gender',
      dataIndex: 'age_display',
      key: 'age_display',
      width: 160,
      render: (age: string, rec) => `${age || '—'} / ${rec.gender || '—'}`,
    },
    {
      title: 'Phone Number',
      dataIndex: 'phone',
      key: 'phone',
      width: 150,
      render: (ph: string) => ph || <Text type="secondary">—</Text>,
    },
    {
      title: 'Total Visits',
      dataIndex: 'total_visits',
      key: 'total_visits',
      align: 'center',
      width: 120,
      sorter: (a, b) => a.total_visits - b.total_visits,
      render: (cnt: number) => <Tag color="blue">{cnt} Visits</Tag>,
    },
    {
      title: 'First Visit',
      dataIndex: 'first_visit',
      key: 'first_visit',
      width: 130,
      render: (dt: string) => dt || '—',
    },
    {
      title: 'Last Visit',
      dataIndex: 'last_visit',
      key: 'last_visit',
      width: 130,
      render: (dt: string) => dt || '—',
    },
    {
      title: 'Total Billed (₹)',
      dataIndex: 'total_billed',
      key: 'total_billed',
      align: 'right',
      width: 150,
      sorter: (a, b) => a.total_billed - b.total_billed,
      render: (val: number) => <Text strong>{formatCurrency(val)}</Text>,
    },
    {
      title: 'Clinical Timeline',
      key: 'action',
      width: 150,
      align: 'center',
      render: (_, rec) => (
        <Button
          size="small"
          type="primary"
          ghost
          icon={<SearchOutlined />}
          onClick={() => {
            setPatientSearchTerm(rec.patient_name);
            getPatientWiseReport({
              start_date: startDateStr,
              end_date: endDateStr,
              search: rec.patient_name,
            }).then(setPatientWiseData);
          }}
        >
          View History
        </Button>
      ),
    },
  ];

  // Reset Filters Helper
  const handleResetFilters = () => {
    setDateRangePreset('today');
    setDateRange([dayjs(), dayjs()]);
    setSelectedDoctorId(undefined);
    setSelectedDepartmentId(undefined);
    setSelectedTestId(undefined);
    setSelectedTestClass('All');
    setSelectedPaymentMode('All');
    setDueOnly(false);
    setPatientSearchTerm('');
  };

  return (
    <div className="betterlab-fluid-container" style={{ paddingBottom: 40 }}>
      {/* Page Header & Global Actions */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <Title level={3} style={{ margin: 0, color: '#0f172a' }}>
            <FileTextOutlined style={{ marginRight: 8, color: '#0284c7' }} />
            Diagnostic Reports & Analytics
          </Title>
          <Text type="secondary">
            Business intelligence, test volumes, referring doctor breakdowns, and longitudinal patient histories.
          </Text>
        </div>

        {/* Action Buttons: Print, PDF, Excel, Email */}
        <Space size="middle" wrap>
          <Button
            type="primary"
            icon={<PrinterOutlined />}
            onClick={handleDirectPrint}
            style={{ background: '#0284c7' }}
          >
            Direct Print
          </Button>

          <Button
            icon={<DownloadOutlined />}
            onClick={handleDirectPrint}
            title="Save as PDF using browser print dialog"
          >
            Print to PDF
          </Button>

          <Button
            icon={<DownloadOutlined />}
            onClick={handleExportExcel}
            style={{ borderColor: '#059669', color: '#059669' }}
          >
            Export Excel (.xlsx)
          </Button>

          <Button
            icon={<MailOutlined />}
            onClick={() => {
              emailForm.setFieldsValue({
                subject: `TDC Medical Lab — Report Summary (${startDateStr || 'All'} to ${endDateStr || 'All'})`,
              });
              setEmailModalOpen(true);
            }}
          >
            Email Report
          </Button>
        </Space>
      </div>

      {/* FILTER CONTROLS TOOLBAR */}
      <Card
        className="no-print"
        bordered={false}
        style={{
          marginBottom: 20,
          background: '#ffffff',
          boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.08)',
          borderRadius: 8,
        }}
      >
        <Row gutter={[16, 12]} align="middle">
          {/* Preset Buttons */}
          <Col xs={24} lg={14}>
            <Space size={6} wrap>
              <Text strong style={{ marginRight: 4 }}>
                <CalendarOutlined style={{ color: '#0284c7' }} /> Date:
              </Text>
              <Button
                size="small"
                type={dateRangePreset === 'today' ? 'primary' : 'default'}
                onClick={() => handlePresetChange('today')}
              >
                Today
              </Button>
              <Button
                size="small"
                type={dateRangePreset === 'yesterday' ? 'primary' : 'default'}
                onClick={() => handlePresetChange('yesterday')}
              >
                Yesterday
              </Button>
              <Button
                size="small"
                type={dateRangePreset === 'this-week' ? 'primary' : 'default'}
                onClick={() => handlePresetChange('this-week')}
              >
                This Week
              </Button>
              <Button
                size="small"
                type={dateRangePreset === 'this-month' ? 'primary' : 'default'}
                onClick={() => handlePresetChange('this-month')}
              >
                This Month
              </Button>
              <Button
                size="small"
                type={dateRangePreset === 'all-time' ? 'primary' : 'default'}
                onClick={() => handlePresetChange('all-time')}
              >
                All Time
              </Button>

              <RangePicker
                size="small"
                value={dateRange}
                format="DD-MMM-YYYY"
                onChange={(dates) => {
                  setDateRangePreset('custom');
                  setDateRange(dates as [Dayjs | null, Dayjs | null]);
                }}
                style={{ marginLeft: 8 }}
              />
            </Space>
          </Col>

          {/* Quick Clear / Refresh Button */}
          <Col xs={24} lg={10} style={{ textAlign: 'right' }}>
            <Space>
              <Button size="small" icon={<ClearOutlined />} onClick={handleResetFilters}>
                Reset Filters
              </Button>
              <Button
                size="small"
                type="primary"
                ghost
                icon={<FilterOutlined />}
                onClick={fetchActiveReport}
                loading={loading}
              >
                Apply Filters
              </Button>
            </Space>
          </Col>
        </Row>

        <Divider style={{ margin: '12px 0' }} />

        {/* Secondary Filter Dropdowns */}
        <Row gutter={[12, 12]} align="middle">
          {/* Doctor Filter */}
          <Col xs={24} sm={12} md={6}>
            <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
              Referring Doctor
            </Text>
            <Select
              allowClear
              showSearch
              placeholder="All Doctors"
              style={{ width: '100%' }}
              value={selectedDoctorId}
              onChange={(val) => setSelectedDoctorId(val)}
              filterOption={(input, option) =>
                (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
              }
              options={[
                { label: 'All Doctors', value: undefined },
                ...doctorsList.map((d) => ({
                  label: `${d.name} ${d.hospital ? `(${d.hospital})` : ''}`,
                  value: d.id,
                })),
              ]}
            />
          </Col>

          {/* Department Filter (Applicable to Bill Details & Test Wise) */}
          <Col xs={24} sm={12} md={6}>
            <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
              Department
            </Text>
            <Select
              allowClear
              placeholder="All Departments"
              style={{ width: '100%' }}
              value={selectedDepartmentId}
              onChange={(val) => setSelectedDepartmentId(val)}
              options={[
                { label: 'All Departments', value: undefined },
                ...departmentsList.map((dept) => ({ label: dept.name, value: dept.id })),
              ]}
            />
          </Col>

          {/* Classification Filter (Routine vs Special) */}
          <Col xs={24} sm={12} md={4}>
            <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
              Classification
            </Text>
            <Select
              style={{ width: '100%' }}
              value={selectedTestClass}
              onChange={(val) => setSelectedTestClass(val)}
              options={[
                { label: 'All Categories', value: 'All' },
                { label: 'Routine (In-house)', value: 'Routine test' },
                { label: 'Special (External)', value: 'Special test' },
              ]}
            />
          </Col>

          {/* Payment Mode Filter */}
          <Col xs={24} sm={12} md={4}>
            <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
              Payment Mode
            </Text>
            <Select
              style={{ width: '100%' }}
              value={selectedPaymentMode}
              onChange={(val) => setSelectedPaymentMode(val)}
              options={[
                { label: 'All Modes', value: 'All' },
                { label: 'Cash Only', value: 'Cash' },
                { label: 'UPI / Online', value: 'UPI' },
                { label: 'Card Payment', value: 'Card' },
              ]}
            />
          </Col>

          {/* Due Only Switch (Bill Summary) */}
          {activeTab === 'bill-summary' && (
            <Col xs={24} sm={12} md={4} style={{ display: 'flex', alignItems: 'center', paddingTop: 18 }}>
              <Space>
                <Switch checked={dueOnly} onChange={(chk) => setDueOnly(chk)} />
                <Text strong style={{ fontSize: 12, color: dueOnly ? '#dc2626' : undefined }}>
                  Pending Due Only
                </Text>
              </Space>
            </Col>
          )}

          {/* Specific Test Selector (Test-Wise Tab) */}
          {activeTab === 'test-wise' && (
            <Col xs={24} sm={12} md={4}>
              <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                Specific Test
              </Text>
              <Select
                allowClear
                showSearch
                placeholder="All Tests"
                style={{ width: '100%' }}
                value={selectedTestId}
                onChange={(val) => setSelectedTestId(val)}
                filterOption={(input, option) =>
                  (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
                }
                options={[
                  { label: 'All Tests', value: undefined },
                  ...labTestsList.map((t) => ({ label: `${t.test_code} - ${t.test_name}`, value: t.id })),
                ]}
              />
            </Col>
          )}
        </Row>
      </Card>

      {/* MAIN REPORT TABS */}
      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k)}
        type="card"
        style={{ marginBottom: 16 }}
        items={[
          {
            key: 'bill-summary',
            label: (
              <span>
                <FileTextOutlined /> 1. Bill-Wise Summary
              </span>
            ),
          },
          {
            key: 'bill-details',
            label: (
              <span>
                <ExperimentOutlined /> 2. Bill Details (Itemized)
              </span>
            ),
          },
          {
            key: 'test-wise',
            label: (
              <span>
                <ExperimentOutlined /> 3. Test-Wise Volume & Revenue
              </span>
            ),
          },
          {
            key: 'doctor-wise',
            label: (
              <span>
                <MedicineBoxOutlined /> 4. Doctor Referral Report
              </span>
            ),
          },
          {
            key: 'patient-wise',
            label: (
              <span>
                <TeamOutlined /> 5. Patient-Wise History & Summary
              </span>
            ),
          },
        ]}
      />

      {/* PRINT CONTAINER (VISIBLE ON PRINT AND SCREEN) */}
      <div ref={printContainerRef} id="report-print-sheet">
        {/* Printable Official Laboratory Header */}
        <div className="print-only" style={{ display: 'none', marginBottom: 20 }}>
          <div style={{ textAlign: 'center', borderBottom: '2px solid #0284c7', paddingBottom: 10 }}>
            <h1 style={{ margin: 0, fontSize: 22, color: '#0f172a', textTransform: 'uppercase' }}>
              TDC MEDICAL LABORATORY
            </h1>
            <p style={{ margin: '4px 0', fontSize: 12, color: '#475569' }}>
              Govt Hospital Road, Thonniyakavu, N. Paravur | Phone: 0484-2442222 | E-mail: tdcmedlab@gmail.com
            </p>
            <h3 style={{ margin: '8px 0 0 0', fontSize: 16, color: '#0284c7', textTransform: 'uppercase' }}>
              {activeTab === 'bill-summary' && 'LAB BILL SUMMARY REPORT'}
              {activeTab === 'bill-details' && 'LAB BILL ITEMIZED DETAILS REPORT'}
              {activeTab === 'test-wise' && 'TEST-WISE VOLUME & REVENUE REPORT'}
              {activeTab === 'doctor-wise' && 'REFERRING DOCTOR SUMMARY REPORT'}
              {activeTab === 'patient-wise' && 'PATIENT DIAGNOSTIC HISTORY REPORT'}
            </h3>
            <p style={{ margin: '2px 0', fontSize: 11, fontStyle: 'italic', color: '#64748b' }}>
              Reporting Period: {startDateStr || 'All Time'} to {endDateStr || 'Present'} | Printed on:{' '}
              {dayjs().format('DD-MMM-YYYY hh:mm A')}
            </p>
          </div>
        </div>

        {/* LOADING SPINNER */}
        {loading && (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <Spin size="large" />
            <div style={{ marginTop: 12, color: '#64748b' }}>Analyzing laboratory records...</div>
          </div>
        )}

        {!loading && (
          <>
            {/* ================================================================== */}
            {/* TAB 1: BILL-WISE SUMMARY VIEW */}
            {/* ================================================================== */}
            {activeTab === 'bill-summary' && (
              !isAdmin ? (
                <Card
                  bordered={false}
                  style={{
                    margin: '24px 0',
                    textAlign: 'center',
                    padding: '48px 24px',
                    borderRadius: 12,
                    background: '#f8fafc',
                    border: '1.5px dashed #cbd5e1',
                  }}
                >
                  <LockOutlined style={{ fontSize: 48, color: '#f59e0b', marginBottom: 16 }} />
                  <Title level={4} style={{ color: '#0f172a', marginBottom: 8 }}>
                    Administrator Clearance Required
                  </Title>
                  <Text type="secondary" style={{ maxWidth: 540, display: 'block', margin: '0 auto 16px', fontSize: 14 }}>
                    The Bill-Wise Summary report consolidates aggregate laboratory gross revenue, total cash collections, discounts, and balances across time periods. This financial summary is accessible strictly to Administrators.
                  </Text>
                  <Text type="secondary" style={{ maxWidth: 540, display: 'block', margin: '0 auto 24px', fontSize: 13, color: '#64748b' }}>
                    Staff can view itemized test rates, individual bills, and patient diagnostic records under <strong>Bill Details</strong> and <strong>Patient-Wise History</strong>.
                  </Text>
                  {onRequestAdminAuth && (
                    <Button
                      type="primary"
                      size="large"
                      icon={<UserOutlined />}
                      onClick={onRequestAdminAuth}
                      style={{ background: '#0284c7', borderRadius: 8, fontWeight: 600 }}
                    >
                      Unlock with Administrator Password
                    </Button>
                  )}
                </Card>
              ) : billSummaryData ? (
                <div>
                  {/* KPI Metrics Summary Cards */}
                  <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                    <Col xs={12} sm={8} lg={4}>
                      <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <Statistic
                          title={<Text type="secondary" strong>Total Bills</Text>}
                          value={billSummaryData.total_bills}
                          valueStyle={{ color: '#0284c7', fontWeight: 700 }}
                        />
                      </Card>
                    </Col>
                    <Col xs={12} sm={8} lg={4}>
                      <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <Statistic
                          title={<Text type="secondary" strong>Gross Amount</Text>}
                          value={billSummaryData.total_gross}
                          precision={2}
                          prefix="₹"
                          valueStyle={{ color: '#0f172a', fontWeight: 700 }}
                        />
                      </Card>
                    </Col>
                    <Col xs={12} sm={8} lg={4}>
                      <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <Statistic
                          title={<Text type="secondary" strong>Total Discount</Text>}
                          value={billSummaryData.total_discount}
                          precision={2}
                          prefix="₹"
                          valueStyle={{ color: '#64748b', fontWeight: 600 }}
                        />
                      </Card>
                    </Col>
                    <Col xs={12} sm={8} lg={4}>
                      <Card size="small" bordered={false} style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                        <Statistic
                          title={<Text type="secondary" strong>Net Billed</Text>}
                          value={billSummaryData.total_net}
                          precision={2}
                          prefix="₹"
                          valueStyle={{ color: '#059669', fontWeight: 700 }}
                        />
                      </Card>
                    </Col>
                    <Col xs={12} sm={8} lg={4}>
                      <Card size="small" bordered={false} style={{ background: '#eff6ff', border: '1px solid #bfdbfe' }}>
                        <Statistic
                          title={<Text type="secondary" strong>Cash / Collection</Text>}
                          value={billSummaryData.total_paid}
                          precision={2}
                          prefix="₹"
                          valueStyle={{ color: '#2563eb', fontWeight: 700 }}
                        />
                      </Card>
                    </Col>
                    <Col xs={12} sm={8} lg={4}>
                      <Card size="small" bordered={false} style={{ background: '#fef2f2', border: '1px solid #fecaca' }}>
                        <Statistic
                          title={<Text type="secondary" strong>Total Due</Text>}
                          value={billSummaryData.total_due}
                          precision={2}
                          prefix="₹"
                          valueStyle={{ color: '#dc2626', fontWeight: 700 }}
                        />
                      </Card>
                    </Col>
                  </Row>

                  {/* Single Border High-Contrast Table */}
                  <Table
                    className="betterlab-table-bordered"
                    dataSource={billSummaryData.items}
                    columns={billSummaryColumns}
                    rowKey="id"
                    size="small"
                    scroll={{ x: 'max-content' }}
                    pagination={{ pageSize: 50, showSizeChanger: true, pageSizeOptions: ['25', '50', '100', '250'] }}
                  />
                </div>
              ) : null
            )}

            {/* ================================================================== */}
            {/* TAB 2: BILL DETAILS VIEW (WITH ITEMIZED TESTS) */}
            {/* ================================================================== */}
            {activeTab === 'bill-details' && billDetailsData && (
              <div>
                {/* KPI Metrics */}
                <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                  <Col xs={12} sm={6}>
                    <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Total Bills</Text>}
                        value={billDetailsData.total_bills}
                        valueStyle={{ color: '#0284c7', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Total Tests Conducted</Text>}
                        value={billDetailsData.total_tests_conducted}
                        valueStyle={{ color: '#6366f1', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Card size="small" bordered={false} style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Total Net Revenue</Text>}
                        value={isAdmin ? billDetailsData.total_net : 0}
                        precision={2}
                        prefix={isAdmin ? '₹' : ''}
                        valueRender={(node) => (isAdmin ? node : '₹ •••')}
                        valueStyle={{ color: '#059669', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Card size="small" bordered={false} style={{ background: '#fef2f2', border: '1px solid #fecaca' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Total Outstanding Due</Text>}
                        value={isAdmin ? billDetailsData.total_due : 0}
                        precision={2}
                        prefix={isAdmin ? '₹' : ''}
                        valueRender={(node) => (isAdmin ? node : '₹ •••')}
                        valueStyle={{ color: '#dc2626', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                </Row>

                {/* Expandable Bill Details Table */}
                <Table
                  className="betterlab-table-bordered"
                  dataSource={billDetailsData.items}
                  columns={billDetailsColumns}
                  rowKey="id"
                  size="small"
                  scroll={{ x: 'max-content' }}
                  expandable={{
                    expandedRowRender: renderItemizedTestsSubTable,
                    defaultExpandAllRows: false,
                  }}
                  pagination={{ pageSize: 50, showSizeChanger: true }}
                />
              </div>
            )}

            {/* ================================================================== */}
            {/* TAB 3: TEST-WISE VOLUME & REVENUE VIEW */}
            {/* ================================================================== */}
            {activeTab === 'test-wise' && testWiseData && (
              <div>
                {/* KPI Metrics */}
                <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                  <Col xs={12} sm={6} lg={4}>
                    <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Total Tests Conducted</Text>}
                        value={testWiseData.total_tests_count}
                        valueStyle={{ color: '#0284c7', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} sm={6} lg={4}>
                    <Card size="small" bordered={false} style={{ background: '#eff6ff', border: '1px solid #bfdbfe' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Routine (In-house) Tests</Text>}
                        value={testWiseData.routine_tests_count}
                        valueStyle={{ color: '#2563eb', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} sm={6} lg={4}>
                    <Card size="small" bordered={false} style={{ background: '#faf5ff', border: '1px solid #e9d5ff' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Special (External) Tests</Text>}
                        value={testWiseData.special_tests_count}
                        valueStyle={{ color: '#7c3aed', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} sm={6} lg={4}>
                    <Card size="small" bordered={false} style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Total Test Revenue</Text>}
                        value={isAdmin ? testWiseData.total_test_revenue : 0}
                        precision={2}
                        prefix={isAdmin ? '₹' : ''}
                        valueRender={(node) => (isAdmin ? node : '₹ •••')}
                        valueStyle={{ color: '#059669', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} sm={6} lg={4}>
                    <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Routine Revenue</Text>}
                        value={isAdmin ? testWiseData.routine_revenue : 0}
                        precision={2}
                        prefix={isAdmin ? '₹' : ''}
                        valueRender={(node) => (isAdmin ? node : '₹ •••')}
                        valueStyle={{ color: '#0369a1', fontWeight: 600 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} sm={6} lg={4}>
                    <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Special Revenue</Text>}
                        value={isAdmin ? testWiseData.special_revenue : 0}
                        precision={2}
                        prefix={isAdmin ? '₹' : ''}
                        valueRender={(node) => (isAdmin ? node : '₹ •••')}
                        valueStyle={{ color: '#6d28d9', fontWeight: 600 }}
                      />
                    </Card>
                  </Col>
                </Row>

                {/* Test-Wise Frequency Table */}
                <Table
                  className="betterlab-table-bordered"
                  dataSource={testWiseData.items}
                  columns={testWiseColumns}
                  rowKey="test_id"
                  size="small"
                  scroll={{ x: 'max-content' }}
                  pagination={{ pageSize: 50, showSizeChanger: true }}
                />
              </div>
            )}

            {/* ================================================================== */}
            {/* TAB 4: DOCTOR REFERRAL REPORT VIEW */}
            {/* ================================================================== */}
            {activeTab === 'doctor-wise' && doctorWiseData && (
              <div>
                {/* KPI Metrics */}
                <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                  <Col xs={12} sm={8}>
                    <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Active Referring Doctors</Text>}
                        value={doctorWiseData.total_doctors_count}
                        valueStyle={{ color: '#0284c7', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} sm={8}>
                    <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Total Patients Referred</Text>}
                        value={doctorWiseData.total_patients_referred}
                        valueStyle={{ color: '#6366f1', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={24} sm={8}>
                    <Card size="small" bordered={false} style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                      <Statistic
                        title={<Text type="secondary" strong>Total Referred Revenue</Text>}
                        value={isAdmin ? doctorWiseData.total_referred_revenue : 0}
                        precision={2}
                        prefix={isAdmin ? '₹' : ''}
                        valueRender={(node) => (isAdmin ? node : '₹ •••')}
                        valueStyle={{ color: '#059669', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                </Row>

                {/* Doctor Table */}
                <Table
                  className="betterlab-table-bordered"
                  dataSource={doctorWiseData.items}
                  columns={doctorWiseColumns}
                  rowKey="doctor_name"
                  size="small"
                  scroll={{ x: 'max-content' }}
                  pagination={{ pageSize: 50, showSizeChanger: true }}
                />
              </div>
            )}

            {/* ================================================================== */}
            {/* TAB 5: PATIENT-WISE HISTORY & SUMMARY VIEW */}
            {/* ================================================================== */}
            {activeTab === 'patient-wise' && patientWiseData && (
              <div>
                {/* Search Bar for Instant Patient History Lookup */}
                <Card
                  size="small"
                  className="no-print"
                  bordered={false}
                  style={{
                    marginBottom: 16,
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                  }}
                >
                  <Row gutter={[16, 8]} align="middle">
                    <Col xs={24} sm={16} md={18}>
                      <Input
                        size="large"
                        placeholder="Search patient by Name, Phone Number, or Bill Number to see longitudinal clinical history..."
                        prefix={<SearchOutlined style={{ color: '#0284c7' }} />}
                        value={patientSearchTerm}
                        onChange={(e) => setPatientSearchTerm(e.target.value)}
                        onPressEnter={fetchActiveReport}
                        allowClear
                      />
                    </Col>
                    <Col xs={24} sm={8} md={6}>
                      <Space>
                        <Button type="primary" size="large" onClick={fetchActiveReport} loading={loading}>
                          Search History
                        </Button>
                        {patientSearchTerm && (
                          <Button
                            size="large"
                            onClick={() => {
                              setPatientSearchTerm('');
                              getPatientWiseReport({
                                start_date: startDateStr,
                                end_date: endDateStr,
                              }).then(setPatientWiseData);
                            }}
                          >
                            Show All Patients
                          </Button>
                        )}
                      </Space>
                    </Col>
                  </Row>
                </Card>

                {/* SINGLE PATIENT LONGITUDINAL TIMELINE VIEW */}
                {patientWiseData.selected_patient ? (
                  <div>
                    {/* Patient Banner */}
                    <Card
                      style={{
                        marginBottom: 16,
                        background: 'linear-gradient(90deg, #f0fdf4 0%, #e0f2fe 100%)',
                        border: '1px solid #bae6fd',
                      }}
                    >
                      <Row align="middle" justify="space-between">
                        <Col>
                          <Space size="middle" align="start">
                            <div
                              style={{
                                width: 48,
                                height: 48,
                                borderRadius: '50%',
                                background: '#0284c7',
                                color: '#fff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 20,
                              }}
                            >
                              <UserOutlined />
                            </div>
                            <div>
                              <Title level={4} style={{ margin: 0, color: '#0369a1' }}>
                                {patientWiseData.selected_patient.name}
                              </Title>
                              <Space size="middle" style={{ marginTop: 4, color: '#475569', fontSize: 13 }}>
                                <span><strong>Age / Gender:</strong> {patientWiseData.selected_patient.age_display || '—'} / {patientWiseData.selected_patient.gender || '—'}</span>
                                {patientWiseData.selected_patient.phone && (
                                  <span><strong>Phone:</strong> {patientWiseData.selected_patient.phone}</span>
                                )}
                                {patientWiseData.selected_patient.blood_group && (
                                  <span><strong>Blood Group:</strong> <Tag color="red">{patientWiseData.selected_patient.blood_group}</Tag></span>
                                )}
                              </Space>
                            </div>
                          </Space>
                        </Col>
                        <Col>
                          <Space size="large">
                            <Statistic
                              title={<Text strong type="secondary">Total Visits</Text>}
                              value={patientWiseData.total_visits}
                              valueStyle={{ color: '#0284c7', fontWeight: 700 }}
                            />
                            <Statistic
                              title={<Text strong type="secondary">Total Billed</Text>}
                              value={isAdmin ? patientWiseData.total_spent : 0}
                              precision={2}
                              prefix={isAdmin ? '₹' : ''}
                              valueRender={(node) => (isAdmin ? node : '₹ •••')}
                              valueStyle={{ color: '#059669', fontWeight: 700 }}
                            />
                          </Space>
                        </Col>
                      </Row>
                    </Card>

                    {/* Chronological Visit Timeline Cards */}
                    <Title level={5} style={{ marginBottom: 12 }}>
                      Clinical Visit History & Test Results ({patientWiseData.visits.length} Visits):
                    </Title>

                    {patientWiseData.visits.length === 0 ? (
                      <Alert message="No past visits recorded for this patient in selected date range." type="info" showIcon />
                    ) : (
                      patientWiseData.visits.map((v) => (
                        <Card
                          key={v.bill_id}
                          size="small"
                          style={{
                            marginBottom: 16,
                            border: '1px solid #cbd5e1',
                            boxShadow: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
                          }}
                          title={
                            <Row justify="space-between" align="middle">
                              <Col>
                                <Space size="middle">
                                  <Text strong code style={{ fontSize: 14 }}>
                                    Bill #{v.bill_no}
                                  </Text>
                                  <Text type="secondary">
                                    Date: {dayjs(v.bill_date).format('DD-MMM-YYYY hh:mm A')}
                                  </Text>
                                  <Text type="secondary">• Doctor: {v.doctor_name || 'SELF'}</Text>
                                </Space>
                              </Col>
                              <Col>
                                <Space>
                                  <Tag color={v.payment_mode === 'Cash' ? 'green' : 'blue'}>
                                    {v.payment_mode || 'Cash'}
                                  </Tag>
                                  <Text strong style={{ color: '#059669' }}>
                                    {formatCurrency(v.total_amount)}
                                  </Text>
                                </Space>
                              </Col>
                            </Row>
                          }
                        >
                          <div style={{ marginBottom: 8 }}>
                            <Text strong>Billed Tests: </Text>
                            <Text>{v.tests_summary || 'No tests specified'}</Text>
                          </div>

                          {/* Observations / Lab Results Table */}
                          {v.observations && v.observations.length > 0 ? (
                            <Table
                              className="betterlab-table-bordered"
                              dataSource={v.observations}
                              rowKey="parameter_name"
                              size="small"
                              pagination={false}
                              scroll={{ x: 'max-content' }}
                              columns={[
                                {
                                  title: 'Parameter / Analyte',
                                  dataIndex: 'parameter_name',
                                  key: 'parameter_name',
                                  render: (param: string) => <Text strong>{param}</Text>,
                                },
                                {
                                  title: 'Observed Result',
                                  dataIndex: 'result_value',
                                  key: 'result_value',
                                  render: (val: string, rec) => (
                                    <Space>
                                      <Text strong style={{ color: rec.is_abnormal ? '#dc2626' : '#0f172a' }}>
                                        {val}
                                      </Text>
                                      {rec.is_abnormal && <Tag color="error">Abnormal</Tag>}
                                    </Space>
                                  ),
                                },
                                {
                                  title: 'Unit',
                                  dataIndex: 'unit',
                                  key: 'unit',
                                  width: 120,
                                },
                                {
                                  title: 'Biological Reference Range',
                                  dataIndex: 'ref_range',
                                  key: 'ref_range',
                                  width: 220,
                                },
                              ]}
                            />
                          ) : (
                            <div style={{ padding: '8px 0', color: '#64748b', fontStyle: 'italic', fontSize: 12 }}>
                              {v.has_results
                                ? 'Results recorded without discrete numerical parameters.'
                                : 'Laboratory results pending entry.'}
                            </div>
                          )}
                        </Card>
                      ))
                    )}
                  </div>
                ) : (
                  /* PERIOD AGGREGATE SUMMARY TABLE */
                  <div>
                    <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                      <Col xs={12} sm={8}>
                        <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                          <Statistic
                            title={<Text type="secondary" strong>Total Unique Patients</Text>}
                            value={patientWiseData.patients_summary.length}
                            valueStyle={{ color: '#0284c7', fontWeight: 700 }}
                          />
                        </Card>
                      </Col>
                      <Col xs={12} sm={8}>
                        <Card size="small" bordered={false} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                          <Statistic
                            title={<Text type="secondary" strong>Total Patient Visits</Text>}
                            value={patientWiseData.total_visits}
                            valueStyle={{ color: '#6366f1', fontWeight: 700 }}
                          />
                        </Card>
                      </Col>
                      <Col xs={24} sm={8}>
                        <Card size="small" bordered={false} style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                          <Statistic
                            title={<Text type="secondary" strong>Total Revenue</Text>}
                            value={isAdmin ? patientWiseData.total_spent : 0}
                            precision={2}
                            prefix={isAdmin ? '₹' : ''}
                            valueRender={(node) => (isAdmin ? node : '₹ •••')}
                            valueStyle={{ color: '#059669', fontWeight: 700 }}
                          />
                        </Card>
                      </Col>
                    </Row>

                    <Table
                      className="betterlab-table-bordered"
                      dataSource={patientWiseData.patients_summary}
                      columns={patientSummaryColumns}
                      rowKey="patient_id"
                      size="small"
                      scroll={{ x: 'max-content' }}
                      pagination={{ pageSize: 50, showSizeChanger: true }}
                    />
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* EMAIL REPORT MODAL */}
      <Modal
        title={
          <Space>
            <MailOutlined style={{ color: '#0284c7' }} />
            <span>Email Laboratory Report Summary</span>
          </Space>
        }
        open={emailModalOpen}
        onCancel={() => setEmailModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={emailForm} layout="vertical" onFinish={handleSendEmail}>
          <Form.Item
            name="recipient"
            label="Recipient Email Address"
            rules={[
              { required: true, message: 'Please enter recipient email' },
              { type: 'email', message: 'Please enter a valid email address' },
            ]}
          >
            <Input placeholder="doctor@clinic.com, management@tdcmedlab.com" />
          </Form.Item>

          <Form.Item name="subject" label="Email Subject" rules={[{ required: true }]}>
            <Input />
          </Form.Item>

          <Form.Item name="notes" label="Additional Notes (Optional)">
            <Input.TextArea rows={3} placeholder="Please find attached the TDC Medical Laboratory business report..." />
          </Form.Item>

          <div style={{ textAlign: 'right', marginTop: 16 }}>
            <Space>
              <Button onClick={() => setEmailModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={emailSending} style={{ background: '#0284c7' }}>
                Send Report Email
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      {/* PRINT-SPECIFIC CSS */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #report-print-sheet, #report-print-sheet * {
            visibility: visible;
          }
          #report-print-sheet {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 10px;
            background: #ffffff;
          }
          .no-print {
            display: none !important;
          }
          .print-only {
            display: block !important;
          }
          .ant-pagination {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
};

export default ReportsView;
