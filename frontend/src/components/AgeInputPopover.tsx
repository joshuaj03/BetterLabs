import React, { useState, useEffect } from 'react';
import { Popover, Input, InputNumber, Space, Button, Typography, Row, Col, Divider } from 'antd';
import { CalendarOutlined, CheckOutlined } from '@ant-design/icons';

const { Text } = Typography;

interface AgeInputPopoverProps {
  years: number;
  months: number;
  days: number;
  onChange: (years: number, months: number, days: number, display: string) => void;
}

export const formatAge = (y: number, m: number, d: number): string => {
  const parts: string[] = [];
  if (y > 0) parts.push(`${y} Y`);
  if (m > 0) parts.push(`${m} M`);
  if (d > 0 && (y === 0 || m === 0)) parts.push(`${d} D`);
  return parts.length > 0 ? parts.join(' ') : '0 Y';
};

export const AgeInputPopover: React.FC<AgeInputPopoverProps> = ({
  years,
  months,
  days,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [tempYears, setTempYears] = useState(years);
  const [tempMonths, setTempMonths] = useState(months);
  const [tempDays, setTempDays] = useState(days);

  useEffect(() => {
    setTempYears(years);
    setTempMonths(months);
    setTempDays(days);
  }, [years, months, days]);

  const handleApply = () => {
    const display = formatAge(tempYears, tempMonths, tempDays);
    onChange(tempYears, tempMonths, tempDays, display);
    setOpen(false);
  };

  const currentDisplay = formatAge(years, months, days);

  const popoverContent = (
    <div style={{ width: 260, padding: 4 }}>
      <div style={{ marginBottom: 10 }}>
        <Text strong style={{ fontSize: 13, color: '#0f172a' }}>
          Specify Exact Patient Age
        </Text>
        <div style={{ fontSize: 11, color: '#64748b' }}>
          For newborns, infants, or pediatric cases
        </div>
      </div>

      <Row gutter={8} align="middle" style={{ marginBottom: 8 }}>
        <Col span={8}>
          <Text style={{ fontSize: 12 }}>Years:</Text>
          <InputNumber
            min={0}
            max={130}
            value={tempYears}
            onChange={(v) => setTempYears(v || 0)}
            style={{ width: '100%' }}
            size="middle"
          />
        </Col>
        <Col span={8}>
          <Text style={{ fontSize: 12 }}>Months:</Text>
          <InputNumber
            min={0}
            max={11}
            value={tempMonths}
            onChange={(v) => setTempMonths(v || 0)}
            style={{ width: '100%' }}
            size="middle"
          />
        </Col>
        <Col span={8}>
          <Text style={{ fontSize: 12 }}>Days:</Text>
          <InputNumber
            min={0}
            max={31}
            value={tempDays}
            onChange={(v) => setTempDays(v || 0)}
            style={{ width: '100%' }}
            size="middle"
          />
        </Col>
      </Row>

      <div style={{ background: '#f8fafc', padding: '6px 8px', borderRadius: 6, marginBottom: 12 }}>
        <Text type="secondary" style={{ fontSize: 11 }}>Formatted Display: </Text>
        <Text strong style={{ color: '#0284c7', fontSize: 13 }}>
          {formatAge(tempYears, tempMonths, tempDays)}
        </Text>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        <Button
          size="small"
          onClick={() => { setTempYears(0); setTempMonths(0); setTempDays(10); }}
          style={{ fontSize: 11 }}
        >
          Newborn (10D)
        </Button>
        <Button
          size="small"
          onClick={() => { setTempYears(0); setTempMonths(6); setTempDays(0); }}
          style={{ fontSize: 11 }}
        >
          Infant (6M)
        </Button>
        <Button
          size="small"
          onClick={() => { setTempYears(30); setTempMonths(0); setTempDays(0); }}
          style={{ fontSize: 11 }}
        >
          Adult (30Y)
        </Button>
      </div>

      <Divider style={{ margin: '8px 0' }} />

      <Row justify="end">
        <Space>
          <Button size="small" onClick={() => setOpen(false)}>Cancel</Button>
          <Button type="primary" size="small" icon={<CheckOutlined />} onClick={handleApply} style={{ background: '#0284c7' }}>
            Done (Enter)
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
        value={currentDisplay}
        readOnly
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
