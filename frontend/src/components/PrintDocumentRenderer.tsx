import React from 'react';
import type { PrintTemplate, PrintTemplateElement } from '../api/client';

export interface BillPrintData {
  bill_no: number | string;
  date: string;
  patient_name: string;
  age_gender: string;
  doctor_name: string;
  hospital_name: string;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  payment_mode?: string;
  syringe_amount?: number;
  discount?: number;
  lab_name?: string;
  lab_address?: string;
  lab_phone?: string;
}

export interface ResultPrintData {
  bill_no: number | string;
  reg_no?: string;
  patient_name: string;
  age_gender: string;
  doctor_name: string;
  received_time?: string;
  report_time?: string;
  department_name?: string;
  technician_name?: string;
  notes?: string;
  lab_name?: string;
  lab_address?: string;
  lab_phone?: string;
}

export interface BillItemRow {
  sr: number;
  test_name: string;
  rate?: number;
  amount?: string | number;
}

export interface ResultObservationRow {
  sr: number;
  parameter_name: string;
  result_value: string;
  ref_range?: string;
  unit?: string;
  is_abnormal?: boolean;
}

interface PrintDocumentRendererProps {
  template: PrintTemplate;
  billData?: BillPrintData;
  resultData?: ResultPrintData;
  billItems?: BillItemRow[];
  resultObservations?: ResultObservationRow[];
  isPreprintedOverride?: boolean;
  scale?: number; // Zoom scale for screen preview
  className?: string;
  isAdmin?: boolean;
}

export const PrintDocumentRenderer: React.FC<PrintDocumentRendererProps> = ({
  template,
  billData,
  resultData,
  billItems = [],
  resultObservations = [],
  isPreprintedOverride,
  scale = 1.0,
  className = '',
  isAdmin = true,
}) => {
  const isPreprinted =
    isPreprintedOverride !== undefined ? isPreprintedOverride : template.is_preprinted;

  // Determine items list and items per page
  const isBill = template.template_type === 'bill';
  const rawItems = isBill ? billItems : resultObservations;
  const maxRows = template.max_rows_per_page > 0 ? template.max_rows_per_page : 8;

  // Calculate pagination
  const totalPages = Math.max(1, Math.ceil(rawItems.length / maxRows));

  // Dynamic token resolver
  const resolveToken = (key?: string): string => {
    if (!key) return '';

    if (isBill && billData) {
      switch (key) {
        case 'bill_no':
          return String(billData.bill_no || '');
        case 'date':
          return billData.date || '';
        case 'patient_name':
          return billData.patient_name || 'Walk-in';
        case 'age_gender':
          return billData.age_gender || '';
        case 'doctor_name':
          return billData.doctor_name || 'SELF';
        case 'hospital_name':
          return billData.hospital_name || 'TDC Paravur';
        case 'total_amount':
          return isAdmin ? `₹${(billData.total_amount ?? 0).toFixed(2)}` : '₹ •••';
        case 'paid_amount':
          return isAdmin ? `₹${(billData.paid_amount ?? 0).toFixed(2)}` : '₹ •••';
        case 'due_amount':
          return isAdmin ? `₹${(billData.due_amount ?? 0).toFixed(2)}` : '₹ •••';
        case 'payment_mode':
          return billData.payment_mode || 'Cash';
        case 'syringe_amount':
          return billData.syringe_amount && billData.syringe_amount > 0
            ? isAdmin
              ? `₹${billData.syringe_amount.toFixed(2)}`
              : '₹ •••'
            : '';
        case 'discount':
          return billData.discount && billData.discount > 0
            ? isAdmin
              ? `₹${billData.discount.toFixed(2)}`
              : '₹ •••'
            : '';
        case 'lab_name':
          return billData.lab_name || 'TDC Laboratory';
        case 'lab_address':
          return (
            billData.lab_address ||
            'Krishna Building, Thonniyakavu, N.Paravur - 683513'
          );
        case 'lab_phone':
          return billData.lab_phone || 'Ph: 0484-2449405, 9447209405';
        default:
          return '';
      }
    } else if (!isBill && resultData) {
      switch (key) {
        case 'patient_name':
          return resultData.patient_name || 'Walk-in';
        case 'age_gender':
          return resultData.age_gender || '';
        case 'bill_no':
          return String(resultData.bill_no || '');
        case 'reg_no':
          return resultData.reg_no || `#${resultData.bill_no || ''}`;
        case 'doctor_name':
          return resultData.doctor_name || 'SELF';
        case 'received_time':
          return resultData.received_time || '';
        case 'report_time':
          return resultData.report_time || '';
        case 'department_name':
          return resultData.department_name || 'BIOCHEMISTRY & CLINICAL PATHOLOGY';
        case 'technician_name':
          return resultData.technician_name || '';
        case 'lab_name':
          return resultData.lab_name || 'TDC MEDICAL LABORATORY';
        case 'lab_address':
          return (
            resultData.lab_address ||
            'Near Thoniyakavu Temple, Krishna Building, N. Paravur - 683 513'
          );
        case 'lab_phone':
          return resultData.lab_phone || 'Phone : 0484-2449405, Mob : 9447209405';
        default:
          return '';
      }
    }

    return '';
  };

  // Determine if an element is a totals or footer element that should only appear on the final page
  const isFinalPageOnlyElement = (el: PrintTemplateElement): boolean => {
    if (totalPages === 1) return false;
    const totalsKeys = ['total_amount', 'paid_amount', 'due_amount', 'technician_name'];
    if (el.field_key && totalsKeys.includes(el.field_key)) {
      return true;
    }
    if (el.type === 'text') {
      const txt = (el.static_text || '').toLowerCase();
      if (
        txt.includes('net amount') ||
        txt.includes('received') ||
        txt.includes('balance') ||
        txt.includes('cashier') ||
        txt.includes('technician') ||
        txt.includes('end of')
      ) {
        return true;
      }
    }
    return false;
  };

  // Determine if element should be suppressed in preprinted stationery mode
  const isHiddenForPreprinted = (el: PrintTemplateElement): boolean => {
    if (!isPreprinted) return false;

    // In preprinted mode, suppress static lab branding in header/footer zones
    const inHeader = el.y_mm < (template.preprinted_header_height_mm || 0);
    const inFooter =
      template.preprinted_footer_height_mm &&
      template.preprinted_footer_height_mm > 0 &&
      el.y_mm >= template.height_mm - template.preprinted_footer_height_mm;

    if ((inHeader || inFooter) && el.type === 'text') {
      return true;
    }

    return false;
  };

  // Columns for the table
  const tableColumns =
    template.table_config?.columns && template.table_config.columns.length > 0
      ? template.table_config.columns
      : isBill
      ? [
          { key: 'sr_no', title: 'Sl #', width_pct: 10, align: 'left' },
          { key: 'test_name', title: 'Description', width_pct: 68, align: 'left' },
          { key: 'amount', title: 'Amount', width_pct: 22, align: 'right' },
        ]
      : [
          { key: 'test_name', title: 'Name of Test', width_pct: 42, align: 'left' },
          { key: 'result_value', title: 'Result', width_pct: 26, align: 'left' },
          { key: 'ref_range', title: 'Normal Range', width_pct: 20, align: 'left' },
          { key: 'unit', title: 'Unit', width_pct: 12, align: 'left' },
        ];

  const borderStyle = template.table_config?.border_style || 'grid';
  const tableFontSize = template.table_config?.font_size_pt || 9.5;
  const tableRowHeight = template.table_config?.row_height_mm || 6.5;

  return (
    <div className={`betterlab-print-document ${className}`}>
      {/* Dynamic @page media style tag ensuring the browser printer uses exact dimensions */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
          @media print {
            @page {
              size: ${template.width_mm}mm ${template.height_mm}mm ${template.orientation};
              margin: 0 !important;
            }
            body {
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .betterlab-print-page {
              box-shadow: none !important;
              margin: 0 !important;
              page-break-after: always;
              break-after: page;
            }
            .betterlab-print-page:last-child {
              page-break-after: auto;
              break-after: auto;
            }
            .no-print, .ant-modal-mask, .ant-modal-wrap, .ant-modal-header, .ant-modal-footer, .ant-modal-close {
              display: none !important;
            }
          }
        `,
        }}
      />

      {Array.from({ length: totalPages }, (_, pageIdx) => {
        const isLastPage = pageIdx === totalPages - 1;
        const pageItems = rawItems.slice(pageIdx * maxRows, (pageIdx + 1) * maxRows);

        return (
          <div
            key={pageIdx}
            className="betterlab-print-page"
            style={{
              width: `${template.width_mm}mm`,
              height: `${template.height_mm}mm`,
              minHeight: `${template.height_mm}mm`,
              maxHeight: `${template.height_mm}mm`,
              position: 'relative',
              background: '#ffffff',
              color: '#0f172a',
              boxSizing: 'border-box',
              overflow: 'hidden',
              margin: '0 auto 20px auto',
              boxShadow: scale !== 1.0 ? 'none' : '0 4px 14px rgba(0,0,0,0.12)',
              border: scale !== 1.0 ? '1px solid #cbd5e1' : 'none',
              transform: scale !== 1.0 ? `scale(${scale})` : undefined,
              transformOrigin: 'top center',
              fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            }}
          >
            {/* Elements Layer */}
            {template.elements.map((el) => {
              if (el.visibility === false) return null;
              if (isHiddenForPreprinted(el)) return null;

              // Hide totals / final page sign-offs on continuation pages
              if (!isLastPage && isFinalPageOnlyElement(el)) {
                return null;
              }

              // Table Element
              if (el.type === 'table') {
                return (
                  <div
                    key={el.id}
                    style={{
                      position: 'absolute',
                      left: `${el.x_mm}mm`,
                      top: `${el.y_mm}mm`,
                      width: `${el.width_mm}mm`,
                      height: `${el.height_mm}mm`,
                      boxSizing: 'border-box',
                      overflow: 'hidden',
                    }}
                  >
                    <table
                      style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        fontSize: `${tableFontSize}pt`,
                        lineHeight: 1.25,
                      }}
                    >
                      {template.table_config?.show_header !== false && (
                        <thead>
                          <tr
                            style={{
                              background:
                                template.table_config?.header_background || '#f8fafc',
                              borderTop:
                                borderStyle !== 'none' ? '1.5px solid #0f172a' : 'none',
                              borderBottom:
                                borderStyle !== 'none' ? '1.5px solid #0f172a' : 'none',
                              fontWeight: 700,
                            }}
                          >
                            {tableColumns.map((col, cIdx) => (
                              <th
                                key={cIdx}
                                style={{
                                  width: `${col.width_pct}%`,
                                  textAlign: (col.align as any) || 'left',
                                  padding: '4px 6px',
                                  borderRight:
                                    borderStyle === 'grid' && cIdx < tableColumns.length - 1
                                      ? '1px solid #cbd5e1'
                                      : 'none',
                                }}
                              >
                                {col.title}
                              </th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody>
                        {pageItems.map((item: any, rIdx: number) => (
                          <tr
                            key={rIdx}
                            style={{
                              height: `${tableRowHeight}mm`,
                              borderBottom:
                                borderStyle !== 'none' ? '1px solid #e2e8f0' : 'none',
                            }}
                          >
                            {isBill ? (
                              <>
                                <td
                                  style={{
                                    padding: '3px 6px',
                                    textAlign: 'left',
                                    borderRight:
                                      borderStyle === 'grid'
                                        ? '1px solid #e2e8f0'
                                        : 'none',
                                  }}
                                >
                                  {pageIdx * maxRows + rIdx + 1}
                                </td>
                                <td
                                  style={{
                                    padding: '3px 6px',
                                    fontWeight: 600,
                                    borderRight:
                                      borderStyle === 'grid'
                                        ? '1px solid #e2e8f0'
                                        : 'none',
                                  }}
                                >
                                  {item.test_name}
                                </td>
                                <td
                                  style={{
                                    padding: '3px 6px',
                                    textAlign: 'right',
                                  }}
                                >
                                  {isAdmin
                                    ? typeof item.amount === 'number'
                                      ? item.amount.toFixed(2)
                                      : item.amount ||
                                        (item.rate ? item.rate.toFixed(2) : '')
                                    : '•••'}
                                </td>
                              </>
                            ) : (
                              <>
                                <td
                                  style={{
                                    padding: '3px 6px',
                                    fontWeight: 600,
                                    borderRight:
                                      borderStyle === 'grid'
                                        ? '1px solid #e2e8f0'
                                        : 'none',
                                  }}
                                >
                                  {item.parameter_name}
                                </td>
                                <td
                                  style={{
                                    padding: '3px 6px',
                                    fontWeight: item.is_abnormal ? 800 : 500,
                                    color: item.is_abnormal ? '#dc2626' : '#000000',
                                    borderRight:
                                      borderStyle === 'grid'
                                        ? '1px solid #e2e8f0'
                                        : 'none',
                                  }}
                                >
                                  : {item.result_value || 'Pending'}
                                </td>
                                <td
                                  style={{
                                    padding: '3px 6px',
                                    color: '#334155',
                                    fontSize: `${tableFontSize * 0.9}pt`,
                                    borderRight:
                                      borderStyle === 'grid'
                                        ? '1px solid #e2e8f0'
                                        : 'none',
                                  }}
                                >
                                  {item.ref_range || '-'}
                                </td>
                                <td
                                  style={{
                                    padding: '3px 6px',
                                    color: '#64748b',
                                    fontSize: `${tableFontSize * 0.9}pt`,
                                    fontFamily: 'monospace',
                                  }}
                                >
                                  {item.unit || '-'}
                                </td>
                              </>
                            )}
                          </tr>
                        ))}

                        {/* Bill syringe or discount row on last page if present */}
                        {isBill && isLastPage && billData?.syringe_amount && billData.syringe_amount > 0 ? (
                          <tr
                            style={{
                              height: `${tableRowHeight}mm`,
                              borderBottom:
                                borderStyle !== 'none' ? '1px dotted #cbd5e1' : 'none',
                            }}
                          >
                            <td style={{ padding: '3px 6px' }}>-</td>
                            <td style={{ padding: '3px 6px', fontWeight: 600 }}>
                              Disposable Syringe
                            </td>
                            <td style={{ padding: '3px 6px', textAlign: 'right' }}>
                              {isAdmin ? billData.syringe_amount.toFixed(2) : '•••'}
                            </td>
                          </tr>
                        ) : null}

                        {isBill && isLastPage && billData?.discount && billData.discount > 0 ? (
                          <tr
                            style={{
                              height: `${tableRowHeight}mm`,
                              borderBottom:
                                borderStyle !== 'none' ? '1px dotted #cbd5e1' : 'none',
                              color: '#059669',
                            }}
                          >
                            <td style={{ padding: '3px 6px' }}>-</td>
                            <td style={{ padding: '3px 6px' }}>Discount Concession</td>
                            <td style={{ padding: '3px 6px', textAlign: 'right' }}>
                              - {isAdmin ? billData.discount.toFixed(2) : '•••'}
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>

                    {/* Continuation Notice on non-final pages */}
                    {!isLastPage && (
                      <div
                        style={{
                          textAlign: 'right',
                          marginTop: '4mm',
                          fontSize: '8.5pt',
                          fontStyle: 'italic',
                          color: '#475569',
                        }}
                      >
                        [ Continued on Page {pageIdx + 2} ... ]
                      </div>
                    )}
                  </div>
                );
              }

              // Dynamic Token or Static Text Element
              const content =
                el.type === 'dynamic_token'
                  ? resolveToken(el.field_key)
                  : el.static_text || '';

              const elementStyle: React.CSSProperties = {
                position: 'absolute',
                left: `${el.x_mm}mm`,
                top: `${el.y_mm}mm`,
                width: `${el.width_mm}mm`,
                height: `${el.height_mm}mm`,
                fontSize: el.style?.fontSize ? `${el.style.fontSize}pt` : '9pt',
                fontWeight: (el.style?.fontWeight as any) || 'normal',
                fontStyle: (el.style?.fontStyle as any) || 'normal',
                textDecoration: el.style?.textDecoration || 'none',
                textAlign: (el.style?.textAlign as any) || 'left',
                color: el.style?.color || '#000000',
                backgroundColor: el.style?.background || 'transparent',
                border: el.style?.border || 'none',
                borderTop: el.style?.borderTop,
                borderBottom: el.style?.borderBottom,
                borderLeft: el.style?.borderLeft,
                borderRight: el.style?.borderRight,
                borderRadius: el.style?.borderRadius
                  ? `${el.style.borderRadius}px`
                  : undefined,
                padding: el.style?.padding || 0,
                boxSizing: 'border-box',
                whiteSpace: 'pre-wrap',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent:
                  el.style?.textAlign === 'center'
                    ? 'center'
                    : el.style?.textAlign === 'right'
                    ? 'flex-end'
                    : 'flex-start',
              };

              return (
                <div key={el.id} style={elementStyle}>
                  {content}
                </div>
              );
            })}

            {/* Page Footer / Page Number indicator */}
            {totalPages > 1 && (
              <div
                style={{
                  position: 'absolute',
                  bottom: '3mm',
                  right: '8mm',
                  fontSize: '8pt',
                  color: '#64748b',
                }}
              >
                Page {pageIdx + 1} of {totalPages}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default PrintDocumentRenderer;
