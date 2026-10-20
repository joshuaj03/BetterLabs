import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Input,
  Select,
  DatePicker,
  Space,
  Tag,
  Row,
  Col,
  Statistic,
  Typography,
  Tabs,
  Badge,
  Tooltip,
  Modal,
  Form,
  message,
  Popconfirm,
  InputNumber,
  Divider,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  BellOutlined,
  PlusOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  SearchOutlined,
  UserOutlined,
  SyncOutlined,
  SafetyCertificateOutlined,
  ToolOutlined,
  ExperimentOutlined,
  CalendarOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  getReminders,
  createReminder,
  updateReminder,
  updateReminderStatus,
  deleteReminder,
  getEmployees,
  type LabReminder,
  type Employee,
} from '../api/client';

const { Title, Text, Paragraph } = Typography;

interface RemindersViewProps {
  isAdmin?: boolean;
}

export const RemindersView: React.FC<RemindersViewProps> = ({ isAdmin = true }) => {
  const [reminders, setReminders] = useState<LabReminder[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPriority, setSelectedPriority] = useState<string>('All');
  const [employees, setEmployees] = useState<Employee[]>([]);

  // Create / Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<LabReminder | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  // Load Reminders & Staff Directory
  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getReminders({
        search: searchQuery.trim() || undefined,
        priority: selectedPriority !== 'All' ? selectedPriority : undefined,
      });
      setReminders(data);
    } catch {
      message.error('Failed to load reminders from server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    getEmployees().then(setEmployees).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPriority]);

  // Handle Search on Enter
  const handleSearch = () => {
    loadData();
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingReminder(null);
    form.resetFields();
    form.setFieldsValue({
      category: 'QC / EQAS',
      priority: 'Medium',
      recurrence: 'None',
      due_date: dayjs(),
      notify_days_before: 3,
    });
    setModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (record: LabReminder) => {
    setEditingReminder(record);
    form.setFieldsValue({
      title: record.title,
      category: record.category,
      description: record.description,
      due_date: dayjs(record.due_date),
      priority: record.priority,
      recurrence: record.recurrence,
      assigned_to: record.assigned_to,
      notify_days_before: record.notify_days_before,
      notes: record.notes,
    });
    setModalOpen(true);
  };

  // Save (Create or Update)
  const handleSave = async (values: any) => {
    setSaving(true);
    try {
      const payload = {
        title: values.title.trim(),
        category: values.category,
        description: values.description?.trim(),
        due_date: values.due_date.format('YYYY-MM-DD'),
        priority: values.priority,
        recurrence: values.recurrence,
        assigned_to: values.assigned_to?.trim(),
        notify_days_before: Number(values.notify_days_before || 3),
        notes: values.notes?.trim(),
      };

      if (editingReminder) {
        await updateReminder(editingReminder.id, payload);
        message.success(`Reminder #${editingReminder.id} updated!`);
      } else {
        await createReminder(payload);
        message.success('New laboratory reminder created successfully!');
      }

      setModalOpen(false);
      loadData();
    } catch {
      message.error('Failed to save reminder.');
    } finally {
      setSaving(false);
    }
  };

  // Quick Complete Status Action
  const handleQuickComplete = async (record: LabReminder) => {
    try {
      await updateReminderStatus(record.id, 'Completed', 'Staff User');
      message.success(
        record.recurrence && record.recurrence !== 'None'
          ? `Task marked completed! Next recurring cycle (${record.recurrence}) auto-scheduled.`
          : 'Task marked completed!'
      );
      loadData();
    } catch {
      message.error('Failed to update task status.');
    }
  };

  // Delete Action
  const handleDelete = async (id: number) => {
    try {
      await deleteReminder(id);
      message.success('Reminder removed.');
      loadData();
    } catch {
      message.error('Failed to delete reminder.');
    }
  };

  // Filtered List based on Active Tab
  const filteredReminders = reminders.filter((r) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'alerts') return r.is_alert_active;
    if (activeTab === 'qc') return r.category === 'QC / EQAS';
    if (activeTab === 'maintenance') return r.category === 'Equipment Maintenance' || r.category === 'Calibration';
    if (activeTab === 'statutory') return r.category === 'Statutory / License';
    if (activeTab === 'completed') return r.status === 'Completed';
    return true;
  });

  // Calculate Metrics
  const overdueCount = reminders.filter((r) => r.is_overdue).length;
  const dueTodayCount = reminders.filter((r) => r.is_due_today).length;
  const upcomingCount = reminders.filter((r) => r.is_alert_active && !r.is_overdue && !r.is_due_today).length;
  const completedCount = reminders.filter((r) => r.status === 'Completed').length;

  // Category Icon & Color Mapping
  const getCategoryTag = (category: string) => {
    switch (category) {
      case 'QC / EQAS':
        return <Tag icon={<SafetyCertificateOutlined />} color="purple">QC / EQAS</Tag>;
      case 'Equipment Maintenance':
        return <Tag icon={<ToolOutlined />} color="blue">Maintenance</Tag>;
      case 'Calibration':
        return <Tag icon={<ExperimentOutlined />} color="cyan">Calibration</Tag>;
      case 'Statutory / License':
        return <Tag icon={<SafetyCertificateOutlined />} color="volcano">Statutory & Licensing</Tag>;
      case 'Reagents & Stock':
        return <Tag icon={<CheckCircleOutlined />} color="green">Reagents & Stock</Tag>;
      default:
        return <Tag color="default">{category || 'General Task'}</Tag>;
    }
  };

  // Priority Color
  const getPriorityTag = (priority: string) => {
    switch (priority) {
      case 'Urgent':
        return <Tag color="error" style={{ fontWeight: 700 }}>URGENT</Tag>;
      case 'High':
        return <Tag color="warning" style={{ fontWeight: 600 }}>HIGH</Tag>;
      case 'Medium':
        return <Tag color="blue">MEDIUM</Tag>;
      default:
        return <Tag color="default">LOW</Tag>;
    }
  };

  const columns: ColumnsType<LabReminder> = [
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      width: 170,
      render: (cat: string) => getCategoryTag(cat),
    },
    {
      title: 'Title & Clinical Instructions',
      dataIndex: 'title',
      key: 'title',
      render: (title: string, rec) => (
        <div>
          <Space>
            {getPriorityTag(rec.priority)}
            <Text strong style={{ fontSize: 14 }}>{title}</Text>
          </Space>
          {rec.description && (
            <Paragraph
              type="secondary"
              ellipsis={{ rows: 2, expandable: true }}
              style={{ margin: '4px 0 0 0', fontSize: 12 }}
            >
              {rec.description}
            </Paragraph>
          )}
          {rec.notes && (
            <div style={{ fontSize: 11, color: '#64748b', fontStyle: 'italic', marginTop: 2 }}>
              Note: {rec.notes}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Due Date & Countdown',
      dataIndex: 'due_date',
      key: 'due_date',
      width: 200,
      render: (dueDate: string, rec) => {
        const formatted = dayjs(dueDate).format('DD-MMM-YYYY');
        if (rec.status === 'Completed') {
          return (
            <div>
              <Text delete type="secondary">{formatted}</Text>
              <div><Tag color="success">Completed</Tag></div>
            </div>
          );
        }

        if (rec.is_overdue) {
          return (
            <div>
              <Text strong style={{ color: '#dc2626' }}>{formatted}</Text>
              <div>
                <Tag color="error" icon={<ExclamationCircleOutlined />}>
                  Overdue ({Math.abs(rec.days_until_due)} days ago)
                </Tag>
              </div>
            </div>
          );
        }

        if (rec.is_due_today) {
          return (
            <div>
              <Text strong style={{ color: '#d97706' }}>{formatted}</Text>
              <div>
                <Tag color="gold" icon={<ClockCircleOutlined />}>
                  Due Today!
                </Tag>
              </div>
            </div>
          );
        }

        return (
          <div>
            <Text>{formatted}</Text>
            <div>
              <Tag color="blue" icon={<ClockCircleOutlined />}>
                Due in {rec.days_until_due} days
              </Tag>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Recurrence',
      dataIndex: 'recurrence',
      key: 'recurrence',
      width: 120,
      align: 'center',
      render: (rec: string) =>
        rec && rec !== 'None' ? (
          <Tag icon={<SyncOutlined />} color="geekblue">{rec}</Tag>
        ) : (
          <Text type="secondary">One-time</Text>
        ),
    },
    {
      title: 'Assigned To',
      dataIndex: 'assigned_to',
      key: 'assigned_to',
      width: 150,
      render: (name: string) => (
        <Space size={4}>
          <UserOutlined style={{ color: '#64748b' }} />
          <span>{name || 'Staff / Lab In-Charge'}</span>
        </Space>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      align: 'center',
      render: (status: string) => {
        if (status === 'Completed') return <Badge status="success" text="Completed" />;
        if (status === 'In Progress') return <Badge status="processing" text="In Progress" />;
        return <Badge status="warning" text="Pending" />;
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 160,
      align: 'center',
      render: (_, rec) => (
        <Space size="small">
          {rec.status !== 'Completed' && (
            <Tooltip title="Mark as Completed (Auto-spawns next recurring cycle if applicable)">
              <Button
                size="small"
                type="primary"
                icon={<CheckCircleOutlined />}
                style={{ background: '#059669' }}
                onClick={() => handleQuickComplete(rec)}
              >
                Done
              </Button>
            </Tooltip>
          )}

          <Tooltip title="Edit task details">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleOpenEdit(rec)}
            />
          </Tooltip>

          {isAdmin && (
            <Popconfirm
              title="Delete Task"
              description="Are you sure you want to delete this reminder?"
              onConfirm={() => handleDelete(rec.id)}
              okText="Yes, Delete"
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
    <div className="betterlab-fluid-container" style={{ paddingBottom: 40 }}>
      {/* Page Title & Action Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <Title level={3} style={{ margin: 0, color: '#0f172a' }}>
            <BellOutlined style={{ marginRight: 8, color: '#0284c7' }} />
            Quality Control, Events & Operational Reminders
          </Title>
          <Text type="secondary">
            Manage CMC Vellore EQAS schedules, semi-auto analyzer maintenance, equipment calibration, and statutory compliance.
          </Text>
        </div>

        <Space size="middle">
          <Button icon={<ReloadOutlined />} onClick={loadData} loading={loading}>
            Refresh
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleOpenCreate}
            style={{ background: '#0284c7', fontWeight: 600 }}
          >
            Create Event / Reminder
          </Button>
        </Space>
      </div>

      {/* Top Alert & KPI Cards */}
      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={6}>
          <Card size="small" bordered={false} style={{ background: '#fef2f2', border: '1px solid #fecaca' }}>
            <Statistic
              title={<Text strong type="danger">Overdue Deadlines</Text>}
              value={overdueCount}
              valueStyle={{ color: '#dc2626', fontWeight: 700 }}
              prefix={<ExclamationCircleOutlined />}
              suffix={overdueCount > 0 ? <Tag color="error">Action Required</Tag> : null}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" bordered={false} style={{ background: '#fffbeb', border: '1px solid #fde68a' }}>
            <Statistic
              title={<Text strong style={{ color: '#b45309' }}>Due Today</Text>}
              value={dueTodayCount}
              valueStyle={{ color: '#d97706', fontWeight: 700 }}
              prefix={<ClockCircleOutlined />}
              suffix={dueTodayCount > 0 ? <Tag color="gold">Due Now</Tag> : null}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" bordered={false} style={{ background: '#f0f9ff', border: '1px solid #bae6fd' }}>
            <Statistic
              title={<Text strong style={{ color: '#0369a1' }}>Upcoming (Next Alert Window)</Text>}
              value={upcomingCount}
              valueStyle={{ color: '#0284c7', fontWeight: 700 }}
              prefix={<CalendarOutlined />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" bordered={false} style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
            <Statistic
              title={<Text strong style={{ color: '#15803d' }}>Completed Tasks</Text>}
              value={completedCount}
              valueStyle={{ color: '#059669', fontWeight: 700 }}
              prefix={<CheckCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* Filter Toolbar */}
      <Card
        size="small"
        bordered={false}
        style={{
          marginBottom: 16,
          background: '#ffffff',
          boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)',
        }}
      >
        <Row gutter={[16, 12]} align="middle">
          <Col xs={24} md={12}>
            <Input
              placeholder="Search by task title, description, or assigned staff..."
              prefix={<SearchOutlined style={{ color: '#0284c7' }} />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
            />
          </Col>
          <Col xs={12} md={6}>
            <Select
              style={{ width: '100%' }}
              value={selectedPriority}
              onChange={(val) => setSelectedPriority(val)}
              options={[
                { label: 'All Priorities', value: 'All' },
                { label: 'Urgent', value: 'Urgent' },
                { label: 'High', value: 'High' },
                { label: 'Medium', value: 'Medium' },
                { label: 'Low', value: 'Low' },
              ]}
            />
          </Col>
          <Col xs={12} md={6} style={{ textAlign: 'right' }}>
            <Button type="primary" ghost icon={<SearchOutlined />} onClick={handleSearch}>
              Filter
            </Button>
          </Col>
        </Row>
      </Card>

      {/* Main Filter Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k)}
        type="card"
        style={{ marginBottom: 16 }}
        items={[
          { key: 'all', label: `All Tasks (${reminders.length})` },
          {
            key: 'alerts',
            label: (
              <Space>
                <span>Active Alerts</span>
                <Badge count={overdueCount + dueTodayCount + upcomingCount} style={{ backgroundColor: '#dc2626' }} />
              </Space>
            ),
          },
          { key: 'qc', label: 'QC & EQAS (CMC Vellore)' },
          { key: 'maintenance', label: 'Equipment & Calibration' },
          { key: 'statutory', label: 'Statutory & Licensing' },
          { key: 'completed', label: `Completed (${completedCount})` },
        ]}
      />

      {/* Reminders Table */}
      <Table
        className="betterlab-table-bordered"
        dataSource={filteredReminders}
        columns={columns}
        rowKey="id"
        loading={loading}
        size="small"
        scroll={{ x: 'max-content' }}
        pagination={{ pageSize: 20, showSizeChanger: true }}
      />

      {/* CREATE / EDIT EVENT & TASK MODAL */}
      <Modal
        title={
          <Space>
            <BellOutlined style={{ color: '#0284c7' }} />
            <span>{editingReminder ? `Edit Task #${editingReminder.id}` : 'Create Laboratory Task / Reminder'}</span>
          </Space>
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={650}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item
            name="title"
            label="Event / Task Title"
            rules={[{ required: true, message: 'Please enter task title' }]}
          >
            <Input placeholder="e.g. CMC Vellore EQAS Sample Run, Pipette Calibration Check" />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="category"
                label="Category"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { label: 'QC / EQAS (External Quality Assurance)', value: 'QC / EQAS' },
                    { label: 'Equipment Maintenance (Semi-Auto/Cell Counter)', value: 'Equipment Maintenance' },
                    { label: 'Calibration (Pipettes/Filters)', value: 'Calibration' },
                    { label: 'Statutory / License (Pollution Board/PCB/Act)', value: 'Statutory / License' },
                    { label: 'Reagents & Stock Audit', value: 'Reagents & Stock' },
                    { label: 'General Task', value: 'General Task' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="due_date"
                label="Target Due Date"
                rules={[{ required: true, message: 'Please select target due date' }]}
              >
                <DatePicker style={{ width: '100%' }} format="DD-MMM-YYYY" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="priority" label="Priority" rules={[{ required: true }]}>
                <Select
                  options={[
                    { label: 'Urgent', value: 'Urgent' },
                    { label: 'High', value: 'High' },
                    { label: 'Medium', value: 'Medium' },
                    { label: 'Low', value: 'Low' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="recurrence" label="Recurrence Schedule">
                <Select
                  options={[
                    { label: 'None (One-time)', value: 'None' },
                    { label: 'Weekly', value: 'Weekly' },
                    { label: 'Monthly', value: 'Monthly' },
                    { label: 'Quarterly', value: 'Quarterly' },
                    { label: 'Yearly', value: 'Yearly' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="notify_days_before" label="Alert Window (Days)">
                <InputNumber min={0} max={30} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="assigned_to" label="Assigned Staff Member">
                <Select
                  showSearch
                  allowClear
                  placeholder="Select staff or type name"
                  options={employees.map((emp) => ({ label: `${emp.name} (${emp.designation})`, value: emp.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="notes" label="Reference / Notes">
                <Input placeholder="Portal URL, kit lot number, or technician phone" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="description" label="Clinical Instructions & Procedure">
            <Input.TextArea rows={3} placeholder="Describe the steps, acceptable tolerance limits, or protocol..." />
          </Form.Item>

          <Divider style={{ margin: '16px 0' }} />

          <div style={{ textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={saving} style={{ background: '#0284c7' }}>
                {editingReminder ? 'Update Task' : 'Create Task'}
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default RemindersView;
