import React, { useState, useEffect } from 'react';
import {
  ConfigProvider,
  Layout,
  Menu,
  Typography,
  Badge,
  Space,
  Avatar,
  Row,
  Col,
  Card,
  Statistic,
  Button,
  Table,
  Tag,
  Tooltip,
} from 'antd';
import type { MenuProps } from 'antd';
import {
  DashboardOutlined,
  FileTextOutlined,
  ExperimentOutlined,
  UnorderedListOutlined,
  UserOutlined,
  BarChartOutlined,
  CloudSyncOutlined,
  PlusOutlined,
  PrinterOutlined,
  SearchOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { medicalTheme } from './theme/antdTheme';
import axios from 'axios';

const { Header, Sider, Content } = Layout;
const { Title, Text } = Typography;

type MenuItem = Required<MenuProps>['items'][number];

const menuItems: MenuItem[] = [
  { key: 'dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
  { key: 'billing', icon: <FileTextOutlined />, label: 'Lab Billing (F5)' },
  { key: 'results', icon: <ExperimentOutlined />, label: 'Result Entry' },
  {
    key: 'masters',
    icon: <UnorderedListOutlined />,
    label: 'Test Catalog',
    children: [
      { key: 'tests', label: 'Tests & Profiles' },
      { key: 'parameters', label: 'Test Parameters' },
    ],
  },
  { key: 'doctors', icon: <UserOutlined />, label: 'Doctors Directory' },
  {
    key: 'reports',
    icon: <BarChartOutlined />,
    label: 'Reports & Analytics',
    children: [
      { key: 'bill-summary', label: 'Lab Bill Summary' },
      { key: 'bill-details', label: 'Itemized Details' },
      { key: 'routine-vs-special', label: 'Routine vs Special Tests' },
      { key: 'doctor-wise', label: 'Doctor Referrals' },
    ],
  },
  { key: 'backup', icon: <CloudSyncOutlined />, label: 'Backup & Security' },
];

export const App: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedKey, setSelectedKey] = useState('dashboard');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'disconnected'>('checking');

  // Clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Check Backend API Health
  useEffect(() => {
    const checkApi = async () => {
      try {
        const res = await axios.get('http://localhost:8000/api/health', { timeout: 2000 });
        if (res.data?.status === 'healthy') {
          setBackendStatus('connected');
        } else {
          setBackendStatus('disconnected');
        }
      } catch {
        setBackendStatus('disconnected');
      }
    };
    checkApi();
    const interval = setInterval(checkApi, 10000);
    return () => clearInterval(interval);
  }, []);

  // Demo table data for recent bills
  const recentBills = [
    { key: '1', billNo: '20260028', time: '05:02 PM', patient: 'AJAYAN M.K', doctor: 'KRISHNA KUMAR', tests: 'SGPT/ALT, LIPID PROFILE', amount: 1390, status: 'Paid' },
    { key: '2', billNo: '20260027', time: '04:46 PM', patient: 'SOORYA', doctor: 'SELF', tests: 'HbA1c', amount: 400, status: 'Paid' },
    { key: '3', billNo: '20260026', time: '02:19 PM', patient: 'SUMISHA', doctor: 'SELF', tests: 'COMPLETE BLOOD COUNT', amount: 250, status: 'Paid' },
    { key: '4', billNo: '20260025', time: '12:36 PM', patient: 'MINI', doctor: 'SELF', tests: 'LIVER FUNCTION TEST, FBS', amount: 1130, status: 'Partial' },
    { key: '5', billNo: '20260024', time: '12:24 PM', patient: 'NISHA', doctor: 'SELF', tests: 'URINE ROUTINE', amount: 100, status: 'Paid' },
  ];

  const billColumns = [
    { title: 'Bill #', dataIndex: 'billNo', key: 'billNo', render: (text: string) => <Text strong code>{text}</Text> },
    { title: 'Time', dataIndex: 'time', key: 'time', width: 100 },
    { title: 'Patient Name', dataIndex: 'patient', key: 'patient', render: (name: string) => <Text strong>{name}</Text> },
    { title: 'Doctor', dataIndex: 'doctor', key: 'doctor' },
    { title: 'Tests Included', dataIndex: 'tests', key: 'tests' },
    { title: 'Amount', dataIndex: 'amount', key: 'amount', render: (val: number) => `₹${val.toFixed(2)}` },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'Paid' ? 'green' : 'gold'}>
          {status}
        </Tag>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: () => (
        <Space size="middle">
          <Tooltip title="Print Bill Slip">
            <Button type="text" size="small" icon={<PrinterOutlined />} />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <ConfigProvider theme={medicalTheme}>
      <Layout style={{ minHeight: '100vh' }}>
        {/* Modern Sidebar */}
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={(value) => setCollapsed(value)}
          width={240}
          style={{
            boxShadow: '2px 0 8px 0 rgba(29,35,41,.05)',
            zIndex: 10,
          }}
        >
          <div style={{ height: 64, display: 'flex', alignItems: 'center', padding: '0 20px', gap: 12 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 700,
                fontSize: 18,
                boxShadow: '0 2px 6px rgba(2, 132, 199, 0.4)',
              }}
            >
              +
            </div>
            {!collapsed && (
              <div>
                <div style={{ color: '#f8fafc', fontWeight: 700, fontSize: 16, letterSpacing: -0.3 }}>
                  BetterLab
                </div>
                <div style={{ color: '#94a3b8', fontSize: 11 }}>
                  Diagnostic System
                </div>
              </div>
            )}
          </div>

          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[selectedKey]}
            items={menuItems}
            onClick={({ key }) => setSelectedKey(key)}
            style={{ marginTop: 8 }}
          />
        </Sider>

        <Layout>
          {/* Top Header */}
          <Header
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid #e2e8f0',
              position: 'sticky',
              top: 0,
              zIndex: 9,
            }}
          >
            <Space size="middle">
              <Title level={4} style={{ margin: 0, color: '#0f172a' }}>
                TDC Medical Laboratory
              </Title>
              <Text type="secondary" style={{ fontSize: 13 }}>
                • Thonniyakavu, N. Paravur
              </Text>
            </Space>

            <Space size="large">
              {/* Live Clock */}
              <div style={{ textAlign: 'right', lineHeight: 1.2 }}>
                <div style={{ fontWeight: 600, color: '#1e293b' }}>
                  {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </div>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {currentTime.toLocaleDateString([], { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                </div>
              </div>

              {/* Backend API Health Status */}
              <Tooltip title={backendStatus === 'connected' ? 'FastAPI Backend Online' : 'Connecting to local backend service...'}>
                <Tag
                  color={backendStatus === 'connected' ? 'success' : 'warning'}
                  icon={backendStatus === 'connected' ? <CheckCircleOutlined /> : <ClockCircleOutlined />}
                  style={{ borderRadius: 12, padding: '2px 10px' }}
                >
                  {backendStatus === 'connected' ? 'Service Active' : 'Connecting...'}
                </Tag>
              </Tooltip>

              {/* Staff Profile */}
              <Space>
                <Avatar style={{ backgroundColor: '#0284c7' }} icon={<UserOutlined />} />
                <div style={{ lineHeight: 1.2 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Lab Staff</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>Reception & Billing</div>
                </div>
              </Space>
            </Space>
          </Header>

          {/* Main Dashboard Content */}
          <Content style={{ margin: '24px', overflow: 'initial' }}>
            {/* Top KPI Metrics Row */}
            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)' }}>
                  <Statistic
                    title={<Text type="secondary" strong>Today's Patients Billed</Text>}
                    value={28}
                    suffix={<span style={{ fontSize: 14, color: '#10b981' }}>+4 vs yesterday</span>}
                    valueStyle={{ color: '#0284c7', fontWeight: 700 }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)' }}>
                  <Statistic
                    title={<Text type="secondary" strong>Today's Net Collection</Text>}
                    value={7630}
                    prefix="₹"
                    valueStyle={{ color: '#10b981', fontWeight: 700 }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)' }}>
                  <Statistic
                    title={<Text type="secondary" strong>Pending Test Results</Text>}
                    value={6}
                    valueStyle={{ color: '#f59e0b', fontWeight: 700 }}
                    suffix={<Tag color="gold" style={{ marginLeft: 8 }}>In Progress</Tag>}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)' }}>
                  <Statistic
                    title={<Text type="secondary" strong>Outsourced (Special) Tests</Text>}
                    value={2}
                    valueStyle={{ color: '#6366f1', fontWeight: 700 }}
                    suffix={<Tag color="purple">External Lab</Tag>}
                  />
                </Card>
              </Col>
            </Row>

            {/* Quick Actions Action Bar */}
            <Card
              bordered={false}
              style={{
                marginBottom: 24,
                background: 'linear-gradient(90deg, #f0f9ff 0%, #e0f2fe 100%)',
                border: '1px solid #bae6fd',
              }}
            >
              <Row align="middle" justify="space-between">
                <Col>
                  <Title level={4} style={{ margin: 0, color: '#0369a1' }}>
                    Quick Diagnostic Operations
                  </Title>
                  <Text type="secondary">
                    Keyboard-first rapid billing & laboratory workflow
                  </Text>
                </Col>
                <Col>
                  <Space size="middle">
                    <Button
                      type="primary"
                      size="large"
                      icon={<PlusOutlined />}
                      style={{
                        background: '#0284c7',
                        height: 44,
                        paddingInline: 24,
                        fontSize: 15,
                        fontWeight: 600,
                        boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.3)',
                      }}
                    >
                      New Lab Bill (F5)
                    </Button>
                    <Button
                      size="large"
                      icon={<SearchOutlined />}
                      style={{ height: 44, paddingInline: 20 }}
                    >
                      Patient Search (F12)
                    </Button>
                    <Button
                      size="large"
                      icon={<ExperimentOutlined />}
                      style={{ height: 44, paddingInline: 20 }}
                    >
                      Enter Results
                    </Button>
                  </Space>
                </Col>
              </Row>
            </Card>

            {/* Recent Bills Data Table */}
            <Card
              title={
                <Space>
                  <FileTextOutlined style={{ color: '#0284c7' }} />
                  <span>Recent Laboratory Bills (Today)</span>
                  <Badge count={recentBills.length} style={{ backgroundColor: '#0284c7' }} />
                </Space>
              }
              extra={
                <Space>
                  <Button icon={<SearchOutlined />} size="small">Filter Bills</Button>
                  <Button type="primary" size="small" icon={<PrinterOutlined />}>Daily Report</Button>
                </Space>
              }
              bordered={false}
              style={{ boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)' }}
            >
              <Table
                dataSource={recentBills}
                columns={billColumns}
                pagination={false}
                size="middle"
              />
            </Card>
          </Content>
        </Layout>
      </Layout>
    </ConfigProvider>
  );
};

export default App;
