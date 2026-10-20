import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Input,
  Select,
  Space,
  Modal,
  Form,
  InputNumber,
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
  ExperimentOutlined,
} from '@ant-design/icons';
import type {
  LabTestParameter,
  Department,
} from '../api/client';
import {
  getParameters,
  createParameter,
  updateParameter,
  deleteParameter,
  getDepartments,
} from '../api/client';

const { Text } = Typography;
const { TextArea } = Input;

interface ParametersViewProps {
  isAdmin: boolean;
}

export const ParametersView: React.FC<ParametersViewProps> = ({ isAdmin }) => {
  const [parameters, setParameters] = useState<LabTestParameter[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState<number | undefined>(undefined);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingParam, setEditingParam] = useState<LabTestParameter | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  // Fetch departments & parameters
  const loadData = async () => {
    setLoading(true);
    try {
      const [deptList, paramList] = await Promise.all([
        getDepartments(),
        getParameters({ search: searchQuery, department_id: selectedDept }),
      ]);
      setDepartments(deptList);
      setParameters(paramList);
    } catch {
      message.error('Failed to load test parameters from backend');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [searchQuery, selectedDept]);

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingParam(null);
    form.resetFields();
    if (departments.length > 0) {
      form.setFieldsValue({ department_id: departments[0].id, rate: 0.0 });
    }
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (record: LabTestParameter) => {
    setEditingParam(record);
    form.setFieldsValue({
      parameter: record.parameter,
      rate: record.rate,
      unit: record.unit,
      department_id: record.department_id,
      ref_range: record.ref_range,
    });
    setIsModalOpen(true);
  };

  // Save (Create or Update)
  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (editingParam) {
        await updateParameter(editingParam.id, values);
        message.success(`Parameter '${values.parameter}' updated successfully`);
      } else {
        await createParameter(values);
        message.success(`Parameter '${values.parameter}' added successfully`);
      }
      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      if (err?.response?.data?.detail) {
        message.error(err.response.data.detail);
      } else if (err?.errorFields) {
        // Validation failure
      } else {
        message.error('Error saving parameter');
      }
    } finally {
      setSaving(false);
    }
  };

  // Delete
  const handleDelete = async (id: number, name: string) => {
    try {
      await deleteParameter(id);
      message.success(`Parameter '${name}' deleted`);
      loadData();
    } catch {
      message.error('Failed to delete parameter');
    }
  };

  const columns = [
    {
      title: 'Parameter Name',
      dataIndex: 'parameter',
      key: 'parameter',
      render: (text: string) => (
        <Space orientation="horizontal" size="small">
          <ExperimentOutlined style={{ color: '#0284c7' }} />
          <Text strong style={{ fontSize: 14 }}>{text}</Text>
        </Space>
      ),
    },
    {
      title: 'Department',
      dataIndex: 'department_name',
      key: 'department_name',
      width: 180,
      render: (dept: string) => (
        <Tag color="cyan" style={{ borderRadius: 6, fontWeight: 500, padding: '2px 8px' }}>
          {dept || 'General'}
        </Tag>
      ),
    },
    {
      title: 'Unit',
      dataIndex: 'unit',
      key: 'unit',
      width: 120,
      render: (unit: string) => unit ? <Tag color="blue">{unit}</Tag> : <Text type="secondary">-</Text>,
    },
    {
      title: 'Ref. Range (Normal Values)',
      dataIndex: 'ref_range',
      key: 'ref_range',
      render: (range: string) => (
        <div style={{ fontFamily: 'monospace', fontSize: 13, color: '#334155', whiteSpace: 'pre-wrap' }}>
          {range || <Text type="secondary">Not specified</Text>}
        </div>
      ),
    },
    {
      title: 'Rate (₹)',
      dataIndex: 'rate',
      key: 'rate',
      width: 120,
      render: (rate: number) => {
        if (!isAdmin) {
          return (
            <Tooltip title="Rate hidden in Staff View">
              <Tag color="default">₹ •••</Tag>
            </Tooltip>
          );
        }
        return (
          <Text strong style={{ color: '#059669', fontSize: 14 }}>
            ₹{rate.toFixed(2)}
          </Text>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 110,
      render: (_: any, record: LabTestParameter) => (
        <Space size="small">
          <Tooltip title="Edit Parameter">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined style={{ color: '#0284c7' }} />}
              onClick={() => handleOpenEdit(record)}
            />
          </Tooltip>
          <Tooltip title="Delete Parameter">
            <Popconfirm
              title="Delete Parameter"
              description={`Are you sure you want to delete '${record.parameter}'?`}
              onConfirm={() => handleDelete(record.id, record.parameter)}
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
                placeholder="Search parameter name (e.g. FBS, Sodium)..."
                prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                allowClear
                style={{ width: 280 }}
              />
              <Select
                placeholder="All Departments"
                allowClear
                style={{ width: 200 }}
                value={selectedDept}
                onChange={(val) => setSelectedDept(val)}
                options={departments.map((d) => ({ label: d.name, value: d.id }))}
              />
              <Button icon={<ReloadOutlined />} onClick={loadData} />
            </Space>
          </Col>

          <Col xs={24} md={12} style={{ textAlign: 'right' }}>
            <Space>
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
                Add Test Parameter
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Main Parameters Table */}
      <Card
        bordered={false}
        title={
          <Space>
            <ExperimentOutlined style={{ color: '#0284c7' }} />
            <span>Master Test Parameters ({parameters.length})</span>
          </Space>
        }
        style={{ boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
      >
        <Table
          rowKey="id"
          dataSource={parameters}
          columns={columns}
          loading={loading}
          pagination={{ pageSize: 12, showSizeChanger: true }}
          size="middle"
          className="betterlab-table-bordered"
          scroll={{ x: 'max-content' }}
        />
      </Card>

      {/* Add / Edit Parameter Modal (Matching exact fields from user prompt & IMG-20261014-WA0028.jpg) */}
      <Modal
        title={
          <Space>
            <ExperimentOutlined style={{ color: '#0284c7' }} />
            <span>{editingParam ? 'Edit Lab Test Parameter' : 'New Lab Test Parameter'}</span>
          </Space>
        }
        open={isModalOpen}
        onOk={handleSave}
        onCancel={() => setIsModalOpen(false)}
        okText="Save Parameter"
        cancelText="Close"
        confirmLoading={saving}
        width={560}
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          {/* Parameter Name */}
          <Form.Item
            name="parameter"
            label="Parameter (Test Name)"
            rules={[{ required: true, message: 'Please enter parameter name' }]}
          >
            <Input placeholder="e.g. FBS (Fasting Blood Sugar), Sodium (Na+)" size="large" />
          </Form.Item>

          <Row gutter={16}>
            {/* Rate (Price) */}
            <Col span={12}>
              <Form.Item
                name="rate"
                label="Rate (₹ Price)"
                rules={[{ required: true, message: 'Please enter rate' }]}
              >
                <InputNumber
                  min={0}
                  step={5}
                  precision={2}
                  style={{ width: '100%' }}
                  prefix="₹"
                  size="large"
                />
              </Form.Item>
            </Col>

            {/* Unit */}
            <Col span={12}>
              <Form.Item name="unit" label="Unit (Measure)">
                <Input placeholder="e.g. mg/dl, U/L, %, /HPF" size="large" />
              </Form.Item>
            </Col>
          </Row>

          {/* Department */}
          <Form.Item
            name="department_id"
            label="Department"
            rules={[{ required: true, message: 'Please select a department' }]}
          >
            <Select
              placeholder="Select department..."
              size="large"
              options={departments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </Form.Item>

          {/* Ref Range */}
          <Form.Item
            name="ref_range"
            label="Ref Range (Normal Values)"
            extra="Text box containing normal biological reference values for this test."
          >
            <TextArea
              rows={3}
              placeholder="e.g. 70 - 110 mg/dl&#10;Adult Male: 13.5 - 17.5 g/dl"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
