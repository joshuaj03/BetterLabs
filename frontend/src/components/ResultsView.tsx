import React, { useState, useEffect, useRef } from 'react';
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
  Segmented,
  Checkbox,
} from 'antd';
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
} from '@ant-design/icons';
import type { Bill, LabResult } from '../api/client';
import {
  getBills,
  getResults,
  getPendingResultBills,
  getResultForBill,
  saveResult,
  printResult,
  deleteResult,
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
  remarks: string;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  isAdmin,
  initialBillId,
  onNavigateToBilling,
}) => {
  // Navigation Tab State
  const [activeTab, setActiveTab] = useState<'entry' | 'registry'>('entry');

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

  // ==========================================
  // Result Entry State
  // ==========================================
  const [currentResult, setCurrentResult] = useState<LabResult | null>(null);
  const [observations, setObservations] = useState<EditableObservation[]>([]);
  const [notes, setNotes] = useState('');
  const [technicianName, setTechnicianName] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [loadingResult, setLoadingResult] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Locking & Amendment Override State
  const [isUnlockedForAmendment, setIsUnlockedForAmendment] = useState(false);
  const [amendModalVisible, setAmendModalVisible] = useState(false);

  // ==========================================
  // Result Registry State
  // ==========================================
  const [registryResults, setRegistryResults] = useState<LabResult[]>([]);
  const [registryLoading, setRegistryLoading] = useState(false);
  const [registrySearch, setRegistrySearch] = useState('');
  const [registryStatus, setRegistryStatus] = useState<string | undefined>(undefined);

  // ==========================================
  // Print Preview Modal State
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

  // ==========================================
  // Load Bills for Result Entry Dropdown
  // ==========================================
  const loadBillsList = async () => {
    try {
      setLoadingBills(true);
      if (pendingOnly) {
        // Fetch only bills with unentered or pending/draft results
        const res = await getPendingResultBills({ limit: 100 });
        setBills(res);
        // If no bill is selected, select the first pending bill
        if (!selectedBillId && res.length > 0) {
          setSelectedBillId(res[0].id);
        }
      } else {
        // Fetch all non-cancelled bills
        const res = await getBills({ include_cancelled: false, limit: 100 });
        setBills(res);
        if (!selectedBillId && res.length > 0) {
          setSelectedBillId(res[0].id);
        }
      }
    } catch (err: any) {
      message.error('Failed to load laboratory bills: ' + (err.message || 'Error'));
    } finally {
      setLoadingBills(false);
    }
  };

  useEffect(() => {
    loadBillsList();
  }, [pendingOnly]);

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
    try {
      setLoadingResult(true);
      setIsUnlockedForAmendment(false);
      const res = await getResultForBill(billId);
      setCurrentResult(res);
      setNotes(res.notes || '');
      setTechnicianName(res.technician_name || '');
      setSelectedDept('All');

      const editableItems: EditableObservation[] = res.items.map((it) => ({
        parameter_id: it.parameter_id,
        parameter_name: it.parameter_name,
        test_name: it.test_name || '',
        department_id: it.department_id,
        department_name: it.department_name || 'General',
        unit: it.unit || '',
        ref_range: it.ref_range || '',
        result_value: it.result_value || '',
        is_abnormal: it.is_abnormal || false,
        remarks: it.remarks || '',
      }));
      setObservations(editableItems);
    } catch (err: any) {
      message.error('Failed to load result template: ' + (err.message || 'Error'));
      setCurrentResult(null);
      setObservations([]);
    } finally {
      setLoadingResult(false);
    }
  };

  useEffect(() => {
    if (selectedBillId) {
      loadResultForBill(selectedBillId);
    }
  }, [selectedBillId]);

  // ==========================================
  // Load Results Registry
  // ==========================================
  const loadResultsRegistry = async () => {
    try {
      setRegistryLoading(true);
      const res = await getResults({
        search: registrySearch || undefined,
        status: registryStatus || undefined,
        limit: 100,
      });
      setRegistryResults(res);
    } catch (err: any) {
      message.error('Failed to load result registry: ' + (err.message || 'Error'));
    } finally {
      setRegistryLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'registry') {
      loadResultsRegistry();
    }
  }, [activeTab, registrySearch, registryStatus]);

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

  // Is editing currently locked?
  const isLocked = currentResult?.is_locked && !isUnlockedForAmendment;

  // Available unique departments for the current bill
  const departments = Array.from(
    new Set(observations.map((o) => o.department_name || 'General'))
  ).filter(Boolean);

  // Filtered observations based on chosen department
  const displayedObservations =
    selectedDept === 'All'
      ? observations
      : observations.filter((o) => (o.department_name || 'General') === selectedDept);

  // ==========================================
  // Save Observations (Draft or Completed)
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
      };

      const updated = await saveResult(selectedBillId, payload);
      setCurrentResult(updated);
      setIsUnlockedForAmendment(false);
      message.success(
        `Results saved successfully as ${status}${
          selectedDept !== 'All' ? ` for ${selectedDept}` : ''
        }!`
      );
      // Refresh bills list in background
      loadBillsList();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to save diagnostic results');
    } finally {
      setIsSaving(false);
    }
  };

  // ==========================================
  // Trigger Print / Lock
  // ==========================================
  const handlePrintReport = async (deptToPrint?: string) => {
    if (!currentResult || !selectedBillId) return;

    const dept = deptToPrint || selectedDept;
    setPrintDepartment(dept);

    // Auto-save any entered values first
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
      });

      // Mark as printed & locked in backend
      const printed = await printResult(currentResult.id, isAdmin ? 'Admin' : 'Staff');
      setCurrentResult(printed);
      setIsUnlockedForAmendment(false);

      // Open print preview modal
      setPrintModalVisible(true);
      message.success(
        `Report for ${
          dept === 'All' ? 'all departments' : dept
        } generated and marked as printed!`
      );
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
    setSelectedBillId(billId);
    setActiveTab('entry');
  };

  // Print directly from registry
  const handlePrintFromRegistry = async (record: LabResult) => {
    setSelectedBillId(record.bill_id);
    await loadResultForBill(record.bill_id);
    setPrintDepartment('All');
    setPrintModalVisible(true);
  };

  // Filter bills in dropdown
  const filteredBills = bills.filter((b) => {
    const q = billSearch.toLowerCase();
    return (
      b.bill_no.toString().includes(q) ||
      (b.patient?.name || '').toLowerCase().includes(q) ||
      (b.patient?.phone || '').includes(q)
    );
  });

  const selectedBill = bills.find((b) => b.id === selectedBillId);

  // Common Technician suggestions
  const technicianSuggestions = [
    { value: 'Sunitha', label: 'Sunitha' },
    { value: 'Anju', label: 'Anju' },
    { value: 'Reshma', label: 'Reshma' },
    { value: 'Staff', label: 'Staff' },
  ];

  // ==========================================
  // Result Entry Table Columns
  // Requirement 4: Name of test, Result, Referance range, Unit
  // Requirement 5: Abnormal bold with same black color (NO RED)
  // ==========================================
  const entryColumns = [
    {
      title: 'Sl',
      key: 'sl',
      width: 50,
      render: (_: any, __: any, idx: number) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {idx + 1}
        </Text>
      ),
    },
    {
      title: 'Name of Test',
      key: 'parameter',
      render: (_: any, record: EditableObservation) => (
        <div>
          <Text strong style={{ fontSize: 14, color: '#1e293b' }}>
            {record.parameter_name}
          </Text>
          <div style={{ display: 'flex', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
            {record.test_name && (
              <span style={{ fontSize: 11, color: '#64748b' }}>
                Panel: {record.test_name}
              </span>
            )}
            {selectedDept === 'All' && record.department_name && (
              <Tag color="cyan" style={{ fontSize: 10, padding: '0 4px', lineHeight: '16px' }}>
                {record.department_name}
              </Tag>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Result *',
      key: 'result_value',
      width: 280,
      render: (_: any, record: EditableObservation) => (
        <Space.Compact style={{ width: '100%' }}>
          <Input
            size="middle"
            value={record.result_value}
            disabled={isLocked}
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
              disabled={isLocked}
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
      ),
    },
    {
      title: 'Referance Range',
      key: 'ref_range',
      width: 220,
      render: (_: any, record: EditableObservation) => (
        <Input
          size="middle"
          value={record.ref_range}
          disabled={isLocked}
          placeholder="Ref range"
          onChange={(e) => handleRefRangeChange(record.parameter_id, e.target.value)}
          style={{
            fontSize: 12,
            color: '#334155',
            borderRadius: 6,
            background: '#ffffff',
          }}
          title="Editable for this instance without affecting master parameter"
        />
      ),
    },
    {
      title: 'Unit',
      key: 'unit',
      width: 120,
      render: (_: any, record: EditableObservation) => (
        <Input
          size="middle"
          value={record.unit}
          disabled={isLocked}
          placeholder="Unit"
          onChange={(e) => handleUnitChange(record.parameter_id, e.target.value)}
          style={{
            fontFamily: 'monospace',
            fontSize: 12,
            color: '#475569',
            borderRadius: 6,
            background: '#ffffff',
          }}
          title="Editable for this instance without affecting master parameter"
        />
      ),
    },
    {
      title: 'Remarks / Notes',
      key: 'remarks',
      width: 180,
      render: (_: any, record: EditableObservation) => (
        <Input
          size="middle"
          placeholder="Optional remarks"
          value={record.remarks}
          disabled={isLocked}
          onChange={(e) => handleRemarksChange(record.parameter_id, e.target.value)}
          style={{ borderRadius: 6 }}
        />
      ),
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
              <Tag key={i} color="blue" style={{ fontSize: 11 }}>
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
            <Tag icon={<LockOutlined />} color="purple" style={{ borderRadius: 12 }}>
              Printed & Locked
            </Tag>
          );
        }
        if (record.status === 'Completed') {
          return (
            <Tag icon={<CheckCircleOutlined />} color="blue" style={{ borderRadius: 12 }}>
              Completed
            </Tag>
          );
        }
        return (
          <Tag icon={<ExperimentOutlined />} color="gold" style={{ borderRadius: 12 }}>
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
      render: (tech: string) => <Text style={{ fontSize: 12 }}>{tech || '-'}</Text>,
    },
    {
      title: 'Report Date / Time',
      key: 'updated_at',
      width: 170,
      render: (_: any, record: LabResult) => (
        <div style={{ fontSize: 12, color: '#475569' }}>
          {formatDateTime(record.updated_at || record.created_at)}
        </div>
      ),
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
      {/* Top Header Card & Main Tabs */}
      <Card
        bordered={false}
        style={{
          marginBottom: 16,
          boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
          background: '#ffffff',
        }}
      >
        <Row gutter={[16, 16]} align="middle" justify="space-between">
          <Col xs={24} md={10}>
            <Space align="center" size="middle">
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontSize: 22,
                }}
              >
                <ExperimentOutlined />
              </div>
              <div>
                <Title level={4} style={{ margin: 0, color: '#0f172a' }}>
                  Laboratory Result Management & Reporting
                </Title>
                <Text type="secondary" style={{ fontSize: 13 }}>
                  Enter observations, department-scoped validation, and official TDC lab reports
                </Text>
              </div>
            </Space>
          </Col>

          {/* Quick Tab Switcher Button & New Bill shortcut */}
          <Col xs={24} md={14} style={{ textAlign: 'right' }}>
            <Space wrap>
              {activeTab === 'entry' ? (
                <Button
                  type="default"
                  icon={<FileTextOutlined />}
                  size="large"
                  onClick={() => setActiveTab('registry')}
                  style={{ fontWeight: 600 }}
                >
                  Results Registry & Manage
                </Button>
              ) : (
                <Button
                  type="primary"
                  icon={<ExperimentOutlined />}
                  size="large"
                  onClick={() => setActiveTab('entry')}
                  style={{ background: '#0284c7', fontWeight: 600 }}
                >
                  + Result Entry
                </Button>
              )}

              {onNavigateToBilling && (
                <Button
                  type="default"
                  size="large"
                  onClick={onNavigateToBilling}
                  style={{ fontWeight: 600 }}
                >
                  + New Bill (F5)
                </Button>
              )}
            </Space>
          </Col>
        </Row>

        <Divider style={{ margin: '16px 0 8px' }} />

        {/* Tabs Bar */}
        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as 'entry' | 'registry')}
          items={[
            {
              key: 'entry',
              label: (
                <Space>
                  <ExperimentOutlined />
                  <span>Result Entry Queue</span>
                  {bills.length > 0 && (
                    <Badge count={bills.length} style={{ backgroundColor: '#0284c7' }} />
                  )}
                </Space>
              ),
            },
            {
              key: 'registry',
              label: (
                <Space>
                  <FileTextOutlined />
                  <span>Results Registry & Manage</span>
                  {registryResults.length > 0 && (
                    <Badge count={registryResults.length} style={{ backgroundColor: '#7c3aed' }} />
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* ======================================================== */}
      {/* TAB 1: RESULT ENTRY                                     */}
      {/* ======================================================== */}
      {activeTab === 'entry' && (
        <>
          {/* Bill Selector Bar */}
          <Card
            bordered={false}
            style={{
              marginBottom: 16,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
            }}
          >
            <Row gutter={[16, 12]} align="middle" justify="space-between">
              <Col xs={24} md={16}>
                <Space wrap align="center" style={{ width: '100%' }}>
                  <Text strong style={{ color: '#334155', fontSize: 13 }}>
                    Select Patient Bill:
                  </Text>
                  <Select
                    showSearch
                    placeholder="Search Bill # / Patient Name / Phone..."
                    loading={loadingBills}
                    value={selectedBillId}
                    onChange={(val) => setSelectedBillId(val)}
                    filterOption={false}
                    onSearch={(v) => setBillSearch(v)}
                    style={{ minWidth: 360 }}
                    size="middle"
                    options={filteredBills.map((b) => ({
                      value: b.id,
                      label: `#${b.bill_no} - ${b.patient?.name || 'Walk-in'} (${
                        b.patient?.age_display || ''
                      }, ${b.patient?.gender || ''})`,
                    }))}
                  />

                  {/* Toggle: Only Pending Results */}
                  <Checkbox
                    checked={pendingOnly}
                    onChange={(e) => setPendingOnly(e.target.checked)}
                    style={{ fontWeight: 600, color: '#0369a1' }}
                  >
                    Pending / Unentered Results Only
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
                {selectedBill && (
                  <Tag color="blue" style={{ fontSize: 13, padding: '4px 10px', borderRadius: 6 }}>
                    Bill #{selectedBill.bill_no} Loaded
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
          ) : !selectedBill ? (
            <Card style={{ textAlign: 'center', padding: '60px 0' }} bordered={false}>
              <ExperimentOutlined style={{ fontSize: 48, color: '#94a3b8', marginBottom: 16 }} />
              <Title level={4} style={{ color: '#475569' }}>
                No Laboratory Bill Selected
              </Title>
              <Text type="secondary">
                Select a pending patient bill from the queue above, or view all completed records in the Results Registry.
              </Text>
            </Card>
          ) : (
            <>
              {/* ======================================================== */}
              {/* Patient Banner (Requirement 6: Reg No, Received, Report) */}
              {/* ======================================================== */}
              <Card
                bordered={false}
                style={{
                  marginBottom: 16,
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: 8,
                }}
              >
                <Row gutter={[16, 12]} align="middle">
                  <Col xs={24} sm={12} md={6}>
                    <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                      Patient Name
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
                      {selectedBill.patient?.name || 'Walk-in'}
                    </div>
                    <div style={{ fontSize: 13, color: '#475569' }}>
                      Age: <Text strong>{selectedBill.patient?.age_display}</Text> • Gender:{' '}
                      <Text strong>{selectedBill.patient?.gender}</Text>
                    </div>
                  </Col>

                  <Col xs={12} sm={6} md={4}>
                    <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                      Registration No
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: '#0284c7', fontFamily: 'monospace' }}>
                      #{selectedBill.bill_no}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      Doctor: <Text strong>{selectedBill.doctor_name || 'SELF'}</Text>
                    </div>
                  </Col>

                  {/* Requirement 6: Received Time and Date */}
                  <Col xs={12} sm={6} md={5}>
                    <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                      Received Time (Sample)
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                      {formatDateTime(selectedBill.created_at)}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      Bill Time / Sample Receipt
                    </div>
                  </Col>

                  {/* Requirement 6: Report Time and Date */}
                  <Col xs={12} sm={6} md={5}>
                    <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                      Report Time
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                      {formatDateTime(
                        currentResult?.updated_at || currentResult?.created_at || new Date()
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      Result Stamped / Saved Time
                    </div>
                  </Col>

                  <Col xs={12} sm={6} md={4} style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600, marginBottom: 4 }}>
                      Report Status
                    </div>
                    <div>
                      {currentResult?.is_locked ? (
                        <Tag
                          icon={<LockOutlined />}
                          color="purple"
                          style={{ padding: '4px 10px', fontSize: 12, borderRadius: 12 }}
                        >
                          Printed & Locked
                        </Tag>
                      ) : currentResult?.status === 'Completed' ? (
                        <Tag
                          icon={<CheckCircleOutlined />}
                          color="blue"
                          style={{ padding: '4px 10px', fontSize: 12, borderRadius: 12 }}
                        >
                          Completed
                        </Tag>
                      ) : (
                        <Tag
                          icon={<ExperimentOutlined />}
                          color="gold"
                          style={{ padding: '4px 10px', fontSize: 12, borderRadius: 12 }}
                        >
                          Draft (Pending)
                        </Tag>
                      )}
                    </div>
                  </Col>
                </Row>

                {/* Locked Warning Banner */}
                {currentResult?.is_locked && !isUnlockedForAmendment && (
                  <Alert
                    style={{ marginTop: 12 }}
                    type="info"
                    showIcon
                    icon={<LockOutlined />}
                    message="Report is Locked Against Accidental Edits"
                    description={
                      <Space
                        orientation="horizontal"
                        align="center"
                        style={{ width: '100%', justifyContent: 'space-between' }}
                      >
                        <span>
                          This report was printed on{' '}
                          <strong>{formatDateTime(currentResult.printed_at)}</strong> by{' '}
                          <strong>{currentResult.printed_by || 'Staff'}</strong>. Modifications require an explicit amendment override.
                        </span>
                        <Button
                          size="small"
                          type="primary"
                          icon={<UnlockOutlined />}
                          onClick={() => setAmendModalVisible(true)}
                          style={{ background: '#7c3aed', borderColor: '#7c3aed' }}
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
              {/* Department Scoped Selector (Requirement 3)              */}
              {/* ======================================================== */}
              <Card
                bordered={false}
                style={{
                  marginBottom: 16,
                  boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
                  background: '#ffffff',
                }}
              >
                <Row gutter={[16, 12]} align="middle" justify="space-between">
                  <Col xs={24} md={14}>
                    <Space align="center" wrap>
                      <Text strong style={{ color: '#1e293b', fontSize: 13 }}>
                        Filter by Department:
                      </Text>
                      <Segmented
                        size="middle"
                        value={selectedDept}
                        onChange={(val) => setSelectedDept(val as string)}
                        options={[
                          { label: `All Departments (${observations.length})`, value: 'All' },
                          ...departments.map((d) => ({
                            label: `${d} (${
                              observations.filter((o) => (o.department_name || 'General') === d)
                                .length
                            })`,
                            value: d,
                          })),
                        ]}
                      />
                    </Space>
                  </Col>

                  <Col xs={24} md={10} style={{ textAlign: 'right' }}>
                    <Space wrap>
                      {/* Save Draft */}
                      <Button
                        icon={<SaveOutlined />}
                        loading={isSaving}
                        disabled={isLocked}
                        onClick={() => handleSaveResult('Draft')}
                      >
                        Save Draft
                      </Button>

                      {/* Save Completed */}
                      <Button
                        type="default"
                        icon={<CheckOutlined />}
                        loading={isSaving}
                        disabled={isLocked}
                        onClick={() => handleSaveResult('Completed')}
                        style={{ fontWeight: 600 }}
                      >
                        Save {selectedDept !== 'All' ? selectedDept : 'All'}
                      </Button>

                      {/* Print Report */}
                      <Button
                        type="primary"
                        icon={<PrinterOutlined />}
                        loading={isSaving}
                        onClick={() => handlePrintReport(selectedDept)}
                        style={{
                          background: '#0284c7',
                          fontWeight: 600,
                          boxShadow: '0 2px 4px rgba(2, 132, 199, 0.3)',
                        }}
                      >
                        Print {selectedDept !== 'All' ? selectedDept : 'Report'}
                      </Button>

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

              {/* ======================================================== */}
              {/* Observations Table (Requirements 1, 4, 5)                */}
              {/* ======================================================== */}
              <Card
                bordered={false}
                title={
                  <Space>
                    <ExperimentOutlined style={{ color: '#0284c7' }} />
                    <span>
                      {selectedDept === 'All'
                        ? 'Test Parameters & Observations'
                        : `${selectedDept} Parameters`}
                    </span>
                    <Badge
                      count={displayedObservations.length}
                      style={{ backgroundColor: '#0284c7' }}
                    />
                  </Space>
                }
                style={{ marginBottom: 16, boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
              >
                <Table
                  rowKey="parameter_id"
                  dataSource={displayedObservations}
                  columns={entryColumns}
                  pagination={false}
                  size="middle"
                  locale={{ emptyText: 'No parameters found for the selected department.' }}
                />

                {/* Technician & Pathologist Remarks (Requirements 6, 7) */}
                <Divider style={{ margin: '20px 0 16px' }} />
                <Row gutter={[24, 16]}>
                  {/* Requirement 7: Technician Selection */}
                  <Col xs={24} md={8}>
                    <Text strong style={{ fontSize: 13, color: '#334155' }}>
                      Technician / Staff Name:
                    </Text>
                    <div style={{ marginTop: 6 }}>
                      <Select
                        allowClear
                        showSearch
                        disabled={isLocked}
                        style={{ width: '100%' }}
                        placeholder="Choose or enter technician name (optional)"
                        value={technicianName || undefined}
                        onChange={(val) => setTechnicianName(val || '')}
                        options={technicianSuggestions}
                      />
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        Default is blank. Printed above the technician signature line.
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
                      disabled={isLocked}
                      placeholder="e.g. Specimen fasting, slightly hemolyzed, clinical correlation suggested..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      style={{ marginTop: 6 }}
                    />
                  </Col>
                </Row>
              </Card>
            </>
          )}
        </>
      )}

      {/* ======================================================== */}
      {/* TAB 2: RESULTS REGISTRY & MANAGE (Requirement 1)         */}
      {/* ======================================================== */}
      {activeTab === 'registry' && (
        <div>
          <Card bordered={false} style={{ marginBottom: 16 }}>
            <Row gutter={[16, 16]} justify="space-between" align="middle">
              <Col xs={24} md={14}>
                <Space wrap>
                  <Input
                    placeholder="Search Bill #, Patient Name, Phone, Doctor..."
                    prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                    value={registrySearch}
                    onChange={(e) => setRegistrySearch(e.target.value)}
                    allowClear
                    style={{ width: 320 }}
                  />
                  <Select
                    placeholder="All Statuses"
                    allowClear
                    style={{ width: 160 }}
                    value={registryStatus}
                    onChange={(v) => setRegistryStatus(v)}
                    options={[
                      { label: 'Printed & Locked', value: 'Printed' },
                      { label: 'Completed', value: 'Completed' },
                      { label: 'Draft (Pending)', value: 'Draft' },
                    ]}
                  />
                  <Button icon={<ReloadOutlined />} onClick={loadResultsRegistry} />
                </Space>
              </Col>

              <Col xs={24} md={10} style={{ textAlign: 'right' }}>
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

          <Card bordered={false}>
            <Table
              rowKey="id"
              dataSource={registryResults}
              columns={registryColumns}
              loading={registryLoading}
              pagination={{ pageSize: 12, showSizeChanger: true }}
              size="middle"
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

          {/* ======================================================== */}
          {/* Patient Details Banner (Requirement 6)                   */}
          {/* Registration No, Received Time & Date, Report Time & Date */}
          {/* ======================================================== */}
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
                <strong>Patient :</strong> {selectedBill?.patient?.name || 'Walk-in'}
              </Col>
              <Col span={8}>
                <strong>Age / Gender :</strong> {selectedBill?.patient?.age_display} /{' '}
                {selectedBill?.patient?.gender}
              </Col>
              <Col span={8}>
                <strong>Reg No :</strong> #{selectedBill?.bill_no}
              </Col>
            </Row>
            <Row>
              <Col span={8}>
                <strong>Doctor :</strong> {selectedBill?.doctor_name || 'SELF'}
              </Col>
              <Col span={8}>
                <strong>Received :</strong> {formatDateTime(selectedBill?.created_at)}
              </Col>
              <Col span={8}>
                <strong>Report :</strong>{' '}
                {formatDateTime(
                  currentResult?.updated_at || currentResult?.created_at || new Date()
                )}
              </Col>
            </Row>
          </div>

          {/* Department Header (Requirement 3) */}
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

          {/* ======================================================== */}
          {/* Observations Table (Requirements 4, 5)                  */}
          {/* Columns: Name of test, Result, Referance range, Unit    */}
          {/* Abnormal values: bold black color (NO RED)               */}
          {/* ======================================================== */}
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
                    background: 'transparent', // Requirement 5: clean background, no pink
                  }}
                >
                  <td style={{ padding: '8px 4px', fontWeight: 600 }}>
                    {item.parameter_name}
                  </td>
                  <td
                    style={{
                      padding: '8px 4px',
                      // Requirement 5: bold black color when abnormal, same black color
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

          {/* ======================================================== */}
          {/* Technician Signature Block (Requirement 7)              */}
          {/* Displays chosen technician name; blank if none chosen   */}
          {/* ======================================================== */}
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
    </div>
  );
};
