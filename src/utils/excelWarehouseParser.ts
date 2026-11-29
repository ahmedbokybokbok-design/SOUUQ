import * as XLSX from 'xlsx';

export interface ParsedWarehouseExcelItem {
  name: string;
  sellingPrice: number;
  discount: number;
  quantity: number;
  companyName: string;
  productCode?: string;
  barcode?: string;
  bonus?: string;
  minOrder?: number;
  unit?: string;
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function normalizeNumericString(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  let str = String(raw).trim();
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const arIdx = ARABIC_DIGITS.indexOf(ch);
    if (arIdx !== -1) {
      out += String(arIdx);
      continue;
    }
    const faIdx = PERSIAN_DIGITS.indexOf(ch);
    if (faIdx !== -1) {
      out += String(faIdx);
      continue;
    }
    if (ch === '٫') {
      out += '.';
      continue;
    }
    if (ch === '٬') {
      continue;
    }
    out += ch;
  }
  return out;
}

function parseNumberCell(raw: unknown): number | undefined {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : undefined;
  }
  const normalized = normalizeNumericString(raw)
    .replace(/ج\.م|جنيه|جم|egp|[%،,\s]/gi, '')
    .replace(/[^0-9.-]/g, '');
  if (!normalized) return undefined;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : undefined;
}

type ColumnKey =
  | 'name'
  | 'productCode'
  | 'barcode'
  | 'sellingPrice'
  | 'discount'
  | 'netPrice'
  | 'quantity'
  | 'companyName'
  | 'bonus'
  | 'minOrder'
  | 'unit';

function matchHeaderColumn(cellRaw: unknown): ColumnKey | null {
  const clean = normalizeNumericString(cellRaw)
    .toLowerCase()
    .replace(/[%_:\-\/().]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return null;

  if (
    clean === 'name' ||
    clean.includes('اسم الصنف') ||
    clean.includes('اسم الدواء') ||
    clean === 'الصنف' ||
    clean === 'الدواء' ||
    clean === 'الاسم' ||
    clean.includes('product name') ||
    clean.includes('medicine') ||
    clean === 'item'
  ) {
    return 'name';
  }
  if (
    clean.includes('باركود') ||
    clean === 'barcode'
  ) {
    return 'barcode';
  }
  if (
    clean === 'code' ||
    clean === 'sku' ||
    clean.includes('product code') ||
    clean.includes('الكود') ||
    clean.includes('كود الصنف') ||
    clean === 'كود'
  ) {
    return 'productCode';
  }
  if (
    clean.includes('صافي') ||
    clean.includes('سعر الجملة') ||
    clean.includes('net price') ||
    clean === 'net'
  ) {
    return 'netPrice';
  }
  if (
    clean.includes('خصم') ||
    clean.includes('discount') ||
    clean === 'disc'
  ) {
    return 'discount';
  }
  if (
    clean.includes('سعر') ||
    clean.includes('price')
  ) {
    return 'sellingPrice';
  }
  if (
    clean.includes('كمية') ||
    clean.includes('الكمية') ||
    clean.includes('الرصيد') ||
    clean.includes('المتوفر') ||
    clean.includes('quantity') ||
    clean === 'qty' ||
    clean === 'stock' ||
    clean === 'balance'
  ) {
    return 'quantity';
  }
  if (
    clean.includes('شركة') ||
    clean.includes('الشركة') ||
    clean.includes('المصنع') ||
    clean.includes('company') ||
    clean.includes('manufacturer')
  ) {
    return 'companyName';
  }
  if (clean.includes('بونص') || clean.includes('bonus')) {
    return 'bonus';
  }
  if (
    clean.includes('حد ادنى') ||
    clean.includes('الحد الأدنى') ||
    clean.includes('الحد الادنى') ||
    clean.includes('اقل كمية') ||
    clean.includes('min order') ||
    clean === 'min' ||
    clean === 'minorder'
  ) {
    return 'minOrder';
  }
  if (clean.includes('وحدة') || clean.includes('الوحدة') || clean === 'unit') {
    return 'unit';
  }

  return null;
}

export function parseWarehouseExcelRows(rows: unknown[][]): ParsedWarehouseExcelItem[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];

  // Trim trailing empty rows
  const nonEmptyRows = rows.filter(
    r => Array.isArray(r) && r.some(cell => String(cell ?? '').trim() !== '')
  );
  if (nonEmptyRows.length === 0) return [];

  // Detect header row in first 3 rows
  let headerRowIdx = -1;
  let colMap: Partial<Record<ColumnKey, number>> = {};

  for (let i = 0; i < Math.min(3, nonEmptyRows.length); i++) {
    const candidate = nonEmptyRows[i];
    const mapped: Partial<Record<ColumnKey, number>> = {};
    let hits = 0;
    candidate.forEach((cell, colIdx) => {
      const key = matchHeaderColumn(cell);
      if (key && mapped[key] === undefined) {
        mapped[key] = colIdx;
        hits++;
      }
    });
    if (mapped.name !== undefined && hits >= 2) {
      headerRowIdx = i;
      colMap = mapped;
      break;
    }
  }

  const startRow = headerRowIdx !== -1 ? headerRowIdx + 1 : 0;
  const results: ParsedWarehouseExcelItem[] = [];

  for (let r = startRow; r < nonEmptyRows.length; r++) {
    const row = nonEmptyRows[r];
    if (!Array.isArray(row)) continue;

    const getCell = (key: ColumnKey, fallbackIdx?: number): unknown => {
      if (headerRowIdx !== -1) {
        const idx = colMap[key];
        return idx !== undefined ? row[idx] : undefined;
      }
      return fallbackIdx !== undefined ? row[fallbackIdx] : undefined;
    };

    const rawName = String(getCell('name', 0) ?? '').trim();
    if (!rawName) continue;

    // Skip accidental repeated header rows
    if (matchHeaderColumn(rawName) === 'name' && matchHeaderColumn(getCell('sellingPrice', 1)) === 'sellingPrice') {
      continue;
    }

    let sp = parseNumberCell(getCell('sellingPrice', 1));
    let disc = parseNumberCell(getCell('discount', 2));
    const net = parseNumberCell(getCell('netPrice'));
    const qtyRaw = parseNumberCell(getCell('quantity', 3));
    const compRaw = String(getCell('companyName', 4) ?? '').trim();
    const codeRaw = String(getCell('productCode', headerRowIdx === -1 ? 5 : undefined) ?? '').trim();
    const barcodeRaw = String(getCell('barcode') ?? '').trim();
    const bonusRaw = String(getCell('bonus', headerRowIdx === -1 ? 6 : undefined) ?? '').trim();
    const minOrderRaw = parseNumberCell(getCell('minOrder', headerRowIdx === -1 ? 7 : undefined));
    const unitRaw = String(getCell('unit', headerRowIdx === -1 ? 8 : undefined) ?? '').trim();

    if (disc !== undefined && disc > 0 && disc < 1) {
      // Handle Excel percentage formatting (e.g. 0.25 stored as decimal 25%)
      disc = Math.round(disc * 10000) / 100;
    }

    if (sp === undefined && net !== undefined) {
      if (disc !== undefined && disc > 0 && disc < 99) {
        sp = Math.round((net / (1 - disc / 100)) * 100) / 100;
      } else {
        sp = net;
        disc = disc ?? 0;
      }
    } else if (sp !== undefined && disc === undefined && net !== undefined && sp > 0 && net <= sp) {
      disc = Math.round(((sp - net) / sp) * 10000) / 100;
    }

    const sellingPrice = sp !== undefined && sp > 0 ? Math.round(sp * 100) / 100 : 100;
    const discount = disc !== undefined ? Math.min(99, Math.max(0, Math.round(disc * 100) / 100)) : 20;
    const quantity = qtyRaw !== undefined ? Math.max(0, Math.floor(qtyRaw)) : 50;

    results.push({
      name: rawName,
      sellingPrice,
      discount,
      quantity,
      companyName: compRaw || 'شركة أدوية',
      productCode: codeRaw ? codeRaw.toUpperCase() : undefined,
      barcode: barcodeRaw || (codeRaw ? codeRaw.toUpperCase() : undefined),
      bonus: bonusRaw || undefined,
      minOrder: minOrderRaw !== undefined && minOrderRaw >= 1 ? Math.floor(minOrderRaw) : 1,
      unit: unitRaw || 'علبة',
    });
  }

  return results;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

export function parseWarehouseExcelText(text: string): ParsedWarehouseExcelItem[] {
  const cleanText = (text || '').replace(/^\uFEFF/, '').trim();
  if (!cleanText) return [];

  const lines = cleanText.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length === 0) return [];

  const first = lines[0];
  const delimiter = first.includes('\t')
    ? '\t'
    : first.includes(';') && !first.includes(',')
    ? ';'
    : ',';

  const rows = lines.map(line => splitDelimitedLine(line, delimiter));
  return parseWarehouseExcelRows(rows);
}

export function parseWarehouseExcelBuffer(buffer: ArrayBuffer | Uint8Array): ParsedWarehouseExcelItem[] {
  const data = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const workbook = XLSX.read(data, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  return parseWarehouseExcelRows(rows);
}

export async function parseWarehouseExcelFile(file: File): Promise<ParsedWarehouseExcelItem[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.txt') || lower.endsWith('.tsv')) {
    const text = await file.text();
    return parseWarehouseExcelText(text);
  }
  const buffer = await file.arrayBuffer();
  return parseWarehouseExcelBuffer(buffer);
}

export function createWarehouseExcelTemplateBuffer(warehouseName?: string): Uint8Array {
  const rows: unknown[][] = [
    [
      'اسم الصنف',
      'سعر الجمهور',
      'نسبة الخصم %',
      'الكمية المتاحة',
      'الشركة',
      'الكود',
      'البونص',
      'الحد الأدنى للجملة',
      'الوحدة',
    ],
    ['كونكور 5 مجم Concor 5mg 30 Tab', 60.5, 28, 200, 'Merck', 'CNC-5MG-01', '10+1', 5, 'علبة 30 قرص'],
    ['أوجمنتين 1 جم Augmentin 1g 14 Tab', 135, 26, 150, 'GSK', 'AUG-1GM-02', '20+2', 5, 'علبة 14 قرص'],
    ['بنادول إكسترا Panadol Extra 24 Tab', 55, 30, 500, 'GSK', 'PND-EXT-03', '50+5', 10, 'علبة 24 قرص'],
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 34 },
    { wch: 14 },
    { wch: 14 },
    { wch: 15 },
    { wch: 16 },
    { wch: 14 },
    { wch: 12 },
    { wch: 18 },
    { wch: 14 },
  ];
  const sheetTitle = warehouseName ? 'أصناف الجملة' : 'Wholesale_Sheet';
  XLSX.utils.book_append_sheet(wb, ws, sheetTitle);
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Uint8Array(out);
}

export function downloadWarehouseExcelTemplate(warehouseName?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const bytes = createWarehouseExcelTemplateBuffer(warehouseName);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `نموذج_شيت_جملة_المخزن.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
