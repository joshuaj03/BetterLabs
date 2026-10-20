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
  Checkbox,
  Tag,
  Popconfirm,
  message,
  Typography,
  Row,
  Col,
  Tooltip,
  Divider,
  Popover,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  FileDoneOutlined,
  EyeInvisibleOutlined,
  CalculatorOutlined,
} from '@ant-design/icons';
import type {
  LabTest,
  LabTestParameter,
  Department,
} from '../api/client';
import {
  getLabTests,
  createLabTest,
  updateLabTest,
  deleteLabTest,
  getParameters,
  getDepartments,
} from '../api/client';

const { Text } = Typography;

interface LabTestsViewProps {
  isAdmin: boolean;
}

export const LabTestsView: React.FC<LabTestsViewProps> = ({ isAdmin }) => {
  const [tests, setTests] = useState<LabTest[]>([]);
  const [allParameters, setAllParameters] = useState<LabTestParameter[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState<number | undefined>(undefined);
  const [selectedClass, setSelectedClass] = useState<string | undefined>(undefined);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<LabTest | null>(null);
  const [selectedParams, setSelectedParams] = useState<LabTestParameter[]>([]);
  const [paramToAdd, setParamToAdd] = useState<number | undefined>(undefined);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  // Fetch tests, parameters & departments
  const loadData = async () => {
    setLoading(true);
    try {
      const [testList, paramList, deptList] = await Promise.all([
        getLabTests({ search: searchQuery, department_id: selectedDept, test_class: selectedClass }),
        getParameters(),
        getDepartments(),
      ]);
      setTests(testList);
      setAllParameters(paramList);
      setDepartments(deptList);
    } catch {
      message.error('Failed to load lab tests from backend');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [searchQuery, selectedDept, selectedClass]);

  // When selected parameters change in modal, recompute total amount if not manually changed
  useEffect(() => {
    const sum = selectedParams.reduce((acc, p) => acc + (p.rate || 0), 0);
    form.setFieldsValue({ total_amount: sum });
  }, [selectedParams, form]);

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingTest(null);
    setSelectedParams([]);
    setParamToAdd(undefined);
    form.resetFields();
    if (departments.length > 0) {
      form.setFieldsValue({
        department_id: departments[0].id,
        test_class: 'Routine test',
        hide_test_name_in_result: false,
        total_amount: 0.0,
      });
    }
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (record: LabTest) => {
    setEditingTest(record);
    setSelectedParams(record.parameters || []);
    setParamToAdd(undefined);
    form.setFieldsValue({
      test_code: record.test_code,
      test_name: record.test_name,
      department_id: record.department_id,
      test_class: record.test_class,
      hide_test_name_in_result: record.hide_test_name_in_result,
      total_amount: record.total_amount,
    });
    setIsModalOpen(true);
  };

  // Add parameter to test modal table
  const handleAddParam = () => {
    if (!paramToAdd) return;
    const found = allParameters.find((p) => p.id === paramToAdd);
    if (!found) return;
    if (selectedParams.some((p) => p.id === found.id)) {
      message.warning('This parameter is already included in this test');
      return;
    }
    setSelectedParams([...selectedParams, found]);
    setParamToAdd(undefined);
  };

  // Remove parameter from test modal table
  const handleRemoveParam = (paramId: number) => {
    setSelectedParams(selectedParams.filter((p) => p.id !== paramId));
  };

  // Save (Create or Update)
  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      const payload = {
        test_code: values.test_code.trim().toUpperCase(),
        test_name: values.test_name.trim(),
        department_id: values.department_id,
        test_class: values.test_class,
        hide_test_name_in_result: !!values.hide_test_name_in_result,
        total_amount: Number(values.total_amount || 0),
        parameter_ids: selectedParams.map((p) => p.id),
      };

      if (editingTest) {
        await updateLabTest(editingTest.id, payload);
        message.success(`Lab Test '${payload.test_name}' updated successfully`);
      } else {
        await createLabTest(payload);
        message.success(`Lab Test '${payload.test_name}' created successfully`);
      }
      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      if (err?.response?.data?.detail) {
        message.error(err.response.data.detail);
      } else if (err?.errorFields) {
        // Validation failure
      } else {
        message.error('Error saving lab test');
      }
    } finally {
      setSaving(false);
    }
  };

  // Delete
  const handleDelete = async (id: number, name: string) => {
    try {
      await deleteLabTest(id);
      message.success(`Test '${name}' deleted`);
      loadData();
    } catch {
      message.error('Failed to delete lab test');
    }
  };

  const columns = [
    {
      title: 'Test Code',
      dataIndex: 'test_code',
      key: 'test_code',
      width: 120,
      render: (code: string) => (
        <Tag color="geekblue" style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 13, padding: '2px 8px' }}>
          {code}
        </Tag>
      ),
    },
    {
      title: 'Test Name / Panel',
      dataIndex: 'test_name',
      key: 'test_name',
      render: (name: string, record: LabTest) => (
        <Space direction="vertical" size={2}>
          <Text strong style={{ fontSize: 14 }}>{name}</Text>
          {record.hide_test_name_in_result && (
            <Tooltip title="Test name will be hidden on result printout (only parameters/code shown)">
              <Tag color="orange" icon={<EyeInvisibleOutlined />} style={{ fontSize: 11 }}>
                Hide Name in Result
              </Tag>
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: 'Department',
      dataIndex: 'department_name',
      key: 'department_name',
      width: 170,
      render: (dept: string) => (
        <Tag color="cyan" style={{ borderRadius: 6, fontWeight: 500, padding: '2px 8px' }}>
          {dept || 'General'}
        </Tag>
      ),
    },
    {
      title: 'Test Class',
      dataIndex: 'test_class',
      key: 'test_class',
      width: 140,
      render: (cls: string) => (
        <Tag color={cls === 'Special test' ? 'purple' : 'blue'} style={{ borderRadius: 12, padding: '1px 10px' }}>
          {cls}
        </Tag>
      ),
    },
    {
      title: 'Parameters',
      key: 'parameters',
      width: 160,
      render: (_: any, record: LabTest) => {
        const count = record.parameters?.length || 0;
        if (count === 0) {
          return <Text type="secondary">No parameters</Text>;
        }
        const content = (
          <div style={{ maxWidth: 300, maxHeight: 200, overflowY: 'auto' }}>
            {record.parameters.map((p, idx) => (
              <div key={p.id} style={{ padding: '4px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
                <Text strong>{idx + 1}. {p.parameter}</Text>
                {isAdmin && <span style={{ float: 'right', color: '#059669' }}>₹{p.rate}</span>}
                <div style={{ color: '#64748b' }}>{p.ref_range ? `Ref: ${p.ref_range}` : 'No ref range'}</div>
              </div>
            ))}
          </div>
        );
        return (
          <Popover content={content} title="Linked Test Parameters" trigger="hover">
            <Tag color={count > 1 ? 'geekblue' : 'default'} style={{ cursor: 'pointer' }}>
              {count === 1 ? '1 Parameter' : `${count} Parameters (Panel)`}
            </Tag>
          </Popover>
        );
      },
    },
    {
      title: 'Total Rate (₹)',
      dataIndex: 'total_amount',
      key: 'total_amount',
      width: 130,
      render: (amt: number) => {
        if (!isAdmin) {
          return (
            <Tooltip title="Rate hidden in Staff View">
              <Tag color="default">₹ •••</Tag>
            </Tooltip>
          );
        }
        return (
          <Text strong style={{ color: '#059669', fontSize: 14 }}>
            ₹{amt.toFixed(2)}
          </Text>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 110,
      render: (_: any, record: LabTest) => (
        <Space size="small">
          <Tooltip title="Edit Lab Test">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined style={{ color: '#0284c7' }} />}
              onClick={() => handleOpenEdit(record)}
            />
          </Tooltip>
          <Tooltip title="Delete Lab Test">
            <Popconfirm
              title="Delete Lab Test"
              description={`Delete '${record.test_name}' (${record.test_code})?`}
              onConfirm={() => handleDelete(record.id, record.test_name)}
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
          <Col xs={24} md={14}>
            <Space size="middle" wrap>
              <Input
                placeholder="Search Code (e.g. SUG) or Name (e.g. Sugar)..."
                prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                allowClear
                style={{ width: 300 }}
              />
              <Select
                placeholder="All Departments"
                allowClear
                style={{ width: 180 }}
                value={selectedDept}
                onChange={(val) => setSelectedDept(val)}
                options={departments.map((d) => ({ label: d.name, value: d.id }))}
              />
              <Select
                placeholder="All Test Classes"
                allowClear
                style={{ width: 160 }}
                value={selectedClass}
                onChange={(val) => setSelectedClass(val)}
                options={[
                  { label: 'Routine test', value: 'Routine test' },
                  { label: 'Special test', value: 'Special test' },
                ]}
              />
              <Button icon={<ReloadOutlined />} onClick={loadData} />
            </Space>
          </Col>

          <Col xs={24} md={10} style={{ textAlign: 'right' }}>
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
              Add Lab Test
            </Button>
          </Col>
        </Row>
      </Card>

      {/* Main Table */}
      <Card
        bordered={false}
        title={
          <Space>
            <FileDoneOutlined style={{ color: '#0284c7' }} />
            <span>Master Lab Tests & Panels ({tests.length})</span>
          </Space>
        }
        style={{ boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}
      >
        <Table
          rowKey="id"
          dataSource={tests}
          columns={columns}
          loading={loading}
          pagination={{ pageSize: 12, showSizeChanger: true }}
          size="middle"
          className="betterlab-table-bordered"
          scroll={{ x: 'max-content' }}
        />
      </Card>

      {/* Add / Edit Test Modal matching exact user requirements */}
      <Modal
        title={
          <Space>
            <FileDoneOutlined style={{ color: '#0284c7' }} />
            <span>{editingTest ? 'Edit Lab Test / Profile' : 'New Lab Test / Profile'}</span>
          </Space>
        }
        open={isModalOpen}
        onOk={handleSave}
        onCancel={() => setIsModalOpen(false)}
        okText="Save Lab Test"
        cancelText="Close"
        confirmLoading={saving}
        width={750}
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            {/* Test Code */}
            <Col span={8}>
              <Form.Item
                name="test_code"
                label="Test Code (Short form for rapid billing)"
                rules={[{ required: true, message: 'Please enter test code (e.g. NA, SUG, CBC)' }]}
              >
                <Input
                  placeholder="e.g. SUG, NA, CBC"
                  size="large"
                  style={{ textTransform: 'uppercase', fontWeight: 600, fontFamily: 'monospace' }}
                />
              </Form.Item>
            </Col>

            {/* Test Name */}
            <Col span={16}>
              <Form.Item
                name="test_name"
                label="Test Name (Individual or Group of tests)"
                rules={[{ required: true, message: 'Please enter full test name' }]}
              >
                <Input placeholder="e.g. Blood Sugar (FBS + PPBS), Sodium, Lipid Profile" size="large" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            {/* Department */}
            <Col span={12}>
              <Form.Item
                name="department_id"
                label="Department"
                rules={[{ required: true, message: 'Please select department' }]}
              >
                <Select
                  placeholder="Select department..."
                  size="large"
                  options={departments.map((d) => ({ label: d.name, value: d.id }))}
                />
              </Form.Item>
            </Col>

            {/* Test Class */}
            <Col span={12}>
              <Form.Item
                name="test_class"
                label="Test Class"
                rules={[{ required: true, message: 'Please select class' }]}
              >
                <Select
                  size="large"
                  options={[
                    { label: 'Routine test (In-house)', value: 'Routine test' },
                    { label: 'Special test (Outsourced)', value: 'Special test' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          {/* Hide Test Name in Result Checkbox */}
          <Form.Item
            name="hide_test_name_in_result"
            valuePropName="checked"
            style={{ marginBottom: 16 }}
          >
            <Checkbox>
              <Text strong>Hide TestName in Result</Text>{' '}
              <Text type="secondary">(If checked, only the test code/parameters will be printed in the result report)</Text>
            </Checkbox>
          </Form.Item>

          <Divider titlePlacement="left" style={{ margin: '12px 0' }}>
            <Space>
              <CalculatorOutlined style={{ color: '#0284c7' }} />
              <span style={{ fontSize: 14, fontWeight: 600 }}>Included Test Parameters</span>
            </Space>
          </Divider>

          {/* Parameter Picker */}
          <div style={{ marginBottom: 12, display: 'flex', gap: 12 }}>
            <Select
              showSearch
              placeholder="Select parameter to add (e.g. FBS, PPBS)..."
              style={{ flex: 1 }}
              value={paramToAdd}
              onChange={(val) => setParamToAdd(val)}
              filterOption={(input, option) =>
                (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
              }
              options={allParameters.map((p) => ({
                label: `${p.parameter} (${p.department_name || 'General'} - ₹${p.rate})`,
                value: p.id,
              }))}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAddParam}
              disabled={!paramToAdd}
              style={{ background: '#0284c7' }}
            >
              Add Parameter Row
            </Button>
          </div>

          {/* Parameters Table in Modal */}
          <Table
            dataSource={selectedParams}
            rowKey="id"
            pagination={false}
            size="small"
            scroll={{ x: 'max-content' }}
            style={{ marginBottom: 16, border: '1px solid #f1f5f9', borderRadius: 8 }}
            locale={{ emptyText: 'No parameters added yet. Select a parameter above to build a test panel.' }}
            columns={[
              {
                title: '#',
                key: 'idx',
                width: 40,
                render: (_: any, __: any, index: number) => index + 1,
              },
              {
                title: 'Parameter',
                dataIndex: 'parameter',
                key: 'parameter',
                render: (val: string) => <Text strong>{val}</Text>,
              },
              {
                title: 'Unit',
                dataIndex: 'unit',
                key: 'unit',
                width: 90,
                render: (u: string) => u || '-',
              },
              {
                title: 'Ref Range',
                dataIndex: 'ref_range',
                key: 'ref_range',
                render: (r: string) => (
                  <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{r || '-'}</span>
                ),
              },
              {
                title: 'Rate',
                dataIndex: 'rate',
                key: 'rate',
                width: 100,
                render: (val: number) => `₹${val.toFixed(2)}`,
              },
              {
                title: '',
                key: 'action',
                width: 50,
                render: (_: any, record: LabTestParameter) => (
                  <Button
                    type="text"
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                    onClick={() => handleRemoveParam(record.id)}
                  />
                ),
              },
            ]}
          />

          {/* Total Amount Box (Auto-calculated with override option) */}
          <Row justify="end" align="middle" style={{ marginTop: 8 }}>
            <Col>
              <Space size="middle" align="center">
                <Text strong style={{ fontSize: 14 }}>
                  Total Amount (₹ Auto-Calculated):
                </Text>
                <Form.Item
                  name="total_amount"
                  style={{ margin: 0 }}
                  rules={[{ required: true, message: 'Please enter total amount' }]}
                >
                  <InputNumber
                    min={0}
                    precision={2}
                    prefix="₹"
                    size="large"
                    style={{ width: 160, fontWeight: 700, fontSize: 16, color: '#059669' }}
                  />
                </Form.Item>
              </Space>
              <div style={{ textAlign: 'right', marginTop: 4 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Sum of parameters: ₹
                  {selectedParams.reduce((acc, p) => acc + (p.rate || 0), 0).toFixed(2)} (override if offering panel discount)
                </Text>
              </div>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
};
