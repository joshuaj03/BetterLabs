import React, { useState, useEffect } from 'react';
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
  Popconfirm,
  Badge,
} from 'antd';
import {
  FileTextOutlined,
  SearchOutlined,
  PlusOutlined,
  DeleteOutlined,
  PrinterOutlined,
  UserOutlined,
  MedicineBoxOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExperimentOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import type { LabTest, Doctor, Bill } from '../api/client';
import {
  getLabTests,
  getDoctors,
  getNextBillNumber,
  createBill,
  getBills,
  cancelBill,
  deleteBill,
} from '../api/client';
import { AgeInputPopover } from './AgeInputPopover';

const { Text } = Typography;

interface BillLineItem {
  key: string;
  testId: number;
  testCode: string;
  testName: string;
  testClass: string;
  rate: number;
  parametersCount: number;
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

  // Form State for New Bill
  const [patientName, setPatientName] = useState('');
  const [ageYears, setAgeYears] = useState(30);
  const [ageMonths, setAgeMonths] = useState(0);
  const [ageDays, setAgeDays] = useState(0);
  const [gender, setGender] = useState('Female');
  const [phone, setPhone] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | undefined>(undefined);
  const [billItems, setBillItems] = useState<BillLineItem[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<number | undefined>(undefined);
  const [discount, setDiscount] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<string>('Cash');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Registry / Manage Bills State
  const [bills, setBills] = useState<Bill[]>([]);
  const [billsLoading, setBillsLoading] = useState(false);
  const [registrySearch, setRegistrySearch] = useState('');
  const [registryStatus, setRegistryStatus] = useState<string | undefined>(undefined);

  // Cancellation Modal
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [billToCancel, setBillToCancel] = useState<Bill | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Bill Slip Modal
  const [printModalVisible, setPrintModalVisible] = useState(false);
  const [billToPrint, setBillToPrint] = useState<Bill | null>(null);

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
      message.error('Failed to connect to backend service.');
    }
  };

  // Load bills registry
  const loadBills = async () => {
    setBillsLoading(true);
    try {
      const data = await getBills({
        search: registrySearch,
        status: registryStatus,
        include_cancelled: true,
      });
      setBills(data);
    } catch {
      message.error('Failed to load bills.');
    } finally {
      setBillsLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (activeTab === 'registry') {
      loadBills();
    }
  }, [activeTab, registrySearch, registryStatus]);

  // Calculations
  const subTotal = billItems.reduce((acc, item) => acc + item.rate, 0);
  const totalPayable = Math.max(0, subTotal - discount);
  const dueAmount = Math.max(0, totalPayable - paidAmount);

  // Auto-set paid amount when total changes if user hadn't manually discounted
  useEffect(() => {
    setPaidAmount(totalPayable);
  }, [totalPayable]);

  // Add Test to Bill
  const handleAddTest = () => {
    if (!selectedTestId) return;
    const test = labTests.find((t) => t.id === selectedTestId);
    if (!test) return;

    if (billItems.some((item) => item.testId === test.id)) {
      message.warning(`'${test.test_name}' is already added.`);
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
    };

    setBillItems([...billItems, newItem]);
    setSelectedTestId(undefined);
  };

  // Remove test row
  const handleRemoveTest = (key: string) => {
    setBillItems(billItems.filter((i) => i.key !== key));
  };

  // Save Bill
  const handleSaveBill = async () => {
    if (!patientName.trim()) {
      message.error('Please enter patient name.');
      return;
    }
    if (billItems.length === 0) {
      message.error('Please add at least one test to bill.');
      return;
    }
    if (!selectedDoctorId) {
      message.error('Please select referring doctor.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        patient: {
          name: patientName.trim(),
          age_years: ageYears,
          age_months: ageMonths,
          age_days: ageDays,
          gender,
          phone: phone.trim(),
        },
        doctor_id: selectedDoctorId,
        items: billItems.map((item) => ({
          lab_test_id: item.testId,
          rate: item.rate,
        })),
        discount,
        paid_amount: paidAmount,
        payment_mode: paymentMode,
        user_name: 'Receptionist',
      };

      const created = await createBill(payload);
      message.success(`Bill #${created.bill_no} created successfully!`);

      // Reset form
      setPatientName('');
      setPhone('');
      setBillItems([]);
      setDiscount(0);
      loadInitialData();

      // Open print slip preview
      setBillToPrint(created);
      setPrintModalVisible(true);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Failed to save bill.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cancel Bill
  const handleConfirmCancel = async () => {
    if (!billToCancel) return;
    if (!cancelReason.trim()) {
      message.error('Please provide a reason for cancellation.');
      return;
    }
    try {
      await cancelBill(billToCancel.id, {
        reason: cancelReason.trim(),
        user_name: 'Admin',
      });
      message.success(`Bill #${billToCancel.bill_no} cancelled.`);
      setCancelModalVisible(false);
      setBillToCancel(null);
      setCancelReason('');
      loadBills();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Cancellation failed.');
    }
  };

  // Delete Bill
  const handleDeleteBill = async (bill: Bill) => {
    try {
      const res = await deleteBill(bill.id, 'Admin');
      message.success(res.message);
      loadBills();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Deletion failed.');
    }
  };

  const lineColumns = [
    { title: '#', key: 'idx', width: 40, render: (_: any, __: any, index: number) => index + 1 },
    {
      title: 'Code',
      dataIndex: 'testCode',
      key: 'testCode',
      width: 90,
      render: (code: string) => (
        <Tag color="geekblue" style={{ fontFamily: 'monospace', fontWeight: 700 }}>
          {code}
        </Tag>
      ),
    },
    {
      title: 'Test / Profile Name',
      dataIndex: 'testName',
      key: 'testName',
      render: (name: string, record: BillLineItem) => (
        <div>
          <Text strong>{name}</Text>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {record.parametersCount > 1
              ? `Profile panel containing ${record.parametersCount} parameters`
              : 'Single parameter test'}
          </div>
        </div>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'testClass',
      key: 'testClass',
      width: 120,
      render: (cls: string) => (
        <Tag color={cls === 'Special test' ? 'purple' : 'blue'}>{cls}</Tag>
      ),
    },
    {
      title: 'Rate (₹)',
      dataIndex: 'rate',
      key: 'rate',
      width: 120,
      render: (val: number) => (
        isAdmin ? <Text strong style={{ color: '#059669' }}>₹{val.toFixed(2)}</Text> : <Tag color="default">₹ •••</Tag>
      ),
    },
    {
      title: '',
      key: 'action',
      width: 50,
      render: (_: any, record: BillLineItem) => (
        <Button
          type="text"
          danger
          size="small"
          icon={<DeleteOutlined />}
          onClick={() => handleRemoveTest(record.key)}
        />
      ),
    },
  ];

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
      dataIndex: 'created_at',
      key: 'created_at',
      width: 140,
      render: (dt: string) => new Date(dt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' }),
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
    { title: 'Ref Doctor', dataIndex: 'doctor_name', key: 'doctor_name', width: 170 },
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
      width: 110,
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
      width: 110,
      render: (_: any, record: Bill) => {
        if (record.is_cancelled) {
          return <Tag color="error">CANCELLED</Tag>;
        }
        const colors: Record<string, string> = { Paid: 'green', Partial: 'gold', Due: 'red' };
        return <Tag color={colors[record.status] || 'default'}>{record.status}</Tag>;
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 180,
      render: (_: any, record: Bill) => (
        <Space size="small">
          <Tooltip title="Print Bill Slip">
            <Button
              type="text"
              size="small"
              icon={<PrinterOutlined />}
              onClick={() => {
                setBillToPrint(record);
                setPrintModalVisible(true);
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

          {/* Cancel Bill (intermediate sequence safe) */}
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

          {/* Delete Bill (only if latest bill) */}
          <Tooltip title="Delete Bill (Allowed only if latest of year)">
            <Popconfirm
              title="Delete Bill"
              description={`Delete Bill #${record.bill_no}? (Will be rejected if subsequent bills exist to prevent sequence gaps)`}
              onConfirm={() => handleDeleteBill(record)}
              okText="Yes, Delete"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
            >
              <Button type="text" danger size="small" icon={<DeleteOutlined />} />
            </Popconfirm>
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k)}
        items={[
          {
            key: 'new-bill',
            label: (
              <Space>
                <PlusOutlined />
                <span>New Lab Bill (F5)</span>
                <Tag color="blue" style={{ marginLeft: 4 }}>#{nextBillNo}</Tag>
              </Space>
            ),
            children: (
              <Row gutter={[16, 16]}>
                {/* Left Column: Patient & Test Selection */}
                <Col xs={24} lg={16}>
                  {/* Patient Details Card */}
                  <Card
                    bordered={false}
                    title={
                      <Space>
                        <UserOutlined style={{ color: '#0284c7' }} />
                        <span>Patient Registration</span>
                      </Space>
                    }
                    style={{ marginBottom: 16, boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
                  >
                    <Row gutter={16} align="bottom">
                      <Col span={9}>
                        <div style={{ marginBottom: 4 }}>
                          <Text strong>Patient Name: *</Text>
                        </div>
                        <Input
                          value={patientName}
                          onChange={(e) => setPatientName(e.target.value)}
                          placeholder="e.g. ANOOP K.S, BABY OF JITHA"
                          size="large"
                        />
                      </Col>

                      {/* Age with Popover (Years, Months, Days) */}
                      <Col span={5}>
                        <div style={{ marginBottom: 4 }}>
                          <Text strong>Age: *</Text>
                        </div>
                        <AgeInputPopover
                          years={ageYears}
                          months={ageMonths}
                          days={ageDays}
                          onChange={(y, m, d) => {
                            setAgeYears(y);
                            setAgeMonths(m);
                            setAgeDays(d);
                          }}
                        />
                      </Col>

                      <Col span={4}>
                        <div style={{ marginBottom: 4 }}>
                          <Text strong>Gender: *</Text>
                        </div>
                        <Select
                          value={gender}
                          onChange={(v) => setGender(v)}
                          style={{ width: '100%' }}
                          size="large"
                          options={[
                            { label: 'Female', value: 'Female' },
                            { label: 'Male', value: 'Male' },
                            { label: 'Other', value: 'Other' },
                          ]}
                        />
                      </Col>

                      <Col span={6}>
                        <div style={{ marginBottom: 4 }}>
                          <Text strong>Mobile Phone:</Text>
                        </div>
                        <Input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="Contact number"
                          size="large"
                        />
                      </Col>
                    </Row>

                    <Row gutter={16} style={{ marginTop: 12 }}>
                      <Col span={24}>
                        <div style={{ marginBottom: 4 }}>
                          <Text strong>Referring Doctor: *</Text>
                        </div>
                        <Select
                          showSearch
                          style={{ width: '100%' }}
                          size="large"
                          value={selectedDoctorId}
                          onChange={(v) => setSelectedDoctorId(v)}
                          placeholder="Select referring practitioner (defaults to SELF)..."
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
                  </Card>

                  {/* Rapid Test Selector */}
                  <Card
                    bordered={false}
                    title={
                      <Space>
                        <MedicineBoxOutlined style={{ color: '#0284c7' }} />
                        <span>Test Selection (Type Code e.g. "SUG" or Name e.g. "Sugar")</span>
                      </Space>
                    }
                    style={{ marginBottom: 16, boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
                  >
                    <div style={{ display: 'flex', gap: 12 }}>
                      <Select
                        showSearch
                        size="large"
                        style={{ flex: 1 }}
                        placeholder="Type Code (NA, SUG, CBC, ELEC) or Test Name (Sugar, Sodium)..."
                        value={selectedTestId}
                        onChange={(val) => setSelectedTestId(val)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && selectedTestId) {
                            handleAddTest();
                          }
                        }}
                        filterOption={(input, option) =>
                          (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
                        }
                        options={labTests.map((t) => ({
                          label: `[${t.test_code}] ${t.test_name} - ₹${t.total_amount} (${t.department_name || 'General'})`,
                          value: t.id,
                        }))}
                      />
                      <Button
                        type="primary"
                        size="large"
                        icon={<PlusOutlined />}
                        disabled={!selectedTestId}
                        onClick={handleAddTest}
                        style={{ background: '#0284c7', fontWeight: 600, paddingInline: 24 }}
                      >
                        Add Test
                      </Button>
                    </div>
                  </Card>

                  {/* Bill Items Table */}
                  <Card
                    bordered={false}
                    title={
                      <Space>
                        <FileTextOutlined style={{ color: '#0284c7' }} />
                        <span>Billed Tests ({billItems.length})</span>
                      </Space>
                    }
                    style={{ boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
                  >
                    <Table
                      dataSource={billItems}
                      columns={lineColumns}
                      pagination={false}
                      size="middle"
                      locale={{ emptyText: 'No tests added yet. Search and select tests above.' }}
                    />
                  </Card>
                </Col>

                {/* Right Column: Financial Summary & Checkout */}
                <Col xs={24} lg={8}>
                  <Card
                    bordered={false}
                    title="Payment & Checkout"
                    style={{ boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', position: 'sticky', top: 88 }}
                  >
                    <div style={{ marginBottom: 12 }}>
                      <Text type="secondary">Bill Number:</Text>
                      <div style={{ fontSize: 18, fontWeight: 700, color: '#0284c7', fontFamily: 'monospace' }}>
                        #{nextBillNo}
                      </div>
                    </div>

                    <Divider style={{ margin: '12px 0' }} />

                    <div style={{ marginBottom: 12 }}>
                      <Row justify="space-between" align="middle" style={{ marginBottom: 8 }}>
                        <Text>Sub Total ({billItems.length} tests):</Text>
                        <Text strong>{isAdmin ? `₹${subTotal.toFixed(2)}` : '₹ •••'}</Text>
                      </Row>

                      <Row justify="space-between" align="middle" style={{ marginBottom: 8 }}>
                        <Text>Discount (₹):</Text>
                        {isAdmin ? (
                          <Input
                            type="number"
                            min={0}
                            max={subTotal}
                            value={discount}
                            onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                            style={{ width: 110, textAlign: 'right' }}
                            prefix="₹"
                          />
                        ) : (
                          <Text strong>₹ •••</Text>
                        )}
                      </Row>
                    </div>

                    <Divider style={{ margin: '12px 0' }} />

                    <div style={{ background: '#f8fafc', padding: 16, borderRadius: 8, marginBottom: 16 }}>
                      <Statistic
                        title={<Text strong style={{ fontSize: 13, color: '#475569' }}>NET PAYABLE AMOUNT</Text>}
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

                    {/* Payment Mode Selection */}
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ marginBottom: 4 }}>
                        <Text strong>Payment Mode: *</Text>
                      </div>
                      <Select
                        value={paymentMode}
                        onChange={(v) => setPaymentMode(v)}
                        style={{ width: '100%' }}
                        size="large"
                        options={[
                          { label: 'Cash', value: 'Cash' },
                          { label: 'UPI (GPay / PhonePe)', value: 'UPI (GPay/PhonePe)' },
                          { label: 'Card (Debit / Credit)', value: 'Card' },
                          { label: 'Due / Credit (Pending)', value: 'Due / Credit' },
                        ]}
                      />
                    </div>

                    {/* Paid & Due Amounts */}
                    <Row gutter={8} style={{ marginBottom: 20 }}>
                      <Col span={12}>
                        <div style={{ marginBottom: 4 }}>
                          <Text strong>Amount Paid (₹):</Text>
                        </div>
                        {isAdmin ? (
                          <Input
                            type="number"
                            min={0}
                            value={paidAmount}
                            onChange={(e) => setPaidAmount(Math.max(0, Number(e.target.value) || 0))}
                            prefix="₹"
                          />
                        ) : (
                          <Input value="•••" disabled />
                        )}
                      </Col>
                      <Col span={12}>
                        <div style={{ marginBottom: 4 }}>
                          <Text strong>Due Balance (₹):</Text>
                        </div>
                        <Text strong style={{ color: dueAmount > 0 ? '#ef4444' : '#10b981', fontSize: 16 }}>
                          {isAdmin ? `₹${dueAmount.toFixed(2)}` : '₹ •••'}
                        </Text>
                      </Col>
                    </Row>

                    <Button
                      type="primary"
                      size="large"
                      block
                      icon={<CheckCircleOutlined />}
                      loading={isSubmitting}
                      disabled={billItems.length === 0}
                      onClick={handleSaveBill}
                      style={{
                        background: '#0284c7',
                        height: 48,
                        fontSize: 16,
                        fontWeight: 700,
                        boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.3)',
                      }}
                    >
                      Save & Print Bill (F5)
                    </Button>
                  </Card>
                </Col>
              </Row>
            ),
          },
          {
            key: 'registry',
            label: (
              <Space>
                <FileTextOutlined />
                <span>Bills Registry & Manage</span>
                <Badge count={bills.length} style={{ backgroundColor: '#0284c7' }} />
              </Space>
            ),
            children: (
              <div>
                <Card bordered={false} style={{ marginBottom: 16 }}>
                  <Row gutter={[16, 16]} justify="space-between" align="middle">
                    <Col xs={24} md={12}>
                      <Space wrap>
                        <Input
                          placeholder="Search Bill #, Patient Name, Phone..."
                          prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                          value={registrySearch}
                          onChange={(e) => setRegistrySearch(e.target.value)}
                          allowClear
                          style={{ width: 300 }}
                        />
                        <Select
                          placeholder="All Statuses"
                          allowClear
                          style={{ width: 140 }}
                          value={registryStatus}
                          onChange={(v) => setRegistryStatus(v)}
                          options={[
                            { label: 'Paid', value: 'Paid' },
                            { label: 'Partial', value: 'Partial' },
                            { label: 'Due', value: 'Due' },
                            { label: 'Cancelled', value: 'Cancelled' },
                          ]}
                        />
                        <Button icon={<ReloadOutlined />} onClick={loadBills} />
                      </Space>
                    </Col>
                  </Row>
                </Card>

                <Card bordered={false}>
                  <Table
                    rowKey="id"
                    dataSource={bills}
                    columns={registryColumns}
                    loading={billsLoading}
                    pagination={{ pageSize: 12, showSizeChanger: true }}
                    size="middle"
                  />
                </Card>
              </div>
            ),
          },
        ]}
      />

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
          <Text strong>Reason for Cancellation: *</Text>
        </div>
        <Input.TextArea
          rows={3}
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          placeholder="e.g. Patient cancelled before blood withdrawal, duplicate bill..."
        />
      </Modal>

      {/* Bill Slip Print Modal */}
      <Modal
        title={
          <Space>
            <PrinterOutlined style={{ color: '#0284c7' }} />
            <span>Laboratory Bill Receipt #{billToPrint?.bill_no}</span>
          </Space>
        }
        open={printModalVisible}
        onCancel={() => setPrintModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setPrintModalVisible(false)}>
            Close
          </Button>,
          <Button
            key="print"
            type="primary"
            icon={<PrinterOutlined />}
            onClick={() => window.print()}
            style={{ background: '#0284c7' }}
          >
            Print Receipt Slip
          </Button>,
        ]}
        width={560}
      >
        {billToPrint && (
          <div style={{ padding: '12px 16px', background: '#fff', border: '1px dashed #cbd5e1', borderRadius: 8 }}>
            <div style={{ textAlign: 'center', marginBottom: 12 }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#0369a1' }}>TDC MEDICAL LABORATORY</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Thonniyakavu, N. Paravur • Ph: 0484-XXXXXXX</div>
              <div style={{ fontSize: 12, fontWeight: 700, marginTop: 4 }}>CASH RECEIPT</div>
            </div>

            <Divider style={{ margin: '8px 0' }} />

            <Row justify="space-between" style={{ fontSize: 12, marginBottom: 4 }}>
              <Col span={12}><Text strong>Bill No:</Text> #{billToPrint.bill_no}</Col>
              <Col span={12} style={{ textAlign: 'right' }}>
                <Text strong>Date:</Text> {new Date(billToPrint.created_at).toLocaleDateString()}
              </Col>
            </Row>

            <Row justify="space-between" style={{ fontSize: 12, marginBottom: 4 }}>
              <Col span={14}><Text strong>Patient:</Text> {billToPrint.patient?.name} ({billToPrint.patient?.age_display} / {billToPrint.patient?.gender})</Col>
              <Col span={10} style={{ textAlign: 'right' }}><Text strong>Doctor:</Text> {billToPrint.doctor_name}</Col>
            </Row>

            <Divider style={{ margin: '8px 0' }} />

            <div style={{ marginBottom: 12 }}>
              {billToPrint.items.map((it, idx) => (
                <Row key={it.id} justify="space-between" style={{ fontSize: 12, padding: '3px 0' }}>
                  <Col span={18}>{idx + 1}. {it.test_name}</Col>
                  <Col span={6} style={{ textAlign: 'right', fontWeight: 600 }}>₹{it.rate.toFixed(2)}</Col>
                </Row>
              ))}
            </div>

            <Divider style={{ margin: '8px 0' }} />

            <Row justify="space-between" style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
              <Col>Net Total:</Col>
              <Col>₹{billToPrint.total_amount.toFixed(2)}</Col>
            </Row>
            <Row justify="space-between" style={{ fontSize: 12, color: '#059669', marginBottom: 4 }}>
              <Col>Paid ({billToPrint.payment_mode}):</Col>
              <Col>₹{billToPrint.paid_amount.toFixed(2)}</Col>
            </Row>
            {billToPrint.due_amount > 0 && (
              <Row justify="space-between" style={{ fontSize: 12, color: '#ef4444', fontWeight: 700 }}>
                <Col>Due Balance:</Col>
                <Col>₹{billToPrint.due_amount.toFixed(2)}</Col>
              </Row>
            )}

            <div style={{ textAlign: 'center', marginTop: 16, fontSize: 11, color: '#94a3b8' }}>
              Thank you! Fasting blood tests may be repeated on doctor consultation.
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
