import React, { useState, useEffect } from 'react';
import {
  Card,
  Tabs,
  Form,
  Input,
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
} from '@ant-design/icons';
import {
  getSettings,
  updateSettings,
  verifyFolderPath,
  authenticateGoogleDrive,
  type LabSetting,
} from '../api/client';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

interface SettingsViewProps {
  isAdmin: boolean;
  onSettingsSaved?: (settings: LabSetting) => void;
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

export const SettingsView: React.FC<SettingsViewProps> = ({ isAdmin, onSettingsSaved }) => {
  const [activeTab, setActiveTab] = useState<string>('company');
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [verifyingPath, setVerifyingPath] = useState<boolean>(false);
  const [pathVerificationResult, setPathVerificationResult] = useState<{
    valid?: boolean;
    message?: string;
  } | null>(null);

  const [authGoogleLoading, setAuthGoogleLoading] = useState<boolean>(false);
  const [googleEmailInput, setGoogleEmailInput] = useState<string>('');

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
        email: data.email || 'tdclab@gmail.com',
        license_no: data.license_no || 'KL/M/1234/2020',
        logo_svg: data.logo_svg || '',
        logo_url: data.logo_url || '',
        report_header_text: data.report_header_text || 'TDC Medical Laboratory • Clinical Diagnostics',
        report_footer_text: data.report_footer_text || 'Computer Generated Diagnostic Report. Please correlate clinically.',
        backup_storage_path: data.backup_storage_path || '',
        google_drive_folder: data.google_drive_folder || 'TDC_Medical_Laboratory_Backups',
        google_drive_enabled: data.google_drive_enabled || false,
        google_drive_auth_email: data.google_drive_auth_email || '',
      });
      setLogoSvgPreview(data.logo_svg || '');
      setGoogleEmailInput(data.google_drive_auth_email || data.email || 'tdclab@gmail.com');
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
      const values = await form.validateFields();
      setSaving(true);
      const updated = await updateSettings(values);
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

  // Test Local Storage Path
  const handleVerifyLocalStoragePath = async () => {
    const p = form.getFieldValue('backup_storage_path');
    if (!p || !p.trim()) {
      message.info('Storage path is empty. The default BetterLab backup directory will be used.');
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
      message.error('Failed to verify folder path');
    } finally {
      setVerifyingPath(false);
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
    <div style={{ maxWidth: 1180, margin: '0 auto', paddingBottom: 50 }}>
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
            Manage diagnostic facility profile, backup destination paths, Google Drive authentication, and clinical workflow rules.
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

      {loading ? (
        <div style={{ textAlign: 'center', padding: '80px 0' }}>
          <Spin size="large" tip="Loading laboratory configurations..." />
        </div>
      ) : (
        <Form form={form} layout="vertical" onValuesChange={() => {}}>
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            type="card"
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

                        <Row gutter={16}>
                          <Col xs={24} md={12}>
                            <Form.Item name="phone" label="Official Contact Phone(s)">
                              <Input placeholder="e.g. 0484-2445566, 9447112233" />
                            </Form.Item>
                          </Col>
                          <Col xs={24} md={12}>
                            <Form.Item name="email" label="Official Email Address">
                              <Input placeholder="e.g. tdclab@gmail.com" />
                            </Form.Item>
                          </Col>
                        </Row>

                        <Form.Item name="license_no" label="Clinical Establishment / Diagnostic Registration No.">
                          <Input placeholder="e.g. KL/M/1234/2020 or Health Authority Reg #" />
                        </Form.Item>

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
                      {/* Local Destination Folder */}
                      <Card
                        title={
                          <Space>
                            <FolderOpenOutlined style={{ color: '#0284c7' }} />
                            <span>Local Backup Storage Location</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 20 }}
                      >
                        <Paragraph style={{ fontSize: 13, color: '#475569' }}>
                          Specify the local disk directory or dedicated external drive partition where BetterLab will write daily database snapshots and quarterly archives.
                        </Paragraph>

                        <Form.Item
                          name="backup_storage_path"
                          label="Local Backup Directory Path"
                          tooltip="Leave blank to use BetterLab's default directory (./backups). You can point this to an external USB drive or secondary hard drive partition."
                        >
                          <Input
                            placeholder="e.g. D:\BetterLab_Backups or C:\Coding\LabBiz\backups"
                            size="large"
                            addonAfter={
                              <Button
                                type="link"
                                size="small"
                                onClick={handleVerifyLocalStoragePath}
                                loading={verifyingPath}
                                style={{ padding: '0 8px' }}
                              >
                                Verify Path
                              </Button>
                            }
                          />
                        </Form.Item>

                        {pathVerificationResult && (
                          <div style={{ marginBottom: 16 }}>
                            {pathVerificationResult.valid ? (
                              <Alert
                                type="success"
                                showIcon
                                message="Folder Accessible & Writable"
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

                        <div
                          style={{
                            background: '#f8fafc',
                            padding: '14px 18px',
                            borderRadius: 8,
                            border: '1px solid #e2e8f0',
                            fontSize: 12,
                            lineHeight: 1.7,
                          }}
                        >
                          <div><strong>Archive Structure:</strong></div>
                          <div>• Daily snapshots stored in: <Text code>{'{path}'}/daily/</Text></div>
                          <div>• 30-day retention pruning automatically enforces 1 quarterly archive in: <Text code>{'{path}'}/quarterly/</Text></div>
                          <div>• Naming convention: <Text code>{sampleBackupFilename}</Text></div>
                        </div>
                      </Card>

                      {/* Google Drive Configuration */}
                      <Card
                        title={
                          <Space>
                            <GoogleOutlined style={{ color: '#ea4335' }} />
                            <span>Google Drive Target Folder</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
                      >
                        <Paragraph style={{ fontSize: 13, color: '#475569' }}>
                          Configure the target cloud folder for offsite redundancy. Every completed backup will be duplicated here automatically.
                        </Paragraph>

                        <Form.Item
                          name="google_drive_folder"
                          label="Google Drive Target Folder Path or Cloud Folder Name"
                          tooltip="E.g. 'G:\My Drive\TDC_Medical_Laboratory_Backups' if Google Drive desktop client is running, or cloud folder name."
                        >
                          <Input placeholder="e.g. G:\My Drive\TDC_Medical_Laboratory_Backups" size="large" />
                        </Form.Item>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                          <div>
                            <Text strong>Enable Automated Google Drive Cloud Sync</Text>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              Immediately copies fresh database backups to Google Drive when created.
                            </div>
                          </div>
                          <Form.Item name="google_drive_enabled" valuePropName="checked" noStyle>
                            <Switch />
                          </Form.Item>
                        </div>
                      </Card>
                    </Col>

                    {/* Google Drive Authentication & Account Card */}
                    <Col xs={24} lg={10}>
                      <Card
                        title={
                          <Space>
                            <SafetyCertificateOutlined style={{ color: '#059669' }} />
                            <span>Google Drive Account & Authentication</span>
                          </Space>
                        }
                        bordered={false}
                        style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 20 }}
                      >
                        <Paragraph style={{ fontSize: 13, color: '#475569' }}>
                          Authenticate the clinic's Google account to authorize cloud backup storage and remote sync.
                        </Paragraph>

                        {/* Auth Status Banner */}
                        <Form.Item
                          shouldUpdate={(prev, curr) =>
                            prev.google_drive_enabled !== curr.google_drive_enabled ||
                            prev.google_drive_auth_email !== curr.google_drive_auth_email
                          }
                          noStyle
                        >
                          {({ getFieldValue }) => {
                            const isEnabled = getFieldValue('google_drive_enabled');
                            const email = getFieldValue('google_drive_auth_email');
                            return (
                              <div
                                style={{
                                  padding: '16px 20px',
                                  borderRadius: 10,
                                  background: isEnabled && email ? '#f0fdf4' : '#fffbeb',
                                  border: `1px solid ${isEnabled && email ? '#bbf7d0' : '#fef08a'}`,
                                  marginBottom: 20,
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                  {isEnabled && email ? (
                                    <CheckCircleFilled style={{ color: '#16a34a', fontSize: 20 }} />
                                  ) : (
                                    <CloseCircleFilled style={{ color: '#d97706', fontSize: 20 }} />
                                  )}
                                  <div>
                                    <div style={{ fontWeight: 600, color: isEnabled && email ? '#166534' : '#92400e' }}>
                                      {isEnabled && email ? 'Connected to Google Drive' : 'Authentication Required / Pending'}
                                    </div>
                                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                                      {email ? `Account: ${email}` : 'No Google Drive account linked yet.'}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          }}
                        </Form.Item>

                        <div style={{ marginBottom: 16 }}>
                          <Text strong style={{ fontSize: 13 }}>Google Account Email</Text>
                          <Input
                            placeholder="e.g. tdclab@gmail.com"
                            value={googleEmailInput}
                            onChange={(e) => setGoogleEmailInput(e.target.value)}
                            style={{ marginTop: 6 }}
                          />
                        </div>

                        <Space style={{ width: '100%', marginBottom: 20 }}>
                          <Button
                            type="primary"
                            icon={<GoogleOutlined />}
                            onClick={() => handleGoogleDriveAuth('connect')}
                            loading={authGoogleLoading}
                            style={{ background: '#0284c7' }}
                          >
                            Authenticate Account
                          </Button>
                          <Button
                            danger
                            onClick={() => handleGoogleDriveAuth('disconnect')}
                            loading={authGoogleLoading}
                          >
                            Disconnect
                          </Button>
                        </Space>

                        <Divider style={{ margin: '14px 0' }} />

                        <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
                          <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: 4 }}>
                            How Cloud Sync Works on Target PCs:
                          </div>
                          <div>
                            <strong>1. Windows Google Drive App:</strong> Install official Google Drive for Desktop on the lab PC. It mounts as drive <Text code>G:\My Drive\</Text>.
                          </div>
                          <div style={{ marginTop: 4 }}>
                            <strong>2. Automated Mirroring:</strong> BetterLab automatically copies every daily snapshot into the designated Google Drive folder upon completion before PC shutdown.
                          </div>
                          <div style={{ marginTop: 4 }}>
                            <strong>3. Safe Offline Buffer:</strong> If internet is temporarily offline, backups remain safely indexed on local disk and sync immediately when connectivity resumes.
                          </div>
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
                            Sensitive financial figures (test rates, discounts, collection totals) are visible <strong>strictly to Administrators</strong>. Non-admin staff operate in privacy mode with masked financial fields (<Text code>₹ •••</Text>).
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
            ]}
          />
        </Form>
      )}
    </div>
  );
};
