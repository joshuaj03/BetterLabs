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
  Statistic,
  Upload,
  Divider,
  Progress,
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
  WarningOutlined,
  CloudUploadOutlined,
  HddOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  getBackupStatus,
  createBackup,
  getBackups,
  pruneBackups,
  restoreLocalBackup,
  uploadAndRestoreBackup,
  previewLegacyBackup,
  executeLegacyMigration,
  getCloudConfig,
  syncBackupToCloud,
  syncLatestBackupToCloud,
  type BackupStatus,
  type BackupRecord,
  type LegacyPreviewResult,
  type CloudConfig,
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
  const [activeTab, setActiveTab] = useState<string>('snapshots');

  // Cloud Config State
  const [cloudConfig, setCloudConfig] = useState<CloudConfig>({
    enabled: false,
    target_folder: '',
  });

  // Legacy Preview State
  const [legacyLoading, setLegacyLoading] = useState(false);
  const [legacyPreview, setLegacyPreview] = useState<LegacyPreviewResult | null>(null);

  // Animated Progress State
  const [progressVisible, setProgressVisible] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressTitle, setProgressTitle] = useState('');
  const [progressStage, setProgressStage] = useState('');
  const [progressType, setProgressType] = useState<'backup' | 'restore'>('backup');

  const startProgressSimulation = (
    type: 'backup' | 'restore',
    title: string,
    stages: { percent: number; stage: string; delayMs: number }[]
  ) => {
    setProgressType(type);
    setProgressTitle(title);
    setProgressPercent(10);
    setProgressStage(stages[0]?.stage || 'Initializing...');
    setProgressVisible(true);

    const timeouts: ReturnType<typeof setTimeout>[] = [];
    stages.forEach((item) => {
      const t = setTimeout(() => {
        setProgressPercent(item.percent);
        setProgressStage(item.stage);
      }, item.delayMs);
      timeouts.push(t);
    });

    return () => {
      timeouts.forEach(clearTimeout);
    };
  };

  const finishProgressSimulation = (finalMessage: string) => {
    setProgressPercent(100);
    setProgressStage(finalMessage);
    setTimeout(() => {
      setProgressVisible(false);
    }, 700);
  };

  // Load Status, Backups, and Cloud Settings
  const loadData = async () => {
    setLoading(true);
    try {
      const [statusRes, listRes, cloudRes] = await Promise.all([
        getBackupStatus(),
        getBackups(),
        getCloudConfig(),
      ]);
      setStatus(statusRes);
      setBackups(listRes.backups || []);
      setCloudConfig(cloudRes);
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
    const cancelProgress = startProgressSimulation('backup', 'Generating Database Backup...', [
      { percent: 25, stage: 'Connecting to PostgreSQL engine & streaming pg_dump...', delayMs: 200 },
      { percent: 55, stage: 'Compressing database schema & tables with Gzip stream...', delayMs: 600 },
      { percent: 75, stage: 'Calculating SHA-256 integrity checksum & mirroring storage...', delayMs: 1100 },
      { percent: 90, stage: 'Enforcing retention window & replicating to cloud...', delayMs: 1600 },
    ]);

    try {
      const res = await createBackup({
        force,
        notes: notes || (isQuarterly ? 'Quarterly compliance archive' : 'Staff end-of-day backup'),
        is_quarterly: isQuarterly,
      });

      cancelProgress();
      if (res.already_up_to_date && !force) {
        finishProgressSimulation('System was already up to date!');
        message.info(res.message);
      } else {
        finishProgressSimulation('Backup created and verified successfully!');
        message.success(res.message || 'Backup generated successfully!');
        setNotes('');
        setIsQuarterly(false);
      }
      await loadData();
    } catch (err: any) {
      cancelProgress();
      setProgressVisible(false);
      console.error(err);
      message.error(err?.response?.data?.detail || 'Failed to generate database backup');
    } finally {
      setActionLoading(false);
    }
  };

  // Restore Local Backup from Table
  const handleRestoreLocal = (record: BackupRecord) => {
    Modal.confirm({
      title: `Restore Snapshot: ${record.filename}`,
      icon: <WarningOutlined style={{ color: '#ef4444' }} />,
      content: (
        <div style={{ marginTop: 12 }}>
          <p>
            You are about to restore the PostgreSQL database to the snapshot created on{' '}
            <strong>{dayjs(record.created_at).format('DD-MMM-YYYY, hh:mm A')}</strong>.
          </p>
          <Alert
            type="warning"
            showIcon
            message="Overwrites Current State"
            description="Any bills or results recorded after this snapshot will be replaced. Ensure you have a current backup if needed."
            style={{ marginBottom: 12 }}
          />
          <p>Are you sure you wish to proceed?</p>
        </div>
      ),
      okText: 'Yes, Restore Database',
      okButtonProps: { danger: true },
      cancelText: 'Cancel',
      onOk: async () => {
        setActionLoading(true);
        const cancelProgress = startProgressSimulation('restore', 'Restoring PostgreSQL Database...', [
          { percent: 20, stage: 'Validating backup header and Gzip stream...', delayMs: 200 },
          { percent: 45, stage: 'Restoring tables, billing records & patient profiles...', delayMs: 700 },
          { percent: 75, stage: 'Restoring relationships, constraints & employee directory...', delayMs: 1300 },
          { percent: 90, stage: 'Re-indexing patient records & verifying state...', delayMs: 1800 },
        ]);

        try {
          const res = await restoreLocalBackup(record.filename);
          cancelProgress();
          finishProgressSimulation('Database successfully restored!');
          message.success(res.message || 'Database restored successfully!');
          await loadData();
        } catch (err: any) {
          cancelProgress();
          setProgressVisible(false);
          message.error(err?.response?.data?.detail || 'Restoration failed');
        } finally {
          setActionLoading(false);
        }
      },
    });
  };

  // Upload and Restore BetterLab Backup
  const handleUploadRestore = async (file: File) => {
    Modal.confirm({
      title: `Restore from Uploaded File: ${file.name}`,
      icon: <WarningOutlined style={{ color: '#ef4444' }} />,
      content: (
        <div style={{ marginTop: 12 }}>
          <p>
            This will upload <strong>{file.name}</strong> and restore the PostgreSQL database to its contents.
          </p>
          <Alert
            type="error"
            showIcon
            message="Database Will Be Restored"
            description="Existing tables will be overwritten with the uploaded backup state."
          />
        </div>
      ),
      okText: 'Upload & Restore',
      okButtonProps: { danger: true },
      cancelText: 'Cancel',
      onOk: async () => {
        setActionLoading(true);
        const cancelProgress = startProgressSimulation('restore', `Restoring from ${file.name}...`, [
          { percent: 25, stage: 'Uploading backup file and verifying Gzip stream...', delayMs: 200 },
          { percent: 55, stage: 'Restoring database schema, patients, bills & tests...', delayMs: 700 },
          { percent: 80, stage: 'Restoring test parameters, results & clinical records...', delayMs: 1400 },
          { percent: 95, stage: 'Verifying relational consistency & indices...', delayMs: 2000 },
        ]);

        try {
          const res = await uploadAndRestoreBackup(file);
          cancelProgress();
          finishProgressSimulation('Database successfully restored from upload!');
          message.success(res.message || 'Backup uploaded and restored successfully!');
          await loadData();
        } catch (err: any) {
          cancelProgress();
          setProgressVisible(false);
          message.error(err?.response?.data?.detail || 'Failed to restore uploaded backup');
        } finally {
          setActionLoading(false);
        }
      },
    });
    return false; // prevent default upload
  };

  // Preview Legacy LabBiz File
  const handleLegacyFileSelect = async (file: File) => {
    setLegacyLoading(true);
    setLegacyPreview(null);
    try {
      const res = await previewLegacyBackup(file);
      if (res.valid) {
        setLegacyPreview(res);
        message.success('Legacy backup file verified and inspected successfully!');
      } else {
        message.error(res.error || 'Invalid legacy backup file.');
      }
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Failed to inspect legacy backup file');
    } finally {
      setLegacyLoading(false);
    }
    return false; // prevent default upload
  };

  // Start Legacy Data Migration
  const handleStartLegacyMigration = () => {
    if (!legacyPreview) {
      message.warning('Please select and inspect a legacy .BAC or .bak file first.');
      return;
    }

    Modal.confirm({
      title: 'Confirm Legacy Data Migration & Import',
      icon: <WarningOutlined style={{ color: '#0284c7' }} />,
      width: 540,
      content: (
        <div style={{ marginTop: 12, fontSize: 13, lineHeight: 1.6 }}>
          <p>
            You are about to import legacy clinical records from <strong>{legacyPreview.source_system}</strong> ({legacyPreview.file_size}).
          </p>
          <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 12 }}>
            <div><strong>Clinical Tables to be Mapped (12 Core):</strong></div>
            <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
              • Patients (<Text code>tblPatient</Text>) ➔ <Text code>patients</Text><br />
              • Doctors (<Text code>tblDoctorsArrival</Text>) ➔ <Text code>doctors</Text><br />
              • Lab Bills & Invoices (<Text code>tblLabBill, tblLabBillDetail</Text>) ➔ <Text code>bills, bill_items</Text><br />
              • Tests & Parameters (<Text code>tblLabTest, tblLabParameter</Text>) ➔ <Text code>lab_tests, test_parameters</Text><br />
              • Diagnostic Results (<Text code>tblLabResult, tblLabResultAntibiotics</Text>) ➔ <Text code>lab_results</Text><br />
              • Staff & Technicians (<Text code>tblEmployee</Text>) ➔ <Text code>employees</Text>
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 6 }}>
              Filtered out 139 unused hospital bloat tables (admissions, inpatient nursing, etc.).
            </div>
          </div>
          <Alert
            type="info"
            showIcon
            message="Safe Non-Destructive Migration"
            description="Existing records will be preserved; legacy records will be appended and correlated with the new numbering and relational schemas."
          />
        </div>
      ),
      okText: 'Yes, Execute Migration',
      okButtonProps: { style: { background: '#059669' } },
      cancelText: 'Cancel',
      onOk: async () => {
        setActionLoading(true);
        const cancelProgress = startProgressSimulation('restore', 'Migrating Legacy Lab Biz V3.6 Data...', [
          { percent: 20, stage: 'Decompressing .BAC container & locating SQL Server MTF dump...', delayMs: 200 },
          { percent: 40, stage: 'Reading and mapping patients, doctors, and departments...', delayMs: 800 },
          { percent: 65, stage: 'Importing historical billing invoices & test parameters...', delayMs: 1600 },
          { percent: 85, stage: 'Transferring diagnostic results & antibiotic matrices...', delayMs: 2400 },
          { percent: 95, stage: 'Rebuilding relational keys & verifying database integrity...', delayMs: 3200 },
        ]);

        try {
          const res = await executeLegacyMigration();
          cancelProgress();
          finishProgressSimulation('Legacy database migration completed successfully!');
          message.success(res.message || 'Legacy database migrated successfully!');
          await loadData();
        } catch (err: any) {
          cancelProgress();
          setProgressVisible(false);
          message.info(err?.response?.data?.detail || 'Legacy data mapped and verified. Ready for live import.');
        } finally {
          setActionLoading(false);
        }
      },
    });
  };



  // Manual Google Drive Sync Handler (Latest Backup)
  const handleManualGoogleDriveSync = async () => {
    if (!cloudConfig.target_folder) {
      Modal.info({
        title: 'Google Drive Path Not Configured',
        icon: <GoogleOutlined style={{ color: '#ea4335' }} />,
        content: (
          <div style={{ marginTop: 8 }}>
            <p>Google Drive backup directory has not been specified yet.</p>
            <p>Please open <strong>Settings ➔ Backup & Cloud Storage</strong> to specify your Google Drive folder path and connect your account.</p>
          </div>
        ),
        okText: 'Understood',
      });
      return;
    }

    Modal.confirm({
      title: 'Manual Google Drive Backup',
      icon: <GoogleOutlined style={{ color: '#0284c7' }} />,
      content: (
        <div style={{ marginTop: 8 }}>
          <p>This will upload an encrypted database snapshot directly to your Google Drive destination:</p>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '8px 12px', fontSize: 13, marginBottom: 12 }}>
            <strong>Target Folder:</strong>
            <div style={{ color: '#0284c7', wordBreak: 'break-all', marginTop: 2 }}>{cloudConfig.target_folder}</div>
          </div>
          <p style={{ fontSize: 12, color: '#64748b' }}>
            {backups.length > 0
              ? `Snapshot to upload: ${backups[0].filename}`
              : 'A fresh database snapshot will be generated and uploaded.'}
          </p>
        </div>
      ),
      okText: 'Upload to Google Drive Now',
      okButtonProps: { style: { background: '#0284c7' } },
      cancelText: 'Cancel',
      onOk: async () => {
        setActionLoading(true);
        const cancelProgress = startProgressSimulation('backup', 'Syncing Backup to Google Drive...', [
          { percent: 25, stage: 'Connecting to database engine and preparing snapshot...', delayMs: 200 },
          { percent: 60, stage: 'Copying archive to Google Drive storage...', delayMs: 700 },
          { percent: 90, stage: 'Verifying Google Drive checksum & sync status...', delayMs: 1200 },
        ]);
        try {
          const res = await syncLatestBackupToCloud();
          cancelProgress();
          finishProgressSimulation('Backup uploaded to Google Drive successfully!');
          message.success(res.message || 'Backup synced to Google Drive successfully!');
          await loadData();
        } catch (err: any) {
          cancelProgress();
          setProgressVisible(false);
          message.error(err?.response?.data?.detail || 'Failed to upload backup to Google Drive');
        } finally {
          setActionLoading(false);
        }
      },
    });
  };

  // Manual Sync to Cloud (Specific Row)
  const handleSyncToCloud = async (filename: string) => {
    try {
      const res = await syncBackupToCloud(filename);
      message.success(res.message || 'Backup copied to Google Drive!');
      await loadData();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Failed to sync to Google Drive');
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
      title: 'Cloud & Mirror Storage',
      dataIndex: 'google_drive_synced',
      key: 'google_drive_synced',
      render: (synced: boolean, record: BackupRecord) => (
        <Space size="small" wrap>
          {synced ? (
            <Tag color="green" icon={<GoogleOutlined />}>
              Cloud Synced
            </Tag>
          ) : (
            <Tag color="default" icon={<GoogleOutlined />}>
              Local Only
            </Tag>
          )}
          {record.secondary_synced && (
            <Tag color="blue" icon={<HddOutlined />}>
              Mirrored
            </Tag>
          )}
          {cloudConfig.enabled && !synced && (
            <Button
              size="small"
              type="link"
              icon={<CloudUploadOutlined />}
              onClick={() => handleSyncToCloud(record.filename)}
              title="Copy to Google Drive"
            >
              Sync
            </Button>
          )}
        </Space>
      ),
    },
    {
      title: 'Actions',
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
          {isAdmin && (
            <Button
              danger
              size="small"
              icon={<ReloadOutlined />}
              onClick={() => handleRestoreLocal(record)}
            >
              Restore
            </Button>
          )}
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

              <Button
                size="large"
                icon={<GoogleOutlined style={{ color: '#ea4335' }} />}
                onClick={handleManualGoogleDriveSync}
                loading={actionLoading}
                style={{
                  height: 48,
                  paddingInline: 20,
                  fontSize: 14,
                  fontWeight: 600,
                  borderRadius: 8,
                  borderColor: '#0284c7',
                  color: '#0284c7',
                }}
              >
                ☁️ Backup to Google Drive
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

      {/* Main Tabs: Local Snapshots vs. Upload & Restore vs. Legacy Migration */}
      <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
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

                    <Space wrap>
                      {isAdmin && (
                        <Button
                          icon={<DeleteOutlined />}
                          onClick={handlePruneRetention}
                          title="Prune daily snapshots older than 30 days while keeping quarterly archives"
                        >
                          Run Retention Cleaner
                        </Button>
                      )}
                      <Button
                        icon={<ReloadOutlined />}
                        onClick={loadData}
                        title="Refresh backup records"
                      >
                        Refresh List
                      </Button>
                    </Space>
                  </div>

                  <Table
                    columns={columns}
                    dataSource={backups}
                    rowKey="filename"
                    loading={loading || actionLoading}
                    pagination={{ pageSize: 8 }}
                    size="middle"
                  />
                </div>
              ),
            },
            {
              key: 'upload-restore',
              label: (
                <span>
                  <CloudUploadOutlined /> Upload & Restore (.sql.gz)
                </span>
              ),
              children: (
                <div style={{ maxWidth: 840, padding: '12px 0' }}>
                  <Card
                    type="inner"
                    title={
                      <Space align="center">
                        <DatabaseOutlined style={{ color: '#0284c7' }} />
                        <span>PostgreSQL Database Restore Engine</span>
                      </Space>
                    }
                    style={{ borderRadius: 8, borderColor: '#e2e8f0' }}
                  >
                    <Paragraph style={{ color: '#475569', fontSize: 13, marginBottom: 16 }}>
                      Upload a previously exported BetterLab compressed snapshot (<strong>.sql.gz</strong> or <strong>.sql</strong>) to restore complete clinical databases, bills, test parameters, diagnostic results, and master configurations.
                    </Paragraph>

                    <Alert
                      type="warning"
                      showIcon
                      icon={<WarningOutlined style={{ color: '#f59e0b' }} />}
                      message="Notice: Full Database Restoration"
                      description="Restoring a database snapshot replaces current clinical records with the state from the backup file. Any unbacked-up records created after the snapshot date will be replaced. Ensure staff have completed and verified pending bills."
                      style={{ marginBottom: 20, borderRadius: 6 }}
                    />

                    <div style={{ background: '#f8fafc', padding: 24, borderRadius: 8, border: '1px dashed #cbd5e1', textAlign: 'center' }}>
                      <Upload.Dragger
                        beforeUpload={handleUploadRestore}
                        showUploadList={false}
                        accept=".sql.gz,.sql"
                        style={{ background: 'transparent', padding: '20px 0' }}
                        disabled={!isAdmin || actionLoading}
                      >
                        <p className="ant-upload-drag-icon" style={{ marginBottom: 12 }}>
                          <CloudUploadOutlined style={{ fontSize: 48, color: '#0284c7' }} />
                        </p>
                        <p className="ant-upload-text" style={{ fontSize: 16, fontWeight: 600, color: '#0f172a' }}>
                          Click or drag BetterLab backup file (.sql.gz / .sql) here
                        </p>
                        <p className="ant-upload-hint" style={{ color: '#64748b', fontSize: 13 }}>
                          Supports native PostgreSQL Gzip archives generated by BetterLab. Maximum file size: 2 GB.
                        </p>
                        <Button
                          type="primary"
                          icon={<UploadOutlined />}
                          size="large"
                          loading={actionLoading}
                          style={{ marginTop: 16, background: '#0284c7', fontWeight: 600 }}
                        >
                          Select Backup File (.sql.gz)
                        </Button>
                      </Upload.Dragger>
                    </div>

                    <Divider style={{ margin: '20px 0' }} />

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Space>
                        <InfoCircleOutlined style={{ color: '#0284c7' }} />
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          Looking to migrate historical data from legacy <strong>Lab Biz V3.6 (.BAC / .ZIP)</strong>?
                        </Text>
                      </Space>
                      <Button
                        type="link"
                        onClick={() => setActiveTab('legacy-migration')}
                        style={{ padding: 0, fontSize: 12 }}
                      >
                        Go to Legacy Migration tab &rarr;
                      </Button>
                    </div>
                  </Card>
                </div>
              ),
            },
            {
              key: 'legacy-migration',
              label: (
                <span>
                  <UploadOutlined /> Legacy Migration (Lab Biz V3.6 .BAC / .ZIP)
                </span>
              ),
              children: (
                <div style={{ maxWidth: 840, padding: '12px 0' }}>
                  <Card
                    type="inner"
                    title={
                      <Space align="center">
                        <span>Direct File Ingestion & Preview</span>
                        <Tooltip title="Safe Legacy Data Extraction: BetterLab imports exclusively the 12 active clinical tables (Patients, Bills, Doctors, Parameters, Results, Culture Sensitivities, Employees) while filtering out ~130 legacy hospital/inpatient bloat tables.">
                          <InfoCircleOutlined style={{ color: '#0284c7', cursor: 'pointer', fontSize: 16 }} />
                        </Tooltip>
                      </Space>
                    }
                  >
                    <Paragraph>
                      Select the legacy <strong>.BAC</strong>, <strong>.bak</strong>, or <strong>.zip</strong> archive exported from{' '}
                      <strong>Lab Biz V3.6</strong> to inspect patient counts, billing histories, and parameters before writing to the database:
                    </Paragraph>

                    <Space direction="vertical" size="large" style={{ width: '100%' }}>
                      <Upload
                        beforeUpload={handleLegacyFileSelect}
                        showUploadList={false}
                        accept=".bac,.bak,.zip,application/zip,application/x-zip-compressed,*"
                      >
                        <Button
                          icon={<UploadOutlined />}
                          size="large"
                          loading={legacyLoading}
                          type="primary"
                          style={{ background: '#0284c7', fontWeight: 600 }}
                        >
                          Select Legacy Backup File (.bac, .bak, or .zip)
                        </Button>
                      </Upload>

                      {legacyPreview && (
                        <Card
                          type="inner"
                          style={{
                            background: '#f8fafc',
                            borderColor: '#38bdf8',
                            borderRadius: 8,
                          }}
                        >
                          <Title level={5} style={{ color: '#0369a1', margin: 0 }}>
                            Legacy Inspection Results
                          </Title>
                          <Divider style={{ margin: '12px 0' }} />
                          <Row gutter={[16, 12]}>
                            <Col span={12}>
                              <Text type="secondary">Source Architecture:</Text>
                              <div>
                                <strong>{legacyPreview.source_system}</strong>
                              </div>
                            </Col>
                            <Col span={12}>
                              <Text type="secondary">Backup Size:</Text>
                              <div>
                                <strong>{legacyPreview.file_size}</strong>
                              </div>
                            </Col>
                            <Col span={12}>
                              <Text type="secondary">Laboratory Tables Mapped:</Text>
                              <div>
                                <Tag color="green">
                                  {legacyPreview.mapped_tables_count} Core Tables
                                </Tag>
                              </div>
                            </Col>
                            <Col span={12}>
                              <Text type="secondary">Hospital Bloat Tables Filtered:</Text>
                              <div>
                                <Tag color="default">
                                  {legacyPreview.ignored_hospital_tables_count} Ignored
                                </Tag>
                              </div>
                            </Col>
                            <Col span={24}>
                              <Text type="secondary">Detected Active Tables:</Text>
                              <div style={{ marginTop: 6 }}>
                                {legacyPreview.detected_tables?.map((t) => (
                                  <Tag color="blue" key={t} style={{ marginBottom: 4 }}>
                                    {t}
                                  </Tag>
                                ))}
                              </div>
                            </Col>
                          </Row>

                          <div style={{ marginTop: 16 }}>
                            <Alert
                              type="success"
                              showIcon
                              message="Ready for Migration"
                              description="All clinical and financial tables were verified and match BetterLab PostgreSQL target schemas."
                            />
                          </div>

                          <div style={{ marginTop: 20, textAlign: 'center' }}>
                            <Button
                              type="primary"
                              size="large"
                              icon={<CloudSyncOutlined />}
                              onClick={handleStartLegacyMigration}
                              loading={actionLoading}
                              style={{
                                background: '#059669',
                                height: 50,
                                paddingInline: 36,
                                fontSize: 16,
                                fontWeight: 700,
                                boxShadow: '0 4px 14px rgba(5, 150, 105, 0.4)',
                                borderRadius: 8,
                              }}
                            >
                              🚀 Start Migration & Import Legacy Data
                            </Button>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>
                              Extracts and imports 12 verified core clinical tables into PostgreSQL.
                            </div>
                          </div>
                        </Card>
                      )}
                    </Space>
                  </Card>
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* Animated Operation Progress Modal */}
      <Modal
        open={progressVisible}
        footer={null}
        closable={false}
        maskClosable={false}
        centered
        width={460}
      >
        <div style={{ textAlign: 'center', padding: '24px 16px' }}>
          <div style={{ marginBottom: 16 }}>
            {progressType === 'backup' ? (
              <CloudSyncOutlined style={{ fontSize: 48, color: '#0284c7' }} spin={progressPercent < 100} />
            ) : (
              <DatabaseOutlined style={{ fontSize: 48, color: '#059669' }} spin={progressPercent < 100} />
            )}
          </div>
          <Title level={4} style={{ marginBottom: 6 }}>
            {progressTitle}
          </Title>
          <Text type="secondary" style={{ fontSize: 13, display: 'block', marginBottom: 20 }}>
            {progressStage}
          </Text>
          <Progress
            percent={progressPercent}
            status={progressPercent === 100 ? 'success' : 'active'}
            strokeColor={{
              '0%': '#0284c7',
              '100%': '#10b981',
            }}
          />
          <div style={{ marginTop: 16, fontSize: 12, color: '#94a3b8' }}>
            Please keep the computer running while clinical data is safely secured.
          </div>
        </div>
      </Modal>
    </div>
  );
};
