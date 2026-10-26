import React, { useState, useEffect } from 'react';
import {
  Card,
  Tabs,
  Form,
  Input,
  InputNumber,
  Slider,
  Switch,
  Button,
  Typography,
  Space,
  Divider,
  Tag,
  Row,
  Col,
  Alert,
  message,
  Spin,
  TimePicker,
  Modal,
} from 'antd';
import {
  SettingOutlined,
  BankOutlined,
  CloudSyncOutlined,
  MedicineBoxOutlined,
  SafetyCertificateOutlined,
  CalendarOutlined,
  UserOutlined,
  LockOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  GoogleOutlined,
  FolderOpenOutlined,
  SaveOutlined,
  ReloadOutlined,
  ExperimentOutlined,
  InfoCircleOutlined,
  PhoneOutlined,
  MobileOutlined,
  MailOutlined,
  IdcardOutlined,
  HddOutlined,
  HistoryOutlined,
  ClockCircleOutlined,
  CloudDownloadOutlined,
  DownloadOutlined,
  SyncOutlined,
  PrinterOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { PrintTemplateDesigner } from './PrintTemplateDesigner';
import { RolesManagementView } from './RolesManagementView';
import {
  getSettings,
  updateSettings,
  verifyFolderPath,
  authenticateGoogleDrive,
  browseFolderNative,
  checkSystemUpdate,
  applySystemUpdate,
  type LabSetting,
  type SystemVersionInfo,
} from '../api/client';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

interface SettingsViewProps {
  isAdmin: boolean;
  onSettingsSaved?: (settings: LabSetting) => void;
  initialTab?: string;
}

const DEFAULT_TDC_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60" width="200" height="60">
  <defs>
    <linearGradient id="tdcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0284c7" />
      <stop offset="100%" stop-color="#0369a1" />
    </linearGradient>
  </defs>
  <rect x="5" y="10" width="40" height="40" rx="8" fill="url(#tdcGrad)" />
  <path d="M25 18 v24 M13 30 h24" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" />
  <circle cx="34" cy="21" r="3" fill="#38bdf8" />
  <text x="56" y="32" font-family="'Segoe UI', Roboto, sans-serif" font-weight="800" font-size="20" fill="#0f172a">TDC</text>
  <text x="56" y="46" font-family="'Segoe UI', Roboto, sans-serif" font-weight="600" font-size="10.5" fill="#0284c7" letter-spacing="1.2">MEDICAL LABORATORY</text>
</svg>`;

export const SettingsView: React.FC<SettingsViewProps> = ({ isAdmin, onSettingsSaved, initialTab }) => {
  const [activeTab, setActiveTab] = useState<string>(initialTab || 'company');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  // Path verification states
  const [verifyingPath, setVerifyingPath] = useState<boolean>(false);
  const [pathVerificationResult, setPathVerificationResult] = useState<{
    valid?: boolean;
    message?: string;
  } | null>(null);

  const [verifyingSecPath, setVerifyingSecPath] = useState<boolean>(false);
  const [secPathVerificationResult, setSecPathVerificationResult] = useState<{
    valid?: boolean;
    message?: string;
  } | null>(null);

  const [authGoogleLoading, setAuthGoogleLoading] = useState<boolean>(false);
  const [googleEmailInput, setGoogleEmailInput] = useState<string>('');

  // Folder Picker loading state
  const [pickingFolder, setPickingFolder] = useState<string | null>(null);

  // Daily backup scheduled time state
  const [dailyBackupTime, setDailyBackupTime] = useState<string>('20:00');

  // In-App Self-Updater state
  const [updateChecking, setUpdateChecking] = useState<boolean>(false);
  const [updateApplying, setUpdateApplying] = useState<boolean>(false);
  const [updateInfo, setUpdateInfo] = useState<SystemVersionInfo | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState<boolean>(false);

  // Form instance for company & backup settings
  const [form] = Form.useForm();
  const [logoSvgPreview, setLogoSvgPreview] = useState<string>('');

  // Local state for billing switches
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
  const [newGenderOptionInput, setNewGenderOptionInput] = useState('');

  // Load Settings from Backend
  const loadSettingsData = async () => {
    setLoading(true);
    try {
      const data = await getSettings();
      form.setFieldsValue({
        company_name: data.company_name || 'TDC Medical Laboratory',
        short_name: data.short_name || 'TDC',
        tagline: data.tagline || 'Clinical Diagnostic Laboratory',
        address: data.address || 'Thonniyakavu, N. Paravur, Ernakulam, Kerala',
        phone: data.phone || '0484-2445566, 9447112233',
        telephone: data.telephone || '0484-2445566',
        mobile: data.mobile || '9447112233',
        email: data.email || 'tdclab@gmail.com',
        registration_no: data.registration_no || data.license_no || 'KL/M/1234/2020',
        license_no: data.license_no || 'KL/M/1234/2020',
        logo_svg: data.logo_svg || '',
        logo_url: data.logo_url || '',
        report_header_text: data.report_header_text || 'TDC Medical Laboratory • Clinical Diagnostics',
        report_footer_text: data.report_footer_text || 'Computer Generated Diagnostic Report. Please correlate clinically.',
        backup_storage_path: data.backup_storage_path || '',
        secondary_backup_path: data.secondary_backup_path || '',
        secondary_backup_enabled: data.secondary_backup_enabled || false,
        google_drive_folder: data.google_drive_folder || 'TDC_Medical_Laboratory_Backups',
        google_drive_enabled: data.google_drive_enabled || false,
        google_drive_auth_email: data.google_drive_auth_email || '',
        retention_daily_days: data.retention_daily_days || 30,
        retention_quarterly_count: data.retention_quarterly_count || 4,
        retention_auto_prune: data.retention_auto_prune !== undefined ? data.retention_auto_prune : true,
        daily_backup_time: data.daily_backup_time || '20:00',
        daily_backup_auto_prompt: data.daily_backup_auto_prompt !== undefined ? data.daily_backup_auto_prompt : true,
      });
      setDailyBackupTime(data.daily_backup_time || '20:00');
      setLogoSvgPreview(data.logo_svg || '');
      setGoogleEmailInput(data.google_drive_auth_email || '');
    } catch (err) {
      console.error(err);
      message.error('Failed to load laboratory master settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettingsData();
  }, []);

  // Handle Save
  const handleSaveSettings = async () => {
    try {
      await form.validateFields();
      const values = form.getFieldsValue(true);
      setSaving(true);
      // Ensure phone and license_no stay synced
      if (!values.phone && (values.telephone || values.mobile)) {
        values.phone = [values.telephone, values.mobile].filter(Boolean).join(', ');
      }
      if (!values.license_no && values.registration_no) {
        values.license_no = values.registration_no;
      }
      values.daily_backup_time = dailyBackupTime || '20:00';
      values.google_drive_auth_email = googleEmailInput.trim();
      const updated = await updateSettings(values);
      form.setFieldsValue(updated);
      message.success('Master settings and company profile saved successfully!');
      if (onSettingsSaved) {
        onSettingsSaved(updated);
      }
    } catch (err: any) {
      if (err?.errorFields) {
        message.error('Please fix validation errors in the form.');
      } else {
        message.error('Failed to update laboratory settings.');
      }
    } finally {
      setSaving(false);
    }
  };

  // Test Primary Storage Path
  const handleVerifyLocalStoragePath = async () => {
    const p = form.getFieldValue('backup_storage_path');
    if (!p || !p.trim()) {
      message.info('Primary storage path is empty. The default BetterLab backup directory will be used (./backups).');
      setPathVerificationResult({ valid: true, message: 'Default path active (./backups)' });
      return;
    }
    setVerifyingPath(true);
    setPathVerificationResult(null);
    try {
      const res = await verifyFolderPath(p.trim());
      setPathVerificationResult(res);
      if (res.valid) {
        message.success(res.message);
      } else {
        message.error(res.message);
      }
    } catch (err: any) {
      setPathVerificationResult({ valid: false, message: err?.message || 'Path check failed' });
      message.error('Failed to verify primary folder path');
    } finally {
      setVerifyingPath(false);
    }
  };

  // Test Secondary Storage Path
  const handleVerifySecondaryStoragePath = async () => {
    const p = form.getFieldValue('secondary_backup_path');
    if (!p || !p.trim()) {
      message.warning('Please enter a secondary backup path first.');
      return;
    }
    setVerifyingSecPath(true);
    setSecPathVerificationResult(null);
    try {
      const res = await verifyFolderPath(p.trim());
      setSecPathVerificationResult(res);
      if (res.valid) {
        message.success(`Secondary location accessible: ${res.message}`);
      } else {
        message.error(`Secondary location error: ${res.message}`);
      }
    } catch (err: any) {
      setSecPathVerificationResult({ valid: false, message: err?.message || 'Check failed' });
      message.error('Failed to verify secondary folder path');
    } finally {
      setVerifyingSecPath(false);
    }
  };

  // Google Drive Auth Handler
  const handleGoogleDriveAuth = async (action: 'connect' | 'disconnect') => {
    setAuthGoogleLoading(true);
    try {
      const email = action === 'connect' ? googleEmailInput : '';
      const res = await authenticateGoogleDrive(email, action);
      if (res.success) {
        message.success(res.message);
        form.setFieldsValue({
          google_drive_enabled: res.setting.google_drive_enabled,
          google_drive_auth_email: res.setting.google_drive_auth_email,
        });
      }
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Google Drive authentication error');
    } finally {
      setAuthGoogleLoading(false);
    }
  };

  // In-App Self-Updater Handlers
  const handleCheckForUpdates = async () => {
    setUpdateChecking(true);
    try {
      const info = await checkSystemUpdate();
      setUpdateInfo(info);
      if (info.has_update) {
        setUpdateModalOpen(true);
        message.info(`New release available: v${info.latest_version}`);
      } else if (info.status === 'offline-error') {
        message.warning(info.message);
      } else {
        message.success(info.message || 'BetterLab is fully up to date.');
      }
    } catch {
      message.error('Failed to contact update server.');
    } finally {
      setUpdateChecking(false);
    }
  };

  const handleApplyUpdate = async () => {
    setUpdateApplying(true);
    try {
      const res = await applySystemUpdate(updateInfo?.latest_version);
      message.success(res.message);
      setUpdateModalOpen(false);
    } catch {
      message.error('Failed to stage update.');
    } finally {
      setUpdateApplying(false);
    }
  };

  // Direct Windows Explorer Folder Picker
  const handleOpenFolderPicker = async (fieldName: string) => {
    setPickingFolder(fieldName);
    const currentVal = form.getFieldValue(fieldName) || '';
    try {
      message.loading({ content: 'Opening Windows Explorer to select folder...', key: 'folder-picker', duration: 2 });
      const res = await browseFolderNative(currentVal);
      message.destroy('folder-picker');
      if (res.selected_path) {
        form.setFieldsValue({ [fieldName]: res.selected_path });
        // Immediately persist to backend database so refreshing preserves the choice
        try {
          await updateSettings({ [fieldName]: res.selected_path });
          message.success(`Selected and saved folder: ${res.selected_path}`);
        } catch {
          message.success(`Selected folder: ${res.selected_path}`);
        }
        if (fieldName === 'backup_storage_path') {
          setVerifyingPath(true);
          const check = await verifyFolderPath(res.selected_path);
          setPathVerificationResult(check);
          setVerifyingPath(false);
        } else if (fieldName === 'secondary_backup_path') {
          setVerifyingSecPath(true);
          const check = await verifyFolderPath(res.selected_path);
          setSecPathVerificationResult(check);
          setVerifyingSecPath(false);
        }
      } else if (res.error) {
        message.error(`Folder picker error: ${res.error}`);
      } else {
        message.info('Folder selection was cancelled or no folder chosen.');
      }
    } catch (err: any) {
      message.destroy('folder-picker');
      message.error(err?.response?.data?.detail || err?.message || 'Failed to open Windows Explorer');
    } finally {
      setPickingFolder(null);
    }
  };

  // Billing switches handlers
  const handleTogglePastDate = (checked: boolean) => {
    setAllowPastBillDate(checked);
    localStorage.setItem('betterlab_allow_past_date', String(checked));
    message.success(`Past Bill Date selection is now ${checked ? 'Enabled' : 'Disabled'}`);
  };

  const handleToggleSyringe = (checked: boolean) => {
    setEnableSyringeCharge(checked);
    localStorage.setItem('betterlab_enable_syringe', String(checked));
    message.success(`Disposable Syringe Charge is now ${checked ? 'Enabled' : 'Disabled'}`);
  };

  const handleAddGenderOption = () => {
    const trimmed = newGenderOptionInput.trim();
    if (!trimmed) return;
    if (genderOptions.some((g) => g.toLowerCase() === trimmed.toLowerCase())) {
      message.warning('This gender option already exists');
      return;
    }
    const updated = [...genderOptions, trimmed];
    setGenderOptions(updated);
    localStorage.setItem('betterlab_gender_options', JSON.stringify(updated));
    setNewGenderOptionInput('');
    message.success(`Added "${trimmed}" to Gender options`);
  };

  const handleRemoveGenderOption = (optToRemove: string) => {
    if (genderOptions.length <= 1) {
      message.warning('At least one gender option must remain');
      return;
    }
    const updated = genderOptions.filter((o) => o !== optToRemove);
    setGenderOptions(updated);
    localStorage.setItem('betterlab_gender_options', JSON.stringify(updated));
    message.info(`Removed "${optToRemove}"`);
  };

  if (!isAdmin) {
    return (
      <div style={{ maxWidth: 800, margin: '40px auto' }}>
        <Alert
          type="error"
          showIcon
          icon={<LockOutlined />}
          message="Administrator Access Required"
          description="The Settings panel is restricted strictly to Administrators. Please switch to Admin mode in the top navigation bar to access or modify laboratory configurations."
        />
      </div>
    );
  }

  const shortNameWatch = Form.useWatch('short_name', form) || 'tdc';
  const sampleBackupFilename = `${shortNameWatch.toLowerCase().replace(/[^a-z0-9_]/g, '_')}_backup_20261017_004500.sql.gz`;

  return (
    <div className="betterlab-fluid-container" style={{ paddingBottom: 50 }}>
      {/* Header Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
          padding: '20px 24px',
          borderRadius: 12,
          border: '1px solid #e2e8f0',
          marginBottom: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div>
          <Title level={3} style={{ margin: 0, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 10 }}>
            <SettingOutlined style={{ color: '#0284c7' }} />
            <span>Laboratory Configurations & Branding</span>
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Manage diagnostic facility profile, contact communications, backup locations, retention windows, and cloud sync.
          </Text>
        </div>

        <Space>
          <Button icon={<ReloadOutlined />} onClick={loadSettingsData} loading={loading}>
            Reload
          </Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={handleSaveSettings}
            loading={saving}
            style={{ background: '#0284c7', minWidth: 140 }}
          >
            Save Changes
          </Button>
        </Space>
      </div>

      <Form form={form} layout="vertical" preserve={true}>
        <Spin spinning={loading} tip="Loading laboratory configurations...">
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            type="card"
            destroyInactiveTabPane={false}
            style={{ marginBottom: 20 }}
            items={[
              // ==========================================
              // TAB 1: COMPANY & FACILITY PROFILE
              // ==========================================
              {
                key: 'company',
                label: (
                  <Space>
                    <BankOutlined style={{ color: '#0284c7' }} />
                    <span>Company & Facility Profile</span>
                  </Space>
                ),
                children: (
                  <Row gutter={[20, 20]}>
                    <Col xs={24} lg={15}>
                      <Card
                        title={
                          <Space>
                            <BankOutlined style={{ color: '#0284c7' }} />
                            <span>Legal & Facility Identification</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 20 }}
                      >
                        <Row gutter={16}>
                          <Col xs={24} md={16}>
                            <Form.Item
                              name="company_name"
                              label="Laboratory / Company Full Name"
                              rules={[{ required: true, message: 'Company name is required' }]}
                            >
                              <Input placeholder="e.g. TDC Medical Laboratory" size="large" />
                            </Form.Item>
                          </Col>
                          <Col xs={24} md={8}>
                            <Form.Item
                              name="short_name"
                              label="Short Name / Prefix"
                              rules={[{ required: true, message: 'Short name is required' }]}
                              tooltip="Used for short titles, sidebar banner, and as dynamic backup file prefix (e.g. tdc_backup_...)"
                            >
                              <Input placeholder="e.g. TDC" size="large" />
                            </Form.Item>
                          </Col>
                        </Row>

                        <Form.Item name="tagline" label="Tagline / Clinical Specialty Description">
                          <Input placeholder="e.g. Clinical Diagnostic Laboratory & Research Centre" />
                        </Form.Item>

                        <Form.Item name="address" label="Registered Facility Address">
                          <TextArea rows={2} placeholder="Full address including building, street, city, pin code..." />
                        </Form.Item>

                        {/* Separate Telephone, Mobile, Email, and Registration Number */}
                        <Row gutter={16}>
                          <Col xs={24} md={12}>
                            <Form.Item
                              name="telephone"
                              label={
                                <Space>
                                  <PhoneOutlined style={{ color: '#0284c7' }} />
                                  <span>Telephone (Landline)</span>
                                </Space>
                              }
                            >
                              <Input placeholder="e.g. 0484-2445566" />
                            </Form.Item>
                          </Col>
                          <Col xs={24} md={12}>
                            <Form.Item
                              name="mobile"
                              label={
                                <Space>
                                  <MobileOutlined style={{ color: '#10b981' }} />
                                  <span>Mobile Number</span>
                                </Space>
                              }
                            >
                              <Input placeholder="e.g. 9447112233" />
                            </Form.Item>
                          </Col>
                        </Row>

                        <Row gutter={16}>
                          <Col xs={24} md={12}>
                            <Form.Item
                              name="email"
                              label={
                                <Space>
                                  <MailOutlined style={{ color: '#6366f1' }} />
                                  <span>Official Email Address</span>
                                </Space>
                              }
                            >
                              <Input placeholder="e.g. tdclab@gmail.com" />
                            </Form.Item>
                          </Col>
                          <Col xs={24} md={12}>
                            <Form.Item
                              name="registration_no"
                              label={
                                <Space>
                                  <IdcardOutlined style={{ color: '#f59e0b' }} />
                                  <span>Registration / License Number</span>
                                </Space>
                              }
                            >
                              <Input placeholder="e.g. KL/M/1234/2020 or Health Authority Reg #" />
                            </Form.Item>
                          </Col>
                        </Row>

                        <Divider titlePlacement="left" style={{ margin: '16px 0 12px 0', fontSize: 13, color: '#475569' }}>
                          Report Header & Footer Texts (Letterheads)
                        </Divider>

                        <Form.Item
                          name="report_header_text"
                          label="Print Report Banner Header"
                          tooltip="Default header line rendered at the top of A4 patient diagnostic reports"
                        >
                          <Input placeholder="e.g. TDC Medical Laboratory • Accurate • Reliable • Timely" />
                        </Form.Item>

                        <Form.Item
                          name="report_footer_text"
                          label="Report Disclaimer / Footer Text"
                          tooltip="Compliance notice printed at the bottom of diagnostic results"
                        >
                          <TextArea
                            rows={2}
                            placeholder="e.g. Computer generated diagnostic report. Please correlate clinically with symptoms."
                          />
                        </Form.Item>
                      </Card>
                    </Col>

                    {/* Logo & SVG Customization Box */}
                    <Col xs={24} lg={9}>
                      <Card
                        title={
                          <Space>
                            <ExperimentOutlined style={{ color: '#059669' }} />
                            <span>System Logo & SVG Graphic</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 20 }}
                      >
                        <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 12 }}>
                          The logo SVG is displayed system-wide across the application header, sidebar, and printed patient reports.
                        </Text>

                        {/* Live SVG Preview Box */}
                        <div
                          style={{
                            background: '#f8fafc',
                            border: '1.5px dashed #cbd5e1',
                            borderRadius: 10,
                            padding: '24px 16px',
                            textAlign: 'center',
                            marginBottom: 16,
                            minHeight: 110,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {logoSvgPreview && logoSvgPreview.trim().startsWith('<svg') ? (
                            <div
                              dangerouslySetInnerHTML={{ __html: logoSvgPreview }}
                              style={{ display: 'inline-block' }}
                            />
                          ) : (
                            <div>
                              <div
                                style={{
                                  width: 48,
                                  height: 48,
                                  borderRadius: 10,
                                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                                  color: '#fff',
                                  fontSize: 24,
                                  fontWeight: 800,
                                  lineHeight: '48px',
                                  margin: '0 auto 8px auto',
                                }}
                              >
                                {shortNameWatch ? shortNameWatch[0] : '+'}
                              </div>
                              <Text type="secondary" style={{ fontSize: 11 }}>
                                No custom SVG entered yet. Default logo active.
                              </Text>
                            </div>
                          )}
                        </div>

                        <Space style={{ marginBottom: 12 }}>
                          <Button
                            size="small"
                            onClick={() => {
                              form.setFieldsValue({ logo_svg: DEFAULT_TDC_SVG });
                              setLogoSvgPreview(DEFAULT_TDC_SVG);
                              message.success('Loaded TDC Medical Laboratory default SVG logo');
                            }}
                          >
                            Use TDC Official SVG
                          </Button>
                          <Button
                            size="small"
                            danger
                            onClick={() => {
                              form.setFieldsValue({ logo_svg: '' });
                              setLogoSvgPreview('');
                            }}
                          >
                            Clear SVG
                          </Button>
                        </Space>

                        <Form.Item name="logo_svg" label="Vector SVG Code">
                          <TextArea
                            rows={5}
                            placeholder="<svg ...>...</svg>"
                            onChange={(e) => setLogoSvgPreview(e.target.value)}
                            style={{ fontFamily: 'monospace', fontSize: 11 }}
                          />
                        </Form.Item>

                        <Form.Item name="logo_url" label="Or Logo Image URL (PNG/JPG)">
                          <Input placeholder="https://... or /assets/logo.png" />
                        </Form.Item>

                        <Alert
                          type="info"
                          showIcon
                          message="Backup Dynamic Naming Rule"
                          description={
                            <div style={{ fontSize: 12, marginTop: 4 }}>
                              All system backups will automatically incorporate your short name:
                              <div style={{ marginTop: 4 }}>
                                <Text code copyable>{sampleBackupFilename}</Text>
                              </div>
                            </div>
                          }
                        />
                      </Card>
                    </Col>
                  </Row>
                ),
              },

              // ==========================================
              // TAB 2: BACKUP & CLOUD STORAGE PATHS
              // ==========================================
              {
                key: 'backup_storage',
                label: (
                  <Space>
                    <CloudSyncOutlined style={{ color: '#059669' }} />
                    <span>Backup & Cloud Storage</span>
                  </Space>
                ),
                children: (
                  <Row gutter={[20, 20]}>
                    <Col xs={24} lg={14}>
                      {/* Primary Destination Folder */}
                      <Card
                        title={
                          <Space>
                            <FolderOpenOutlined style={{ color: '#0284c7' }} />
                            <span>Primary Backup Storage Location</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 20 }}
                      >
                        <Paragraph style={{ fontSize: 13, color: '#475569' }}>
                          Primary folder where BetterLab writes daily snapshots and quarterly compliance archives.
                        </Paragraph>

                        <Form.Item
                          label="Primary Local Backup Directory Path"
                          tooltip="Leave blank to use BetterLab's default directory (./backups). You can copy-paste any local path or click Select Folder to browse."
                        >
                          <Space.Compact style={{ width: '100%' }}>
                            <Form.Item name="backup_storage_path" noStyle>
                              <Input
                                placeholder="e.g. C:\BetterLab_Backups or D:\BetterLab_Backups"
                                size="large"
                              />
                            </Form.Item>
                            <Button
                              size="large"
                              icon={<FolderOpenOutlined />}
                              onClick={() => handleOpenFolderPicker('backup_storage_path')}
                              loading={pickingFolder === 'backup_storage_path'}
                            >
                              Select Folder
                            </Button>
                            <Button
                              size="large"
                              type="primary"
                              ghost
                              onClick={handleVerifyLocalStoragePath}
                              loading={verifyingPath}
                            >
                              Verify Path
                            </Button>
                          </Space.Compact>
                        </Form.Item>

                        {pathVerificationResult && (
                          <div style={{ marginBottom: 16 }}>
                            {pathVerificationResult.valid ? (
                              <Alert
                                type="success"
                                showIcon
                                message="Primary Path Verified"
                                description={pathVerificationResult.message}
                              />
                            ) : (
                              <Alert
                                type="error"
                                showIcon
                                message="Path Not Accessible"
                                description={pathVerificationResult.message}
                              />
                            )}
                          </div>
                        )}
                      </Card>

                      {/* Secondary Backup Storage Path */}
                      <Card
                        title={
                          <Space>
                            <HddOutlined style={{ color: '#10b981' }} />
                            <span>Secondary Backup Storage Mirror</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 20 }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                          <div>
                            <Text strong>Enable Secondary Backup Mirroring</Text>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              Simultaneously copies every backup to a secondary USB drive, external disk, or LAN share.
                            </div>
                          </div>
                          <Form.Item name="secondary_backup_enabled" valuePropName="checked" noStyle>
                            <Switch />
                          </Form.Item>
                        </div>

                        <Form.Item
                          label="Secondary Backup Directory Path"
                          tooltip="E.g. E:\Lab_External_USB_Backup or D:\MirrorBackups or \\NAS\LabBackups. Copy-paste path or click Select Folder."
                        >
                          <Space.Compact style={{ width: '100%' }}>
                            <Form.Item name="secondary_backup_path" noStyle>
                              <Input
                                placeholder="e.g. E:\BetterLab_External_Backup or D:\BetterLab_MirrorBackups"
                                size="large"
                              />
                            </Form.Item>
                            <Button
                              size="large"
                              icon={<FolderOpenOutlined />}
                              onClick={() => handleOpenFolderPicker('secondary_backup_path')}
                              loading={pickingFolder === 'secondary_backup_path'}
                            >
                              Select Folder
                            </Button>
                            <Button
                              size="large"
                              type="primary"
                              ghost
                              onClick={handleVerifySecondaryStoragePath}
                              loading={verifyingSecPath}
                            >
                              Verify Secondary Path
                            </Button>
                          </Space.Compact>
                        </Form.Item>

                        {secPathVerificationResult && (
                          <div style={{ marginBottom: 16 }}>
                            {secPathVerificationResult.valid ? (
                              <Alert
                                type="success"
                                showIcon
                                message="Secondary Path Verified"
                                description={secPathVerificationResult.message}
                              />
                            ) : (
                              <Alert
                                type="error"
                                showIcon
                                message="Secondary Path Error"
                                description={secPathVerificationResult.message}
                              />
                            )}
                          </div>
                        )}
                      </Card>

                      {/* Daily Backup Schedule & Closing Time Card */}
                      <Card
                        title={
                          <Space>
                            <ClockCircleOutlined style={{ color: '#0284c7' }} />
                            <span>Daily Backup Schedule & Closing Time</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 20 }}
                      >
                        <Paragraph style={{ fontSize: 13, color: '#475569' }}>
                          Configure the daily closing hour when BetterLab checks for modified records and reminds laboratory clerks to perform the end-of-day database backup.
                        </Paragraph>

                        <Row gutter={24} align="middle" style={{ marginBottom: 16 }}>
                          <Col xs={24} sm={14}>
                            <Text strong>Scheduled Daily Backup Time</Text>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              Closing time when staff are prompted for end-of-day database snapshot.
                            </div>
                          </Col>
                          <Col xs={24} sm={10} style={{ textAlign: 'right' }}>
                            <TimePicker
                              format="hh:mm A"
                              use12Hours
                              size="large"
                              value={dailyBackupTime ? dayjs(dailyBackupTime, 'HH:mm') : dayjs('20:00', 'HH:mm')}
                              onChange={(time) => {
                                const timeStr = time ? time.format('HH:mm') : '20:00';
                                setDailyBackupTime(timeStr);
                              }}
                              style={{ width: '100%', maxWidth: 200 }}
                            />
                          </Col>
                        </Row>

                        <Divider style={{ margin: '14px 0' }} />

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <Text strong>End-of-Day Automatic Backup Reminder</Text>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              Prominently alerts staff at closing time if new bills or results have been entered.
                            </div>
                          </div>
                          <Form.Item name="daily_backup_auto_prompt" valuePropName="checked" noStyle>
                            <Switch />
                          </Form.Item>
                        </div>
                      </Card>

                      {/* Daily Retention Window Configuration */}
                      <Card
                        title={
                          <Space>
                            <HistoryOutlined style={{ color: '#8b5cf6' }} />
                            <span>Daily Retention Window & Archival Rules</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
                      >
                        <Paragraph style={{ fontSize: 13, color: '#475569' }}>
                          Configure automated retention to prevent host PC hard drive exhaustion while preserving quarterly compliance archives.
                        </Paragraph>

                        <Row gutter={24} align="middle" style={{ marginBottom: 16 }}>
                          <Col xs={24} md={14}>
                            <Text strong>Daily Snapshot Retention Window</Text>
                            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
                              Number of days to keep every daily snapshot. Older daily backups are consolidated into quarterly archives.
                            </div>
                            <Form.Item name="retention_daily_days" noStyle>
                              <Slider
                                min={7}
                                max={180}
                                marks={{
                                  7: '7d',
                                  30: {
                                    style: { color: '#0284c7', fontWeight: 600 },
                                    label: '30d (Default)',
                                  },
                                  60: '60d',
                                  90: '90d',
                                  180: '180d',
                                }}
                              />
                            </Form.Item>
                          </Col>
                          <Col xs={24} md={10} style={{ textAlign: 'right' }}>
                            <Form.Item name="retention_daily_days" label="Days to Retain" style={{ marginBottom: 0 }}>
                              <InputNumber min={7} max={365} style={{ width: '100%' }} suffix="Days" />
                            </Form.Item>
                          </Col>
                        </Row>

                        <Divider style={{ margin: '16px 0' }} />

                        <Row gutter={24} align="middle" style={{ marginBottom: 16 }}>
                          <Col xs={24} md={16}>
                            <Text strong>Preserve Quarterly Archives</Text>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              Number of quarterly archives (1 per quarter) to keep permanently in <Text code>quarterly/</Text>.
                            </div>
                          </Col>
                          <Col xs={24} md={8}>
                            <Form.Item name="retention_quarterly_count" noStyle>
                              <InputNumber min={1} max={40} style={{ width: '100%' }} suffix="Quarters" />
                            </Form.Item>
                          </Col>
                        </Row>

                        <Divider style={{ margin: '16px 0' }} />

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <Text strong>Auto-Prune Expired Backups After Each Save</Text>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              Automatically cleans up snapshots beyond the retention window when a backup is generated.
                            </div>
                          </div>
                          <Form.Item name="retention_auto_prune" valuePropName="checked" noStyle>
                            <Switch />
                          </Form.Item>
                        </div>
                      </Card>
                    </Col>

                    {/* Google Drive Configuration & Authentication Card */}
                    <Col xs={24} lg={10}>
                      <Card
                        title={
                          <Space>
                            <GoogleOutlined style={{ color: '#ea4335' }} />
                            <span>Google Drive Cloud Backup</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 20 }}
                      >
                        <Paragraph style={{ fontSize: 13, color: '#475569' }}>
                          Upload quarterly compliance archives and on-demand snapshots to Google Drive for secure offsite disaster recovery.
                        </Paragraph>

                        <Form.Item
                          label="Google Drive Target Folder Path"
                          tooltip="E.g. 'G:\My Drive\TDC_Medical_Laboratory_Backups' if Google Drive for Desktop is installed, or synchronized folder path."
                        >
                          <Space.Compact style={{ width: '100%' }}>
                            <Form.Item name="google_drive_folder" noStyle>
                              <Input placeholder="e.g. G:\My Drive\TDC_Medical_Laboratory_Backups" size="large" />
                            </Form.Item>
                            <Button
                              size="large"
                              icon={<FolderOpenOutlined />}
                              onClick={() => handleOpenFolderPicker('google_drive_folder')}
                              loading={pickingFolder === 'google_drive_folder'}
                            >
                              Select Folder
                            </Button>
                          </Space.Compact>
                        </Form.Item>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                          <div>
                            <Text strong>Auto-Sync Quarterly Archives to Google Drive</Text>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              Automatically copies quarterly compliance archives to Google Drive. Daily backups remain local/mirrored and can be synced on demand.
                            </div>
                          </div>
                          <Form.Item name="google_drive_enabled" valuePropName="checked" noStyle>
                            <Switch />
                          </Form.Item>
                        </div>

                        <Divider style={{ margin: '14px 0' }} />

                        {/* Auth / Sync Status Banner */}
                        <Form.Item
                          shouldUpdate={(prev, curr) =>
                            prev.google_drive_enabled !== curr.google_drive_enabled ||
                            prev.google_drive_folder !== curr.google_drive_folder ||
                            prev.google_drive_auth_email !== curr.google_drive_auth_email
                          }
                          noStyle
                        >
                          {({ getFieldValue }) => {
                            const isEnabled = getFieldValue('google_drive_enabled');
                            const folder = getFieldValue('google_drive_folder');
                            const email = getFieldValue('google_drive_auth_email') || googleEmailInput;
                            const isFolderValid = Boolean(folder && folder.trim());
                            return (
                              <div
                                style={{
                                  padding: '14px 16px',
                                  borderRadius: 8,
                                  background: isEnabled && isFolderValid ? '#f0fdf4' : '#fffbeb',
                                  border: `1px solid ${isEnabled && isFolderValid ? '#bbf7d0' : '#fef08a'}`,
                                  marginBottom: 16,
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                  {isEnabled && isFolderValid ? (
                                    <CheckCircleFilled style={{ color: '#16a34a', fontSize: 18 }} />
                                  ) : (
                                    <CloseCircleFilled style={{ color: '#d97706', fontSize: 18 }} />
                                  )}
                                  <div>
                                    <div style={{ fontWeight: 600, color: isEnabled && isFolderValid ? '#166534' : '#92400e', fontSize: 13 }}>
                                      {isEnabled && isFolderValid ? 'Google Drive Desktop Sync Active' : isEnabled ? 'Specify Google Drive Folder Path' : 'Google Drive Auto-Sync Disabled'}
                                    </div>
                                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                                      {isEnabled && isFolderValid
                                        ? `Local Mount: ${folder} (Google Drive Desktop app handles cloud sync automatically)`
                                        : 'Enable the toggle above and specify the mounted folder path where Google Drive for Desktop syncs.'}
                                      {email && ` • Account: ${email}`}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          }}
                        </Form.Item>

                        <div style={{ marginBottom: 14 }}>
                          <Text strong style={{ fontSize: 12 }}>Google Account Email (Optional Reference)</Text>
                          <Input
                            placeholder="e.g. tdclab@gmail.com"
                            value={googleEmailInput}
                            onChange={(e) => setGoogleEmailInput(e.target.value)}
                            style={{ marginTop: 4 }}
                          />
                        </div>

                        <Space style={{ width: '100%', marginBottom: 14 }}>
                          <Button
                            type="primary"
                            icon={<GoogleOutlined />}
                            onClick={() => handleGoogleDriveAuth('connect')}
                            loading={authGoogleLoading}
                            style={{ background: '#0284c7' }}
                          >
                            Save Account Email
                          </Button>
                          <Button
                            danger
                            onClick={() => {
                              setGoogleEmailInput('');
                              handleGoogleDriveAuth('disconnect');
                            }}
                            loading={authGoogleLoading}
                          >
                            Clear
                          </Button>
                        </Space>

                        <div
                          style={{
                            background: '#f8fafc',
                            padding: '12px 14px',
                            borderRadius: 6,
                            border: '1px solid #e2e8f0',
                            fontSize: 11,
                            lineHeight: 1.6,
                            color: '#64748b',
                          }}
                        >
                          <div><strong>Cloud Redundancy Architecture:</strong></div>
                          <div>• Works seamlessly with Google Drive for Desktop virtual drive (<Text code>G:\My Drive\</Text>).</div>
                          <div>• Offline resilient: If internet drops, backups buffer locally and synchronize immediately once connected.</div>
                        </div>
                      </Card>
                    </Col>
                  </Row>
                ),
              },

              // ==========================================
              // TAB 3: BILLING & RECEPTION RULES
              // ==========================================
              {
                key: 'billing',
                label: (
                  <Space>
                    <MedicineBoxOutlined style={{ color: '#0284c7' }} />
                    <span>Billing & Reception Rules</span>
                  </Space>
                ),
                children: (
                  <Row gutter={[20, 20]}>
                    <Col xs={24} lg={14}>
                      <Card
                        title={
                          <Space>
                            <MedicineBoxOutlined style={{ color: '#0284c7' }} />
                            <span>Lab Billing & Reception Configuration</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
                      >
                        {/* Setting 1: Past Date */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                          <div style={{ paddingRight: 16 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <CalendarOutlined style={{ color: '#0284c7' }} />
                              <Text strong>Allow Past Bill Date Selection</Text>
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                              Default is <strong>OFF</strong>. When enabled, receptionist can select a past date for backlogged entry. Strictly never permits future dates.
                            </div>
                          </div>
                          <Switch checked={allowPastBillDate} onChange={handleTogglePastDate} />
                        </div>

                        <Divider style={{ margin: '14px 0' }} />

                        {/* Setting 2: Disposable Syringe Charge */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                          <div style={{ paddingRight: 16 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <MedicineBoxOutlined style={{ color: '#059669' }} />
                              <Text strong>Enable Disposable Syringe Charge</Text>
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                              Controls whether the <strong>"Disposable Syringe"</strong> charge field appears in the invoice region on the Lab Billing screen.
                            </div>
                          </div>
                          <Switch checked={enableSyringeCharge} onChange={handleToggleSyringe} />
                        </div>

                        <Divider style={{ margin: '14px 0' }} />

                        {/* Setting 3: Gender Options Dropdown */}
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                            <UserOutlined style={{ color: '#8b5cf6' }} />
                            <Text strong>Patient Gender Dropdown Options</Text>
                          </div>
                          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>
                            Customize available gender choices for patient booking. Click tag close icon to remove.
                          </div>

                          <Space wrap style={{ marginBottom: 12 }}>
                            {genderOptions.map((opt) => (
                              <Tag
                                key={opt}
                                closable={genderOptions.length > 1}
                                onClose={() => handleRemoveGenderOption(opt)}
                                color="blue"
                                style={{ fontSize: 12, padding: '3px 8px' }}
                              >
                                {opt}
                              </Tag>
                            ))}
                          </Space>

                          <Space.Compact style={{ width: '100%', maxWidth: 400 }}>
                            <Input
                              placeholder="New gender option (e.g. Other)..."
                              value={newGenderOptionInput}
                              onChange={(e) => setNewGenderOptionInput(e.target.value)}
                              onPressEnter={handleAddGenderOption}
                            />
                            <Button type="primary" onClick={handleAddGenderOption} style={{ background: '#0284c7' }}>
                              Add Option
                            </Button>
                          </Space.Compact>
                        </div>
                      </Card>
                    </Col>

                    <Col xs={24} lg={10}>
                      <Card
                        title={
                          <Space>
                            <InfoCircleOutlined style={{ color: '#0284c7' }} />
                            <span>Keyboard Shortcuts Reference</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
                      >
                        <div style={{ fontSize: 13, lineHeight: 2 }}>
                          <div><Text code>F5</Text> Quick Switch to Lab Billing</div>
                          <div><Text code>Enter</Text> Advance to Next Input Field</div>
                          <div><Text code>F2</Text> Jump to Test Search Bar</div>
                          <div><Text code>F12</Text> Focus Patient Name Field</div>
                          <div><Text code>Ctrl + S</Text> Save Bill / Save Result</div>
                          <div><Text code>Ctrl + P</Text> Save & Print Diagnostic Report</div>
                        </div>
                      </Card>
                    </Col>
                  </Row>
                ),
              },

              // ==========================================
              // TAB 4: SYSTEM & SECURITY
              // ==========================================
              {
                key: 'security',
                label: (
                  <Space>
                    <SafetyCertificateOutlined style={{ color: '#059669' }} />
                    <span>System & Security</span>
                  </Space>
                ),
                children: (
                  <Row gutter={[20, 20]}>
                    <Col xs={24} lg={14}>
                      <Card
                        title={
                          <Space>
                            <SafetyCertificateOutlined style={{ color: '#059669' }} />
                            <span>Clinical Governance & Security Policies</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
                      >
                        <div style={{ marginBottom: 18 }}>
                          <Text strong style={{ color: '#0f172a' }}>Financial Privacy Rule (RBAC)</Text>
                          <Paragraph style={{ fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 0 }}>
                            Aggregate clinic financial totals (daily income, monthly/yearly revenue, Bill-Wise Summary report) are visible <strong>strictly to Administrators</strong>. All staff members can view individual test prices, itemized rates, and patient bill totals to communicate with patients and collect cash.
                          </Paragraph>
                        </div>

                        <Divider style={{ margin: '14px 0' }} />

                        <div style={{ marginBottom: 18 }}>
                          <Text strong style={{ color: '#0f172a' }}>Annual Sequential Bill Numbering</Text>
                          <Paragraph style={{ fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 0 }}>
                            Bills follow the standard <Text code>yyyydddd</Text> format (e.g. <Text code>20260001</Text>). The sequence automatically resets to <Text code>0001</Text> on January 1st of each calendar year.
                          </Paragraph>
                        </div>

                        <Divider style={{ margin: '14px 0' }} />

                        <div>
                          <Text strong style={{ color: '#0f172a' }}>Departmental Result-Lock Integrity</Text>
                          <Paragraph style={{ fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 0 }}>
                            Diagnostic entries locked after printing remain protected. Locked results can be reviewed and printed at any time without risking unintended edits.
                          </Paragraph>
                        </div>
                      </Card>
                    </Col>

                    <Col xs={24} lg={10}>
                      {/* Software Updates & In-App Self-Updater Card */}
                      <Card
                        title={
                          <Space>
                            <CloudDownloadOutlined style={{ color: '#0284c7' }} />
                            <span>Software Updates & Releases</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 20 }}
                      >
                        <div style={{ marginBottom: 14 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                            <Text strong>Current Version:</Text>
                            <Tag color="blue" style={{ fontWeight: 600 }}>v1.0.0</Tag>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <Text type="secondary" style={{ fontSize: 12 }}>Release Channel:</Text>
                            <Text code style={{ fontSize: 11 }}>joshuaj03/BetterLabs</Text>
                          </div>

                          {updateInfo && (
                            <Alert
                              message={updateInfo.status === 'update-available' ? `Update Available: v${updateInfo.latest_version}` : updateInfo.message}
                              description={updateInfo.checked_at ? `Checked on: ${updateInfo.checked_at}` : undefined}
                              type={updateInfo.status === 'update-available' ? 'info' : updateInfo.status === 'offline-error' ? 'warning' : 'success'}
                              showIcon
                              style={{ marginBottom: 14, fontSize: 12 }}
                            />
                          )}

                          <Space size="middle" style={{ width: '100%', justifyContent: 'flex-end' }}>
                            {updateInfo?.has_update && (
                              <Button
                                type="primary"
                                icon={<DownloadOutlined />}
                                onClick={() => setUpdateModalOpen(true)}
                                style={{ background: '#059669' }}
                              >
                                View Release Notes
                              </Button>
                            )}
                            <Button
                              type="primary"
                              ghost
                              icon={<SyncOutlined spin={updateChecking} />}
                              onClick={handleCheckForUpdates}
                              loading={updateChecking}
                            >
                              Check for Updates
                            </Button>
                          </Space>
                        </div>
                      </Card>

                      <Card
                        title={
                          <Space>
                            <InfoCircleOutlined style={{ color: '#0284c7' }} />
                            <span>Hardware & Runtime Architecture</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
                      >
                        <div style={{ fontSize: 12, color: '#334155', lineHeight: 2 }}>
                          <div><strong>Host Environment:</strong> Windows 7 / 10 / 11 Desktop</div>
                          <div><strong>Target Hardware:</strong> Intel Pentium, 4GB RAM</div>
                          <div><strong>Database Service:</strong> PostgreSQL (Local Service Port 5432)</div>
                          <div><strong>LAN Client Access:</strong> Zero-install browser access (<Text code>http://&lt;main-pc-ip&gt;:8000</Text>)</div>
                          <div><strong>Self-Updating:</strong> Supported via GitHub Releases API</div>
                        </div>
                      </Card>
                    </Col>
                  </Row>
                ),
              },
              // ==========================================
              // TAB 5: PRINT LAYOUTS & TEMPLATES (PHASE 8)
              // ==========================================
              {
                key: 'print_layouts',
                label: (
                  <Space>
                    <PrinterOutlined style={{ color: '#0284c7' }} />
                    <span>Print Layouts & Templates</span>
                  </Space>
                ),
                children: (
                  <div style={{ marginTop: 8 }}>
                    <PrintTemplateDesigner />
                  </div>
                ),
              },
              // ==========================================
              // TAB 6: MULTI-PROFILE ROLES & PERMISSIONS
              // ==========================================
              {
                key: 'roles',
                label: (
                  <Space>
                    <TeamOutlined style={{ color: '#0284c7' }} />
                    <span>Roles & Permissions</span>
                  </Space>
                ),
                children: (
                  <div style={{ marginTop: 8 }}>
                    <RolesManagementView isAdmin={isAdmin} />
                  </div>
                ),
              },
            ]}
          />
        </Spin>
      </Form>

      {/* SOFTWARE UPDATE MODAL */}
      <Modal
        title={
          <Space>
            <CloudDownloadOutlined style={{ color: '#0284c7' }} />
            <span>BetterLab Software Update Available</span>
          </Space>
        }
        open={updateModalOpen}
        onCancel={() => setUpdateModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setUpdateModalOpen(false)}>
            Later
          </Button>,
          <Button
            key="apply"
            type="primary"
            icon={<DownloadOutlined />}
            loading={updateApplying}
            style={{ background: '#059669' }}
            onClick={handleApplyUpdate}
          >
            Download & Stage Update
          </Button>,
        ]}
      >
        <div style={{ padding: '8px 0' }}>
          <Title level={5} style={{ margin: 0, color: '#0f172a' }}>
            {updateInfo?.release_name || `Release v${updateInfo?.latest_version}`}
          </Title>
          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 12 }}>
            Published: {updateInfo?.published_at ? dayjs(updateInfo.published_at).format('DD-MMM-YYYY') : 'Recent'}
          </Text>

          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 6,
              padding: 12,
              maxHeight: 200,
              overflowY: 'auto',
              fontSize: 13,
              lineHeight: 1.6,
            }}
          >
            <Text strong>Release Notes & Changes:</Text>
            <Paragraph style={{ whiteSpace: 'pre-wrap', marginTop: 6, color: '#334155' }}>
              {updateInfo?.release_notes || 'Performance enhancements, security updates, and bug fixes.'}
            </Paragraph>
          </div>
        </div>
      </Modal>
    </div>
  );
};
