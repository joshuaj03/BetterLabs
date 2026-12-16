import React, { useState, useEffect } from 'react';
import {
  Card,
  Row,
  Col,
  Button,
  Select,
  Input,
  InputNumber,
  Switch,
  Space,
  Tag,
  Typography,
  Divider,
  Tooltip,
  Modal,
  message,
  Popconfirm,
  Radio,
  Slider,
  Form,
} from 'antd';
import {
  PrinterOutlined,
  SaveOutlined,
  ReloadOutlined,
  PlusOutlined,
  DeleteOutlined,
  StarOutlined,
  EyeOutlined,
  BoldOutlined,
  ItalicOutlined,
  UnderlineOutlined,
  AlignLeftOutlined,
  AlignCenterOutlined,
  AlignRightOutlined,
  BorderOutlined,
  FileTextOutlined,
  SettingOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import {
  getPrintTemplates,
  createPrintTemplate,
  updatePrintTemplate,
  setDefaultPrintTemplate,
  resetFactoryPrintTemplates,
  deletePrintTemplate,
  type PrintTemplate,
  type PrintTemplateElement,
} from '../api/client';

const { Text } = Typography;

// Paper dimension presets (in mm)
const PAPER_PRESETS: Record<string, { width: number; height: number }> = {
  A4: { width: 210.0, height: 297.0 },
  A5: { width: 148.0, height: 210.0 }, // Portrait: 148x210, Landscape: 210x148
  Letter: { width: 216.0, height: 279.0 },
};

// Available Dynamic Tokens
const BILL_TOKENS = [
  { key: 'bill_no', label: 'Bill #' },
  { key: 'date', label: 'Date & Time' },
  { key: 'patient_name', label: 'Patient Name' },
  { key: 'age_gender', label: 'Age & Gender' },
  { key: 'doctor_name', label: 'Doctor Name' },
  { key: 'hospital_name', label: 'Hospital / Clinic' },
  { key: 'total_amount', label: 'Net Amount (₹)' },
  { key: 'paid_amount', label: 'Paid Amount (₹)' },
  { key: 'due_amount', label: 'Balance Due (₹)' },
  { key: 'payment_mode', label: 'Payment Mode' },
  { key: 'syringe_amount', label: 'Syringe Amount (₹)' },
  { key: 'discount', label: 'Discount (₹)' },
  { key: 'lab_name', label: 'Lab Name' },
  { key: 'lab_address', label: 'Lab Address' },
  { key: 'lab_phone', label: 'Lab Phone' },
];

const RESULT_TOKENS = [
  { key: 'patient_name', label: 'Patient Name' },
  { key: 'age_gender', label: 'Age & Gender' },
  { key: 'bill_no', label: 'Bill #' },
  { key: 'doctor_name', label: 'Doctor Name' },
  { key: 'received_time', label: 'Received Time' },
  { key: 'report_time', label: 'Report Time' },
  { key: 'department_name', label: 'Department Name' },
  { key: 'reg_no', label: 'Registration #' },
  { key: 'technician_name', label: 'Technician Name' },
  { key: 'lab_name', label: 'Lab Name' },
  { key: 'lab_address', label: 'Lab Address' },
  { key: 'lab_phone', label: 'Lab Phone' },
];

export const PrintTemplateDesigner: React.FC = () => {
  const [templateType, setTemplateType] = useState<'bill' | 'result'>('bill');
  const [templates, setTemplates] = useState<PrintTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<PrintTemplate | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Selected element for property inspector
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  // Canvas zoom scale (pixels per mm)
  // Baseline: 1mm = 3.0px on 100% zoom
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const scale = (3.0 * zoomLevel) / 100;

  // Dragging state
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartPos, setDragStartPos] = useState<{ mouseX: number; mouseY: number; elemX: number; elemY: number } | null>(null);

  // Modal for creating new preset
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newForm] = Form.useForm();

  // Test Print Preview Modal
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  // Multi-page view simulation (Page 1 vs Page 2)
  const [previewPage, setPreviewPage] = useState<number>(1);

  // Load Templates
  const loadTemplates = async (typeToLoad = templateType) => {
    setLoading(true);
    try {
      const data = await getPrintTemplates(typeToLoad);
      setTemplates(data);
      if (data.length > 0) {
        // Select default or first
        const def = data.find((t) => t.is_default) || data[0];
        setSelectedTemplate(def);
        setSelectedElementId(null);
      } else {
        setSelectedTemplate(null);
      }
    } catch {
      message.error('Failed to load print templates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates(templateType);
  }, [templateType]);

  // Handle Template Switch
  const handleSelectTemplate = (templateId: number) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (tpl) {
      setSelectedTemplate(tpl);
      setSelectedElementId(null);
    }
  };

  // Set Active Default
  const handleSetDefault = async () => {
    if (!selectedTemplate) return;
    try {
      await setDefaultPrintTemplate(selectedTemplate.id);
      message.success(`"${selectedTemplate.name}" is now the active default print template!`);
      loadTemplates();
    } catch {
      message.error('Failed to set active template.');
    }
  };

  // Save Template Changes
  const handleSave = async () => {
    if (!selectedTemplate) return;
    setSaving(true);
    try {
      await updatePrintTemplate(selectedTemplate.id, selectedTemplate);
      message.success(`Print template "${selectedTemplate.name}" saved successfully!`);
      // Update local array
      setTemplates((prev) =>
        prev.map((t) => (t.id === selectedTemplate.id ? selectedTemplate : t))
      );
    } catch {
      message.error('Failed to save print template.');
    } finally {
      setSaving(false);
    }
  };

  // Reset to Factory Standard
  const handleResetDefaults = async () => {
    setLoading(true);
    try {
      const data = await resetFactoryPrintTemplates();
      message.success('Print templates restored to verified TDC factory standard presets!');
      const filtered = data.filter((t) => t.template_type === templateType);
      setTemplates(filtered);
      if (filtered.length > 0) {
        setSelectedTemplate(filtered.find((t) => t.is_default) || filtered[0]);
        setSelectedElementId(null);
      }
    } catch {
      message.error('Failed to reset factory templates.');
    } finally {
      setLoading(false);
    }
  };

  // Delete Template
  const handleDeleteTemplate = async () => {
    if (!selectedTemplate) return;
    try {
      await deletePrintTemplate(selectedTemplate.id);
      message.success('Template deleted.');
      loadTemplates();
    } catch (e: any) {
      message.error(e.response?.data?.detail || 'Failed to delete template.');
    }
  };

  // Create New Preset
  const handleCreateNew = async (values: any) => {
    try {
      const paper = values.paper_size;
      let width = 210.0;
      let height = 297.0;
      if (paper === 'A5') {
        width = values.orientation === 'landscape' ? 210.0 : 148.0;
        height = values.orientation === 'landscape' ? 148.0 : 210.0;
      } else if (paper === 'Letter') {
        width = 216.0;
        height = 279.0;
      } else if (paper === 'Custom') {
        width = Number(values.width_mm || 200.0);
        height = Number(values.height_mm || 140.0);
      }

      // Clone elements from existing template if requested
      const baseElements = values.clone_from_current && selectedTemplate
        ? JSON.parse(JSON.stringify(selectedTemplate.elements))
        : [];
      const baseTableConfig = values.clone_from_current && selectedTemplate
        ? JSON.parse(JSON.stringify(selectedTemplate.table_config))
        : {};

      const newTpl = await createPrintTemplate({
        template_type: templateType,
        name: values.name.trim(),
        description: values.description?.trim(),
        is_default: false,
        paper_size: paper,
        width_mm: width,
        height_mm: height,
        orientation: values.orientation || 'portrait',
        is_preprinted: values.is_preprinted || false,
        preprinted_header_height_mm: Number(values.preprinted_header_height_mm || 35.0),
        preprinted_footer_height_mm: Number(values.preprinted_footer_height_mm || 20.0),
        max_rows_per_page: Number(values.max_rows_per_page || 10),
        elements: baseElements,
        table_config: baseTableConfig,
      });

      message.success(`Created new template "${newTpl.name}"!`);
      setNewModalOpen(false);
      newForm.resetFields();
      await loadTemplates();
      setSelectedTemplate(newTpl);
    } catch {
      message.error('Failed to create new template.');
    }
  };

  // Update Geometry / Paper Settings
  const updateGeometry = (updates: Partial<PrintTemplate>) => {
    if (!selectedTemplate) return;
    let newWidth = selectedTemplate.width_mm;
    let newHeight = selectedTemplate.height_mm;

    if (updates.paper_size && updates.paper_size !== 'Custom') {
      const preset = PAPER_PRESETS[updates.paper_size];
      if (preset) {
        const isLandscape = (updates.orientation || selectedTemplate.orientation) === 'landscape';
        newWidth = isLandscape ? Math.max(preset.width, preset.height) : Math.min(preset.width, preset.height);
        newHeight = isLandscape ? Math.min(preset.width, preset.height) : Math.max(preset.width, preset.height);
      }
    } else if (updates.orientation) {
      if (updates.orientation === 'landscape' && selectedTemplate.width_mm < selectedTemplate.height_mm) {
        newWidth = selectedTemplate.height_mm;
        newHeight = selectedTemplate.width_mm;
      } else if (updates.orientation === 'portrait' && selectedTemplate.width_mm > selectedTemplate.height_mm) {
        newWidth = selectedTemplate.height_mm;
        newHeight = selectedTemplate.width_mm;
      }
    }

    setSelectedTemplate({
      ...selectedTemplate,
      ...updates,
      width_mm: updates.width_mm || newWidth,
      height_mm: updates.height_mm || newHeight,
    });
  };

  // Add Element to Canvas
  const handleAddElement = (type: 'text' | 'dynamic_token' | 'line' | 'box', tokenKey?: string, tokenLabel?: string) => {
    if (!selectedTemplate) return;
    const newId = `elem_${Date.now()}`;
    const newElement: PrintTemplateElement = {
      id: newId,
      type,
      field_key: tokenKey,
      label: tokenLabel,
      static_text: type === 'text' ? 'New Text Box' : undefined,
      x_mm: 15.0,
      y_mm: 50.0,
      width_mm: type === 'line' ? 150.0 : 60.0,
      height_mm: type === 'line' ? 1.0 : type === 'box' ? 25.0 : 6.0,
      style: {
        fontSize: 10,
        fontWeight: 'normal',
        textAlign: 'left',
        color: '#000000',
        border: type === 'box' ? '1px solid #000000' : type === 'line' ? 'none' : 'none',
        borderTop: type === 'line' ? '1px solid #000000' : undefined,
      },
      visibility: true,
    };

    setSelectedTemplate({
      ...selectedTemplate,
      elements: [...selectedTemplate.elements, newElement],
    });
    setSelectedElementId(newId);
    message.info(`Added ${tokenLabel || type} to page.`);
  };

  // Update Element Properties
  const updateElement = (id: string, updates: Partial<PrintTemplateElement>) => {
    if (!selectedTemplate) return;
    setSelectedTemplate({
      ...selectedTemplate,
      elements: selectedTemplate.elements.map((el) =>
        el.id === id ? { ...el, ...updates, style: { ...el.style, ...updates.style } } : el
      ),
    });
  };

  // Delete Element
  const handleDeleteElement = (id: string) => {
    if (!selectedTemplate) return;
    setSelectedTemplate({
      ...selectedTemplate,
      elements: selectedTemplate.elements.filter((el) => el.id !== id),
    });
    if (selectedElementId === id) setSelectedElementId(null);
  };

  // Mouse Dragging on Canvas
  const handleMouseDown = (e: React.MouseEvent, elem: PrintTemplateElement) => {
    e.stopPropagation();
    setSelectedElementId(elem.id);
    setIsDragging(true);
    setDragStartPos({
      mouseX: e.clientX,
      mouseY: e.clientY,
      elemX: elem.x_mm,
      elemY: elem.y_mm,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !dragStartPos || !selectedElementId || !selectedTemplate) return;
    const deltaX_px = e.clientX - dragStartPos.mouseX;
    const deltaY_px = e.clientY - dragStartPos.mouseY;

    // Convert pixels to mm
    const deltaX_mm = deltaX_px / scale;
    const deltaY_mm = deltaY_px / scale;

    const newX = Math.max(0, Math.round((dragStartPos.elemX + deltaX_mm) * 2) / 2); // 0.5mm snapping
    const newY = Math.max(0, Math.round((dragStartPos.elemY + deltaY_mm) * 2) / 2);

    updateElement(selectedElementId, { x_mm: newX, y_mm: newY });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDragStartPos(null);
  };

  // Keyboard Arrow Key nudge for precision adjustments
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!selectedElementId || !selectedTemplate) return;
    const step = e.shiftKey ? 5.0 : 1.0;
    const current = selectedTemplate.elements.find((el) => el.id === selectedElementId);
    if (!current) return;

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      updateElement(selectedElementId, { x_mm: Math.max(0, current.x_mm - step) });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      updateElement(selectedElementId, { x_mm: current.x_mm + step });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      updateElement(selectedElementId, { y_mm: Math.max(0, current.y_mm - step) });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      updateElement(selectedElementId, { y_mm: current.y_mm + step });
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if ((e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'TEXTAREA') {
        e.preventDefault();
        handleDeleteElement(selectedElementId);
      }
    }
  };

  const selectedElement = selectedTemplate?.elements.find((el) => el.id === selectedElementId);
  const isTableSelected = selectedElement?.type === 'table';

  // Sample tests for preview simulation
  const sampleBillTests = [
    { sr: 1, name: 'FASTING BLOOD SUGAR (FBS)', amount: '50.00' },
    { sr: 2, name: 'POST PRANDIAL BLOOD SUGAR (PPBS)', amount: '50.00' },
    { sr: 3, name: 'COMPLETE BLOOD COUNT (CBC)', amount: '180.00' },
    { sr: 4, name: 'LIPID PROFILE COMPREHENSIVE', amount: '450.00' },
    { sr: 5, name: 'SGPT / ALT ENZYME', amount: '120.00' },
    { sr: 6, name: 'SGOT / AST ENZYME', amount: '120.00' },
    { sr: 7, name: 'SERUM CREATININE WITH eGFR', amount: '110.00' },
    { sr: 8, name: 'BLOOD UREA NITROGEN', amount: '90.00' },
    { sr: 9, name: 'SERUM URIC ACID', amount: '100.00' },
    { sr: 10, name: 'SERUM ELECTROLYTES (NA/K/CL)', amount: '280.00' },
    { sr: 11, name: 'THYROID STIMULATING HORMONE (TSH)', amount: '150.00' },
    { sr: 12, name: 'URINE ROUTINE EXAMINATION', amount: '70.00' },
  ];

  const maxRows = selectedTemplate?.max_rows_per_page || 8;
  const totalPages = Math.ceil(sampleBillTests.length / maxRows);
  const currentTests = sampleBillTests.slice((previewPage - 1) * maxRows, previewPage * maxRows);

  return (
    <div onKeyDown={handleKeyDown} tabIndex={0} style={{ outline: 'none' }}>
      {/* HEADER CONTROLS CARD */}
      <Card
        bordered={false}
        style={{
          marginBottom: 16,
          background: '#ffffff',
          boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)',
        }}
      >
        <Row gutter={[16, 16]} align="middle" justify="space-between">
          <Col xs={24} md={10}>
            <Space size="middle" wrap>
              <Radio.Group
                value={templateType}
                onChange={(e) => setTemplateType(e.target.value)}
                buttonStyle="solid"
              >
                <Radio.Button value="bill">
                  <FileTextOutlined style={{ marginRight: 6 }} />
                  Billing Cash Slips
                </Radio.Button>
                <Radio.Button value="result">
                  <PrinterOutlined style={{ marginRight: 6 }} />
                  Diagnostic Reports
                </Radio.Button>
              </Radio.Group>

              <Select
                style={{ width: 260 }}
                loading={loading}
                value={selectedTemplate?.id}
                onChange={handleSelectTemplate}
                options={templates.map((t) => ({
                  value: t.id,
                  label: (
                    <Space>
                      <span>{t.name}</span>
                      {t.is_default && <Tag color="green">Active Default</Tag>}
                    </Space>
                  ),
                }))}
              />
            </Space>
          </Col>

          <Col xs={24} md={14} style={{ textAlign: 'right' }}>
            <Space wrap>
              {selectedTemplate && !selectedTemplate.is_default && (
                <Button icon={<StarOutlined />} onClick={handleSetDefault}>
                  Set as Active Default
                </Button>
              )}
              {selectedTemplate?.is_default && (
                <Tag color="success" icon={<CheckCircleOutlined />} style={{ padding: '4px 8px' }}>
                  Current Print Default
                </Tag>
              )}

              <Button icon={<PlusOutlined />} onClick={() => setNewModalOpen(true)}>
                New Preset
              </Button>

              <Popconfirm
                title="Reset to Factory Standards?"
                description="This will restore official TDC Medical Laboratory print presets for bills and results."
                onConfirm={handleResetDefaults}
                okText="Yes, Reset"
                cancelText="Cancel"
              >
                <Button icon={<ReloadOutlined />}>Reset Factory</Button>
              </Popconfirm>

              {selectedTemplate && !selectedTemplate.is_default && templates.length > 1 && (
                <Popconfirm
                  title={`Delete preset "${selectedTemplate.name}"?`}
                  description="Are you sure you want to permanently delete this print preset?"
                  onConfirm={handleDeleteTemplate}
                  okText="Yes, Delete"
                  cancelText="Cancel"
                >
                  <Button danger icon={<DeleteOutlined />}>
                    Delete
                  </Button>
                </Popconfirm>
              )}

              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={saving}
                onClick={handleSave}
                style={{ background: '#0284c7' }}
              >
                Save Layout
              </Button>

              <Button
                type="primary"
                ghost
                icon={<EyeOutlined />}
                onClick={() => setPreviewModalOpen(true)}
              >
                Test Print
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* PAPER GEOMETRY & SETTINGS TOOLBAR */}
      {selectedTemplate && (
        <Card
          bordered={false}
          size="small"
          style={{
            marginBottom: 16,
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
          }}
        >
          <Row gutter={[16, 12]} align="middle">
            <Col xs={24} sm={12} md={6}>
              <Space>
                <Text strong style={{ fontSize: 12 }}>Paper:</Text>
                <Select
                  size="small"
                  style={{ width: 140 }}
                  value={selectedTemplate.paper_size}
                  onChange={(val) => updateGeometry({ paper_size: val })}
                  options={[
                    { label: 'A4 (210 × 297 mm)', value: 'A4' },
                    { label: 'A5 (148 × 210 mm)', value: 'A5' },
                    { label: 'Letter (216 × 279 mm)', value: 'Letter' },
                    { label: 'Custom Dimension...', value: 'Custom' },
                  ]}
                />
              </Space>
            </Col>

            {selectedTemplate.paper_size === 'Custom' && (
              <Col xs={24} sm={12} md={6}>
                <Space size="small">
                  <Text style={{ fontSize: 11 }}>W:</Text>
                  <InputNumber
                    size="small"
                    min={50}
                    max={500}
                    value={selectedTemplate.width_mm}
                    onChange={(v) => updateGeometry({ width_mm: v || 200 })}
                    addonAfter="mm"
                    style={{ width: 95 }}
                  />
                  <Text style={{ fontSize: 11 }}>H:</Text>
                  <InputNumber
                    size="small"
                    min={50}
                    max={500}
                    value={selectedTemplate.height_mm}
                    onChange={(v) => updateGeometry({ height_mm: v || 140 })}
                    addonAfter="mm"
                    style={{ width: 95 }}
                  />
                </Space>
              </Col>
            )}

            <Col xs={24} sm={12} md={4}>
              <Space>
                <Text strong style={{ fontSize: 12 }}>Orientation:</Text>
                <Radio.Group
                  size="small"
                  value={selectedTemplate.orientation}
                  onChange={(e) => updateGeometry({ orientation: e.target.value })}
                >
                  <Radio.Button value="portrait">Portrait</Radio.Button>
                  <Radio.Button value="landscape">Landscape</Radio.Button>
                </Radio.Group>
              </Space>
            </Col>

            <Col xs={24} sm={12} md={5}>
              <Space>
                <Tooltip title="If ON, software leaves blank header & footer so it prints accurately onto pre-printed stationery.">
                  <Text strong style={{ fontSize: 12 }}>Pre-printed Stationery:</Text>
                </Tooltip>
                <Switch
                  size="small"
                  checked={selectedTemplate.is_preprinted}
                  onChange={(chk) => setSelectedTemplate({ ...selectedTemplate, is_preprinted: chk })}
                />
              </Space>
            </Col>

            <Col xs={24} sm={12} md={3}>
              <Space>
                <Tooltip title="When a bill or result report has more than this number of items, it automatically continues on a new page.">
                  <Text strong style={{ fontSize: 12 }}>Max Rows:</Text>
                </Tooltip>
                <InputNumber
                  size="small"
                  min={1}
                  max={40}
                  value={selectedTemplate.max_rows_per_page}
                  onChange={(v) => setSelectedTemplate({ ...selectedTemplate, max_rows_per_page: v || 10 })}
                  style={{ width: 65 }}
                />
              </Space>
            </Col>
          </Row>

          {/* Conditional Pre-printed Blank Heights */}
          {selectedTemplate.is_preprinted && (
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed #cbd5e1' }}>
              <Space size="large" wrap>
                <Space>
                  <Text type="secondary" style={{ fontSize: 12 }}>Header Blank Space:</Text>
                  <InputNumber
                    size="small"
                    min={0}
                    max={120}
                    value={selectedTemplate.preprinted_header_height_mm}
                    onChange={(v) => setSelectedTemplate({ ...selectedTemplate, preprinted_header_height_mm: v || 0 })}
                    addonAfter="mm"
                    style={{ width: 100 }}
                  />
                </Space>
                <Space>
                  <Text type="secondary" style={{ fontSize: 12 }}>Footer Blank Space:</Text>
                  <InputNumber
                    size="small"
                    min={0}
                    max={100}
                    value={selectedTemplate.preprinted_footer_height_mm}
                    onChange={(v) => setSelectedTemplate({ ...selectedTemplate, preprinted_footer_height_mm: v || 0 })}
                    addonAfter="mm"
                    style={{ width: 100 }}
                  />
                </Space>
                <Text type="secondary" style={{ fontSize: 11, color: '#0369a1' }}>
                  ℹ️ Shaded yellow zones on the canvas show pre-printed stationery boundaries.
                </Text>
              </Space>
            </div>
          )}
        </Card>
      )}

      {/* MAIN DESIGNER WORKSPACE (PALETTE + CANVAS + INSPECTOR) */}
      {selectedTemplate && (
        <Row gutter={16}>
          {/* LEFT PALETTE: INSERT TOKENS & ELEMENTS */}
          <Col xs={24} lg={5}>
            <Card
              title={<Space><PlusOutlined /><span>Insert Fields</span></Space>}
              size="small"
              bordered={false}
              style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 16 }}
            >
              <div style={{ marginBottom: 12 }}>
                <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                  Dynamic Patient & Lab Fields:
                </Text>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 280, overflowY: 'auto' }}>
                  {(templateType === 'bill' ? BILL_TOKENS : RESULT_TOKENS).map((t) => (
                    <Button
                      key={t.key}
                      size="small"
                      style={{ textAlign: 'left', fontSize: 11, height: 26 }}
                      onClick={() => handleAddElement('dynamic_token', t.key, t.label)}
                    >
                      + {t.label}
                    </Button>
                  ))}
                </div>
              </div>

              <Divider style={{ margin: '12px 0' }} />

              <div>
                <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                  Static Text & Shapes:
                </Text>
                <Space orientation="vertical" style={{ width: '100%' }}>
                  <Button
                    size="small"
                    block
                    icon={<FileTextOutlined />}
                    onClick={() => handleAddElement('text')}
                  >
                    + Custom Text Box
                  </Button>
                  <Button
                    size="small"
                    block
                    onClick={() => handleAddElement('line')}
                  >
                    + Divider Line
                  </Button>
                  <Button
                    size="small"
                    block
                    icon={<BorderOutlined />}
                    onClick={() => handleAddElement('box')}
                  >
                    + Box / Border Boundary
                  </Button>
                </Space>
              </div>

              <Divider style={{ margin: '12px 0' }} />

              {/* Zoom Controls */}
              <div style={{ textAlign: 'center' }}>
                <Text type="secondary" style={{ fontSize: 11 }}>Canvas Zoom: {zoomLevel}%</Text>
                <Slider
                  min={50}
                  max={150}
                  value={zoomLevel}
                  onChange={(v) => setZoomLevel(v)}
                />
              </div>
            </Card>
          </Col>

          {/* CENTER: INTERACTIVE CANVAS */}
          <Col xs={24} lg={13}>
            <Card
              bordered={false}
              size="small"
              title={
                <Row justify="space-between" align="middle">
                  <Col>
                    <Space>
                      <Text strong>{selectedTemplate.name}</Text>
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        ({selectedTemplate.width_mm} × {selectedTemplate.height_mm} mm)
                      </Text>
                    </Space>
                  </Col>
                  <Col>
                    {totalPages > 1 && (
                      <Radio.Group
                        size="small"
                        value={previewPage}
                        onChange={(e) => setPreviewPage(e.target.value)}
                      >
                        <Radio.Button value={1}>Page 1</Radio.Button>
                        <Radio.Button value={2}>Page 2 (Continuation)</Radio.Button>
                      </Radio.Group>
                    )}
                  </Col>
                </Row>
              }
              style={{
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                marginBottom: 16,
                background: '#e2e8f0',
                overflowX: 'auto',
                display: 'flex',
                justifyContent: 'center',
                padding: 16,
              }}
            >
              {/* CANVAS SHEET */}
              <div
                style={{
                  width: selectedTemplate.width_mm * scale,
                  height: selectedTemplate.height_mm * scale,
                  background: '#ffffff',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                  position: 'relative',
                  overflow: 'hidden',
                  userSelect: 'none',
                  margin: '0 auto',
                  backgroundImage:
                    'radial-gradient(#e2e8f0 1px, transparent 1px), radial-gradient(#e2e8f0 1px, #ffffff 1px)',
                  backgroundSize: `${10 * scale}px ${10 * scale}px`, // 10mm grid
                  backgroundPosition: '0 0, 5px 5px',
                }}
                onClick={() => setSelectedElementId(null)}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
              >
                {/* PRE-PRINTED STATIONERY SHADED ZONES */}
                {selectedTemplate.is_preprinted && (
                  <>
                    {/* Header stationery zone */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: selectedTemplate.preprinted_header_height_mm * scale,
                        background: 'rgba(254, 240, 138, 0.35)',
                        borderBottom: '1px dashed #ca8a04',
                        pointerEvents: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 11,
                        color: '#854d0e',
                        fontWeight: 500,
                      }}
                    >
                      Pre-printed Stationery Header Zone ({selectedTemplate.preprinted_header_height_mm}mm blank)
                    </div>

                    {/* Footer stationery zone */}
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        left: 0,
                        width: '100%',
                        height: selectedTemplate.preprinted_footer_height_mm * scale,
                        background: 'rgba(254, 240, 138, 0.35)',
                        borderTop: '1px dashed #ca8a04',
                        pointerEvents: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 11,
                        color: '#854d0e',
                        fontWeight: 500,
                      }}
                    >
                      Pre-printed Stationery Footer Zone ({selectedTemplate.preprinted_footer_height_mm}mm blank)
                    </div>
                  </>
                )}

                {/* RENDER ELEMENTS */}
                {selectedTemplate.elements.map((elem) => {
                  const isSelected = elem.id === selectedElementId;
                  const isTable = elem.type === 'table';

                  return (
                    <div
                      key={elem.id}
                      onMouseDown={(e) => handleMouseDown(e, elem)}
                      style={{
                        position: 'absolute',
                        left: elem.x_mm * scale,
                        top: elem.y_mm * scale,
                        width: elem.width_mm * scale,
                        height: elem.height_mm * scale,
                        border: isSelected
                          ? '2px solid #0284c7'
                          : elem.style?.border || '1px dashed rgba(0,0,0,0.15)',
                        borderTop: elem.style?.borderTop,
                        borderBottom: elem.style?.borderBottom,
                        background: elem.style?.backgroundColor || (isTable ? '#ffffff' : 'transparent'),
                        cursor: isDragging && isSelected ? 'grabbing' : 'grab',
                        padding: '2px 4px',
                        fontSize: `${(elem.style?.fontSize || 10) * (scale / 3.0)}px`,
                        fontWeight: elem.style?.fontWeight || 'normal',
                        fontStyle: elem.style?.fontStyle || 'normal',
                        textDecoration: elem.style?.textDecoration || 'none',
                        textAlign: (elem.style?.textAlign as any) || 'left',
                        color: elem.style?.color || '#000000',
                        boxSizing: 'border-box',
                        overflow: 'hidden',
                        zIndex: isSelected ? 10 : 2,
                      }}
                    >
                      {/* Selection handle indicators */}
                      {isSelected && (
                        <>
                          <div
                            style={{
                              position: 'absolute',
                              right: -4,
                              bottom: -4,
                              width: 8,
                              height: 8,
                              background: '#0284c7',
                              cursor: 'se-resize',
                            }}
                          />
                          <div
                            style={{
                              position: 'absolute',
                              top: -16,
                              left: 0,
                              background: '#0284c7',
                              color: '#fff',
                              fontSize: 9,
                              padding: '1px 4px',
                              borderRadius: 2,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            X: {elem.x_mm}mm, Y: {elem.y_mm}mm
                          </div>
                        </>
                      )}

                      {/* Content rendering based on type */}
                      {elem.type === 'dynamic_token' && (
                        <span>
                          {elem.label && <span style={{ opacity: 0.7, marginRight: 4 }}>{elem.label}</span>}
                          <strong>[Sample {elem.field_key}]</strong>
                        </span>
                      )}

                      {elem.type === 'text' && <span>{elem.static_text}</span>}

                      {elem.type === 'line' && <div style={{ width: '100%', height: '100%' }} />}

                      {elem.type === 'box' && <div style={{ width: '100%', height: '100%' }} />}

                      {/* Dynamic Table Simulation */}
                      {elem.type === 'table' && (
                        <div style={{ width: '100%', height: '100%', overflow: 'hidden' }}>
                          <table
                            style={{
                              width: '100%',
                              borderCollapse: 'collapse',
                              fontSize: `${(selectedTemplate.table_config.font_size_pt || 9.5) * (scale / 3.0)}px`,
                            }}
                          >
                            {selectedTemplate.table_config.show_header !== false && (
                              <thead>
                                <tr
                                  style={{
                                    background: selectedTemplate.table_config.header_background || '#f1f5f9',
                                    borderBottom: '1px solid #94a3b8',
                                  }}
                                >
                                  {(selectedTemplate.table_config.columns || []).map((col, idx) => (
                                    <th
                                      key={idx}
                                      style={{
                                        width: `${col.width_pct}%`,
                                        textAlign: (col.align as any) || 'left',
                                        padding: '2px 4px',
                                      }}
                                    >
                                      {col.title}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                            )}
                            <tbody>
                              {currentTests.map((t, idx) => (
                                <tr
                                  key={idx}
                                  style={{
                                    borderBottom:
                                      selectedTemplate.table_config.border_style === 'horizontal_lines' ||
                                      selectedTemplate.table_config.border_style === 'grid'
                                        ? '1px solid #e2e8f0'
                                        : 'none',
                                    height: `${(selectedTemplate.table_config.row_height_mm || 6.5) * scale}px`,
                                  }}
                                >
                                  {templateType === 'bill' ? (
                                    <>
                                      <td style={{ width: '10%', padding: '1px 4px' }}>{t.sr}</td>
                                      <td style={{ width: '68%', padding: '1px 4px' }}>{t.name}</td>
                                      <td style={{ width: '22%', textAlign: 'right', padding: '1px 4px' }}>
                                        ₹{t.amount}
                                      </td>
                                    </>
                                  ) : (
                                    <>
                                      <td style={{ width: '45%', padding: '1px 4px' }}>{t.name}</td>
                                      <td style={{ width: '25%', padding: '1px 4px' }}>102 mg/dL</td>
                                      <td style={{ width: '30%', padding: '1px 4px' }}>70 - 110 mg/dL</td>
                                    </>
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>

                          {totalPages > 1 && (
                            <div style={{ textAlign: 'center', marginTop: 4, fontSize: 10, color: '#64748b' }}>
                              — Page {previewPage} of {totalPages} (Continuation supported) —
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          </Col>

          {/* RIGHT PROPERTY INSPECTOR */}
          <Col xs={24} lg={6}>
            <Card
              title={
                <Space>
                  <SettingOutlined />
                  <span>
                    {isTableSelected
                      ? 'Table Configuration'
                      : selectedElement
                      ? 'Element Properties'
                      : 'Selection Inspector'}
                  </span>
                </Space>
              }
              size="small"
              bordered={false}
              style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 16 }}
            >
              {selectedElement ? (
                <div>
                  {/* Title / Field Name */}
                  <div style={{ marginBottom: 10 }}>
                    <Text strong style={{ fontSize: 12 }}>Item: </Text>
                    <Tag color="blue">{selectedElement.label || selectedElement.type}</Tag>
                    {selectedElement.field_key && (
                      <Tag color="cyan">{`{{${selectedElement.field_key}}}`}</Tag>
                    )}
                  </div>

                  {/* Static text edit */}
                  {selectedElement.type === 'text' && (
                    <div style={{ marginBottom: 12 }}>
                      <Text strong style={{ fontSize: 12 }}>Text Content:</Text>
                      <Input
                        size="small"
                        value={selectedElement.static_text}
                        onChange={(e) => updateElement(selectedElement.id, { static_text: e.target.value })}
                        style={{ marginTop: 4 }}
                      />
                    </div>
                  )}

                  {/* Position & Size */}
                  <div style={{ marginBottom: 12 }}>
                    <Text strong style={{ fontSize: 12 }}>Geometry (in mm):</Text>
                    <Row gutter={8} style={{ marginTop: 4 }}>
                      <Col span={12}>
                        <InputNumber
                          size="small"
                          addonBefore="X"
                          value={selectedElement.x_mm}
                          onChange={(v) => updateElement(selectedElement.id, { x_mm: v || 0 })}
                          style={{ width: '100%' }}
                        />
                      </Col>
                      <Col span={12}>
                        <InputNumber
                          size="small"
                          addonBefore="Y"
                          value={selectedElement.y_mm}
                          onChange={(v) => updateElement(selectedElement.id, { y_mm: v || 0 })}
                          style={{ width: '100%' }}
                        />
                      </Col>
                    </Row>
                    <Row gutter={8} style={{ marginTop: 6 }}>
                      <Col span={12}>
                        <InputNumber
                          size="small"
                          addonBefore="W"
                          value={selectedElement.width_mm}
                          onChange={(v) => updateElement(selectedElement.id, { width_mm: v || 10 })}
                          style={{ width: '100%' }}
                        />
                      </Col>
                      <Col span={12}>
                        <InputNumber
                          size="small"
                          addonBefore="H"
                          value={selectedElement.height_mm}
                          onChange={(v) => updateElement(selectedElement.id, { height_mm: v || 5 })}
                          style={{ width: '100%' }}
                        />
                      </Col>
                    </Row>
                  </div>

                  <Divider style={{ margin: '10px 0' }} />

                  {/* Typography Formatting */}
                  <div style={{ marginBottom: 12 }}>
                    <Text strong style={{ fontSize: 12 }}>Typography & Style:</Text>
                    <Row gutter={8} style={{ marginTop: 6 }} align="middle">
                      <Col span={12}>
                        <InputNumber
                          size="small"
                          addonBefore="Size"
                          min={6}
                          max={36}
                          value={selectedElement.style?.fontSize || 10}
                          onChange={(v) =>
                            updateElement(selectedElement.id, {
                              style: { ...selectedElement.style, fontSize: v || 10 },
                            })
                          }
                          style={{ width: '100%' }}
                        />
                      </Col>
                      <Col span={12}>
                        <Space>
                          <Button
                            size="small"
                            type={selectedElement.style?.fontWeight === 'bold' ? 'primary' : 'default'}
                            icon={<BoldOutlined />}
                            onClick={() =>
                              updateElement(selectedElement.id, {
                                style: {
                                  ...selectedElement.style,
                                  fontWeight: selectedElement.style?.fontWeight === 'bold' ? 'normal' : 'bold',
                                },
                              })
                            }
                          />
                          <Button
                            size="small"
                            type={selectedElement.style?.fontStyle === 'italic' ? 'primary' : 'default'}
                            icon={<ItalicOutlined />}
                            onClick={() =>
                              updateElement(selectedElement.id, {
                                style: {
                                  ...selectedElement.style,
                                  fontStyle: selectedElement.style?.fontStyle === 'italic' ? 'normal' : 'italic',
                                },
                              })
                            }
                          />
                          <Button
                            size="small"
                            type={selectedElement.style?.textDecoration === 'underline' ? 'primary' : 'default'}
                            icon={<UnderlineOutlined />}
                            onClick={() =>
                              updateElement(selectedElement.id, {
                                style: {
                                  ...selectedElement.style,
                                  textDecoration:
                                    selectedElement.style?.textDecoration === 'underline' ? 'none' : 'underline',
                                },
                              })
                            }
                          />
                        </Space>
                      </Col>
                    </Row>

                    {/* Text Alignment */}
                    <div style={{ marginTop: 8 }}>
                      <Radio.Group
                        size="small"
                        value={selectedElement.style?.textAlign || 'left'}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            style: { ...selectedElement.style, textAlign: e.target.value },
                          })
                        }
                      >
                        <Radio.Button value="left"><AlignLeftOutlined /></Radio.Button>
                        <Radio.Button value="center"><AlignCenterOutlined /></Radio.Button>
                        <Radio.Button value="right"><AlignRightOutlined /></Radio.Button>
                      </Radio.Group>
                    </div>
                  </div>

                  <Divider style={{ margin: '10px 0' }} />

                  {/* Borders & Colors */}
                  <div style={{ marginBottom: 12 }}>
                    <Text strong style={{ fontSize: 12 }}>Borders & Boundary:</Text>
                    <Select
                      size="small"
                      style={{ width: '100%', marginTop: 4 }}
                      value={selectedElement.style?.border || 'none'}
                      onChange={(val) =>
                        updateElement(selectedElement.id, {
                          style: { ...selectedElement.style, border: val },
                        })
                      }
                      options={[
                        { label: 'None (No Border)', value: 'none' },
                        { label: 'Box Border (1px solid black)', value: '1px solid #000000' },
                        { label: 'Bottom Line Only', value: '0 0 1px 0 solid #000000' },
                        { label: 'Thick Box (2px solid black)', value: '2px solid #000000' },
                      ]}
                    />
                  </div>

                  {/* Actions */}
                  <div style={{ marginTop: 16 }}>
                    <Button
                      danger
                      size="small"
                      block
                      icon={<DeleteOutlined />}
                      onClick={() => handleDeleteElement(selectedElement.id)}
                    >
                      Delete Element
                    </Button>
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '30px 10px', color: '#94a3b8' }}>
                  <Text type="secondary">
                    Click any text box or table on the canvas to inspect and customize its exact position, size, borders, and typography.
                  </Text>
                </div>
              )}

              {/* TABLE CONFIGURATION BLOCK (If Table Selected) */}
              {isTableSelected && selectedTemplate && (
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
                  <Text strong style={{ fontSize: 12 }}>Table Style & Lines:</Text>
                  <Select
                    size="small"
                    style={{ width: '100%', marginTop: 4 }}
                    value={selectedTemplate.table_config.border_style || 'grid'}
                    onChange={(val) =>
                      setSelectedTemplate({
                        ...selectedTemplate,
                        table_config: { ...selectedTemplate.table_config, border_style: val },
                      })
                    }
                    options={[
                      { label: 'Grid (Full Table Borders)', value: 'grid' },
                      { label: 'Horizontal Lines Only', value: 'horizontal_lines' },
                      { label: 'None (Pre-printed stationery lines)', value: 'none' },
                    ]}
                  />

                  <div style={{ marginTop: 8 }}>
                    <Space>
                      <Text style={{ fontSize: 11 }}>Row Height:</Text>
                      <InputNumber
                        size="small"
                        min={4}
                        max={15}
                        value={selectedTemplate.table_config.row_height_mm || 6.5}
                        onChange={(v) =>
                          setSelectedTemplate({
                            ...selectedTemplate,
                            table_config: { ...selectedTemplate.table_config, row_height_mm: v || 6.5 },
                          })
                        }
                        addonAfter="mm"
                        style={{ width: 90 }}
                      />
                    </Space>
                  </div>
                </div>
              )}
            </Card>

            {/* QUICK ACTIONS CARD */}
            <Card size="small" bordered={false} style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
              <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.6 }}>
                <div><strong>Keyboard Shortcuts:</strong></div>
                <div>• Arrow Keys: Nudge 1mm</div>
                <div>• Shift + Arrow: Nudge 5mm</div>
                <div>• Delete: Remove selected field</div>
              </div>
            </Card>
          </Col>
        </Row>
      )}

      {/* CREATE NEW TEMPLATE MODAL */}
      <Modal
        title="Create New Print Template Preset"
        open={newModalOpen}
        onCancel={() => setNewModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={newForm} layout="vertical" onFinish={handleCreateNew}>
          <Form.Item
            name="name"
            label="Preset Name"
            rules={[{ required: true, message: 'Please enter a preset name' }]}
          >
            <Input placeholder="e.g. A5 Thermal Bill Slip, Pre-printed Stationary Result" />
          </Form.Item>

          <Form.Item name="description" label="Description">
            <Input placeholder="Optional notes for technicians and billing staff" />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="paper_size" label="Paper Size" initialValue="A5">
                <Select
                  options={[
                    { label: 'A4 (210 × 297 mm)', value: 'A4' },
                    { label: 'A5 (148 × 210 mm)', value: 'A5' },
                    { label: 'Letter (216 × 279 mm)', value: 'Letter' },
                    { label: 'Custom Dimensions...', value: 'Custom' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="orientation" label="Orientation" initialValue="landscape">
                <Select
                  options={[
                    { label: 'Landscape', value: 'landscape' },
                    { label: 'Portrait', value: 'portrait' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.paper_size !== curr.paper_size}
          >
            {({ getFieldValue }) =>
              getFieldValue('paper_size') === 'Custom' ? (
                <Row gutter={16}>
                  <Col span={12}>
                    <Form.Item name="width_mm" label="Width (mm)" initialValue={200}>
                      <InputNumber min={50} max={500} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="height_mm" label="Height (mm)" initialValue={140}>
                      <InputNumber min={50} max={500} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>
              ) : null
            }
          </Form.Item>

          <Form.Item
            name="is_preprinted"
            valuePropName="checked"
            initialValue={true}
          >
            <Switch /> <span style={{ marginLeft: 8 }}>Pre-printed Stationery Mode (hide logo & header)</span>
          </Form.Item>

          <Form.Item
            name="clone_from_current"
            valuePropName="checked"
            initialValue={true}
          >
            <Switch /> <span style={{ marginLeft: 8 }}>Clone layout elements from current template</span>
          </Form.Item>

          <div style={{ textAlign: 'right', marginTop: 16 }}>
            <Space>
              <Button onClick={() => setNewModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" style={{ background: '#0284c7' }}>
                Create Preset
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      {/* LIVE TEST PRINT MODAL */}
      <Modal
        title={
          <Space>
            <PrinterOutlined style={{ color: '#0284c7' }} />
            <span>Test Print Preview — {selectedTemplate?.name}</span>
          </Space>
        }
        open={previewModalOpen}
        onCancel={() => setPreviewModalOpen(false)}
        width={750}
        footer={[
          <Button key="close" onClick={() => setPreviewModalOpen(false)}>
            Close
          </Button>,
          <Button
            key="print"
            type="primary"
            icon={<PrinterOutlined />}
            style={{ background: '#059669' }}
            onClick={() => {
              window.print();
            }}
          >
            Print Sample Slip
          </Button>,
        ]}
      >
        <div style={{ textAlign: 'center', padding: '12px 0' }}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
            Simulating live print output for <strong>{selectedTemplate?.name}</strong> with sample clinical data:
          </Text>
          <div
            style={{
              display: 'inline-block',
              border: '1px solid #cbd5e1',
              padding: 16,
              background: '#ffffff',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              textAlign: 'left',
              width: '100%',
              maxHeight: 480,
              overflowY: 'auto',
            }}
          >
            <div style={{ fontSize: 13, lineHeight: 1.8 }}>
              <div><strong>Paper:</strong> {selectedTemplate?.paper_size} ({selectedTemplate?.width_mm} × {selectedTemplate?.height_mm} mm)</div>
              <div><strong>Orientation:</strong> {selectedTemplate?.orientation}</div>
              <div><strong>Mode:</strong> {selectedTemplate?.is_preprinted ? 'Pre-printed Stationery' : 'Plain Paper (Full Print)'}</div>
              <div><strong>Configured Elements:</strong> {selectedTemplate?.elements.length} fields</div>
              <div><strong>Max Rows Per Page:</strong> {selectedTemplate?.max_rows_per_page}</div>
            </div>
            <Divider style={{ margin: '12px 0' }} />
            <Text type="secondary" style={{ fontSize: 11 }}>
              💡 When laboratory clerks click 'Print Bill' (F6) or pathologists print diagnostic reports, the active default template is dynamically fetched and rendered.
            </Text>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default PrintTemplateDesigner;
