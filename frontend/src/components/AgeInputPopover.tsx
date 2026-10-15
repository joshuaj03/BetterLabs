import React, { useState, useEffect, useRef } from 'react';
import { Popover, Input, InputNumber, Space, Button, Typography, Row, Col, Divider } from 'antd';
import { CalendarOutlined, CheckOutlined, ClearOutlined } from '@ant-design/icons';

const { Text } = Typography;

interface AgeInputPopoverProps {
  years?: number | null;
  months?: number | null;
  days?: number | null;
  onChange: (years: number | null, months: number | null, days: number | null, display: string) => void;
  onComplete?: () => void;
  inputRef?: React.Ref<any>;
}

export const formatAge = (y?: number | null, m?: number | null, d?: number | null): string => {
  const parts: string[] = [];
  if (y && y > 0) parts.push(`${y} ${y === 1 ? 'Year' : 'Years'}`);
  if (m && m > 0) parts.push(`${m} ${m === 1 ? 'Month' : 'Months'}`);
  if (d && d > 0) parts.push(`${d} ${d === 1 ? 'Day' : 'Days'}`);
  return parts.join(' ');
};

export const AgeInputPopover: React.FC<AgeInputPopoverProps> = ({
  years,
  months,
  days,
  onChange,
  onComplete,
  inputRef,
}) => {
  const [open, setOpen] = useState(false);
  const [tempYears, setTempYears] = useState<number | null>(years ?? null);
  const [tempMonths, setTempMonths] = useState<number | null>(months ?? null);
  const [tempDays, setTempDays] = useState<number | null>(days ?? null);

  const yearsInputRef = useRef<any>(null);
  const monthsInputRef = useRef<any>(null);
  const daysInputRef = useRef<any>(null);

  useEffect(() => {
    setTempYears(years ?? null);
    setTempMonths(months ?? null);
    setTempDays(days ?? null);
  }, [years, months, days]);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        yearsInputRef.current?.focus();
      }, 80);
    }
  }, [open]);

  const handleApply = () => {
    const display = formatAge(tempYears, tempMonths, tempDays);
    onChange(tempYears, tempMonths, tempDays, display);
    setOpen(false);
    if (onComplete) {
      setTimeout(onComplete, 50);
    }
  };

  const handleClear = () => {
    setTempYears(null);
    setTempMonths(null);
    setTempDays(null);
    onChange(null, null, null, '');
    setOpen(false);
  };

  const currentDisplay = formatAge(years, months, days);

  const popoverContent = (
    <div style={{ width: 270, padding: 4 }}>
      <div style={{ marginBottom: 10 }}>
        <Text strong style={{ fontSize: 13, color: '#0f172a' }}>
          Enter Patient Age
        </Text>
        <div style={{ fontSize: 11, color: '#64748b' }}>
          Enter years, months, and days (Press Enter to move)
        </div>
      </div>

      <Row gutter={8} align="middle" style={{ marginBottom: 12 }}>
        <Col span={8}>
          <Text style={{ fontSize: 12 }}>Years:</Text>
          <InputNumber
            ref={yearsInputRef}
            min={0}
            max={130}
            value={tempYears}
            placeholder="0"
            onChange={(v) => setTempYears(v)}
            style={{ width: '100%' }}
            size="middle"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                monthsInputRef.current?.focus();
              }
            }}
          />
        </Col>
        <Col span={8}>
          <Text style={{ fontSize: 12 }}>Months:</Text>
          <InputNumber
            ref={monthsInputRef}
            min={0}
            max={11}
            value={tempMonths}
            placeholder="0"
            onChange={(v) => setTempMonths(v)}
            style={{ width: '100%' }}
            size="middle"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                daysInputRef.current?.focus();
              }
            }}
          />
        </Col>
        <Col span={8}>
          <Text style={{ fontSize: 12 }}>Days:</Text>
          <InputNumber
            ref={daysInputRef}
            min={0}
            max={31}
            value={tempDays}
            placeholder="0"
            onChange={(v) => setTempDays(v)}
            style={{ width: '100%' }}
            size="middle"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApply();
              }
            }}
          />
        </Col>
      </Row>

      <div style={{ background: '#f8fafc', padding: '6px 8px', borderRadius: 6, marginBottom: 12 }}>
        <Text type="secondary" style={{ fontSize: 11 }}>Formatted Display: </Text>
        <Text strong style={{ color: '#0284c7', fontSize: 13 }}>
          {formatAge(tempYears, tempMonths, tempDays) || 'Not specified'}
        </Text>
      </div>

      <Divider style={{ margin: '8px 0' }} />

      <Row justify="space-between" align="middle">
        <Button size="small" icon={<ClearOutlined />} onClick={handleClear}>
          Clear
        </Button>
        <Space>
          <Button size="small" onClick={() => setOpen(false)}>Cancel</Button>
          <Button type="primary" size="small" icon={<CheckOutlined />} onClick={handleApply} style={{ background: '#0284c7' }}>
            Apply (Enter)
          </Button>
        </Space>
      </Row>
    </div>
  );

  return (
    <Popover
      content={popoverContent}
      trigger="click"
      open={open}
      onOpenChange={(v) => setOpen(v)}
      placement="bottomLeft"
    >
      <Input
        ref={inputRef}
        value={currentDisplay}
        readOnly
        placeholder="Years / Months / Days"
        prefix={<CalendarOutlined style={{ color: '#94a3b8' }} />}
        style={{ cursor: 'pointer', textAlign: 'center', fontWeight: 600 }}
        title="Click or press Enter to specify years, months, days"
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            setOpen(true);
          }
        }}
      />
    </Popover>
  );
};
