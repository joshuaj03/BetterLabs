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
} from '@ant-design/icons';
import type { Bill, LabResult } from '../api/client';
import {
  getBills,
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
  // Bill Selection State
  const [bills, setBills] = useState<Bill[]>([]);
  const [selectedBillId, setSelectedBillId] = useState<number | undefined>(
    initialBillId || undefined
  );
  const [billSearch, setBillSearch] = useState('');
  const [loadingBills, setLoadingBills] = useState(false);

  // Result State
  const [currentResult, setCurrentResult] = useState<LabResult | null>(null);
  const [observations, setObservations] = useState<EditableObservation[]>([]);
  const [notes, setNotes] = useState('');
  const [loadingResult, setLoadingResult] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Locking & Amendment Override State
  const [isUnlockedForAmendment, setIsUnlockedForAmendment] = useState(false);
  const [amendModalVisible, setAmendModalVisible] = useState(false);

  // Print Preview Modal State
  const [printModalVisible, setPrintModalVisible] = useState(false);
  const printAreaRef = useRef<HTMLDivElement>(null);

  // Delete Result Modal
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  // Load Bills List for Selection
  const loadBillsList = async () => {
    try {
      setLoadingBills(true);
      const res = await getBills({ include_cancelled: false, limit: 100 });
      setBills(res);
      // If no bill selected and bills exist, select the first one (or initialBillId)
      if (!selectedBillId && res.length > 0) {
        setSelectedBillId(res[0].id);
      }
    } catch (err: any) {
      message.error('Failed to load laboratory bills: ' + (err.message || 'Error'));
    } finally {
      setLoadingBills(false);
    }
  };

  useEffect(() => {
    loadBillsList();
  }, []);

  // Update selected bill if initialBillId prop changes
  useEffect(() => {
    if (initialBillId) {
      setSelectedBillId(initialBillId);
    }
  }, [initialBillId]);

  // Load diagnostic result for selected bill
  const loadResultForBill = async (billId: number) => {
    try {
      setLoadingResult(true);
      setIsUnlockedForAmendment(false);
      const res = await getResultForBill(billId);
      setCurrentResult(res);
      setNotes(res.notes || '');

      const editableItems: EditableObservation[] = res.items.map((it) => ({
        parameter_id: it.parameter_id,
        parameter_name: it.parameter_name,
        test_name: it.test_name || '',
        unit: it.unit,
        ref_range: it.ref_range,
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

  // Handle value change for an observation item
  const handleValueChange = (index: number, val: string) => {
    setObservations((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], result_value: val };
      return updated;
    });
  };

  // Toggle abnormal flag
  const handleAbnormalToggle = (index: number) => {
    setObservations((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], is_abnormal: !updated[index].is_abnormal };
      return updated;
    });
  };

  // Handle remarks change
  const handleRemarksChange = (index: number, val: string) => {
    setObservations((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], remarks: val };
      return updated;
    });
  };

  // Is editing currently locked?
  const isLocked = currentResult?.is_locked && !isUnlockedForAmendment;

  // Save observations (Draft or Final)
  const handleSaveResult = async (status: 'Draft' | 'Completed') => {
    if (!selectedBillId) return;

    try {
      setIsSaving(true);
      const payload = {
        items: observations.map((o) => ({
          parameter_id: o.parameter_id,
          result_value: o.result_value,
          is_abnormal: o.is_abnormal,
          remarks: o.remarks,
        })),
        notes: notes,
        status: status,
        user_name: isAdmin ? 'Admin' : 'Staff',
        force_override: isUnlockedForAmendment,
      };

      const updated = await saveResult(selectedBillId, payload);
      setCurrentResult(updated);
      setIsUnlockedForAmendment(false);
      message.success(`Diagnostic results saved successfully as ${status}!`);
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to save diagnostic results');
    } finally {
      setIsSaving(false);
    }
  };

  // Trigger Print / Lock
  const handlePrintReport = async () => {
    if (!currentResult) return;

    // First auto-save any entered values
    try {
      setIsSaving(true);
      await saveResult(selectedBillId!, {
        items: observations.map((o) => ({
          parameter_id: o.parameter_id,
          result_value: o.result_value,
          is_abnormal: o.is_abnormal,
          remarks: o.remarks,
        })),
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
      message.success('Report marked as Printed and Locked against unauthorized changes.');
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
    if (!currentResult) return;
    try {
      await deleteResult(currentResult.id, isAdmin ? 'Admin' : 'Staff');
      message.success('Result report deleted. Bill unlocked for test editing.');
      setDeleteModalVisible(false);
      // Reload result for this bill (which creates a clean template)
      if (selectedBillId) {
        loadResultForBill(selectedBillId);
      }
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to delete report');
    }
  };

  // Print Action
  const triggerBrowserPrint = () => {
    window.print();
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

  // Group observations by test name if multiple tests exist
  const columns = [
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
      title: 'Test / Parameter',
      key: 'parameter',
      render: (_: any, record: EditableObservation) => (
        <div>
          <Text strong style={{ fontSize: 14, color: '#1e293b' }}>
            {record.parameter_name}
          </Text>
          {record.test_name && (
            <div style={{ fontSize: 11, color: '#64748b' }}>
              Panel: {record.test_name}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Observed Result Value *',
      key: 'result_value',
      width: 240,
      render: (_: any, record: EditableObservation, idx: number) => (
        <Input
          size="middle"
          value={record.result_value}
          disabled={isLocked}
          placeholder="Enter result..."
          onChange={(e) => handleValueChange(idx, e.target.value)}
          style={{
            fontWeight: 700,
            color: record.is_abnormal ? '#dc2626' : '#0f172a',
            borderColor: record.is_abnormal ? '#fca5a5' : '#cbd5e1',
            background: record.is_abnormal ? '#fef2f2' : '#ffffff',
            borderRadius: 6,
          }}
        />
      ),
    },
    {
      title: 'Unit',
      dataIndex: 'unit',
      key: 'unit',
      width: 100,
      render: (u: string) => (
        <Text style={{ fontFamily: 'monospace', color: '#475569' }}>
          {u || '-'}
        </Text>
      ),
    },
    {
      title: 'Reference Normal Range',
      dataIndex: 'ref_range',
      key: 'ref_range',
      width: 200,
      render: (rng: string) => (
        <Text style={{ fontSize: 13, color: '#334155' }}>
          {rng || '-'}
        </Text>
      ),
    },
    {
      title: 'Abnormal Flag',
      key: 'flag',
      width: 130,
      render: (_: any, record: EditableObservation, idx: number) => (
        <Button
          size="small"
          disabled={isLocked}
          danger={record.is_abnormal}
          type={record.is_abnormal ? 'primary' : 'default'}
          onClick={() => handleAbnormalToggle(idx)}
          style={{
            borderRadius: 14,
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {record.is_abnormal ? 'ABNORMAL' : 'NORMAL'}
        </Button>
      ),
    },
    {
      title: 'Remarks / Notes',
      key: 'remarks',
      width: 180,
      render: (_: any, record: EditableObservation, idx: number) => (
        <Input
          size="small"
          placeholder="Optional remarks"
          value={record.remarks}
          disabled={isLocked}
          onChange={(e) => handleRemarksChange(idx, e.target.value)}
        />
      ),
    },
  ];

  return (
    <div style={{ maxWidth: 1400, margin: '0 auto' }}>
      {/* Top Banner & Bill Selector */}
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
                  Laboratory Result Entry & Validation
                </Title>
                <Text type="secondary" style={{ fontSize: 13 }}>
                  Enter test values, flag abnormal findings, and generate official TDC lab reports
                </Text>
              </div>
            </Space>
          </Col>

          {/* Quick Bill Chooser */}
          <Col xs={24} md={14}>
            <Row gutter={8} justify="end" align="middle">
              <Col xs={16} sm={14}>
                <Select
                  showSearch
                  placeholder="Select Bill # / Patient Name"
                  loading={loadingBills}
                  value={selectedBillId}
                  onChange={(val) => setSelectedBillId(val)}
                  filterOption={false}
                  onSearch={(v) => setBillSearch(v)}
                  style={{ width: '100%' }}
                  size="large"
                  options={filteredBills.map((b) => ({
                    value: b.id,
                    label: `#${b.bill_no} - ${b.patient?.name || 'Walk-in'} (${b.patient?.age_display || ''}, ${b.patient?.gender || ''})`,
                  }))}
                />
              </Col>
              <Col>
                <Button
                  icon={<ReloadOutlined />}
                  size="large"
                  onClick={() => {
                    loadBillsList();
                    if (selectedBillId) loadResultForBill(selectedBillId);
                  }}
                  title="Refresh bills & template"
                />
              </Col>
              {onNavigateToBilling && (
                <Col>
                  <Button
                    type="default"
                    size="large"
                    onClick={onNavigateToBilling}
                    style={{ fontWeight: 600 }}
                  >
                    + New Bill (F5)
                  </Button>
                </Col>
              )}
            </Row>
          </Col>
        </Row>
      </Card>

      {/* Main Content Area */}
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
            Select an existing patient bill from the dropdown above, or generate a new lab bill.
          </Text>
        </Card>
      ) : (
        <>
          {/* Patient Banner matching TDC Header */}
          <Card
            bordered={false}
            style={{
              marginBottom: 16,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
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
                  Age: <Text strong>{selectedBill.patient?.age_display}</Text> • Gender: <Text strong>{selectedBill.patient?.gender}</Text>
                </div>
              </Col>

              <Col xs={12} sm={6} md={4}>
                <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                  Bill Number
                </div>
                <div style={{ fontSize: 18, fontWeight: 700, color: '#0284c7', fontFamily: 'monospace' }}>
                  #{selectedBill.bill_no}
                </div>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {new Date(selectedBill.created_at).toLocaleDateString([], {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
              </Col>

              <Col xs={12} sm={6} md={5}>
                <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                  Referring Doctor
                </div>
                <div style={{ fontSize: 15, fontWeight: 600, color: '#0f172a' }}>
                  {selectedBill.doctor_name || 'SELF'}
                </div>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  TDC Paravur
                </div>
              </Col>

              <Col xs={24} sm={12} md={5}>
                <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                  Tests Included ({selectedBill.items.length})
                </div>
                <div style={{ fontSize: 13, fontWeight: 500, color: '#334155' }}>
                  {selectedBill.items.map((i) => i.test_name).join(', ') || 'No tests'}
                </div>
              </Col>

              <Col xs={24} sm={12} md={4} style={{ textAlign: 'right' }}>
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
                  <Space orientation="horizontal" align="center" style={{ width: '100%', justifyContent: 'space-between' }}>
                    <span>
                      This report was printed on{' '}
                      <strong>{new Date(currentResult.printed_at || '').toLocaleString()}</strong> by{' '}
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

          {/* Observations Table */}
          <Card
            bordered={false}
            title={
              <Space>
                <ExperimentOutlined style={{ color: '#0284c7' }} />
                <span>Test Parameters & Observations</span>
                <Badge count={observations.length} style={{ backgroundColor: '#0284c7' }} />
              </Space>
            }
            extra={
              <Space>
                {/* Save Draft */}
                <Button
                  icon={<SaveOutlined />}
                  loading={isSaving}
                  disabled={isLocked}
                  onClick={() => handleSaveResult('Draft')}
                >
                  Save Draft
                </Button>

                {/* Save & Print Report */}
                <Button
                  type="primary"
                  icon={<PrinterOutlined />}
                  loading={isSaving}
                  onClick={handlePrintReport}
                  style={{
                    background: '#0284c7',
                    fontWeight: 600,
                    boxShadow: '0 2px 4px rgba(2, 132, 199, 0.3)',
                  }}
                >
                  Save & Print Report
                </Button>

                {/* Delete Report */}
                {isAdmin && currentResult && (
                  <Tooltip title="Delete Report to unlock bill">
                    <Button
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => setDeleteModalVisible(true)}
                    />
                  </Tooltip>
                )}
              </Space>
            }
            style={{ marginBottom: 16, boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
          >
            <Table
              rowKey="parameter_id"
              dataSource={observations}
              columns={columns}
              pagination={false}
              size="middle"
              locale={{ emptyText: 'No parameters attached to tests in this bill.' }}
            />

            {/* Clinical Remarks & Notes */}
            <Divider style={{ margin: '20px 0 12px' }} />
            <div style={{ marginTop: 12 }}>
              <Text strong style={{ fontSize: 13, color: '#334155' }}>
                Technician / Pathologist Notes & Remarks:
              </Text>
              <TextArea
                rows={2}
                disabled={isLocked}
                placeholder="e.g. Specimen hemolyzed, fasting sample collected, clinical correlation suggested..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                style={{ marginTop: 6 }}
              />
            </div>
          </Card>
        </>
      )}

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
        onCancel={() => setDeleteModalVisible(false)}
        okText="Yes, Delete Result"
        okButtonProps={{ danger: true }}
      >
        <p>
          Deleting this diagnostic report will unlock Bill #{selectedBill?.bill_no}, allowing
          you to modify test selections or cancel the bill if needed.
        </p>
        <p>All recorded parameter values for this bill will be deleted. Are you sure?</p>
      </Modal>

      {/* Official TDC Lab Test Report Print Modal (Matching result.jpeg) */}
      <Modal
        title="Official Laboratory Test Report Preview"
        open={printModalVisible}
        onCancel={() => setPrintModalVisible(false)}
        width={850}
        footer={[
          <Button key="close" onClick={() => setPrintModalVisible(false)}>
            Close
          </Button>,
          <Button
            key="print"
            type="primary"
            icon={<PrinterOutlined />}
            onClick={triggerBrowserPrint}
            style={{ background: '#0284c7' }}
          >
            Print Official Report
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
              lineHeight: 1.6,
            }}
          >
            <Row>
              <Col span={8}>
                <strong>Patient :</strong> {selectedBill?.patient?.name || 'Walk-in'}
              </Col>
              <Col span={8}>
                <strong>Age / Gender :</strong> {selectedBill?.patient?.age_display} / {selectedBill?.patient?.gender}
              </Col>
              <Col span={8}>
                <strong>Received :</strong> {new Date(selectedBill?.created_at || '').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{' '}
                {new Date(selectedBill?.created_at || '').toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })}
              </Col>
            </Row>
            <Row>
              <Col span={8}>
                <strong>Doctor :</strong> {selectedBill?.doctor_name || 'SELF'}
              </Col>
              <Col span={8}>
                <strong>Bill No :</strong> #{selectedBill?.bill_no}
              </Col>
              <Col span={8}>
                <strong>Report :</strong> {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{' '}
                {new Date().toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })}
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
            DEPARTMENT OF BIOCHEMISTRY & CLINICAL PATHOLOGY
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
                <th style={{ padding: '6px 4px', width: '45%' }}>Name of Test</th>
                <th style={{ padding: '6px 4px', width: '25%' }}>Result</th>
                <th style={{ padding: '6px 4px', width: '30%' }}>Normal Value</th>
              </tr>
            </thead>
            <tbody>
              {observations.map((item, idx) => (
                <tr
                  key={idx}
                  style={{
                    borderBottom: '1px dotted #e2e8f0',
                    background: item.is_abnormal ? '#fff1f2' : 'transparent',
                  }}
                >
                  <td style={{ padding: '8px 4px', fontWeight: 600 }}>
                    {item.parameter_name}
                  </td>
                  <td
                    style={{
                      padding: '8px 4px',
                      fontWeight: 700,
                      color: item.is_abnormal ? '#dc2626' : '#0f172a',
                    }}
                  >
                    : {item.result_value || 'Pending'}{' '}
                    <span style={{ fontSize: 11, fontWeight: 400, color: '#64748b' }}>
                      {item.unit}
                    </span>
                    {item.is_abnormal && (
                      <span style={{ color: '#dc2626', marginLeft: 4, fontWeight: 900 }}>*</span>
                    )}
                  </td>
                  <td style={{ padding: '8px 4px', color: '#334155', fontSize: 12 }}>
                    {item.ref_range || '-'}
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
              <div style={{ fontWeight: 700, fontStyle: 'italic', color: '#0369a1' }}>
                Sunitha
              </div>
              <div style={{ borderTop: '1px solid #94a3b8', width: 140, paddingTop: 4, fontSize: 12 }}>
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
