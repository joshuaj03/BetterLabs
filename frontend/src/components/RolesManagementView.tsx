import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Tag,
  Space,
  Modal,
  Form,
  Input,
  Switch,
  Typography,
  message,
  Popconfirm,
  Avatar,
  Row,
  Col,
  Tooltip,
} from 'antd';
import {
  TeamOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  LockOutlined,
  UnlockOutlined,
  SafetyCertificateOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  KeyOutlined,
} from '@ant-design/icons';
import {
  getRoles,
  createRole,
  updateRole,
  deleteRole,
  type RoleProfile,
} from '../api/client';

const { Title, Text, Paragraph } = Typography;

const COLOR_PALETTE = [
  '#0284c7', // Sky Blue (Admin)
  '#64748b', // Slate (Staff)
  '#059669', // Emerald (Tech)
  '#7c3aed', // Violet (Pathologist)
  '#d97706', // Amber
  '#e11d48', // Rose
  '#0891b2', // Cyan
  '#4f46e5', // Indigo
];

interface RolesManagementViewProps {
  isAdmin: boolean;
  onRolesUpdated?: () => void;
}

export const RolesManagementView: React.FC<RolesManagementViewProps> = ({
  isAdmin,
  onRolesUpdated,
}) => {
  const [roles, setRoles] = useState<RoleProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleProfile | null>(null);
  const [selectedColor, setSelectedColor] = useState('#0284c7');
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [form] = Form.useForm();

  const fetchRoles = async () => {
    try {
      setLoading(true);
      const data = await getRoles();
      setRoles(data);
    } catch (err: any) {
      console.error('Failed to load roles:', err);
      message.error('Failed to fetch role profiles.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  const handleOpenCreate = () => {
    setEditingRole(null);
    form.resetFields();
    setSelectedColor('#0284c7');
    setRequiresPassword(false);
    form.setFieldsValue({
      avatar_color: '#0284c7',
      requires_password: false,
      can_view_financials: false,
      can_modify_settings: false,
      can_manage_backups: false,
      can_delete_bills: false,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (role: RoleProfile) => {
    setEditingRole(role);
    form.resetFields();
    setSelectedColor(role.avatar_color || '#0284c7');
    setRequiresPassword(role.requires_password);
    form.setFieldsValue({
      name: role.name,
      code: role.code,
      description: role.description,
      avatar_initials: role.avatar_initials,
      avatar_color: role.avatar_color,
      requires_password: role.requires_password,
      can_view_financials: role.can_view_financials,
      can_modify_settings: role.can_modify_settings,
      can_manage_backups: role.can_manage_backups,
      can_delete_bills: role.can_delete_bills,
      password: '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      values.avatar_color = selectedColor;

      if (editingRole) {
        await updateRole(editingRole.id, values);
        message.success(`Role '${values.name}' updated successfully.`);
      } else {
        await createRole(values);
        message.success(`New role '${values.name}' created successfully.`);
      }
      setModalOpen(false);
      fetchRoles();
      if (onRolesUpdated) onRolesUpdated();
    } catch (err: any) {
      if (err?.response?.data?.detail) {
        message.error(err.response.data.detail);
      } else if (err?.message) {
        message.error(err.message);
      }
    }
  };

  const handleDelete = async (role: RoleProfile) => {
    try {
      await deleteRole(role.id);
      message.success(`Role '${role.name}' deleted.`);
      fetchRoles();
      if (onRolesUpdated) onRolesUpdated();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Failed to delete role.');
    }
  };

  const columns = [
    {
      title: 'Profile / Role',
      key: 'profile',
      render: (_: any, record: RoleProfile) => (
        <Space size="middle">
          <Avatar
            style={{
              backgroundColor: record.avatar_color || '#0284c7',
              fontWeight: 700,
              fontSize: 14,
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            }}
            size={40}
          >
            {record.avatar_initials || record.name.slice(0, 2).toUpperCase()}
          </Avatar>
          <div>
            <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 14 }}>
              {record.name}
            </div>
            <Space size="small" style={{ marginTop: 2 }}>
              <Tag color="geekblue" style={{ fontSize: 11, fontWeight: 600 }}>
                {record.code}
              </Tag>
              {record.is_system && (
                <Tag color="cyan" style={{ fontSize: 10 }}>
                  System Core
                </Tag>
              )}
            </Space>
          </div>
        </Space>
      ),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      render: (desc: string) => (
        <Text type="secondary" style={{ fontSize: 13 }}>
          {desc || '—'}
        </Text>
      ),
    },
    {
      title: 'Authentication',
      key: 'auth',
      render: (_: any, record: RoleProfile) => (
        record.requires_password ? (
          <Tag icon={<LockOutlined />} color="warning" style={{ borderRadius: 12, padding: '2px 10px' }}>
            Password Required
          </Tag>
        ) : (
          <Tag icon={<UnlockOutlined />} color="success" style={{ borderRadius: 12, padding: '2px 10px' }}>
            Open Access (Frictionless)
          </Tag>
        )
      ),
    },
    {
      title: 'Role Permissions',
      key: 'permissions',
      render: (_: any, record: RoleProfile) => (
        <Space direction="vertical" size={2}>
          <Space size="small">
            {record.can_view_financials ? (
              <Tag color="blue" icon={<CheckCircleOutlined />}>Financials (Unmasked)</Tag>
            ) : (
              <Tag color="default" icon={<CloseCircleOutlined />}>Financials (Masked)</Tag>
            )}
            {record.can_modify_settings ? (
              <Tag color="purple" icon={<CheckCircleOutlined />}>Settings</Tag>
            ) : null}
          </Space>
          <Space size="small">
            {record.can_manage_backups ? (
              <Tag color="cyan" icon={<CheckCircleOutlined />}>Backups</Tag>
            ) : null}
            {record.can_delete_bills ? (
              <Tag color="volcano" icon={<CheckCircleOutlined />}>Delete Bills</Tag>
            ) : null}
          </Space>
        </Space>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 140,
      render: (_: any, record: RoleProfile) => (
        <Space size="small">
          <Tooltip title={!isAdmin ? 'Admin permission required to edit roles' : 'Edit profile & permissions'}>
            <Button
              type="text"
              icon={<EditOutlined style={{ color: '#0284c7' }} />}
              disabled={!isAdmin}
              onClick={() => handleOpenEdit(record)}
            />
          </Tooltip>
          {record.is_system || record.code === 'ADMIN' || record.code === 'STAFF' ? (
            <Tooltip title="System core roles cannot be deleted">
              <Button type="text" icon={<DeleteOutlined style={{ color: '#94a3b8' }} />} disabled />
            </Tooltip>
          ) : (
            <Popconfirm
              title="Delete Role"
              description={`Are you sure you want to delete '${record.name}'?`}
              onConfirm={() => handleDelete(record)}
              okText="Delete"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
              disabled={!isAdmin}
            >
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                disabled={!isAdmin}
              />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Space>
            <TeamOutlined style={{ color: '#0284c7', fontSize: 20 }} />
            <div>
              <span style={{ fontWeight: 700, fontSize: 16 }}>Multi-Profile Roles & Authentication</span>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 400 }}>
                Configure staff profiles, access privileges, and password authentication for top-right profile switching.
              </div>
            </div>
          </Space>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleOpenCreate}
            disabled={!isAdmin}
            style={{ background: '#0284c7' }}
          >
            Create New Profile
          </Button>
        </div>
      }
      bordered={false}
      style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
    >
      <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 16 }}>
        Like Google / Gmail, clinic staff and doctors can switch active profiles seamlessly from the circular avatar in the top right corner.
        Profiles marked <strong>Password Required</strong> prompt for authentication before switching, protecting financial rates and administrative features.
      </Paragraph>

      <Table
        dataSource={roles}
        columns={columns}
        rowKey="id"
        loading={loading}
        pagination={false}
        className="betterlab-table-bordered"
        size="middle"
      />

      {/* Role Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={
          <Space>
            <SafetyCertificateOutlined style={{ color: '#0284c7' }} />
            <span>{editingRole ? `Edit Profile: ${editingRole.name}` : 'Create New Profile'}</span>
          </Space>
        }
        onCancel={() => setModalOpen(false)}
        onOk={handleSave}
        okText={editingRole ? 'Update Profile' : 'Create Profile'}
        okButtonProps={{ style: { background: '#0284c7' } }}
        width={580}
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col span={16}>
              <Form.Item
                name="name"
                label={<Text strong>Profile Name</Text>}
                rules={[{ required: true, message: 'Please enter role name' }]}
              >
                <Input placeholder="e.g. Laboratory Technician, Front Desk" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="code"
                label={<Text strong>Role Code</Text>}
                rules={[{ required: true, message: 'Please enter code' }]}
              >
                <Input
                  placeholder="e.g. TECH_JR"
                  disabled={editingRole?.is_system}
                  style={{ textTransform: 'uppercase' }}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="description" label={<Text strong>Role Description / Responsibilities</Text>}>
            <Input.TextArea rows={2} placeholder="Summarize role scope and clinical responsibilities" />
          </Form.Item>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="avatar_initials"
                label={<Text strong>Avatar Initials</Text>}
                rules={[{ max: 3, message: 'Max 3 chars' }]}
              >
                <Input placeholder="e.g. LT" maxLength={3} style={{ textTransform: 'uppercase' }} />
              </Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item label={<Text strong>Avatar Accent Color</Text>}>
                <Space wrap size="small">
                  {COLOR_PALETTE.map((color) => (
                    <div
                      key={color}
                      onClick={() => setSelectedColor(color)}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        backgroundColor: color,
                        cursor: 'pointer',
                        border: selectedColor === color ? '3px solid #0f172a' : '2px solid transparent',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                      }}
                    />
                  ))}
                </Space>
              </Form.Item>
            </Col>
          </Row>

          <Card size="small" style={{ background: '#f8fafc', marginBottom: 16, border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <Text strong>Require Password Authentication</Text>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  If enabled, switching to this profile prompts for a passcode.
                </div>
              </div>
              <Form.Item name="requires_password" valuePropName="checked" noStyle>
                <Switch
                  checked={requiresPassword}
                  onChange={(val) => setRequiresPassword(val)}
                  disabled={editingRole?.code === 'ADMIN'}
                />
              </Form.Item>
            </div>

            {requiresPassword && (
              <div style={{ marginTop: 12 }}>
                <Form.Item
                  name="password"
                  label={<Text strong>{editingRole ? 'Set / Change Passcode' : 'Profile Passcode'}</Text>}
                  rules={editingRole ? [] : [{ required: true, message: 'Please set a passcode' }]}
                  extra={editingRole ? 'Leave blank to retain existing password.' : undefined}
                >
                  <Input.Password
                    prefix={<KeyOutlined style={{ color: '#94a3b8' }} />}
                    placeholder="Enter authentication passcode"
                  />
                </Form.Item>
              </div>
            )}
          </Card>

          <Title level={5} style={{ fontSize: 14, marginBottom: 12 }}>
            Access Permissions & Capabilities
          </Title>

          <Row gutter={[16, 12]}>
            <Col span={12}>
              <Form.Item name="can_view_financials" valuePropName="checked" noStyle>
                <Switch disabled={editingRole?.code === 'ADMIN'} />
              </Form.Item>
              <span style={{ marginLeft: 8, fontSize: 13, fontWeight: 500 }}>View Financials & Rates</span>
            </Col>
            <Col span={12}>
              <Form.Item name="can_modify_settings" valuePropName="checked" noStyle>
                <Switch disabled={editingRole?.code === 'ADMIN'} />
              </Form.Item>
              <span style={{ marginLeft: 8, fontSize: 13, fontWeight: 500 }}>Modify Lab Settings</span>
            </Col>
            <Col span={12}>
              <Form.Item name="can_manage_backups" valuePropName="checked" noStyle>
                <Switch disabled={editingRole?.code === 'ADMIN'} />
              </Form.Item>
              <span style={{ marginLeft: 8, fontSize: 13, fontWeight: 500 }}>Manage DB Backups</span>
            </Col>
            <Col span={12}>
              <Form.Item name="can_delete_bills" valuePropName="checked" noStyle>
                <Switch disabled={editingRole?.code === 'ADMIN'} />
              </Form.Item>
              <span style={{ marginLeft: 8, fontSize: 13, fontWeight: 500 }}>Delete Bills & Records</span>
            </Col>
          </Row>
        </Form>
      </Modal>
    </Card>
  );
};
