import React, { useState } from 'react';
import { Modal, Form, Input, Typography, Space, Button, message } from 'antd';
import { LockOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { verifyAdminPasscode } from '../api/client';

const { Text, Paragraph } = Typography;

interface AdminPasscodeModalProps {
  open: boolean;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AdminPasscodeModal: React.FC<AdminPasscodeModalProps> = ({
  open,
  onSuccess,
  onCancel,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      await verifyAdminPasscode(values.passcode);
      message.success('Administrator access verified and unlocked');
      form.resetFields();
      onSuccess();
    } catch (err: any) {
      if (err?.response?.data?.detail) {
        message.error(err.response.data.detail);
      } else if (err?.message) {
        message.error('Incorrect passcode or verification failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      title={
        <Space>
          <SafetyCertificateOutlined style={{ color: '#0284c7', fontSize: 20 }} />
          <span>Administrator Authentication</span>
        </Space>
      }
      onCancel={() => {
        form.resetFields();
        onCancel();
      }}
      footer={[
        <Button key="cancel" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>,
        <Button
          key="submit"
          type="primary"
          icon={<LockOutlined />}
          loading={loading}
          onClick={handleSubmit}
          style={{ background: '#0284c7' }}
        >
          Unlock Admin
        </Button>,
      ]}
      destroyOnClose
      width={420}
    >
      <div style={{ marginTop: 12 }}>
        <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 16 }}>
          Entering Administrator Mode unlocks unmasked financial revenue, itemized bill rates, system configuration, database backup/restore, and management tools.
        </Paragraph>

        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            name="passcode"
            label={<Text strong>Administrator Passcode</Text>}
            rules={[{ required: true, message: 'Please enter administrator passcode' }]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
              placeholder="Enter lab administrator passcode"
              autoFocus
              onPressEnter={handleSubmit}
              size="large"
            />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
};
