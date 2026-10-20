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
  Progress,
  message,
  Radio,
  Badge,
  Result,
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
  FileTextOutlined,
  ExperimentOutlined,
  HistoryOutlined,
  ClearOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  getBackupStatus,
  createBackup,
  getBackups,
  pruneBackups,
  restoreLocalBackup,
  uploadAndRestoreBackup,
  uploadAndRestoreLegacyBackup,
  executeLegacyMigration,
  getLegacyRestoreProgress,
  resetLegacyRestoreProgress,
  clearTestData,
  listLegacyFiles,
  getCloudConfig,
  syncBackupToCloud,
  syncLatestBackupToCloud,
  type BackupStatus,
  type BackupRecord,
  type LegacyFileItem,
  type LegacyMigrationResult,
  type CloudConfig,
} from '../api/client';

const { Title, Text, Paragraph } = Typography;

interface BackupViewProps {
  isAdmin?: boolean;
  onNavigate?: (key: string) => void;
}

export const BackupView: React.FC<BackupViewProps> = ({ isAdmin = true, onNavigate }) => {
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [notes, setNotes] = useState('');
  const [isQuarterly, setIsQuarterly] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('local-backup-retention');

  // Cloud Config State
  const [cloudConfig, setCloudConfig] = useState<CloudConfig>({
    enabled: false,
    target_folder: '',
  });

  // Legacy Migration State
  const [legacyFiles, setLegacyFiles] = useState<LegacyFileItem[]>([]);
  const [selectedLegacyFileName, setSelectedLegacyFileName] = useState<string>('');
  const [legacyMigrationResult, setLegacyMigrationResult] = useState<LegacyMigrationResult | null>(null);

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

  const startRealProgressTracking = (
    type: 'backup' | 'restore',
    title: string,
    initialStage: string
  ) => {
    setProgressType(type);
    setProgressTitle(title);
    setProgressPercent(5);
    setProgressStage(initialStage);
    setProgressVisible(true);

    let isPolling = true;
    let inFlight = false;
    const poll = async () => {
      if (!isPolling || inFlight) return;
      inFlight = true;
      try {
        const prog = await getLegacyRestoreProgress();
        if (prog) {
          if (prog.percent > 0) {
            setProgressPercent(Math.max(5, Math.min(prog.percent, 99)));
          }
          if (prog.message) {
            setProgressStage(prog.message);
          }
          if (prog.completed) {
            setProgressPercent(100);
            setProgressStage(prog.message || 'Restoration complete!');
          }
        }
      } catch (err) {
        console.warn('Legacy restore progress polling error:', err);
      } finally {
        inFlight = false;
      }
    };

    poll();
    const interval = setInterval(poll, 1000);

    return () => {
      isPolling = false;
      clearInterval(interval);
    };
  };

  // Load Status, Backups, Cloud Settings, and Legacy Files
  const loadData = async () => {
    setLoading(true);
    try {
      const [statusRes, listRes, cloudRes, legacyRes] = await Promise.all([
        getBackupStatus(),
        getBackups(),
        getCloudConfig(),
        listLegacyFiles().catch(() => ({ files: [] })),
      ]);
      setStatus(statusRes);
      setBackups(listRes.backups || []);
      setCloudConfig(cloudRes);
      const files = legacyRes.files || [];
      setLegacyFiles(files);
      if (files.length > 0 && !selectedLegacyFileName) {
        setSelectedLegacyFileName(files[0].filename);
      }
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
      const confirmModal = Modal.confirm({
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
        onOk: () => {
          confirmModal.destroy();
          executeBackupCall(true);
        },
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
        finishProgressSimulation('Database backup generated successfully!');
        message.success(res.message || 'Backup generated successfully!');
      }

      setNotes('');
      setIsQuarterly(false);
      await loadData();
    } catch (err: any) {
      cancelProgress();
      setProgressVisible(false);
      message.error(err?.response?.data?.detail || 'Failed to complete database backup');
    } finally {
      setActionLoading(false);
    }
  };

  // Restore Local BetterLab Backup
  const executeRestoreLocal = async (record: BackupRecord) => {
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
  };

  const handleRestoreLocal = (record: BackupRecord) => {
    const confirmModal = Modal.confirm({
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
      onOk: () => {
        confirmModal.destroy();
        executeRestoreLocal(record);
      },
    });
  };

  // Upload and Restore BetterLab Backup (.sql.gz / .sql)
  const executeUploadRestore = async (file: File) => {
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
  };

  const handleUploadRestore = async (file: File) => {
    const confirmModal = Modal.confirm({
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
      onOk: () => {
        confirmModal.destroy();
        executeUploadRestore(file);
      },
    });
    return false; // prevent default upload
  };

  // Upload and Direct Restore Legacy LabBiz File (.BAC / .ZIP)
  const executeUploadLegacyRestore = async (file: File) => {
    setActionLoading(true);
    await resetLegacyRestoreProgress().catch(() => {});
    const cancelProgress = startRealProgressTracking(
      'restore',
      `Extracting & Restoring ${file.name}...`,
      'Uploading and verifying legacy archive...'
    );

    try {
      const res = await uploadAndRestoreLegacyBackup(file);
      cancelProgress();
      finishProgressSimulation('Legacy database restoration completed successfully!');
      setLegacyMigrationResult(res);
      message.success(res.message || 'Legacy data restored successfully!');
      await loadData();
    } catch (err: any) {
      cancelProgress();
      setProgressVisible(false);
      message.error(err?.response?.data?.detail || 'Legacy data restoration failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUploadLegacyRestore = async (file: File) => {
    const confirmModal = Modal.confirm({
      title: `Confirm Legacy Restoration from Upload: ${file.name}`,
      icon: <WarningOutlined style={{ color: '#0284c7' }} />,
      width: 580,
      content: (
        <div style={{ marginTop: 12, fontSize: 13, lineHeight: 1.6 }}>
          <p>
            You are uploading legacy backup file <strong>{file.name}</strong> to extract and restore all clinical data directly into BetterLab's PostgreSQL database.
          </p>
          <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 12 }}>
            <div><strong>Clinical Tables Restored (12 Core):</strong></div>
            <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
              • Patients (<Text code>tblPatient</Text>) &rarr; <Text code>patients</Text><br />
              • Doctors (<Text code>tblDoctorsArrival</Text>) &rarr; <Text code>doctors</Text><br />
              • Lab Bills &amp; Invoices (<Text code>tblLabBill</Text>) &rarr; <Text code>bills</Text><br />
              • Bill Items (<Text code>tblLabBillDetail</Text>) &rarr; <Text code>bill_items</Text><br />
              • Tests &amp; Parameters (<Text code>tblLabTest, tblLabParameter</Text>) &rarr; <Text code>lab_tests, test_parameters</Text><br />
              • Diagnostic Results (<Text code>tblLabResult, tblLabBillDetail</Text>) &rarr; <Text code>lab_results, lab_result_items</Text><br />
              • Culture Sensitivities (<Text code>tblLabResultAntibiotics</Text>) &rarr; <Text code>lab_culture_sensitivities</Text>
            </div>
          </div>
          <Alert
            type="info"
            showIcon
            message="Non-Destructive Merge & Complete Archive Restoration"
            description="Existing records are preserved; all historical clinical records will be correlated and imported into the active PostgreSQL database."
          />
        </div>
      ),
      okText: 'Yes, Upload & Restore to BetterLab',
      okButtonProps: { style: { background: '#059669', borderColor: '#059669' } },
      cancelText: 'Cancel',
      onOk: () => {
        confirmModal.destroy();
        executeUploadLegacyRestore(file);
      },
    });
    return false; // prevent default upload
  };

  // Start Legacy Data Migration from Selected Detected File
  const executeStartLegacyMigration = async (fileToUse: string) => {
    setActionLoading(true);
    await resetLegacyRestoreProgress().catch(() => {});
    const cancelProgress = startRealProgressTracking(
      'restore',
      `Restoring Legacy Data from ${fileToUse}...`,
      'Locating and preparing legacy SQL Server pages...'
    );

    try {
      const res = await executeLegacyMigration({ filename: fileToUse, max_bills: 0 });
      cancelProgress();
      finishProgressSimulation('Legacy database restoration completed successfully!');
      setLegacyMigrationResult(res);
      message.success(res.message || 'Legacy database restored successfully!');
      await loadData();
    } catch (err: any) {
      cancelProgress();
      setProgressVisible(false);
      message.error(err?.response?.data?.detail || 'Legacy data restoration failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartLegacyMigration = (customFilename?: string) => {
    const fileToUse = (typeof customFilename === 'string' && customFilename) || selectedLegacyFileName || (legacyFiles[0]?.filename ?? 'TDC113-Oct-202617_23_40.bac');

    const confirmModal = Modal.confirm({
      title: 'Confirm Legacy Lab Biz V3.6 Data Restoration',
      icon: <WarningOutlined style={{ color: '#0284c7' }} />,
      width: 580,
      content: (
        <div style={{ marginTop: 12, fontSize: 13, lineHeight: 1.6 }}>
          <p>
            You are about to restore all historical laboratory records from <strong>{fileToUse}</strong> directly into BetterLab's PostgreSQL database.
          </p>
          <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 12 }}>
            <div><strong>Clinical Tables Restored (12 Core):</strong></div>
            <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
              • Patients (<Text code>tblPatient</Text>) &rarr; <Text code>patients</Text><br />
              • Doctors (<Text code>tblDoctorsArrival</Text>) &rarr; <Text code>doctors</Text><br />
              • Lab Bills &amp; Invoices (<Text code>tblLabBill</Text>) &rarr; <Text code>bills</Text><br />
              • Bill Items (<Text code>tblLabBillDetail</Text>) &rarr; <Text code>bill_items</Text><br />
              • Tests &amp; Parameters (<Text code>tblLabTest, tblLabParameter</Text>) &rarr; <Text code>lab_tests, test_parameters</Text><br />
              • Diagnostic Results (<Text code>tblLabResult, tblLabBillDetail</Text>) &rarr; <Text code>lab_results, lab_result_items</Text><br />
              • Culture Sensitivities (<Text code>tblLabResultAntibiotics</Text>) &rarr; <Text code>lab_culture_sensitivities</Text>
            </div>
          </div>
          <Alert
            type="info"
            showIcon
            message="Non-Destructive Merge & Complete Archive Restoration"
            description="Existing records will be preserved; all historical records will be appended and correlated with the relational database schema."
          />
        </div>
      ),
      okText: 'Yes, Restore to BetterLab Database',
      okButtonProps: { style: { background: '#059669', borderColor: '#059669' } },
      cancelText: 'Cancel',
      onOk: () => {
        confirmModal.destroy();
        executeStartLegacyMigration(fileToUse);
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

    const executeManualGoogleDriveSync = async () => {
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
    };

    const confirmModal = Modal.confirm({
      title: 'Sync Quarterly Archive to Google Drive',
      icon: <GoogleOutlined style={{ color: '#0284c7' }} />,
      content: (
        <div style={{ marginTop: 8 }}>
          <p>
            This generates the official <strong>Quarterly Compliance Archive</strong> and copies it directly into your mounted Google Drive folder on command:
          </p>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '8px 12px', fontSize: 13, marginBottom: 12 }}>
            <strong>Target Folder:</strong>
            <div style={{ color: '#0284c7', wordBreak: 'break-all', marginTop: 2 }}>{cloudConfig.target_folder}</div>
          </div>
          <Alert
            type="info"
            showIcon
            message="Quarterly Compliance Policy"
            description="Daily rolling snapshots remain strictly on local and secondary mirrored storage. Only permanent quarterly archives are placed in Google Drive to keep cloud storage organized and within quota."
            style={{ fontSize: 12 }}
          />
        </div>
      ),
      okText: 'Generate & Sync Quarterly Archive',
      okButtonProps: { style: { background: '#0284c7' } },
      cancelText: 'Cancel',
      onOk: () => {
        confirmModal.destroy();
        executeManualGoogleDriveSync();
      },
    });
  };

  const handleSyncToCloud = async (filename: string) => {
    setActionLoading(true);
    try {
      const res = await syncBackupToCloud(filename);
      message.success(res.message || 'Backup synced to cloud successfully!');
      await loadData();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Cloud sync failed');
    } finally {
      setActionLoading(false);
    }
  };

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

  const handleClearTestDataModal = () => {
    Modal.confirm({
      title: 'Clear Database Records for Testing (Clean Slate)',
      icon: <WarningOutlined style={{ color: '#ef4444' }} />,
      width: 560,
      content: (
        <div style={{ marginTop: 12 }}>
          <p>
            This action completely clears clinical and master records so you can test <strong>Legacy Restore (.BAC)</strong> or <strong>BetterLab Native Restore</strong> on a completely fresh database, exactly like a new installation.
          </p>
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
            <Text strong style={{ color: '#991b1b' }}>What will be cleared (100% Clean Slate):</Text>
            <div style={{ fontSize: 13, color: '#7f1d1d', marginTop: 4 }}>
              • All Bills, Invoices &amp; Bill Items<br />
              • All Diagnostic Results &amp; Culture Sensitivities<br />
              • All Patients &amp; Doctors<br />
              • All Lab Tests, Test Parameters &amp; Parameter Links<br />
              • Audit Logs
            </div>
            <div style={{ fontSize: 12, color: '#15803d', marginTop: 8, fontWeight: 600 }}>
              🛡️ Safe: Clinic settings, company profile, and user logins are safely preserved!
            </div>
          </div>
          <Alert
            type="warning"
            showIcon
            message="Clean Slate State"
            description="The database will be left with 0 tests, 0 parameters, 0 bills, and 0 patients."
          />
        </div>
      ),
      okText: 'Yes, Clear All Clinical Data',
      okButtonProps: { danger: true },
      cancelText: 'Cancel',
      onOk: async () => {
        setActionLoading(true);
        try {
          const res = await clearTestData(true);
          message.success(res.message || 'Database records cleared successfully! System is now a clean slate.');
          setLegacyMigrationResult(null);
          await loadData();
        } catch (err: any) {
          message.error(err?.response?.data?.detail || 'Failed to clear data');
        } finally {
          setActionLoading(false);
        }
      },
    });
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
          {cloudConfig.enabled && !synced && record.type === 'Quarterly Archive' && (
            <Button
              size="small"
              type="link"
              icon={<CloudUploadOutlined />}
              onClick={() => handleSyncToCloud(record.filename)}
              title="Copy Quarterly Compliance Archive to Google Drive"
            >
              Sync to Drive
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
      {/* Top Banner: End-of-Day Quick Action & Google Drive Backup (Auto & Manual) */}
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
          <Col xs={24} md={15}>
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

          <Col xs={24} md={9} style={{ textAlign: 'right' }}>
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
                  paddingInline: 22,
                  fontSize: 14,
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
                  paddingInline: 18,
                  fontSize: 14,
                  fontWeight: 600,
                  borderRadius: 8,
                  borderColor: '#0284c7',
                  color: '#0284c7',
                }}
              >
                ☁️ Sync Quarterly Archive to Drive
              </Button>

              {isAdmin && (
                <Button
                  danger
                  size="large"
                  icon={<ClearOutlined />}
                  onClick={handleClearTestDataModal}
                  loading={actionLoading}
                  style={{
                    height: 48,
                    paddingInline: 16,
                    fontSize: 14,
                    fontWeight: 600,
                    borderRadius: 8,
                  }}
                  title="Clear clinical records to test restore operations from scratch"
                >
                  🧹 Clear Data (Testing)
                </Button>
              )}

              <Tooltip title="Verify database changes and refresh list">
                <Button icon={<ReloadOutlined />} onClick={loadData} size="large" />
              </Tooltip>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* 3 Main Tabs: Local Backup & Retention | Legacy Restore (.BAC) | Restore - New */}
      <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          size="large"
          items={[
            // ==========================================
            // TAB 1: LOCAL BACKUP & RETENTION
            // ==========================================
            {
              key: 'local-backup-retention',
              label: (
                <span>
                  <DatabaseOutlined /> Local Backup &amp; Retention
                </span>
              ),
              children: (
                <div>
                  {/* Retention Policy & Storage Metric Cards */}
                  <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
                    <Col xs={24} sm={12} lg={6}>
                      <Card bordered style={{ borderRadius: 8, borderColor: '#e2e8f0' }}>
                        <Statistic
                          title={<Text strong type="secondary">Total Local Backups</Text>}
                          value={backups.length}
                          prefix={<DatabaseOutlined style={{ color: '#0284c7' }} />}
                          valueStyle={{ fontWeight: 700, color: '#0f172a' }}
                        />
                      </Card>
                    </Col>

                    <Col xs={24} sm={12} lg={6}>
                      <Card bordered style={{ borderRadius: 8, borderColor: '#e2e8f0' }}>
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
                      <Card bordered style={{ borderRadius: 8, borderColor: '#e2e8f0' }}>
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
                      <Card bordered style={{ borderRadius: 8, borderColor: '#e2e8f0' }}>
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
                    className="betterlab-table-bordered"
                    scroll={{ x: 'max-content' }}
                  />
                </div>
              ),
            },

            // ==========================================
            // TAB 2: LEGACY RESTORE (.BAC)
            // ==========================================
            {
              key: 'legacy-restore',
              label: (
                <span>
                  <HistoryOutlined /> Legacy Restore (.BAC)
                </span>
              ),
              children: (
                <div className="betterlab-fluid-container" style={{ padding: '8px 0' }}>
                  <div style={{ marginBottom: 20 }}>
                    <Title level={4} style={{ margin: 0, color: '#0369a1' }}>
                      <HistoryOutlined /> Restore Legacy Data from Lab Biz V3.6 (.BAC / .ZIP)
                    </Title>
                    <Paragraph type="secondary" style={{ marginTop: 6, fontSize: 13 }}>
                      Use the <strong>.BAC</strong> or <strong>.ZIP</strong> backup files exported from your legacy Lab Biz system to restore historical laboratory records directly into BetterLab's PostgreSQL database.
                    </Paragraph>
                  </div>

                  <Alert
                    type="info"
                    showIcon
                    icon={<ClearOutlined style={{ color: '#0284c7' }} />}
                    message="Testing Restoration from a Fresh Slate?"
                    description={
                      <span>
                        You can wipe existing clinical records (bills, results, patients, tests) to test restoring from scratch.
                      </span>
                    }
                    action={
                      isAdmin ? (
                        <Button
                          size="small"
                          danger
                          onClick={handleClearTestDataModal}
                        >
                          🧹 Clear Data for Testing
                        </Button>
                      ) : undefined
                    }
                    style={{ marginBottom: 20, borderRadius: 8 }}
                  />

                  {/* Option A: Select Detected Legacy Backup Files */}
                  <Card
                    type="inner"
                    title={
                      <Space align="center">
                        <DatabaseOutlined style={{ color: '#0284c7' }} />
                        <span style={{ fontWeight: 600 }}>Option A: Select Detected Legacy Backup File</span>
                      </Space>
                    }
                    extra={
                      <Tooltip title="Scans the backup directory for .BAC, .bak, and .zip files from TDC Medical Laboratory.">
                        <InfoCircleOutlined style={{ color: '#0284c7', cursor: 'pointer' }} />
                      </Tooltip>
                    }
                    style={{ marginBottom: 24, borderRadius: 8, borderColor: '#bae6fd' }}
                  >
                    <Paragraph style={{ fontSize: 13, color: '#475569' }}>
                      The following legacy backup archives were detected in your backup directory:
                    </Paragraph>

                    {legacyFiles.length > 0 ? (
                      <Radio.Group
                        value={selectedLegacyFileName}
                        onChange={(e) => setSelectedLegacyFileName(e.target.value)}
                        style={{ width: '100%' }}
                      >
                        <Space direction="vertical" style={{ width: '100%' }} size="middle">
                          {legacyFiles.map((file) => (
                            <Card
                              key={file.filename}
                              size="small"
                              hoverable
                              onClick={() => setSelectedLegacyFileName(file.filename)}
                              style={{
                                border: selectedLegacyFileName === file.filename ? '2px solid #0284c7' : '1px solid #e2e8f0',
                                background: selectedLegacyFileName === file.filename ? '#f0f9ff' : '#ffffff',
                                borderRadius: 8,
                                cursor: 'pointer',
                              }}
                            >
                              <Row align="middle" justify="space-between">
                                <Col>
                                  <Radio value={file.filename}>
                                    <Text strong style={{ fontSize: 14, color: selectedLegacyFileName === file.filename ? '#0369a1' : '#0f172a' }}>
                                      {file.filename}
                                    </Text>
                                  </Radio>
                                  <div style={{ marginLeft: 24, fontSize: 12, color: '#64748b' }}>
                                    Modified: {file.modified}
                                  </div>
                                </Col>
                                <Col>
                                  <Space>
                                    <Tag color="cyan">{file.size_mb}</Tag>
                                    <Badge status="processing" text="Ready to Restore" />
                                  </Space>
                                </Col>
                              </Row>
                            </Card>
                          ))}
                        </Space>
                      </Radio.Group>
                    ) : (
                      <Alert
                        type="info"
                        showIcon
                        message="No legacy files automatically detected in backup folder"
                        description="Place your .BAC file in c:\Coding\LabBiz\Backup_files_from_existing_system or use Option B below to upload it."
                      />
                    )}

                    <div style={{ marginTop: 20 }}>
                      <Button
                        type="primary"
                        size="large"
                        icon={<CloudSyncOutlined />}
                        onClick={() => handleStartLegacyMigration(selectedLegacyFileName)}
                        loading={actionLoading}
                        disabled={!selectedLegacyFileName}
                        style={{
                          background: '#059669',
                          height: 48,
                          fontSize: 15,
                          fontWeight: 700,
                          borderRadius: 8,
                          boxShadow: '0 4px 12px rgba(5, 150, 105, 0.3)',
                        }}
                      >
                        🚀 Restore All Historical Records ({selectedLegacyFileName || 'TDC113-Oct-202617_23_40.bac'}) to PostgreSQL
                      </Button>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>
                        Safely maps &amp; restores all 160,000+ bills and 12 core clinical tables (Patients, Bills, Doctors, Parameters, Results, Antibiotics) into BetterLab.
                      </div>
                    </div>
                  </Card>

                  {/* Option B: Upload a .BAC / .ZIP File from your PC */}
                  <Card
                    type="inner"
                    title={
                      <Space align="center">
                        <UploadOutlined style={{ color: '#0284c7' }} />
                        <span style={{ fontWeight: 600 }}>Option B: Upload a .BAC / .ZIP File from Computer</span>
                      </Space>
                    }
                    style={{ marginBottom: 24, borderRadius: 8, borderColor: '#e2e8f0' }}
                  >
                    <Paragraph style={{ fontSize: 13, color: '#475569' }}>
                      Drag and drop or browse for a legacy <strong>.BAC</strong>, <strong>.bak</strong>, or <strong>.zip</strong> file from another drive or location:
                    </Paragraph>

                    <Upload.Dragger
                      beforeUpload={handleUploadLegacyRestore}
                      showUploadList={false}
                      accept=".bac,.bak,.zip,application/zip,application/x-zip-compressed,*"
                      style={{ padding: '24px 0', background: '#f8fafc', borderRadius: 8 }}
                      disabled={!isAdmin || actionLoading}
                    >
                      <p className="ant-upload-drag-icon" style={{ marginBottom: 12 }}>
                        <UploadOutlined style={{ fontSize: 48, color: '#0284c7' }} />
                      </p>
                      <p className="ant-upload-text" style={{ fontSize: 15, fontWeight: 600, color: '#0f172a' }}>
                        Click or drag legacy .BAC / .ZIP file here to Restore
                      </p>
                      <p className="ant-upload-hint" style={{ color: '#64748b', fontSize: 13 }}>
                        Supports Lab Biz V3.6 .BAC compressed dumps and SQL Server .bak archives (up to 2 GB).
                      </p>
                    </Upload.Dragger>
                  </Card>

                  {/* Legacy Migration Results & Quick Navigation */}
                  {legacyMigrationResult && (
                    <Card
                      style={{
                        marginTop: 20,
                        background: '#f0fdf4',
                        borderColor: '#86efac',
                        borderRadius: 8,
                      }}
                    >
                      <Result
                        status="success"
                        title="Legacy Data Successfully Restored to BetterLab!"
                        subTitle={legacyMigrationResult.message}
                        extra={[
                          <Button
                            type="primary"
                            key="bills"
                            icon={<FileTextOutlined />}
                            onClick={() => onNavigate?.('billing')}
                            style={{ background: '#0284c7' }}
                          >
                            Go to Manage Bills
                          </Button>,
                          <Button
                            key="results"
                            icon={<ExperimentOutlined />}
                            onClick={() => onNavigate?.('results')}
                          >
                            Go to Manage Results
                          </Button>,
                          <Button
                            key="tests"
                            onClick={() => onNavigate?.('tests')}
                          >
                            View Tests &amp; Parameters
                          </Button>,
                        ]}
                      >
                        {legacyMigrationResult.imported && (
                          <Row gutter={[16, 16]} style={{ marginTop: 12 }}>
                            <Col span={8}>
                              <Card size="small" bordered={false} style={{ background: '#ffffff', textAlign: 'center' }}>
                                <Statistic title="Patients Restored" value={legacyMigrationResult.imported.patients} valueStyle={{ color: '#0369a1', fontWeight: 700 }} />
                              </Card>
                            </Col>
                            <Col span={8}>
                              <Card size="small" bordered={false} style={{ background: '#ffffff', textAlign: 'center' }}>
                                <Statistic title="Lab Bills Restored" value={legacyMigrationResult.imported.bills} valueStyle={{ color: '#059669', fontWeight: 700 }} />
                              </Card>
                            </Col>
                            <Col span={8}>
                              <Card size="small" bordered={false} style={{ background: '#ffffff', textAlign: 'center' }}>
                                <Statistic title="Results Restored" value={legacyMigrationResult.imported.results} valueStyle={{ color: '#7c3aed', fontWeight: 700 }} />
                              </Card>
                            </Col>
                            <Col span={6}>
                              <Card size="small" bordered={false} style={{ background: '#ffffff', textAlign: 'center' }}>
                                <Statistic title="Lab Tests" value={legacyMigrationResult.imported.tests} />
                              </Card>
                            </Col>
                            <Col span={6}>
                              <Card size="small" bordered={false} style={{ background: '#ffffff', textAlign: 'center' }}>
                                <Statistic title="Parameters" value={legacyMigrationResult.imported.parameters} />
                              </Card>
                            </Col>
                            <Col span={6}>
                              <Card size="small" bordered={false} style={{ background: '#ffffff', textAlign: 'center' }}>
                                <Statistic title="Doctors" value={legacyMigrationResult.imported.doctors} />
                              </Card>
                            </Col>
                            <Col span={6}>
                              <Card size="small" bordered={false} style={{ background: '#ffffff', textAlign: 'center' }}>
                                <Statistic title="Sensitivities" value={legacyMigrationResult.imported.antibiotics} />
                              </Card>
                            </Col>
                          </Row>
                        )}
                      </Result>
                    </Card>
                  )}
                </div>
              ),
            },

            // ==========================================
            // TAB 3: RESTORE - NEW (BETTERLAB BACKUP)
            // ==========================================
            {
              key: 'restore-new',
              label: (
                <span>
                  <CloudUploadOutlined /> Restore - New (BetterLab Backup)
                </span>
              ),
              children: (
                <div className="betterlab-fluid-container" style={{ padding: '8px 0' }}>
                  <div style={{ marginBottom: 20 }}>
                    <Title level={4} style={{ margin: 0, color: '#0369a1' }}>
                      <CloudUploadOutlined /> Restore BetterLab Backup (.sql.gz / .sql)
                    </Title>
                    <Paragraph type="secondary" style={{ marginTop: 6, fontSize: 13 }}>
                      Used to restore database state from existing BetterLab backups created by this system. Upload a compressed snapshot or restore from local snapshot history.
                    </Paragraph>
                  </div>

                  <Alert
                    type="warning"
                    showIcon
                    icon={<WarningOutlined style={{ color: '#f59e0b' }} />}
                    message="Notice: Full Database Restoration"
                    description="Restoring a database snapshot replaces current clinical records with the state from the backup file. Any unbacked-up records created after the snapshot date will be replaced. Ensure staff have completed and verified pending bills."
                    style={{ marginBottom: 20, borderRadius: 6 }}
                  />

                  {/* Section 1: Upload and Restore Native File */}
                  <Card
                    type="inner"
                    title={
                      <Space align="center">
                        <UploadOutlined style={{ color: '#0284c7' }} />
                        <span style={{ fontWeight: 600 }}>Upload BetterLab Backup File</span>
                      </Space>
                    }
                    style={{ marginBottom: 24, borderRadius: 8, borderColor: '#e2e8f0' }}
                  >
                    <div style={{ background: '#f8fafc', padding: 24, borderRadius: 8, border: '1px dashed #cbd5e1', textAlign: 'center' }}>
                      <Upload.Dragger
                        beforeUpload={handleUploadRestore}
                        showUploadList={false}
                        accept=".sql.gz,.sql"
                        style={{ background: 'transparent', padding: '16px 0' }}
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
                  </Card>

                  {/* Section 2: Quick Restore from Existing Snapshots */}
                  {backups.length > 0 && (
                    <Card
                      type="inner"
                      title={
                        <Space align="center">
                          <DatabaseOutlined style={{ color: '#0284c7' }} />
                          <span style={{ fontWeight: 600 }}>Quick Restore from Local Snapshot History</span>
                        </Space>
                      }
                      style={{ borderRadius: 8, borderColor: '#e2e8f0' }}
                    >
                      <Paragraph style={{ fontSize: 13, color: '#475569' }}>
                        Select any existing local snapshot to restore the database to that point in time:
                      </Paragraph>

                      <Table
                        size="small"
                        dataSource={backups.slice(0, 5)}
                        rowKey="filename"
                        pagination={false}
                        className="betterlab-table-bordered"
                        scroll={{ x: 'max-content' }}
                        columns={[
                          {
                            title: 'Backup Name',
                            dataIndex: 'filename',
                            key: 'filename',
                            render: (name: string) => <Text strong style={{ color: '#0369a1' }}>{name}</Text>,
                          },
                          {
                            title: 'Date & Time',
                            dataIndex: 'created_at',
                            key: 'created_at',
                            render: (d: string) => dayjs(d).format('DD-MMM-YYYY, hh:mm A'),
                          },
                          {
                            title: 'Size',
                            dataIndex: 'size_formatted',
                            key: 'size_formatted',
                            render: (sz: string) => <Tag color="cyan">{sz}</Tag>,
                          },
                          {
                            title: 'Action',
                            key: 'restore_action',
                            render: (_: any, record: BackupRecord) => (
                              <Button
                                danger
                                size="small"
                                icon={<ReloadOutlined />}
                                onClick={() => handleRestoreLocal(record)}
                                loading={actionLoading}
                              >
                                Restore This Snapshot
                              </Button>
                            ),
                          },
                        ]}
                      />
                    </Card>
                  )}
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
        zIndex={1400}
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
