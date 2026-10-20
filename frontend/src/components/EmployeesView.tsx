import React, { useState, useEffect } from 'react';
import {
  Card,
  Row,
  Col,
  Input,
  Button,
  Table,
  Typography,
  Space,
  Tag,
  Modal,
  Form,
  AutoComplete,
  DatePicker,
  Switch,
  message,
  Popconfirm,
  Badge,
} from 'antd';
import dayjs from 'dayjs';
import {
  TeamOutlined,
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  UserOutlined,
  PhoneOutlined,
  CalendarOutlined,
} from '@ant-design/icons';
import type { Employee } from '../api/client';
import {
  getEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
} from '../api/client';

const { Title, Text } = Typography;

interface EmployeesViewProps {
  isAdmin?: boolean;
}

export const EmployeesView: React.FC<EmployeesViewProps> = ({ isAdmin = true }) => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  const loadEmployees = async () => {
    try {
      setLoading(true);
      const res = await getEmployees({ search: search || undefined, active_only: false });
      setEmployees(res);
    } catch (err: any) {
      message.error('Failed to load employee directory: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, [search]);

  const handleOpenAdd = () => {
    setEditingEmployee(null);
    form.resetFields();
    form.setFieldsValue({
      designation: 'Lab Technician',
      is_active: true,
      dob: null,
      date_of_joining: dayjs(),
    });
    setModalVisible(true);
  };

  const handleOpenEdit = (emp: Employee) => {
    setEditingEmployee(emp);
    form.setFieldsValue({
      name: emp.name,
      designation: emp.designation,
      phone: emp.phone,
      dob: emp.dob && dayjs(emp.dob).isValid() ? dayjs(emp.dob) : null,
      date_of_joining: emp.date_of_joining && dayjs(emp.date_of_joining).isValid() ? dayjs(emp.date_of_joining) : null,
      is_active: emp.is_active,
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      const payload = {
        name: values.name.trim(),
        designation: values.designation.trim(),
        phone: values.phone ? values.phone.trim() : '',
        dob: values.dob ? (dayjs.isDayjs(values.dob) ? values.dob.format('YYYY-MM-DD') : String(values.dob)) : '',
        date_of_joining: values.date_of_joining ? (dayjs.isDayjs(values.date_of_joining) ? values.date_of_joining.format('YYYY-MM-DD') : String(values.date_of_joining)) : '',
        is_active: values.is_active,
      };
      if (editingEmployee) {
        await updateEmployee(editingEmployee.id, payload);
        message.success(`Employee '${values.name}' updated successfully!`);
      } else {
        await createEmployee(payload);
        message.success(`Employee '${values.name}' created successfully!`);
      }
      setModalVisible(false);
      loadEmployees();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to save employee profile');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteEmployee(id);
      message.success('Employee deleted successfully.');
      loadEmployees();
    } catch (err: any) {
      message.error(err.response?.data?.detail || 'Failed to delete employee');
    }
  };

  const columns = [
    {
      title: 'Staff Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: Employee) => (
        <Space>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: '#e0f2fe',
              color: '#0284c7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            {name.charAt(0).toUpperCase()}
          </div>
          <div>
            <Text strong style={{ fontSize: 14, color: '#0f172a' }}>
              {name}
            </Text>
            {!record.is_active && (
              <Tag color="default" style={{ marginLeft: 8, fontSize: 11 }}>
                Inactive
              </Tag>
            )}
          </div>
        </Space>
      ),
    },
    {
      title: 'Designation / Role',
      dataIndex: 'designation',
      key: 'designation',
      render: (desig: string) => {
        let color = 'blue';
        if (desig.toLowerCase().includes('technician')) color = 'geekblue';
        if (desig.toLowerCase().includes('pathologist')) color = 'purple';
        if (desig.toLowerCase().includes('biochemist')) color = 'cyan';
        return <Tag color={color} style={{ fontSize: 12, fontWeight: 600 }}>{desig}</Tag>;
      },
    },
    {
      title: 'Phone Number',
      dataIndex: 'phone',
      key: 'phone',
      render: (phone: string) => (
        <Text style={{ fontFamily: 'monospace', color: '#334155' }}>
          {phone ? (
            <Space>
              <PhoneOutlined style={{ color: '#0284c7' }} />
              <span>{phone}</span>
            </Space>
          ) : (
            '-'
          )}
        </Text>
      ),
    },
    {
      title: 'Date of Birth (DOB)',
      dataIndex: 'dob',
      key: 'dob',
      render: (dob: string) => (
        <Text style={{ color: '#475569', fontSize: 13 }}>
          {dob ? (
            <Space>
              <CalendarOutlined style={{ color: '#94a3b8' }} />
              <span>{dob}</span>
            </Space>
          ) : (
            '-'
          )}
        </Text>
      ),
    },
    {
      title: 'Date of Joining (DOJ)',
      dataIndex: 'date_of_joining',
      key: 'date_of_joining',
      render: (doj: string) => (
        <Text style={{ color: '#475569', fontSize: 13 }}>
          {doj ? (
            <Space>
              <CalendarOutlined style={{ color: '#0284c7' }} />
              <span>{doj}</span>
            </Space>
          ) : (
            '-'
          )}
        </Text>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      width: 120,
      render: (active: boolean) =>
        active ? (
          <Tag color="success">Active</Tag>
        ) : (
          <Tag color="default">Inactive</Tag>
        ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 140,
      render: (_: any, record: Employee) => (
        <Space size="small">
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleOpenEdit(record)}
          />
          {isAdmin && (
            <Popconfirm
              title="Delete Employee"
              description={`Are you sure you want to delete '${record.name}'?`}
              onConfirm={() => handleDelete(record.id)}
              okText="Yes"
              cancelText="No"
            >
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="betterlab-fluid-container">
      {/* Top Banner */}
      <Card
        bordered={false}
        style={{
          marginBottom: 16,
          boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
          background: '#ffffff',
        }}
      >
        <Row gutter={[16, 16]} align="middle" justify="space-between">
          <Col xs={24} md={12}>
            <Space align="center" size="middle">
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontSize: 22,
                }}
              >
                <TeamOutlined />
              </div>
              <div>
                <Title level={4} style={{ margin: 0, color: '#0f172a' }}>
                  Laboratory Staff & Technician Directory
                </Title>
                <Text type="secondary" style={{ fontSize: 13 }}>
                  Manage technician profiles, designations, and authorized report personnel
                </Text>
              </div>
            </Space>
          </Col>

          <Col xs={24} md={12} style={{ textAlign: 'right' }}>
            <Space wrap>
              <Input
                placeholder="Search staff by name, phone, designation..."
                prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                allowClear
                style={{ width: 280 }}
              />
              <Button icon={<ReloadOutlined />} onClick={loadEmployees} />
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleOpenAdd}
                style={{ background: '#0284c7', fontWeight: 600 }}
              >
                + Add Staff Member
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Employees Table */}
      <Card
        bordered={false}
        title={
          <Space>
            <UserOutlined style={{ color: '#0284c7' }} />
            <span>Staff Roster</span>
            <Badge count={employees.length} style={{ backgroundColor: '#0284c7' }} />
          </Space>
        }
      >
        <Table
          rowKey="id"
          dataSource={employees}
          columns={columns}
          loading={loading}
          pagination={{ pageSize: 10 }}
          size="middle"
          className="betterlab-table-bordered"
          scroll={{ x: 'max-content' }}
        />
      </Card>

      {/* Add / Edit Employee Modal */}
      <Modal
        title={
          <Space>
            <UserOutlined style={{ color: '#0284c7' }} />
            <span>{editingEmployee ? 'Edit Staff Profile' : 'Add New Staff Member'}</span>
          </Space>
        }
        open={modalVisible}
        onOk={handleSave}
        onCancel={() => setModalVisible(false)}
        confirmLoading={submitting}
        okText={editingEmployee ? 'Update Profile' : 'Create Profile'}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="name"
            label="Full Legal Name"
            rules={[{ required: true, message: 'Please enter employee name' }]}
          >
            <Input placeholder="e.g. Sunitha K." />
          </Form.Item>

          <Form.Item
            name="designation"
            label="Designation / Role"
            rules={[{ required: true, message: 'Please select or enter designation' }]}
            tooltip="Select from suggested roles or type any custom designation"
          >
            <AutoComplete
              placeholder="Select or enter custom designation (e.g. Lab Technician, Phlebotomist)"
              options={[
                { value: 'Lab Technician' },
                { value: 'Senior Lab Technician' },
                { value: 'Biochemist' },
                { value: 'Microbiologist' },
                { value: 'Pathologist' },
                { value: 'Phlebotomist' },
                { value: 'Quality Control Officer' },
                { value: 'Receptionist / Clerk' },
              ]}
              filterOption={(inputValue, option) =>
                (option?.value?.toUpperCase() || '').indexOf(inputValue.toUpperCase()) !== -1
              }
            />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="phone" label="Phone Number">
                <Input placeholder="e.g. 9447209405" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="dob" label="Date of Birth (DOB)">
                <DatePicker
                  format="YYYY-MM-DD"
                  placeholder="Select Date of Birth"
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="date_of_joining" label="Date of Joining (DOJ)">
                <DatePicker
                  format="YYYY-MM-DD"
                  placeholder="Select Date of Joining"
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="is_active" label="Status" valuePropName="checked">
                <Switch checkedChildren="Active" unCheckedChildren="Inactive" style={{ marginTop: 4 }} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
};
