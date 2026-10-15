import React, { useState } from 'react';
import { Card, Switch, Typography, Space, Divider, Tag, Input, Button, message, Row, Col, Alert } from 'antd';
import {
  SettingOutlined,
  CalendarOutlined,
  MedicineBoxOutlined,
  UserOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';

const { Title, Text, Paragraph } = Typography;

interface SettingsViewProps {
  isAdmin: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ isAdmin }) => {
  // 1. Past Bill Date Setting
  const [allowPastBillDate, setAllowPastBillDate] = useState<boolean>(() => {
    return localStorage.getItem('betterlab_allow_past_date') === 'true';
  });

  // 2. Syringe Charge Setting
  const [enableSyringeCharge, setEnableSyringeCharge] = useState<boolean>(() => {
    const val = localStorage.getItem('betterlab_enable_syringe');
    return val === null ? true : val === 'true';
  });

  // 3. Gender Options List
  const [genderOptions, setGenderOptions] = useState<string[]>(() => {
    const saved = localStorage.getItem('betterlab_gender_options');
    return saved ? JSON.parse(saved) : ['Female', 'Male', 'Prefer not to disclose'];
  });
  const [newGenderOptionInput, setNewGenderOptionInput] = useState('');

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

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', paddingBottom: 40 }}>
      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <Title level={3} style={{ margin: 0, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 10 }}>
          <SettingOutlined style={{ color: '#0284c7' }} />
          <span>System & Laboratory Configurations</span>
        </Title>
        <Text type="secondary" style={{ fontSize: 13 }}>
          Manage diagnostic billing rules, patient demographic parameters, security policies, and system defaults. (Admin Only)
        </Text>
      </div>

      <Row gutter={[16, 16]}>
        {/* Lab Bill Configurations Card */}
        <Col xs={24} lg={14}>
          <Card
            title={
              <Space>
                <MedicineBoxOutlined style={{ color: '#0284c7' }} />
                <span>Lab Billing & Reception Rules</span>
              </Space>
            }
            bordered={false}
            style={{ boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', marginBottom: 16 }}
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

            <Divider style={{ margin: '12px 0' }} />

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

            <Divider style={{ margin: '12px 0' }} />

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

        {/* Security & System Info Column */}
        <Col xs={24} lg={10}>
          <Card
            title={
              <Space>
                <SafetyCertificateOutlined style={{ color: '#059669' }} />
                <span>Security & Architecture Rules</span>
              </Space>
            }
            bordered={false}
            style={{ boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', marginBottom: 16 }}
          >
            <div style={{ marginBottom: 16 }}>
              <Text strong style={{ color: '#0f172a' }}>Financial Privacy Rule (RBAC)</Text>
              <Paragraph style={{ fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 0 }}>
                Sensitive financial amounts (test rates, discounts, daily revenue, collection totals) are visible <strong>strictly to Administrators</strong>. Non-admin staff operate in privacy mode with masked financial fields (<Text code>₹ •••</Text>).
              </Paragraph>
            </div>

            <Divider style={{ margin: '12px 0' }} />

            <div style={{ marginBottom: 16 }}>
              <Text strong style={{ color: '#0f172a' }}>Annual Sequential Bill Numbering</Text>
              <Paragraph style={{ fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 0 }}>
                Bills follow standard <Text code>yyyydddd</Text> format (e.g. <Text code>20260001</Text>). The sequence automatically resets to <Text code>0001</Text> on January 1st of each calendar year.
              </Paragraph>
            </div>

            <Divider style={{ margin: '12px 0' }} />

            <div>
              <Text strong style={{ color: '#0f172a' }}>Result-Lock Integrity</Text>
              <Paragraph style={{ fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 0 }}>
                Bills with entered or finalized diagnostic results are locked from routine modification. To modify a locked bill, existing test results must first be deleted or cancelled.
              </Paragraph>
            </div>
          </Card>

          <Card
            title={
              <Space>
                <InfoCircleOutlined style={{ color: '#0284c7' }} />
                <span>Facility Information</span>
              </Space>
            }
            bordered={false}
            style={{ boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
          >
            <div style={{ fontSize: 12, color: '#334155', lineHeight: 1.8 }}>
              <div><strong>Laboratory:</strong> TDC Medical Laboratory</div>
              <div><strong>Facility / Branch:</strong> TDC Paravur</div>
              <div><strong>System Version:</strong> BetterLab 1.0 (Clinical Diagnostics)</div>
              <div><strong>Database:</strong> PostgreSQL 16 (Local Port 5432)</div>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
};
