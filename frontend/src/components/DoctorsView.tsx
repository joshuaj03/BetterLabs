import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Input,
  Space,
  Modal,
  Form,
  Tag,
  Popconfirm,
  message,
  Typography,
  Row,
  Col,
  Tooltip,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  UserOutlined,
  MedicineBoxOutlined,
  BankOutlined,
} from '@ant-design/icons';
import type { Doctor } from '../api/client';
import {
  getDoctors,
  createDoctor,
  updateDoctor,
  deleteDoctor,
} from '../api/client';

const { Text } = Typography;

export const DoctorsView: React.FC = () => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  // Fetch doctors list
  const loadDoctors = async () => {
    setLoading(true);
    try {
      const data = await getDoctors({ search: searchQuery, active_only: false });
      setDoctors(data);
    } catch {
      message.error('Failed to load doctors directory from server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctors();
  }, [searchQuery]);

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingDoctor(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (record: Doctor) => {
    setEditingDoctor(record);
    form.setFieldsValue({
      name: record.name,
      department: record.department,
      hospital: record.hospital,
    });
    setIsModalOpen(true);
  };

  // Save (Create or Update)
  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      const payload = {
        name: values.name.trim(),
        department: (values.department || '').trim(),
        hospital: (values.hospital || '').trim(),
        is_active: true,
      };

      if (editingDoctor) {
        await updateDoctor(editingDoctor.id, payload);
        message.success(`Doctor '${payload.name}' updated successfully.`);
      } else {
        await createDoctor(payload);
        message.success(`Doctor '${payload.name}' registered successfully.`);
      }

      setIsModalOpen(false);
      loadDoctors();
    } catch (err: any) {
      if (err?.response?.data?.detail) {
        message.error(err.response.data.detail);
      } else if (err?.errorFields) {
        // Form validation error
      } else {
        message.error('An error occurred while saving doctor details.');
      }
    } finally {
      setSaving(false);
    }
  };

  // Delete
  const handleDelete = async (doctor: Doctor) => {
    if (doctor.name.toUpperCase() === 'SELF') {
      message.warning("The default 'SELF' doctor cannot be deleted.");
      return;
    }
    try {
      await deleteDoctor(doctor.id);
      message.success(`Doctor '${doctor.name}' deleted successfully.`);
      loadDoctors();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Failed to delete doctor.');
    }
  };

  const columns = [
    {
      title: '#',
      key: 'idx',
      width: 50,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: 'Doctor Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => {
        const isSelf = name.toUpperCase() === 'SELF';
        return (
          <Space>
            <UserOutlined style={{ color: isSelf ? '#10b981' : '#0284c7' }} />
            <Text strong style={{ fontSize: 14 }}>{name}</Text>
            {isSelf && (
              <Tag color="green" style={{ borderRadius: 10, fontSize: 11, padding: '1px 8px' }}>
                Default Walk-in
              </Tag>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Department / Specialization',
      dataIndex: 'department',
      key: 'department',
      width: 220,
      render: (dept: string) =>
        dept ? (
          <Tag color="cyan" style={{ borderRadius: 6, fontWeight: 500, padding: '2px 8px' }}>
            <MedicineBoxOutlined style={{ marginRight: 4 }} />
            {dept}
          </Tag>
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      title: 'Hospital / Clinic',
      dataIndex: 'hospital',
      key: 'hospital',
      render: (hospital: string) =>
        hospital ? (
          <Space>
            <BankOutlined style={{ color: '#64748b' }} />
            <span>{hospital}</span>
          </Space>
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 110,
      render: (_: any, record: Doctor) => {
        const isSelf = record.name.toUpperCase() === 'SELF';
        return (
          <Space size="small">
            <Tooltip title="Edit Doctor">
              <Button
                type="text"
                size="small"
                icon={<EditOutlined style={{ color: '#0284c7' }} />}
                onClick={() => handleOpenEdit(record)}
              />
            </Tooltip>
            {!isSelf && (
              <Tooltip title="Delete Doctor">
                <Popconfirm
                  title="Delete Doctor"
                  description={`Are you sure you want to delete '${record.name}'?`}
                  onConfirm={() => handleDelete(record)}
                  okText="Yes, Delete"
                  cancelText="Cancel"
                  okButtonProps={{ danger: true }}
                >
                  <Button type="text" danger size="small" icon={<DeleteOutlined />} />
                </Popconfirm>
              </Tooltip>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div className="betterlab-fluid-container">
      {/* Top Controls Bar */}
      <Card
        bordered={false}
        style={{ marginBottom: 16, boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
      >
        <Row gutter={[16, 16]} align="middle" justify="space-between">
          <Col xs={24} md={12}>
            <Space size="middle" wrap>
              <Input
                placeholder="Search Doctor Name, Hospital, or Department..."
                prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                allowClear
                style={{ width: 340 }}
              />
              <Button icon={<ReloadOutlined />} onClick={loadDoctors} title="Refresh" />
            </Space>
          </Col>

          <Col xs={24} md={12} style={{ textAlign: 'right' }}>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              size="large"
              onClick={handleOpenAdd}
              style={{
                background: '#0284c7',
                fontWeight: 600,
                boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.3)',
              }}
            >
              Add Doctor
            </Button>
          </Col>
        </Row>
      </Card>

      {/* Main Table Card */}
      <Card
        bordered={false}
        title={
          <Space>
            <UserOutlined style={{ color: '#0284c7' }} />
            <span>Doctors Directory ({doctors.length})</span>
          </Space>
        }
        style={{ boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
      >
        <Table
          rowKey="id"
          dataSource={doctors}
          columns={columns}
          loading={loading}
          pagination={{ pageSize: 12, showSizeChanger: true }}
          size="middle"
          className="betterlab-table-bordered"
          scroll={{ x: 'max-content' }}
        />
      </Card>

      {/* Add / Edit Doctor Modal (Strictly matching user specified fields: Doctor Name, Department, Hospital, Save, Close) */}
      <Modal
        title={
          <Space>
            <UserOutlined style={{ color: '#0284c7' }} />
            <span>{editingDoctor ? 'Edit Doctor' : 'Register New Doctor'}</span>
          </Space>
        }
        open={isModalOpen}
        onOk={handleSave}
        onCancel={() => setIsModalOpen(false)}
        okText="Save"
        cancelText="Close"
        confirmLoading={saving}
        width={520}
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          {/* Doctor Name (Required / Non-nullable) */}
          <Form.Item
            name="name"
            label="Doctor Name"
            rules={[
              { required: true, message: 'Please enter doctor name' },
              { whitespace: true, message: 'Doctor name cannot be empty' },
            ]}
          >
            <Input
              placeholder="e.g. DR. RADHAKRISHNAN, DR. KRISHNA KUMAR"
              size="large"
              prefix={<UserOutlined style={{ color: '#94a3b8' }} />}
            />
          </Form.Item>

          {/* Department */}
          <Form.Item
            name="department"
            label="Department"
            extra="Clinical department or medical specialization"
          >
            <Input
              placeholder="e.g. General Medicine, Cardiology, Pediatrics"
              size="large"
              prefix={<MedicineBoxOutlined style={{ color: '#94a3b8' }} />}
            />
          </Form.Item>

          {/* Hospital */}
          <Form.Item
            name="hospital"
            label="Hospital"
            extra="Affiliated clinic, hospital, or healthcare institution"
          >
            <Input
              placeholder="e.g. Government Taluk Hospital, Paravur Medical Center"
              size="large"
              prefix={<BankOutlined style={{ color: '#94a3b8' }} />}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
