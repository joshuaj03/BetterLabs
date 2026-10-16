import React, { useState, useEffect } from 'react';
import {
  Card,
  Row,
  Col,
  Button,
  Table,
  Tag,
  Typography,
  Space,
  Alert,
  Modal,
  Tooltip,
  Tabs,
  Input,
  Checkbox,
  Statistic,
  message,
} from 'antd';
import {
  CloudSyncOutlined,
  CheckCircleFilled,
  ExclamationCircleFilled,
  DownloadOutlined,
  DatabaseOutlined,
  SafetyCertificateOutlined,
  GoogleOutlined,
  FolderOpenOutlined,
  UploadOutlined,
  ReloadOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  getBackupStatus,
  createBackup,
  getBackups,
  pruneBackups,
  type BackupStatus,
  type BackupRecord,
} from '../api/client';

const { Title, Text, Paragraph } = Typography;

interface BackupViewProps {
  isAdmin?: boolean;
}

export const BackupView: React.FC<BackupViewProps> = ({ isAdmin = true }) => {
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [notes, setNotes] = useState('');
  const [isQuarterly, setIsQuarterly] = useState(false);

  // Load Status and Backup Records
  const loadData = async () => {
    setLoading(true);
    try {
      const [statusRes, listRes] = await Promise.all([
        getBackupStatus(),
        getBackups(),
      ]);
      setStatus(statusRes);
      setBackups(listRes.backups || []);
    } catch (err) {
      console.error(err);
      message.error('Failed to communicate with backup service');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handle End-of-Day Backup Trigger
  const handleInitiateBackup = async (force: boolean = false) => {
    if (!force && status?.is_up_to_date) {
      // Notify user that backup is already performed and system is safe to shut down
      Modal.confirm({
        title: 'Backup is Already Up to Date!',
        icon: <CheckCircleFilled style={{ color: '#10b981' }} />,
        content: (
          <div style={{ marginTop: 12 }}>
            <p>
              The last backup was performed on{' '}
              <strong>
                {status.last_backup_time
                  ? dayjs(status.last_backup_time).format('DD-MMM-YYYY [at] hh:mm A')
                  : 'earlier today'}
              </strong>
              .
            </p>
            <p style={{ color: '#059669', fontWeight: 600 }}>
              ✅ No new bills, results, or clinical data have been modified since. The system is completely safe to shut down!
            </p>
            <p style={{ fontSize: 13, color: '#64748b' }}>
              Would you like to force an additional snapshot anyway?
            </p>
          </div>
        ),
        okText: 'Force Backup Anyway',
        cancelText: 'Cancel (Ready to Shut Down)',
        okButtonProps: { style: { background: '#0284c7' } },
        onOk: () => executeBackupCall(true),
      });
      return;
    }

    await executeBackupCall(force);
  };

  const executeBackupCall = async (force: boolean) => {
    setActionLoading(true);
    try {
      const res = await createBackup({
        force,
        notes: notes || (isQuarterly ? 'Quarterly compliance archive' : 'Staff end-of-day backup'),
        is_quarterly: isQuarterly,
      });

      if (res.already_up_to_date && !force) {
        message.info(res.message);
      } else {
        message.success(res.message || 'Backup generated successfully!');
        setNotes('');
        setIsQuarterly(false);
      }
      await loadData();
    } catch (err: any) {
      console.error(err);
      message.error(err?.response?.data?.detail || 'Failed to generate database backup');
    } finally {
      setActionLoading(false);
    }
  };

  // Run Retention Cleaner Manually
  const handlePruneRetention = async () => {
    try {
      const res = await pruneBackups();
      message.success(
        `Retention policy applied: ${res.pruned_files_count} older daily file(s) pruned. ${res.quarterly_archives_preserved} quarterly archives preserved.`
      );
      await loadData();
    } catch (err) {
      message.error('Failed to run retention cleaner');
    }
  };

  const totalBytes = backups.reduce((acc, curr) => acc + (curr.size_bytes || 0), 0);
  const totalFormatted = (totalBytes / (1024 * 1024)).toFixed(2);

  // Backup Table Columns
  const columns = [
    {
      title: 'Backup File Name',
      dataIndex: 'filename',
      key: 'filename',
      render: (text: string, record: BackupRecord) => (
        <Space direction="vertical" size={2}>
          <Text strong style={{ color: '#0369a1' }}>
            {text}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            SHA256: {record.checksum?.substring(0, 16)}...
          </Text>
        </Space>
      ),
    },
    {
      title: 'Classification',
      dataIndex: 'type',
      key: 'type',
      render: (type: string, record: BackupRecord) => {
        if (type === 'Quarterly Archive') {
          return (
            <Tag color="purple" style={{ fontWeight: 600 }}>
              🏛️ {type} ({record.quarter})
            </Tag>
          );
        }
        return (
          <Tag color="blue" style={{ fontWeight: 500 }}>
            📅 Daily Snapshot
          </Tag>
        );
      },
    },
    {
      title: 'Date & Time',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (dateStr: string) => (
        <Space>
          <ClockCircleOutlined style={{ color: '#64748b' }} />
          <span>{dayjs(dateStr).format('DD-MMM-YYYY, hh:mm A')}</span>
        </Space>
      ),
    },
    {
      title: 'File Size',
      dataIndex: 'size_formatted',
      key: 'size_formatted',
      render: (size: string) => <Tag color="cyan">{size}</Tag>,
    },
    {
      title: 'Cloud Storage',
      dataIndex: 'google_drive_synced',
      key: 'google_drive_synced',
      render: (synced: boolean) =>
        synced ? (
          <Tag color="green" icon={<GoogleOutlined />}>
            Synced
          </Tag>
        ) : (
          <Tag color="default" icon={<GoogleOutlined />}>
            Local Only
          </Tag>
        ),
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: BackupRecord) => (
        <Space>
          <Button
            type="primary"
            ghost
            size="small"
            icon={<DownloadOutlined />}
            href={`http://localhost:8000/api/backups/download/${record.filename}`}
            target="_blank"
          >
            Download
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '0 8px 32px' }}>
      {/* Top Banner: End-of-Day Quick Action */}
      <Card
        bordered={false}
        style={{
          marginBottom: 24,
          borderRadius: 12,
          boxShadow: '0 2px 10px rgba(0,0,0,0.06)',
          borderLeft: status?.is_up_to_date ? '6px solid #10b981' : '6px solid #f59e0b',
          background: status?.is_up_to_date
            ? 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)'
            : 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
        }}
      >
        <Row align="middle" justify="space-between" gutter={[16, 16]}>
          <Col xs={24} md={16}>
            <Space align="start" size="middle">
              {status?.is_up_to_date ? (
                <CheckCircleFilled style={{ fontSize: 36, color: '#10b981', marginTop: 4 }} />
              ) : (
                <ExclamationCircleFilled style={{ fontSize: 36, color: '#f59e0b', marginTop: 4 }} />
              )}
              <div>
                <Title level={4} style={{ margin: 0, color: status?.is_up_to_date ? '#065f46' : '#92400e' }}>
                  {status?.is_up_to_date
                    ? 'Database Backup is Up to Date'
                    : 'End-of-Day Backup Recommended'}
                </Title>
                <Text style={{ fontSize: 14, color: status?.is_up_to_date ? '#047857' : '#b45309' }}>
                  {status?.message}
                </Text>
                {status?.last_backup_time && (
                  <div style={{ marginTop: 6, fontSize: 12, color: '#64748b' }}>
                    Last recorded snapshot:{' '}
                    <strong>{dayjs(status.last_backup_time).format('DD-MMM-YYYY, hh:mm A')}</strong>
                  </div>
                )}
              </div>
            </Space>
          </Col>

          <Col xs={24} md={8} style={{ textAlign: 'right' }}>
            <Space size="middle" wrap>
              <Button
                type="primary"
                size="large"
                loading={actionLoading}
                icon={<CloudSyncOutlined />}
                onClick={() => handleInitiateBackup(false)}
                style={{
                  background: status?.is_up_to_date ? '#059669' : '#0284c7',
                  height: 48,
                  paddingInline: 24,
                  fontSize: 15,
                  fontWeight: 600,
                  boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)',
                  borderRadius: 8,
                }}
              >
                {status?.is_up_to_date ? 'Verify / Perform Backup' : 'Perform End-of-Day Backup'}
              </Button>

              <Tooltip title="Verify database changes and refresh list">
                <Button icon={<ReloadOutlined />} onClick={loadData} size="large" />
              </Tooltip>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Retention Policy & Storage Metric Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ borderRadius: 8, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <Statistic
              title={<Text strong type="secondary">Total Local Backups</Text>}
              value={backups.length}
              prefix={<DatabaseOutlined style={{ color: '#0284c7' }} />}
              valueStyle={{ fontWeight: 700, color: '#0f172a' }}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ borderRadius: 8, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <Statistic
              title={<Text strong type="secondary">Local Disk Footprint</Text>}
              value={totalFormatted}
              suffix="MB"
              prefix={<FolderOpenOutlined style={{ color: '#10b981' }} />}
              valueStyle={{ fontWeight: 700, color: '#059669' }}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ borderRadius: 8, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <Statistic
              title={<Text strong type="secondary">Daily Retention Window</Text>}
              value={30}
              suffix="Days"
              prefix={<SafetyCertificateOutlined style={{ color: '#f59e0b' }} />}
              valueStyle={{ fontWeight: 700, color: '#d97706' }}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card bordered={false} style={{ borderRadius: 8, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <Statistic
              title={<Text strong type="secondary">Quarterly Archives</Text>}
              value={backups.filter((b) => b.type === 'Quarterly Archive').length}
              suffix="Preserved"
              prefix={<SafetyCertificateOutlined style={{ color: '#8b5cf6' }} />}
              valueStyle={{ fontWeight: 700, color: '#7c3aed' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Main Tabs: Local Snapshots vs. Data Migration & Cloud */}
      <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
        <Tabs
          defaultActiveKey="snapshots"
          items={[
            {
              key: 'snapshots',
              label: (
                <span>
                  <DatabaseOutlined /> Local Backups & Retention
                </span>
              ),
              children: (
                <div>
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
                      <Title level={5} style={{ margin: 0 }}>
                        PostgreSQL Database Snapshots
                      </Title>
                      <Text type="secondary" style={{ fontSize: 13 }}>
                        Rolling 30-day retention with permanent quarterly compliance archives.
                      </Text>
                    </div>

                    <Space>
                      {isAdmin && (
                        <Button
                          icon={<DeleteOutlined />}
                          onClick={handlePruneRetention}
                          title="Prune daily snapshots older than 30 days while keeping quarterly archives"
                        >
                          Run Retention Cleaner
                        </Button>
                      )}
                    </Space>
                  </div>

                  <Table
                    columns={columns}
                    dataSource={backups}
                    rowKey="filename"
                    loading={loading}
                    pagination={{ pageSize: 8 }}
                    size="middle"
                  />
                </div>
              ),
            },
            {
              key: 'legacy-migration',
              label: (
                <span>
                  <UploadOutlined /> Legacy Migration (Lab Biz V3.6 .BAC)
                </span>
              ),
              children: (
                <div style={{ maxWidth: 840, padding: '12px 0' }}>
                  <Alert
                    message="Safe Legacy Data Extraction & Column Mapping"
                    description="BetterLab imports exclusively the 12 active clinical tables (Patients, Bills, Doctors, Parameters, Results, Culture Sensitivities, Employees) while filtering out ~130 legacy hospital/inpatient bloat tables."
                    type="info"
                    showIcon
                    style={{ marginBottom: 20 }}
                  />

                  <Card type="inner" title="Direct File Ingestion">
                    <Paragraph>
                      Select the legacy <code>.BAC</code> or <code>.bak</code> file exported from{' '}
                      <strong>Lab Biz V3.6</strong> to preview patient counts, billing histories, and parameters before writing to the database:
                    </Paragraph>

                    <Space direction="vertical" size="large" style={{ width: '100%' }}>
                      <Alert
                        type="warning"
                        showIcon
                        message="Active Guardrail Active"
                        description="Direct extraction will run in dry-run verification mode first to display total patients, bills, and test records for your final sign-off before committing."
                      />

                      <Button icon={<UploadOutlined />} size="large" disabled>
                        Select Legacy .BAC / .bak File (Ready on Final Sign-off)
                      </Button>
                    </Space>
                  </Card>
                </div>
              ),
            },
            {
              key: 'google-drive',
              label: (
                <span>
                  <GoogleOutlined /> Google Drive Auto-Backup
                </span>
              ),
              children: (
                <div style={{ maxWidth: 760, padding: '12px 0' }}>
                  <Title level={5}>Google Drive Off-Site Synchronization</Title>
                  <Paragraph type="secondary">
                    Automatically transmit daily snapshots to a designated Google Drive folder for disaster recovery. Protects patient diagnostic archives against local hardware damage on the Pentium host PC.
                  </Paragraph>

                  <Card type="inner" style={{ background: '#f8fafc', marginBottom: 20 }}>
                    <Space direction="vertical" size="middle">
                      <div>
                        <Text strong>Backup Folder Target:</Text>
                        <div style={{ marginTop: 4 }}>
                          <Input
                            placeholder="BetterLab_Daily_Backups"
                            defaultValue="TDC_Medical_Laboratory_Backups"
                            style={{ width: 340 }}
                            disabled={!isAdmin}
                          />
                        </div>
                      </div>

                      <div>
                        <Text strong>Auto-Sync Behavior:</Text>
                        <div style={{ marginTop: 4 }}>
                          <Checkbox defaultChecked disabled={!isAdmin}>
                            Automatically upload new daily snapshots upon successful completion
                          </Checkbox>
                        </div>
                      </div>
                    </Space>
                  </Card>

                  <Button
                    type="primary"
                    icon={<GoogleOutlined />}
                    disabled
                    style={{ background: '#0284c7' }}
                  >
                    Connect Google Drive Account (OAuth2)
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
};
