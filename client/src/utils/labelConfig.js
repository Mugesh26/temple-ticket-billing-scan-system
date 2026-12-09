export const LABEL_PRESETS = [
  {
    id: '80x12_2up',
    name: '80 × 12 mm (Double 40×12mm, 2-up)',
    widthMm: 80,
    heightMm: 12,
    columns: 2,
    colGapMm: 2,
    barcodeHeightMm: 8,
    barWidth: 1.2,
    showCode: true
  },
  {
    id: '80x25_2up',
    name: '80 × 25 mm (Double 40×25mm, 2-up)',
    widthMm: 80,
    heightMm: 25,
    columns: 2,
    colGapMm: 2,
    barcodeHeightMm: 16,
    barWidth: 1.3,
    showCode: true
  },
  {
    id: '78x25_2up',
    name: '78 × 25 mm (Double 38×25mm + 2mm gap, 2-up)',
    widthMm: 78,
    heightMm: 25,
    columns: 2,
    colGapMm: 2,
    barcodeHeightMm: 16,
    barWidth: 1.2,
    showCode: true
  },
  {
    id: '100x25_2up',
    name: '100 × 25 mm (Double 50×25mm, 2-up)',
    widthMm: 100,
    heightMm: 25,
    columns: 2,
    colGapMm: 2,
    barcodeHeightMm: 16,
    barWidth: 1.6,
    showCode: true
  },
  {
    id: '100x50_2up',
    name: '100 × 50 mm (Double 50×50mm, 2-up)',
    widthMm: 100,
    heightMm: 50,
    columns: 2,
    colGapMm: 2,
    barcodeHeightMm: 30,
    barWidth: 1.6,
    showCode: true
  },
  {
    id: '50x25_1up',
    name: '50 × 25 mm (Single 1-up)',
    widthMm: 50,
    heightMm: 25,
    columns: 1,
    colGapMm: 0,
    barcodeHeightMm: 16,
    barWidth: 1.6,
    showCode: true
  },
  {
    id: 'custom',
    name: 'Custom Size (TVS LP46 Neo: 19–108mm width)',
    widthMm: 80,
    heightMm: 12,
    columns: 2,
    colGapMm: 2,
    barcodeHeightMm: 8,
    barWidth: 1.2,
    showCode: true
  }
];

function clampNum(val, min, max, fallback) {
  const n = parseFloat(val);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * Normalizes TVS LP46 Neo label configuration from settings object
 */
export function getLabelConfig(settings = {}) {
  const widthMm = clampNum(settings.label_width_mm, 19, 108, 80);
  const heightMm = clampNum(settings.label_height_mm, 10, 150, 12);
  const columns = Math.round(clampNum(settings.label_columns, 1, 3, 2));
  const colGapMm = columns > 1 ? clampNum(settings.label_col_gap_mm, 0, 15, 2) : 0;
  const maxBarcodeHeight = Math.max(5, heightMm - 3.5);
  const barcodeHeightMm = clampNum(
    settings.barcode_height_mm,
    5,
    maxBarcodeHeight,
    Math.min(8, maxBarcodeHeight)
  );
  const barWidth = clampNum(settings.barcode_bar_width, 0.8, 3.0, 1.2);
  const topOffsetMm = clampNum(settings.label_top_offset_mm, -5, 15, 0);
  const leftOffsetMm = clampNum(settings.label_left_offset_mm, -5, 15, 0);
  const showCode = String(settings.show_ticket_code ?? 'true') !== 'false';
  const preset = settings.label_preset || '80x12_2up';

  const cellWidthMm =
    columns > 1
      ? Number(((widthMm - colGapMm * (columns - 1)) / columns).toFixed(2))
      : widthMm;

  return {
    preset,
    widthMm,
    heightMm,
    columns,
    colGapMm,
    cellWidthMm,
    barcodeHeightMm,
    barWidth,
    topOffsetMm,
    leftOffsetMm,
    showCode,
    pageSizeMicrons: {
      width: Math.round(widthMm * 1000),
      height: Math.round(heightMm * 1000)
    }
  };
}
