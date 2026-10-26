import React, { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import {
  ConfigProvider,
  Layout,
  Menu,
  Typography,
  Badge,
  Space,
  Row,
  Col,
  Card,
  Statistic,
  Button,
  Table,
  Tag,
  Tooltip,
  Empty,
  Spin,
  message,
  Avatar,
  Popover,
  Form,
  Input,
  Modal,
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
  CheckCircleOutlined,
  ClockCircleOutlined,
  DatabaseOutlined,
  LockOutlined,
  UnlockOutlined,
  SettingOutlined,
  TeamOutlined,
  BellOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  KeyOutlined,
  DownOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { medicalTheme } from './theme/antdTheme';
import {
  getSettings,
  getDashboardLiveStats,
  getDashboardAlerts,
  updateReminderStatus,
  checkAdminSession,
  clearAdminSession,
  getSystemHealth,
  getRoles,
  switchProfile,
  type RoleProfile,
  type LabSetting,
  type DashboardLiveStats,
  type DashboardAlerts,
} from './api/client';
import { sanitizeSvg } from './utils/sanitizeSvg';

// Code-split large screens to optimize initial JS bundle size
const ParametersView = lazy(() =>
  import('./components/ParametersView').then((m) => ({ default: m.ParametersView }))
);
const LabTestsView = lazy(() =>
  import('./components/LabTestsView').then((m) => ({ default: m.LabTestsView }))
);
const BillingView = lazy(() =>
  import('./components/BillingView').then((m) => ({ default: m.BillingView }))
);
const ResultsView = lazy(() =>
  import('./components/ResultsView').then((m) => ({ default: m.ResultsView }))
);
const DoctorsView = lazy(() =>
  import('./components/DoctorsView').then((m) => ({ default: m.DoctorsView }))
);
const EmployeesView = lazy(() =>
  import('./components/EmployeesView').then((m) => ({ default: m.EmployeesView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const BackupView = lazy(() =>
  import('./components/BackupView').then((m) => ({ default: m.BackupView }))
);
const ReportsView = lazy(() =>
  import('./components/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const RemindersView = lazy(() =>
  import('./components/RemindersView').then((m) => ({ default: m.RemindersView }))
);

const { Header, Sider, Content } = Layout;
const { Title, Text } = Typography;

type MenuItem = Required<MenuProps>['items'][number];

const getMenuItems = (
  admin: boolean,
  alertCount: number = 0,
  hasOverdue: boolean = false
): MenuItem[] => {
  const items: MenuItem[] = [
    { key: 'dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
    { key: 'billing', icon: <FileTextOutlined />, label: 'Lab Billing (F5)' },
    {
      key: 'masters',
      icon: <UnorderedListOutlined />,
      label: 'Test Masters',
      children: [
        { key: 'parameters', label: '1. Test Parameters' },
        { key: 'tests', label: '2. Lab Tests & Profiles' },
      ],
    },
    { key: 'results', icon: <ExperimentOutlined />, label: 'Result Entry' },
    { key: 'doctors', icon: <UserOutlined />, label: 'Doctors Directory' },
    { key: 'employees', icon: <TeamOutlined />, label: 'Employees & Staff' },
    {
      key: 'reports',
      icon: <BarChartOutlined />,
      label: 'Reports & Analytics',
      children: [
        { key: 'bill-summary', label: '1. Bill-Wise Summary' },
        { key: 'bill-details', label: '2. Bill Details (Itemized)' },
        { key: 'test-wise', label: '3. Test-Wise Volume & Revenue' },
        { key: 'doctor-wise', label: '4. Doctor Referral Report' },
        { key: 'patient-wise', label: '5. Patient-Wise History' },
      ],
    },
    {
      key: 'reminders',
      icon: <BellOutlined />,
      label: (
        <span>
          QC & Reminders
          {alertCount > 0 && (
            <Badge
              count={alertCount}
              style={{
                backgroundColor: hasOverdue ? '#dc2626' : '#f59e0b',
                marginLeft: 8,
              }}
            />
          )}
        </span>
      ),
    },
    { key: 'backup', icon: <CloudSyncOutlined />, label: 'Backup & Restore' },
  ];

  if (admin) {
    items.push({ key: 'settings', icon: <SettingOutlined />, label: 'Settings' });
  }

  return items;
};

const ViewLoadingFallback: React.FC = () => (
  <div style={{ padding: 48, textAlign: 'center' }}>
    <Spin size="large" tip="Loading BetterLab module..." />
  </div>
);

export const App: React.FC = () => {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 1280 : false
  );
  // Default to dashboard for clinical landing overview
  const [selectedKey, setSelectedKey] = useState('dashboard');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'disconnected'>('checking');
  const [dbEngine, setDbEngine] = useState<string>('checking...');
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [pendingAdminKey, setPendingAdminKey] = useState<string | null>(null);
  const [selectedBillIdForResult, setSelectedBillIdForResult] = useState<number | null>(null);
  const [companyProfile, setCompanyProfile] = useState<LabSetting | null>(null);
  const [liveStats, setLiveStats] = useState<DashboardLiveStats | null>(null);
  const [dashboardAlerts, setDashboardAlerts] = useState<DashboardAlerts | null>(null);

  const [roles, setRoles] = useState<RoleProfile[]>([]);
  const [activeRole, setActiveRole] = useState<RoleProfile | null>(null);
  const [profilePopoverOpen, setProfilePopoverOpen] = useState<boolean>(false);
  const [switchModalOpen, setSwitchModalOpen] = useState<boolean>(false);
  const [targetRoleToSwitch, setTargetRoleToSwitch] = useState<RoleProfile | null>(null);
  const [switchLoading, setSwitchLoading] = useState<boolean>(false);
  const [passcodeForm] = Form.useForm();
  const [settingsTab, setSettingsTab] = useState<string>('company');

  // Load available roles and sync active profile session
  const loadRolesAndAuth = async () => {
    try {
      const roleList = await getRoles();
      setRoles(roleList);
      const isAuthAdmin = await checkAdminSession();
      setIsAdmin(isAuthAdmin);

      const savedRoleId = localStorage.getItem('betterlab_active_role_id');
      if (savedRoleId) {
        const found = roleList.find((r) => r.id === Number(savedRoleId));
        if (found) {
          if (found.requires_password && found.can_view_financials && !isAuthAdmin) {
            const staff = roleList.find((r) => r.code === 'STAFF') || roleList[0];
            setActiveRole(staff);
            localStorage.setItem('betterlab_active_role_id', String(staff.id));
          } else {
            setActiveRole(found);
            setIsAdmin(found.can_view_financials || found.code === 'ADMIN');
          }
          return;
        }
      }

      if (isAuthAdmin) {
        const adminRole = roleList.find((r) => r.code === 'ADMIN') || roleList[0];
        setActiveRole(adminRole);
        localStorage.setItem('betterlab_active_role_id', String(adminRole.id));
      } else {
        const staffRole = roleList.find((r) => r.code === 'STAFF') || roleList[0];
        setActiveRole(staffRole);
        localStorage.setItem('betterlab_active_role_id', String(staffRole.id));
      }
    } catch (err) {
      console.error('Failed to load roles in App:', err);
    }
  };

  useEffect(() => {
    loadRolesAndAuth();
  }, []);

  // Load Laboratory Master Settings & Profile
  useEffect(() => {
    getSettings()
      .then((data) => setCompanyProfile(data))
      .catch((err) => console.error('Could not load company profile:', err));
  }, []);

  // Fetch Live Dashboard Stats & Reminders Alerts
  const loadDashboardStats = () => {
    getDashboardLiveStats()
      .then((stats) => setLiveStats(stats))
      .catch((err) => console.error('Could not fetch live dashboard stats:', err));

    getDashboardAlerts()
      .then((alerts) => setDashboardAlerts(alerts))
      .catch((err) => console.error('Could not fetch dashboard reminders alerts:', err));
  };

  useEffect(() => {
    loadDashboardStats();
    const interval = setInterval(loadDashboardStats, 15000);
    return () => clearInterval(interval);
  }, []);

  // Clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Global Keyboard Shortcuts (F5 opens billing, preventing default browser page reload)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F5') {
        e.preventDefault();
        setSelectedKey('billing');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Check Backend API Health & Active Database via dynamic host resolution
  const checkApi = async () => {
    try {
      const data = await getSystemHealth();
      if (data?.status === 'healthy') {
        setBackendStatus('connected');
        setDbEngine(data.database === 'postgresql' ? 'PostgreSQL 5432' : 'SQLite (Dev Fallback)');
      } else {
        setBackendStatus('disconnected');
      }
    } catch {
      // If we were already connected, do not immediately show disconnected on a single transient timeout
      setBackendStatus((prev) => (prev === 'connected' ? 'connected' : 'disconnected'));
    }
  };

  useEffect(() => {
    checkApi();
    const interval = setInterval(checkApi, 8000);
    return () => clearInterval(interval);
  }, []);

  // Sanitized SVG logo to prevent stored script injection
  const safeSvg = useMemo(() => {
    return sanitizeSvg(companyProfile?.logo_svg);
  }, [companyProfile?.logo_svg]);

  const handleRoleSelect = async (role: RoleProfile) => {
    setProfilePopoverOpen(false);
    if (activeRole && activeRole.id === role.id) return;

    if (role.requires_password) {
      setTargetRoleToSwitch(role);
      passcodeForm.resetFields();
      setSwitchModalOpen(true);
    } else {
      try {
        const res = await switchProfile(role.id);
        setActiveRole(res.role);
        setIsAdmin(res.is_admin);
        localStorage.setItem('betterlab_active_role_id', String(res.role.id));
        message.success(`Switched active profile to ${res.role.name}`);
        if (!res.is_admin && selectedKey === 'settings') {
          setSelectedKey('dashboard');
        }
      } catch (err: any) {
        message.error(err?.response?.data?.detail || 'Failed to switch profile.');
      }
    }
  };

  const handlePasscodeSwitchSubmit = async () => {
    if (!targetRoleToSwitch) return;
    try {
      const values = await passcodeForm.validateFields();
      setSwitchLoading(true);
      const res = await switchProfile(targetRoleToSwitch.id, values.passcode);
      setActiveRole(res.role);
      setIsAdmin(res.is_admin);
      localStorage.setItem('betterlab_active_role_id', String(res.role.id));
      setSwitchModalOpen(false);
      passcodeForm.resetFields();
      message.success(`Authenticated and switched to ${res.role.name}`);

      if (pendingAdminKey) {
        setSelectedKey(pendingAdminKey);
        setPendingAdminKey(null);
      }
    } catch (err: any) {
      if (err?.response?.data?.detail) {
        message.error(err.response.data.detail);
      } else {
        message.error('Incorrect password or verification failed');
      }
    } finally {
      setSwitchLoading(false);
    }
  };

  const billColumns = [
    {
      title: 'Bill #',
      dataIndex: 'billNo',
      key: 'billNo',
      render: (text: string) => <Text strong code>{text}</Text>,
    },
    { title: 'Time', dataIndex: 'time', key: 'time', width: 100 },
    {
      title: 'Patient Name',
      dataIndex: 'patient',
      key: 'patient',
      render: (name: string) => <Text strong>{name}</Text>,
    },
    { title: 'Doctor', dataIndex: 'doctor', key: 'doctor' },
    { title: 'Tests Included', dataIndex: 'tests', key: 'tests' },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      render: (val: number) => `₹${Number(val || 0).toFixed(2)}`,
    },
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
  ];

  // Render view depending on navigation selection
  const renderContent = () => {
    switch (selectedKey) {
      case 'parameters':
        return <ParametersView isAdmin={isAdmin} />;
      case 'tests':
        return <LabTestsView isAdmin={isAdmin} />;
      case 'billing':
        return (
          <BillingView
            isAdmin={isAdmin}
            onNavigateToResults={(billId) => {
              setSelectedBillIdForResult(billId);
              setSelectedKey('results');
            }}
          />
        );
      case 'results':
        return (
          <ResultsView
            isAdmin={isAdmin}
            initialBillId={selectedBillIdForResult}
            onNavigateToBilling={() => setSelectedKey('billing')}
          />
        );
      case 'doctors':
        return <DoctorsView />;
      case 'employees':
        return <EmployeesView isAdmin={isAdmin} />;
      case 'settings':
        return (
          <SettingsView
            isAdmin={isAdmin}
            initialTab={settingsTab}
            onSettingsSaved={(s) => setCompanyProfile(s)}
          />
        );
      case 'backup':
        return <BackupView isAdmin={isAdmin} onNavigate={(key) => setSelectedKey(key)} />;
      case 'reports':
      case 'bill-summary':
      case 'bill-details':
      case 'test-wise':
      case 'doctor-wise':
      case 'patient-wise':
      case 'patient-report':
      case 'routine-vs-special': {
        let tab = 'bill-summary';
        if (selectedKey === 'patient-report' || selectedKey === 'patient-wise') tab = 'patient-wise';
        else if (selectedKey === 'routine-vs-special' || selectedKey === 'test-wise') tab = 'test-wise';
        else if (selectedKey === 'bill-details') tab = 'bill-details';
        else if (selectedKey === 'doctor-wise') tab = 'doctor-wise';
        else if (!isAdmin && (selectedKey === 'reports' || selectedKey === 'bill-summary')) {
          tab = 'bill-details';
        }
        return (
          <ReportsView
            isAdmin={isAdmin}
            initialTab={tab}
            onRequestAdminAuth={() => {
              setPendingAdminKey('bill-summary');
              const adminRole = roles.find((r) => r.code === 'ADMIN') || roles[0];
              if (adminRole) {
                setTargetRoleToSwitch(adminRole);
                passcodeForm.resetFields();
                setSwitchModalOpen(true);
              }
            }}
          />
        );
      }
      case 'reminders':
        return <RemindersView isAdmin={isAdmin} />;
      case 'dashboard':
      default:
        return (
          <div className="betterlab-fluid-container">
            {/* Urgent QC & Task Reminders Alert Widget */}
            {dashboardAlerts && dashboardAlerts.total_active_alerts > 0 && (
              <Card
                size="small"
                bordered={false}
                style={{
                  marginBottom: 20,
                  background:
                    dashboardAlerts.overdue_count > 0
                      ? 'linear-gradient(90deg, #fef2f2 0%, #fff1f2 100%)'
                      : 'linear-gradient(90deg, #fffbeb 0%, #fef3c7 100%)',
                  border: dashboardAlerts.overdue_count > 0 ? '1.5px solid #f87171' : '1.5px solid #fcd34d',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                }}
              >
                <Row align="middle" justify="space-between" style={{ marginBottom: 8 }}>
                  <Col>
                    <Space size="middle">
                      <BellOutlined
                        style={{
                          fontSize: 18,
                          color: dashboardAlerts.overdue_count > 0 ? '#dc2626' : '#d97706',
                        }}
                      />
                      <Text
                        strong
                        style={{
                          fontSize: 14,
                          color: dashboardAlerts.overdue_count > 0 ? '#991b1b' : '#92400e',
                        }}
                      >
                        Operational & Quality Control (QC/EQAS) Reminders
                      </Text>
                      {dashboardAlerts.overdue_count > 0 && (
                        <Tag color="error" style={{ fontWeight: 700 }}>
                          {dashboardAlerts.overdue_count} Overdue
                        </Tag>
                      )}
                      {dashboardAlerts.due_today_count > 0 && (
                        <Tag color="warning" style={{ fontWeight: 600 }}>
                          {dashboardAlerts.due_today_count} Due Today
                        </Tag>
                      )}
                      {dashboardAlerts.upcoming_count > 0 && (
                        <Tag color="blue">
                          {dashboardAlerts.upcoming_count} Upcoming
                        </Tag>
                      )}
                    </Space>
                  </Col>
                  <Col>
                    <Button
                      size="small"
                      type="link"
                      onClick={() => setSelectedKey('reminders')}
                      style={{ fontWeight: 600 }}
                    >
                      Manage All Tasks & QC →
                    </Button>
                  </Col>
                </Row>

                {/* Top Alert Items */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {dashboardAlerts.alerts.slice(0, 3).map((alert) => (
                    <div
                      key={alert.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 12px',
                        background: '#ffffff',
                        borderRadius: 6,
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <Space size="middle">
                        <Tag color={alert.category === 'QC / EQAS' ? 'purple' : alert.is_overdue ? 'error' : 'blue'}>
                          {alert.category}
                        </Tag>
                        <Text strong style={{ fontSize: 13 }}>{alert.title}</Text>
                        <span style={{ fontSize: 11, color: '#64748b' }}>
                          Due: {dayjs(alert.due_date).format('DD-MMM-YYYY')}
                          {alert.is_overdue
                            ? ` (${Math.abs(alert.days_until_due)} days overdue!)`
                            : alert.is_due_today
                            ? ' (Due Today)'
                            : ` (in ${alert.days_until_due} days)`}
                        </span>
                      </Space>
                      <Space>
                        <Button
                          size="small"
                          type="primary"
                          icon={<CheckCircleOutlined />}
                          style={{ background: '#059669', fontSize: 12, height: 26 }}
                          onClick={async () => {
                            await updateReminderStatus(alert.id, 'Completed', 'Duty Staff');
                            message.success(`Completed "${alert.title}"`);
                            loadDashboardStats();
                          }}
                        >
                          Mark Done
                        </Button>
                      </Space>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Top KPI Metrics Row */}
            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)' }}>
                  <Statistic
                    title={<Text type="secondary" strong>Today's Patients Billed</Text>}
                    value={liveStats?.today_billed ?? 0}
                    valueStyle={{ color: '#0284c7', fontWeight: 700 }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)' }}>
                  <Statistic
                    title={<Text type="secondary" strong>Today's Net Collection</Text>}
                    value={isAdmin ? (liveStats?.today_collection ?? 0) : 0}
                    precision={2}
                    prefix={isAdmin ? '₹' : ''}
                    valueStyle={{ color: '#10b981', fontWeight: 700 }}
                    valueRender={(node) => (isAdmin ? node : '₹ ••• (Admin only)')}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)' }}>
                  <Statistic
                    title={<Text type="secondary" strong>Pending Test Results</Text>}
                    value={liveStats?.pending_results ?? 0}
                    valueStyle={{ color: '#f59e0b', fontWeight: 700 }}
                    suffix={<Tag color="gold" style={{ marginLeft: 8 }}>In Progress</Tag>}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)' }}>
                  <Statistic
                    title={<Text type="secondary" strong>Outsourced (Special) Tests</Text>}
                    value={liveStats?.outsourced_tests ?? 0}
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
                    Select a section from sidebar or choose quick action:
                  </Text>
                </Col>
                <Col>
                  <Space size="middle">
                    <Button
                      type="primary"
                      size="large"
                      icon={<PlusOutlined />}
                      onClick={() => setSelectedKey('billing')}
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
                      icon={<UnorderedListOutlined />}
                      onClick={() => setSelectedKey('parameters')}
                      style={{ height: 44, paddingInline: 20 }}
                    >
                      Test Parameters
                    </Button>
                    <Button
                      size="large"
                      icon={<ExperimentOutlined />}
                      onClick={() => setSelectedKey('tests')}
                      style={{ height: 44, paddingInline: 20 }}
                    >
                      Lab Tests & Panels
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
                  <Badge
                    count={liveStats?.recent_bills?.length || 0}
                    style={{ backgroundColor: '#0284c7' }}
                  />
                </Space>
              }
              bordered={false}
              style={{ boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)' }}
            >
              {liveStats === null ? (
                <Table
                  loading={true}
                  dataSource={[]}
                  columns={billColumns}
                  pagination={false}
                  size="middle"
                  className="betterlab-table-bordered"
                />
              ) : liveStats.recent_bills && liveStats.recent_bills.length > 0 ? (
                <Table
                  dataSource={liveStats.recent_bills}
                  columns={billColumns}
                  pagination={false}
                  size="middle"
                  className="betterlab-table-bordered"
                  scroll={{ x: 'max-content' }}
                />
              ) : (
                <div style={{ padding: '32px 16px', textAlign: 'center' }}>
                  <Empty
                    description="No bills recorded today yet"
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  >
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => setSelectedKey('billing')}
                      style={{ background: '#0284c7', marginTop: 8 }}
                    >
                      Create First Bill Today (F5)
                    </Button>
                  </Empty>
                </div>
              )}
            </Card>
          </div>
        );
    }
  };

  return (
    <ConfigProvider theme={medicalTheme}>
      <Layout style={{ minHeight: '100vh' }}>
        {/* Modern Sidebar with responsive auto-collapse */}
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={(value) => setCollapsed(value)}
          breakpoint="lg"
          collapsedWidth={72}
          width={250}
          style={{
            boxShadow: '2px 0 8px 0 rgba(29,35,41,.05)',
            zIndex: 10,
          }}
        >
          {/* Logo area - clicking also toggles collapse */}
          <div
            onClick={() => setCollapsed(!collapsed)}
            title="Click to expand/collapse sidebar"
            style={{
              height: 64,
              display: 'flex',
              alignItems: 'center',
              padding: '0 20px',
              gap: 12,
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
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
                overflow: 'hidden',
              }}
            >
              {safeSvg ? (
                <div
                  style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  dangerouslySetInnerHTML={{ __html: safeSvg }}
                />
              ) : (
                companyProfile?.short_name?.[0] || '+'
              )}
            </div>
            {!collapsed && (
              <div>
                <div style={{ color: '#f8fafc', fontWeight: 700, fontSize: 16, letterSpacing: -0.3 }}>
                  {companyProfile?.short_name || 'TDC'}
                </div>
                <div style={{ color: '#94a3b8', fontSize: 11 }}>
                  {companyProfile?.company_name || 'TDC Medical Laboratory'}
                </div>
              </div>
            )}
          </div>

          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[selectedKey]}
            defaultOpenKeys={['masters']}
            items={getMenuItems(
              isAdmin,
              dashboardAlerts?.total_active_alerts ?? 0,
              (dashboardAlerts?.overdue_count ?? 0) > 0
            )}
            onClick={({ key }) => {
              if ((key === 'settings' || key === 'bill-summary') && !isAdmin) {
                setPendingAdminKey(key);
                const adminRole = roles.find((r) => r.code === 'ADMIN') || roles[0];
                if (adminRole) {
                  setTargetRoleToSwitch(adminRole);
                  passcodeForm.resetFields();
                  setSwitchModalOpen(true);
                }
                return;
              }
              setSelectedKey(key);
            }}
            style={{ marginTop: 8 }}
          />
        </Sider>

        <Layout>
          {/* Top Header */}
          <Header
            className="betterlab-header-bar"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid #e2e8f0',
              position: 'sticky',
              top: 0,
              zIndex: 9,
              background: '#ffffff',
              padding: '0 20px',
              height: 64,
            }}
          >
            <Space size="middle" align="center" style={{ flexShrink: 1, minWidth: 0, overflow: 'hidden' }}>
              <Button
                type="text"
                icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                onClick={() => setCollapsed(!collapsed)}
                title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
                style={{ fontSize: 18, color: '#0f172a', width: 36, height: 36, flexShrink: 0 }}
              />
              <Title level={4} style={{ margin: 0, color: '#0f172a', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {companyProfile?.company_name || 'TDC Medical Laboratory'}
              </Title>
              <Text type="secondary" className="betterlab-header-subtitle" style={{ fontSize: 13, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                • {companyProfile?.address ? companyProfile.address.split(',')[0] : 'Thonniyakavu, N. Paravur'}
              </Text>
            </Space>

            <Space size="middle" align="center" style={{ flexShrink: 0 }}>
              {/* Database Indicator */}
              <Tooltip title={`Database: ${dbEngine}`}>
                <Tag
                  icon={<DatabaseOutlined />}
                  color="blue"
                  style={{ borderRadius: 12, padding: '2px 10px', fontWeight: 500 }}
                >
                  {dbEngine}
                </Tag>
              </Tooltip>

              {/* Backend API Health Status */}
              <Tooltip title={backendStatus === 'connected' ? 'FastAPI Backend Online' : 'Connecting to local backend service...'}>
                <Tag
                  color={backendStatus === 'connected' ? 'success' : 'error'}
                  icon={backendStatus === 'connected' ? <CheckCircleOutlined /> : <ClockCircleOutlined />}
                  style={{ borderRadius: 12, padding: '2px 10px' }}
                >
                  {backendStatus === 'connected' ? 'Backend Live' : 'Backend Disconnected'}
                </Tag>
              </Tooltip>

              {/* Live Clock */}
              <div style={{ textAlign: 'right', lineHeight: 1.2 }}>
                <div style={{ fontWeight: 600, color: '#1e293b', fontSize: 13, whiteSpace: 'nowrap' }}>
                  {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </div>
                <div style={{ fontSize: 11, color: '#64748b', whiteSpace: 'nowrap' }}>
                  {currentTime.toLocaleDateString([], { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                </div>
              </div>

              {/* Gmail-Style Account & Profile Switcher */}
              <Popover
                open={profilePopoverOpen}
                onOpenChange={(visible) => setProfilePopoverOpen(visible)}
                trigger="click"
                placement="bottomRight"
                arrow={false}
                overlayInnerStyle={{
                  padding: 0,
                  borderRadius: 16,
                  overflow: 'hidden',
                  width: 320,
                  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                  border: '1px solid #e2e8f0',
                }}
                content={
                  <div style={{ background: '#ffffff' }}>
                    {/* Active Profile Banner */}
                    <div
                      style={{
                        padding: '20px 20px 16px 20px',
                        background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)',
                        borderBottom: '1px solid #e2e8f0',
                        textAlign: 'center',
                      }}
                    >
                      <Avatar
                        size={56}
                        style={{
                          backgroundColor: activeRole?.avatar_color || (isAdmin ? '#0284c7' : '#64748b'),
                          fontWeight: 700,
                          fontSize: 20,
                          border: '3px solid #ffffff',
                          boxShadow: '0 4px 10px rgba(0,0,0,0.15)',
                          marginBottom: 10,
                        }}
                      >
                        {activeRole?.avatar_initials || (isAdmin ? 'AD' : 'ST')}
                      </Avatar>
                      <div style={{ fontWeight: 700, fontSize: 16, color: '#0f172a' }}>
                        {activeRole?.name || (isAdmin ? 'Administrator' : 'Duty Staff')}
                      </div>
                      <div style={{ marginTop: 4, display: 'flex', justifyContent: 'center', gap: 6 }}>
                        <Tag color="geekblue" style={{ fontSize: 11, fontWeight: 600 }}>
                          {activeRole?.code || (isAdmin ? 'ADMIN' : 'STAFF')}
                        </Tag>
                        {isAdmin ? (
                          <Tag color="success" icon={<UnlockOutlined />}>
                            Admin Privileges
                          </Tag>
                        ) : (
                          <Tag color="default">
                            Masked Financials
                          </Tag>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 8, lineHeight: 1.3 }}>
                        {activeRole?.description || 'Active laboratory duty profile'}
                      </div>
                    </div>

                    {/* Switch Profile List */}
                    <div style={{ padding: '12px 16px' }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>
                        Switch Account / Profile
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
                        {roles.map((r) => {
                          const isActive = activeRole?.id === r.id;
                          return (
                            <div
                              key={r.id}
                              onClick={() => handleRoleSelect(r)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '8px 10px',
                                borderRadius: 10,
                                cursor: 'pointer',
                                background: isActive ? '#eff6ff' : 'transparent',
                                border: isActive ? '1px solid #bfdbfe' : '1px solid transparent',
                                transition: 'all 0.15s ease',
                              }}
                              onMouseEnter={(e) => {
                                if (!isActive) e.currentTarget.style.background = '#f8fafc';
                              }}
                              onMouseLeave={(e) => {
                                if (!isActive) e.currentTarget.style.background = 'transparent';
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <Avatar
                                  size={32}
                                  style={{
                                    backgroundColor: r.avatar_color || '#64748b',
                                    fontWeight: 700,
                                    fontSize: 12,
                                  }}
                                >
                                  {r.avatar_initials || r.name.slice(0, 2).toUpperCase()}
                                </Avatar>
                                <div>
                                  <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b' }}>
                                    {r.name}
                                  </div>
                                  <div style={{ fontSize: 11, color: '#64748b' }}>
                                    {r.requires_password ? '🔒 Password Required' : '✓ Open Access'}
                                  </div>
                                </div>
                              </div>
                              {isActive ? (
                                <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>
                                  Active
                                </Tag>
                              ) : r.requires_password ? (
                                <LockOutlined style={{ color: '#94a3b8', fontSize: 12 }} />
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Popover Footer */}
                    <div
                      style={{
                        padding: '10px 16px',
                        background: '#f8fafc',
                        borderTop: '1px solid #e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      {isAdmin ? (
                        <Button
                          type="link"
                          size="small"
                          icon={<SettingOutlined />}
                          onClick={() => {
                            setProfilePopoverOpen(false);
                            setSettingsTab('roles');
                            setSelectedKey('settings');
                          }}
                          style={{ padding: 0, color: '#0284c7', fontSize: 12 }}
                        >
                          Manage Roles
                        </Button>
                      ) : (
                        <span style={{ fontSize: 11, color: '#94a3b8' }}>BetterLab Clinical System</span>
                      )}

                      {isAdmin && (
                        <Button
                          type="text"
                          danger
                          size="small"
                          icon={<LockOutlined />}
                          onClick={() => {
                            const staff = roles.find((r) => r.code === 'STAFF') || roles[1];
                            if (staff) handleRoleSelect(staff);
                            else {
                              clearAdminSession();
                              setIsAdmin(false);
                              message.info('Switched to Staff Mode');
                            }
                          }}
                          style={{ fontSize: 12 }}
                        >
                          Lock & Return to Staff
                        </Button>
                      )}
                    </div>
                  </div>
                }
              >
                <div
                  title="Click to switch profile or view account details"
                  style={{
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '4px 8px 4px 6px',
                    borderRadius: 24,
                    border: '1.5px solid #cbd5e1',
                    background: '#f8fafc',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                    transition: 'all 0.2s ease',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#0284c7';
                    e.currentTarget.style.boxShadow = '0 2px 6px rgba(2, 132, 199, 0.15)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#cbd5e1';
                    e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.04)';
                  }}
                >
                  <Avatar
                    size={32}
                    style={{
                      backgroundColor: activeRole?.avatar_color || (isAdmin ? '#0284c7' : '#64748b'),
                      fontWeight: 700,
                      fontSize: 12,
                      border: '2px solid #ffffff',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
                    }}
                  >
                    {activeRole?.avatar_initials || (isAdmin ? 'AD' : 'ST')}
                  </Avatar>
                  <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                    <Text strong style={{ fontSize: 12, lineHeight: 1.2, color: '#0f172a', maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {activeRole?.name || (isAdmin ? 'Administrator' : 'Duty Staff')}
                    </Text>
                    <Text type="secondary" style={{ fontSize: 10, lineHeight: 1 }}>
                      {activeRole?.requires_password ? '🔒 Protected' : '👥 Active'}
                    </Text>
                  </div>
                  <DownOutlined style={{ fontSize: 10, color: '#64748b', marginLeft: 2 }} />
                </div>
              </Popover>
            </Space>
          </Header>

          {/* Main Content Area with Lazy Loading Suspense */}
          <Content className="betterlab-main-content">
            <Suspense fallback={<ViewLoadingFallback />}>
              {renderContent()}
            </Suspense>
          </Content>
        </Layout>
      </Layout>

      {/* Profile Switching Passcode Modal */}
      <Modal
        open={switchModalOpen}
        title={
          <Space>
            <SafetyCertificateOutlined style={{ color: '#0284c7', fontSize: 20 }} />
            <span>Switch to {targetRoleToSwitch?.name || 'Protected Profile'}</span>
          </Space>
        }
        onCancel={() => {
          setSwitchModalOpen(false);
          setTargetRoleToSwitch(null);
          setPendingAdminKey(null);
          passcodeForm.resetFields();
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setSwitchModalOpen(false);
              setTargetRoleToSwitch(null);
              setPendingAdminKey(null);
              passcodeForm.resetFields();
            }}
            disabled={switchLoading}
          >
            Cancel
          </Button>,
          <Button
            key="submit"
            type="primary"
            icon={<LockOutlined />}
            loading={switchLoading}
            onClick={handlePasscodeSwitchSubmit}
            style={{ background: '#0284c7' }}
          >
            Authenticate & Switch
          </Button>,
        ]}
        destroyOnClose
        width={420}
      >
        <div style={{ marginTop: 12 }}>
          <Text type="secondary" style={{ fontSize: 13, display: 'block', marginBottom: 16 }}>
            {targetRoleToSwitch?.description ||
              'This profile is password protected to secure clinical and administrative functions.'}
          </Text>

          <Form form={passcodeForm} layout="vertical" onFinish={handlePasscodeSwitchSubmit}>
            <Form.Item
              name="passcode"
              label={<Text strong>Profile Passcode</Text>}
              rules={[{ required: true, message: 'Please enter passcode' }]}
            >
              <Input.Password
                prefix={<KeyOutlined style={{ color: '#94a3b8' }} />}
                placeholder="Enter password for this profile"
                autoFocus
                onPressEnter={handlePasscodeSwitchSubmit}
                size="large"
              />
            </Form.Item>
          </Form>
        </div>
      </Modal>
    </ConfigProvider>
  );
};

export default App;
