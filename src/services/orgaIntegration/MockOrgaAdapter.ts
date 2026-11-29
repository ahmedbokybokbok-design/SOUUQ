import { WarehouseProduct } from '../../types';
import { 
  IOrgaAdapter, 
  StockCheckItem, 
  StockCheckResult, 
  CreateInvoiceRequest, 
  CreateInvoiceResponse 
} from './types';

interface InternalInvoice {
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  invoiceTotal: number;
  orderId: string;
  warehouseId: string;
  warehouseName: string;
  idempotencyKey: string;
  items: any[];
  status: 'issued';
}

export class MockOrgaAdapter implements IOrgaAdapter {
  readonly adapterName = 'OrgaSoft Local Gateway Simulator';
  readonly adapterType = 'mock' as const;

  // In-memory / localStorage database simulating the local Orga SQL / ERP server in the warehouse
  private inventory: Map<string, WarehouseProduct[]> = new Map();
  private processedInvoices: Map<string, InternalInvoice> = new Map(); // Keyed by idempotencyKey
  private connectionStatus: Map<string, boolean> = new Map();

  constructor() {
    this.seedInitialOrgaData();
  }

  private seedInitialOrgaData() {
    // 1. Ibn Sina Pharma (ابن سينا فارما - المركز الرئيسي بالقاهرة)
    const ibnSinaProducts: WarehouseProduct[] = [
      {
        id: 'wh-ibn-sina_MED-PND-EXT-01',
        warehouseId: 'wh-ibn-sina',
        warehouseName: 'شركة ابن سينا فارما',
        productCode: 'MED-PND-EXT-01',
        barcode: '6221155001234',
        name: 'Panadol Extra 500mg 24 Tab',
        companyName: 'GSK',
        unit: 'علبة 24 قرص',
        quantity: 350,
        sellingPrice: 55,
        discount: 24,
        netPrice: 41.80,
        bonus: '10+1 بونص',
        minOrder: 1,
        deliveryEstimate: 'خلال ساعتين (القاهرة والجيزة)',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-ibn-sina_MED-AUG-1GM-02',
        warehouseId: 'wh-ibn-sina',
        warehouseName: 'شركة ابن سينا فارما',
        productCode: 'MED-AUG-1GM-02',
        barcode: '6221155009876',
        name: 'Augmentin 1gm 14 Tab',
        companyName: 'GSK',
        unit: 'علبة 14 قرص',
        quantity: 420,
        sellingPrice: 135,
        discount: 23,
        netPrice: 103.95,
        bonus: 'خصم نقدي فوري',
        minOrder: 1,
        deliveryEstimate: 'خلال 3 ساعات',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-ibn-sina_MED-CNC-5MG-03',
        warehouseId: 'wh-ibn-sina',
        warehouseName: 'شركة ابن سينا فارما',
        productCode: 'MED-CNC-5MG-03',
        barcode: '6221155004561',
        name: 'Concor 5mg 30 Tab',
        companyName: 'Merck',
        unit: 'علبة 30 قرص',
        quantity: 120,
        sellingPrice: 60.50,
        discount: 25,
        netPrice: 45.38,
        minOrder: 1,
        deliveryEstimate: 'نفس اليوم',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-ibn-sina_MED-CTF-50-04',
        warehouseId: 'wh-ibn-sina',
        warehouseName: 'شركة ابن سينا فارما',
        productCode: 'MED-CTF-50-04',
        barcode: '6221155003322',
        name: 'Cataflam 50mg 20 Tab',
        companyName: 'Novartis',
        unit: 'علبة 20 قرص',
        quantity: 190,
        sellingPrice: 58,
        discount: 23,
        netPrice: 44.66,
        minOrder: 1,
        deliveryEstimate: 'خلال 3 ساعات',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-ibn-sina_MED-CFT-1GM-05',
        warehouseId: 'wh-ibn-sina',
        warehouseName: 'شركة ابن سينا فارما',
        productCode: 'MED-CFT-1GM-05',
        barcode: '6221155008811',
        name: 'Cefotax 1gm Vial (IM/IV)',
        companyName: 'EIPICO',
        unit: 'فيال حقن',
        quantity: 500,
        sellingPrice: 36,
        discount: 28,
        netPrice: 25.92,
        bonus: '20+2 بونص',
        minOrder: 5,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-ibn-sina_MED-KT-AMP-06',
        warehouseId: 'wh-ibn-sina',
        warehouseName: 'شركة ابن سينا فارما',
        productCode: 'MED-KT-AMP-06',
        barcode: '6221155007744',
        name: 'Ketolac Ampoules 5 Amp',
        companyName: 'Amoun',
        unit: 'علبة 5 أمبولات',
        quantity: 180,
        sellingPrice: 45,
        discount: 22,
        netPrice: 35.10,
        minOrder: 1,
        deliveryEstimate: 'نفس اليوم',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-ibn-sina_MED-ANT-200-07',
        warehouseId: 'wh-ibn-sina',
        warehouseName: 'شركة ابن سينا فارما',
        productCode: 'MED-ANT-200-07',
        barcode: '6221155006655',
        name: 'Antinal 200mg 24 Cap',
        companyName: 'Amoun',
        unit: 'علبة 24 كبسولة',
        quantity: 310,
        sellingPrice: 36,
        discount: 25,
        netPrice: 27.00,
        minOrder: 1,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-ibn-sina_MED-BRF-400-09',
        warehouseId: 'wh-ibn-sina',
        warehouseName: 'شركة ابن سينا فارما',
        productCode: 'MED-BRF-400-09',
        barcode: '6221155001188',
        name: 'Brufen 400mg 30 Tab',
        companyName: 'Abbott',
        unit: 'علبة 30 قرص',
        quantity: 220,
        sellingPrice: 51,
        discount: 25,
        netPrice: 38.25,
        minOrder: 1,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-ibn-sina_MED-VTC-100-10',
        warehouseId: 'wh-ibn-sina',
        warehouseName: 'شركة ابن سينا فارما',
        productCode: 'MED-VTC-100-10',
        barcode: '6221155005544',
        name: 'Vitamin C 1000mg Effervescent',
        companyName: 'Eva Pharma',
        unit: 'أنبوب فوار 12 قرص',
        quantity: 350,
        sellingPrice: 45,
        discount: 22,
        netPrice: 35.10,
        minOrder: 1,
        deliveryEstimate: 'نفس اليوم',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      }
    ];

    // 2. United Company of Pharmacists - UCP (الشركة المتحدة للصيادلة)
    const unitedProducts: WarehouseProduct[] = [
      {
        id: 'wh-united-pharm_MED-PND-EXT-01',
        warehouseId: 'wh-united-pharm',
        warehouseName: 'الشركة المتحدة للصيادلة (UCP)',
        productCode: 'MED-PND-EXT-01',
        barcode: '6221155001234',
        name: 'Panadol Extra 500mg 24 Tab',
        companyName: 'GSK',
        unit: 'علبة 24 قرص',
        quantity: 180,
        sellingPrice: 55,
        discount: 26, // Highest discount!
        netPrice: 40.70, // Lowest net price!
        bonus: '15+1 بونص',
        minOrder: 2,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-united-pharm_MED-AUG-1GM-02',
        warehouseId: 'wh-united-pharm',
        warehouseName: 'الشركة المتحدة للصيادلة (UCP)',
        productCode: 'MED-AUG-1GM-02',
        barcode: '6221155009876',
        name: 'Augmentin 1gm 14 Tab',
        companyName: 'GSK',
        unit: 'علبة 14 قرص',
        quantity: 250,
        sellingPrice: 135,
        discount: 21,
        netPrice: 106.65,
        minOrder: 1,
        deliveryEstimate: 'صباح الغد',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-united-pharm_MED-CNC-5MG-03',
        warehouseId: 'wh-united-pharm',
        warehouseName: 'الشركة المتحدة للصيادلة (UCP)',
        productCode: 'MED-CNC-5MG-03',
        barcode: '6221155004561',
        name: 'Concor 5mg 30 Tab',
        companyName: 'Merck',
        unit: 'علبة 30 قرص',
        quantity: 210,
        sellingPrice: 60.50,
        discount: 27, // Best discount!
        netPrice: 44.17, // Best price!
        bonus: '10+1 بونص',
        minOrder: 1,
        deliveryEstimate: 'خلال 3 ساعات',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-united-pharm_MED-CTF-50-04',
        warehouseId: 'wh-united-pharm',
        warehouseName: 'الشركة المتحدة للصيادلة (UCP)',
        productCode: 'MED-CTF-50-04',
        barcode: '6221155003322',
        name: 'Cataflam 50mg 20 Tab',
        companyName: 'Novartis',
        unit: 'علبة 20 قرص',
        quantity: 140,
        sellingPrice: 58,
        discount: 25,
        netPrice: 43.50,
        minOrder: 1,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-united-pharm_MED-CFT-1GM-05',
        warehouseId: 'wh-united-pharm',
        warehouseName: 'الشركة المتحدة للصيادلة (UCP)',
        productCode: 'MED-CFT-1GM-05',
        barcode: '6221155008811',
        name: 'Cefotax 1gm Vial (IM/IV)',
        companyName: 'EIPICO',
        unit: 'فيال حقن',
        quantity: 320,
        sellingPrice: 36,
        discount: 25,
        netPrice: 27.00,
        minOrder: 5,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-united-pharm_MED-KT-AMP-06',
        warehouseId: 'wh-united-pharm',
        warehouseName: 'الشركة المتحدة للصيادلة (UCP)',
        productCode: 'MED-KT-AMP-06',
        barcode: '6221155007744',
        name: 'Ketolac Ampoules 5 Amp',
        companyName: 'Amoun',
        unit: 'علبة 5 أمبولات',
        quantity: 290,
        sellingPrice: 45,
        discount: 24, // Best discount!
        netPrice: 34.20, // Best price!
        minOrder: 1,
        deliveryEstimate: 'نفس اليوم',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-united-pharm_MED-ANT-200-07',
        warehouseId: 'wh-united-pharm',
        warehouseName: 'الشركة المتحدة للصيادلة (UCP)',
        productCode: 'MED-ANT-200-07',
        barcode: '6221155006655',
        name: 'Antinal 200mg 24 Cap',
        companyName: 'Amoun',
        unit: 'علبة 24 كبسولة',
        quantity: 190,
        sellingPrice: 36,
        discount: 27, // Best discount!
        netPrice: 26.28, // Best price!
        minOrder: 1,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-united-pharm_MED-BRF-400-09',
        warehouseId: 'wh-united-pharm',
        warehouseName: 'الشركة المتحدة للصيادلة (UCP)',
        productCode: 'MED-BRF-400-09',
        barcode: '6221155001188',
        name: 'Brufen 400mg 30 Tab',
        companyName: 'Abbott',
        unit: 'علبة 30 قرص',
        quantity: 310,
        sellingPrice: 51,
        discount: 24,
        netPrice: 38.76,
        minOrder: 1,
        deliveryEstimate: 'خلال 3 ساعات',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-united-pharm_MED-VTC-100-10',
        warehouseId: 'wh-united-pharm',
        warehouseName: 'الشركة المتحدة للصيادلة (UCP)',
        productCode: 'MED-VTC-100-10',
        barcode: '6221155005544',
        name: 'Vitamin C 1000mg Effervescent',
        companyName: 'Eva Pharma',
        unit: 'أنبوب فوار 12 قرص',
        quantity: 400,
        sellingPrice: 45,
        discount: 26, // Best discount & price!
        netPrice: 33.30,
        minOrder: 1,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      }
    ];

    // 3. Pharma Overseas (شركة فارما أوفرسيز)
    const pharmaOverseasProducts: WarehouseProduct[] = [
      {
        id: 'wh-pharma-overseas_MED-PND-EXT-01',
        warehouseId: 'wh-pharma-overseas',
        warehouseName: 'شركة فارما أوفرسيز',
        productCode: 'MED-PND-EXT-01',
        barcode: '6221155001234',
        name: 'Panadol Extra 500mg 24 Tab',
        companyName: 'GSK',
        unit: 'علبة 24 قرص',
        quantity: 600, // Highest stock available!
        sellingPrice: 55,
        discount: 23,
        netPrice: 42.35,
        bonus: '20+1 بونص',
        minOrder: 1,
        deliveryEstimate: 'خلال 4 ساعات',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-pharma-overseas_MED-AUG-1GM-02',
        warehouseId: 'wh-pharma-overseas',
        warehouseName: 'شركة فارما أوفرسيز',
        productCode: 'MED-AUG-1GM-02',
        barcode: '6221155009876',
        name: 'Augmentin 1gm 14 Tab',
        companyName: 'GSK',
        unit: 'علبة 14 قرص',
        quantity: 550, // Highest stock!
        sellingPrice: 135,
        discount: 22,
        netPrice: 105.30,
        minOrder: 1,
        deliveryEstimate: 'نفس اليوم',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-pharma-overseas_MED-CNC-5MG-03',
        warehouseId: 'wh-pharma-overseas',
        warehouseName: 'شركة فارما أوفرسيز',
        productCode: 'MED-CNC-5MG-03',
        barcode: '6221155004561',
        name: 'Concor 5mg 30 Tab',
        companyName: 'Merck',
        unit: 'علبة 30 قرص',
        quantity: 300, // Highest stock!
        sellingPrice: 60.50,
        discount: 24,
        netPrice: 45.98,
        minOrder: 1,
        deliveryEstimate: 'خلال 3 ساعات',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-pharma-overseas_MED-CTF-50-04',
        warehouseId: 'wh-pharma-overseas',
        warehouseName: 'شركة فارما أوفرسيز',
        productCode: 'MED-CTF-50-04',
        barcode: '6221155003322',
        name: 'Cataflam 50mg 20 Tab',
        companyName: 'Novartis',
        unit: 'علبة 20 قرص',
        quantity: 260, // Highest stock!
        sellingPrice: 58,
        discount: 26, // Best discount & price!
        netPrice: 42.92,
        minOrder: 1,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-pharma-overseas_MED-KT-AMP-06',
        warehouseId: 'wh-pharma-overseas',
        warehouseName: 'شركة فارما أوفرسيز',
        productCode: 'MED-KT-AMP-06',
        barcode: '6221155007744',
        name: 'Ketolac Ampoules 5 Amp',
        companyName: 'Amoun',
        unit: 'علبة 5 أمبولات',
        quantity: 410, // Highest stock!
        sellingPrice: 45,
        discount: 21,
        netPrice: 35.55,
        minOrder: 1,
        deliveryEstimate: 'نفس اليوم',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-pharma-overseas_MED-ANT-200-07',
        warehouseId: 'wh-pharma-overseas',
        warehouseName: 'شركة فارما أوفرسيز',
        productCode: 'MED-ANT-200-07',
        barcode: '6221155006655',
        name: 'Antinal 200mg 24 Cap',
        companyName: 'Amoun',
        unit: 'علبة 24 كبسولة',
        quantity: 500, // Highest stock!
        sellingPrice: 36,
        discount: 24,
        netPrice: 27.36,
        minOrder: 1,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-pharma-overseas_MED-OMG-PLS-08',
        warehouseId: 'wh-pharma-overseas',
        warehouseName: 'شركة فارما أوفرسيز',
        productCode: 'MED-OMG-PLS-08',
        barcode: '6221155002299',
        name: 'Omega 3 Plus 30 Cap',
        companyName: 'Sedico',
        unit: 'علبة 30 كبسولة',
        quantity: 280, // Highest stock!
        sellingPrice: 99,
        discount: 26, // Best discount & price!
        netPrice: 73.26,
        minOrder: 1,
        deliveryEstimate: 'خلال 3 ساعات',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-pharma-overseas_MED-BRF-400-09',
        warehouseId: 'wh-pharma-overseas',
        warehouseName: 'شركة فارما أوفرسيز',
        productCode: 'MED-BRF-400-09',
        barcode: '6221155001188',
        name: 'Brufen 400mg 30 Tab',
        companyName: 'Abbott',
        unit: 'علبة 30 قرص',
        quantity: 180,
        sellingPrice: 51,
        discount: 27, // Best discount & price!
        netPrice: 37.23,
        minOrder: 1,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-pharma-overseas_MED-VTC-100-10',
        warehouseId: 'wh-pharma-overseas',
        warehouseName: 'شركة فارما أوفرسيز',
        productCode: 'MED-VTC-100-10',
        barcode: '6221155005544',
        name: 'Vitamin C 1000mg Effervescent',
        companyName: 'Eva Pharma',
        unit: 'أنبوب فوار 12 قرص',
        quantity: 210,
        sellingPrice: 45,
        discount: 23,
        netPrice: 34.65,
        minOrder: 1,
        deliveryEstimate: 'نفس اليوم',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      }
    ];

    // 4. El Nile Distribution (مخزن النيل للأدوية والمستلزمات)
    const elNileProducts: WarehouseProduct[] = [
      {
        id: 'wh-el-nile_MED-PND-EXT-01',
        warehouseId: 'wh-el-nile',
        warehouseName: 'مخزن النيل للأدوية والمستلزمات',
        productCode: 'MED-PND-EXT-01',
        barcode: '6221155001234',
        name: 'Panadol Extra 500mg 24 Tab',
        companyName: 'GSK',
        unit: 'علبة 24 قرص',
        quantity: 90,
        sellingPrice: 55,
        discount: 22,
        netPrice: 42.90,
        minOrder: 1,
        deliveryEstimate: 'خلال ساعتين (المعادي وحلوان)',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-el-nile_MED-CFT-1GM-05',
        warehouseId: 'wh-el-nile',
        warehouseName: 'مخزن النيل للأدوية والمستلزمات',
        productCode: 'MED-CFT-1GM-05',
        barcode: '6221155008811',
        name: 'Cefotax 1gm Vial (IM/IV)',
        companyName: 'EIPICO',
        unit: 'فيال حقن',
        quantity: 400,
        sellingPrice: 36,
        discount: 26,
        netPrice: 26.64,
        minOrder: 5,
        deliveryEstimate: 'خلال ساعتين',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        id: 'wh-el-nile_MED-OMG-PLS-08',
        warehouseId: 'wh-el-nile',
        warehouseName: 'مخزن النيل للأدوية والمستلزمات',
        productCode: 'MED-OMG-PLS-08',
        barcode: '6221155002299',
        name: 'Omega 3 Plus 30 Cap',
        companyName: 'Sedico',
        unit: 'علبة 30 كبسولة',
        quantity: 110,
        sellingPrice: 99,
        discount: 22,
        netPrice: 77.22,
        minOrder: 1,
        deliveryEstimate: 'خلال 3 ساعات',
        status: 'available',
        lastUpdatedAt: new Date().toISOString(),
      }
    ];

    this.inventory.set('wh-ibn-sina', ibnSinaProducts);
    this.inventory.set('wh-united-pharm', unitedProducts);
    this.inventory.set('wh-pharma-overseas', pharmaOverseasProducts);
    this.inventory.set('wh-el-nile', elNileProducts);

    this.connectionStatus.set('wh-ibn-sina', true);
    this.connectionStatus.set('wh-united-pharm', true);
    this.connectionStatus.set('wh-pharma-overseas', true);
    this.connectionStatus.set('wh-el-nile', true);
  }

  async checkConnection(warehouseId: string): Promise<{ connected: boolean; pingMs: number; error?: string }> {
    // Simulate lightweight TCP/HTTPS ping to the local gateway
    await new Promise(r => setTimeout(r, 60));
    const isUp = this.connectionStatus.get(warehouseId) ?? true;
    return {
      connected: isUp,
      pingMs: isUp ? Math.floor(Math.random() * 25) + 12 : 0,
      error: isUp ? undefined : 'Local Orga gateway unreachable on company network'
    };
  }

  async fetchInventory(warehouseId: string): Promise<WarehouseProduct[]> {
    await new Promise(r => setTimeout(r, 80));
    const list = this.inventory.get(warehouseId) || [];
    return JSON.parse(JSON.stringify(list));
  }

  async verifyLiveStock(warehouseId: string, items: StockCheckItem[]): Promise<StockCheckResult> {
    // Simulates LIVE query against Orga ERP local database
    await new Promise(r => setTimeout(r, 120));

    const warehouseInventory = this.inventory.get(warehouseId) || [];
    const itemResults = [];
    let allAvailable = true;

    for (const item of items) {
      const found = warehouseInventory.find(p => p.productCode === item.productCode);
      if (!found) {
        allAvailable = false;
        itemResults.push({
          productCode: item.productCode,
          name: 'صنف غير معرف في Orga',
          requestedQuantity: item.requestedQuantity,
          availableQuantity: 0,
          isAvailable: false,
          message: 'الصنف غير مدرج في قاعدة بيانات المخزن'
        });
      } else if (found.quantity < item.requestedQuantity) {
        allAvailable = false;
        itemResults.push({
          productCode: item.productCode,
          name: found.name,
          requestedQuantity: item.requestedQuantity,
          availableQuantity: found.quantity,
          isAvailable: false,
          message: `الكمية المتاحة في سيرفر Orga (${found.quantity}) أقل من الكمية المطلوبة (${item.requestedQuantity})`
        });
      } else {
        itemResults.push({
          productCode: item.productCode,
          name: found.name,
          requestedQuantity: item.requestedQuantity,
          availableQuantity: found.quantity,
          isAvailable: true
        });
      }
    }

    const firstProduct = warehouseInventory[0];
    const warehouseName = firstProduct ? firstProduct.warehouseName : warehouseId;

    return {
      success: true,
      allAvailable,
      warehouseId,
      warehouseName,
      items: itemResults,
      errorMessage: allAvailable ? undefined : 'تغير رصيد المخزون في نظام Orga المحلي للصنف'
    };
  }

  async submitOrderAndGenerateInvoice(request: CreateInvoiceRequest): Promise<CreateInvoiceResponse> {
    // 1. Idempotency Check (Crucial requirement #17)
    if (this.processedInvoices.has(request.idempotencyKey)) {
      const existing = this.processedInvoices.get(request.idempotencyKey)!;
      return {
        success: true,
        invoiceId: existing.invoiceId,
        invoiceNumber: existing.invoiceNumber,
        invoiceDate: existing.invoiceDate,
        invoiceTotal: existing.invoiceTotal,
        invoiceStatus: 'issued',
        idempotencyKey: request.idempotencyKey,
        warehouseId: request.warehouseId,
        warehouseName: request.warehouseName,
        orderId: request.orderId,
        isIdempotentReplay: true,
        message: 'تم استرجاع الفاتورة المصدرة مسبقاً بنفس مفتاح المعاملة (Idempotency Key)'
      };
    }

    // 2. Live stock check before committing invoice
    const warehouseInventory = this.inventory.get(request.warehouseId) || [];
    for (const item of request.items) {
      const found = warehouseInventory.find(p => p.productCode === item.productCode);
      if (!found || found.quantity < item.quantity) {
        return {
          success: false,
          invoiceId: '',
          invoiceNumber: '',
          invoiceDate: '',
          invoiceTotal: 0,
          invoiceStatus: 'failed',
          idempotencyKey: request.idempotencyKey,
          warehouseId: request.warehouseId,
          warehouseName: request.warehouseName,
          orderId: request.orderId,
          errorCode: 'ORGA_ERR_INSUFFICIENT_STOCK',
          message: `فشل إصدار الفاتورة في Orga: نفد رصيد الصنف ${item.name} قبل الاعتماد.`
        };
      }
    }

    // 3. Decrement stock in local Orga database
    for (const item of request.items) {
      const found = warehouseInventory.find(p => p.productCode === item.productCode);
      if (found) {
        found.quantity = Math.max(0, found.quantity - item.quantity);
        if (found.quantity === 0) {
          found.status = 'out_of_stock';
        }
        found.lastUpdatedAt = new Date().toISOString();
      }
    }

    // 4. Generate Official Orga ERP Invoice Number
    const year = new Date().getFullYear();
    const randSeq = Math.floor(1000 + Math.random() * 9000);
    const prefix = request.warehouseId.includes('ibn-sina') 
      ? 'ORG-IS' 
      : request.warehouseId.includes('united') 
      ? 'ORG-UCP' 
      : request.warehouseId.includes('pharma') 
      ? 'ORG-PHO' 
      : 'ORG-NIL';
      
    const invoiceNumber = `${prefix}/${year}/${randSeq}`;
    const invoiceId = `inv-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const invoiceDate = new Date().toISOString();

    const invoiceRecord: InternalInvoice = {
      invoiceId,
      invoiceNumber,
      invoiceDate,
      invoiceTotal: request.netTotal,
      orderId: request.orderId,
      warehouseId: request.warehouseId,
      warehouseName: request.warehouseName,
      idempotencyKey: request.idempotencyKey,
      items: request.items,
      status: 'issued'
    };

    this.processedInvoices.set(request.idempotencyKey, invoiceRecord);

    return {
      success: true,
      invoiceId,
      invoiceNumber,
      invoiceDate,
      invoiceTotal: request.netTotal,
      invoiceStatus: 'issued',
      idempotencyKey: request.idempotencyKey,
      warehouseId: request.warehouseId,
      warehouseName: request.warehouseName,
      orderId: request.orderId,
      message: `تم اعتماد الطلب وإصدار الفاتورة الرسمية في نظام Orga بنجاح (رقم: ${invoiceNumber})`
    };
  }

  // Debug & Testing helper for user to simulate stock depletion
  simulateStockChange(warehouseId: string, productCode: string, newQuantity: number) {
    const list = this.inventory.get(warehouseId);
    if (!list) return;
    const item = list.find(p => p.productCode === productCode);
    if (item) {
      item.quantity = newQuantity;
      item.status = newQuantity <= 0 ? 'out_of_stock' : 'available';
      item.lastUpdatedAt = new Date().toISOString();
    }
  }

  toggleConnection(warehouseId: string, connected: boolean) {
    this.connectionStatus.set(warehouseId, connected);
  }
}
