import React, { useState, useEffect } from 'react';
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
  Statistic,
  message,
  Tooltip,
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
} from '@ant-design/icons';
import type { LabTest, Doctor } from '../api/client';
import { getLabTests, getDoctors } from '../api/client';

const { Title, Text } = Typography;

interface BillItem {
  key: string;
  testId: number;
  testCode: string;
  testName: string;
  testClass: string;
  rate: number;
  parametersCount: number;
}

interface BillingPreviewProps {
  isAdmin: boolean;
}

export const BillingPreview: React.FC<BillingPreviewProps> = ({ isAdmin }) => {
  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [doctorsList, setDoctorsList] = useState<Doctor[]>([]);
  const [billItems, setBillItems] = useState<BillItem[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<number | undefined>(undefined);
  const [patientName, setPatientName] = useState('ANJANA S.');
  const [age, setAge] = useState('34');
  const [gender, setGender] = useState('Female');
  const [doctor, setDoctor] = useState('SELF');

  useEffect(() => {
    getLabTests().then((tests) => setLabTests(tests)).catch(() => {});
    getDoctors().then((docs) => {
      setDoctorsList(docs);
      if (docs.some((d) => d.name.toUpperCase() === 'SELF')) {
        setDoctor('SELF');
      }
    }).catch(() => {});
  }, []);

  const handleAddTest = () => {
    if (!selectedTestId) return;
    const test = labTests.find((t) => t.id === selectedTestId);
    if (!test) return;

    if (billItems.some((item) => item.testId === test.id)) {
      message.warning(`'${test.test_name}' is already added to this bill.`);
      return;
    }

    const newItem: BillItem = {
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

  const handleRemoveItem = (key: string) => {
    setBillItems(billItems.filter((i) => i.key !== key));
  };

  const totalAmount = billItems.reduce((acc, item) => acc + item.rate, 0);

  const columns = [
    {
      title: '#',
      key: 'idx',
      width: 40,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: 'Code',
      dataIndex: 'testCode',
      key: 'testCode',
      width: 100,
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
      render: (name: string, record: BillItem) => (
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
      width: 130,
      render: (cls: string) => (
        <Tag color={cls === 'Special test' ? 'purple' : 'blue'}>{cls}</Tag>
      ),
    },
    {
      title: 'Rate (₹)',
      dataIndex: 'rate',
      key: 'rate',
      width: 120,
      render: (val: number) => {
        if (!isAdmin) {
          return <Tag color="default">₹ •••</Tag>;
        }
        return <Text strong style={{ color: '#059669' }}>₹{val.toFixed(2)}</Text>;
      },
    },
    {
      title: '',
      key: 'action',
      width: 50,
      render: (_: any, record: BillItem) => (
        <Button
          type="text"
          danger
          size="small"
          icon={<DeleteOutlined />}
          onClick={() => handleRemoveItem(record.key)}
        />
      ),
    },
  ];

  return (
    <div>
      <Row gutter={[16, 16]}>
        {/* Left Column: Patient & Test Selection */}
        <Col xs={24} lg={16}>
          {/* Patient Details Card */}
          <Card
            bordered={false}
            title={
              <Space>
                <UserOutlined style={{ color: '#0284c7' }} />
                <span>Patient Registration Details</span>
              </Space>
            }
            style={{ marginBottom: 16, boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
          >
            <Row gutter={16}>
              <Col span={10}>
                <div style={{ marginBottom: 4 }}>
                  <Text strong>Patient Name:</Text>
                </div>
                <Input
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Enter full name"
                />
              </Col>
              <Col span={4}>
                <div style={{ marginBottom: 4 }}>
                  <Text strong>Age:</Text>
                </div>
                <Input value={age} onChange={(e) => setAge(e.target.value)} placeholder="Age" />
              </Col>
              <Col span={4}>
                <div style={{ marginBottom: 4 }}>
                  <Text strong>Gender:</Text>
                </div>
                <Select
                  value={gender}
                  onChange={(v) => setGender(v)}
                  style={{ width: '100%' }}
                  options={[
                    { label: 'Female', value: 'Female' },
                    { label: 'Male', value: 'Male' },
                    { label: 'Other', value: 'Other' },
                  ]}
                />
              </Col>
              <Col span={6}>
                <div style={{ marginBottom: 4 }}>
                  <Text strong>Ref Doctor:</Text>
                </div>
                <Select
                  showSearch
                  style={{ width: '100%' }}
                  value={doctor}
                  onChange={(v) => setDoctor(v)}
                  placeholder="Select referring doctor..."
                  filterOption={(input, option) =>
                    (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
                  }
                  options={doctorsList.map((d) => ({
                    label: d.hospital ? `${d.name} (${d.hospital})` : d.name,
                    value: d.name,
                  }))}
                />
              </Col>
            </Row>
          </Card>

          {/* Test Selector Card */}
          <Card
            bordered={false}
            title={
              <Space>
                <MedicineBoxOutlined style={{ color: '#0284c7' }} />
                <span>Rapid Test Selection (Search by Code e.g. "SUG" or Name e.g. "Sugar")</span>
              </Space>
            }
            style={{ marginBottom: 16, boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
          >
            <div style={{ display: 'flex', gap: 12 }}>
              <Select
                showSearch
                size="large"
                style={{ flex: 1 }}
                placeholder="Type Test Code (NA, SUG, CBC, ELEC) or Test Name (Sugar, Sodium)..."
                value={selectedTestId}
                onChange={(val) => setSelectedTestId(val)}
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
                Add Test (Enter)
              </Button>
            </div>
          </Card>

          {/* Bill Items Table */}
          <Card
            bordered={false}
            title={
              <Space>
                <FileTextOutlined style={{ color: '#0284c7' }} />
                <span>Selected Tests for Bill ({billItems.length})</span>
              </Space>
            }
            style={{ boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
          >
            <Table
              dataSource={billItems}
              columns={columns}
              pagination={false}
              size="middle"
              locale={{ emptyText: 'No tests added yet. Search and add tests above.' }}
            />
          </Card>
        </Col>

        {/* Right Column: Billing Summary & Payment */}
        <Col xs={24} lg={8}>
          <Card
            bordered={false}
            title="Billing Summary"
            style={{ boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', position: 'sticky', top: 88 }}
          >
            <div style={{ marginBottom: 16 }}>
              <Text type="secondary">Patient:</Text>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                {patientName || 'Not specified'} ({age}y / {gender})
              </div>
              <div style={{ fontSize: 13, color: '#64748b' }}>Doctor: {doctor}</div>
            </div>

            <Divider style={{ margin: '12px 0' }} />

            <div style={{ marginBottom: 12 }}>
              <Row justify="space-between">
                <Text>Sub Total ({billItems.length} tests):</Text>
                <Text strong>{isAdmin ? `₹${totalAmount.toFixed(2)}` : '₹ •••'}</Text>
              </Row>
              <Row justify="space-between" style={{ marginTop: 6 }}>
                <Text>Discount:</Text>
                <Text strong style={{ color: '#10b981' }}>{isAdmin ? '₹0.00' : '₹ •••'}</Text>
              </Row>
            </div>

            <Divider style={{ margin: '12px 0' }} />

            <div style={{ background: '#f8fafc', padding: 16, borderRadius: 8, marginBottom: 20 }}>
              <Statistic
                title={<Text strong style={{ fontSize: 13, color: '#475569' }}>TOTAL PAYABLE AMOUNT</Text>}
                value={isAdmin ? totalAmount : 0}
                precision={2}
                prefix={isAdmin ? '₹' : ''}
                valueRender={(node) => (
                  <span style={{ color: '#0284c7', fontWeight: 800, fontSize: 28 }}>
                    {isAdmin ? node : '₹ •••'}
                  </span>
                )}
              />
            </div>

            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              <Button
                type="primary"
                size="large"
                block
                icon={<CheckCircleOutlined />}
                disabled={billItems.length === 0}
                style={{
                  background: '#0284c7',
                  height: 48,
                  fontSize: 16,
                  fontWeight: 700,
                  boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.3)',
                }}
                onClick={() => message.success('Bill generated and saved successfully!')}
              >
                Save & Print Bill (F5)
              </Button>

              <Button
                size="large"
                block
                icon={<PrinterOutlined />}
                disabled={billItems.length === 0}
              >
                Print Receipt Slip Only
              </Button>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
};
