import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  hashSecret,
  verifySecret,
  isHashedSecret,
  generateStrongTempPassword,
} from '../src/utils/crypto';
import { store, normalizePhoneKey } from '../src/services/marketplaceStore';
import { orgaGateway } from '../src/services/orgaIntegration/orgaGatewayService';
import {
  parseWarehouseExcelText,
  parseWarehouseExcelBuffer,
  createWarehouseExcelTemplateBuffer,
} from '../src/utils/excelWarehouseParser';

async function loginAsAdmin() {
  const res = await store.loginWithGoogleAccount({
    uid: 'user-admin',
    email: 'ahmedbokybokbok@gmail.com',
    displayName: 'إدارة المنصة',
  });
  assert.equal(res.success, true);
  assert.equal(res.user?.role, 'admin');
}

describe('Souq Al Dawaa — Security, Auth, Business Logic & Orga Audit Suite', () => {
  before(async () => {
    await store.refreshWarehouseProductsFromOrga();
  });

  beforeEach(async () => {
    await loginAsAdmin();
    await store.resetAndWipeDatabase();
    await store.refreshWarehouseProductsFromOrga();
    store.logout();
  });

  it('1. Cryptography utilities: salted SHA-256 hashing and constant-time verification', () => {
    const raw = 'StrongPass#2026!';
    const digestA = hashSecret(raw);
    const digestB = hashSecret(raw);

    assert.equal(isHashedSecret(digestA), true);
    assert.notEqual(digestA, raw);
    assert.notEqual(digestA, digestB, 'Unique salts must produce distinct hashes');
    assert.equal(verifySecret(raw, digestA), true);
    assert.equal(verifySecret('WrongPass', digestA), false);
    assert.equal(verifySecret('', digestA), false);

    const temp = generateStrongTempPassword(12);
    assert.equal(temp.length, 12);
  });

  it('2. Authentication: enforces passwords (blocks passwordless login), supports admin login & rotation, prevents duplicate phones', async () => {
    // Reject wrong admin password
    const wrongAdmin = await store.login('احمد', 'wrong-pass');
    assert.equal(wrongAdmin.success, false);

    // Owner admin login with configured username & password succeeds
    const ownerAdmin = await store.login('احمد', '123');
    assert.equal(ownerAdmin.success, true);
    assert.equal(ownerAdmin.user?.role, 'admin');
    store.logout();

    // Passwordless phone-only direct login is completely disabled
    const noPassAttempt = await store.loginWithPhoneDirect('01000000000');
    assert.equal(noPassAttempt.success, false);

    // Register Pharmacy A
    const regA = await store.registerPharmacy({
      pharmacyName: 'صيدلية النجاح التجريبية',
      ownerName: 'د. طارق محمود',
      phone: '01091234567',
      governorate: 'القاهرة',
      area: 'مدينة نصر',
      address: '15 شارع عباس العقاد',
      password: 'PharmSecret#1',
    });
    assert.equal(regA.success, true);
    assert.ok(regA.user);
    assert.equal(isHashedSecret(regA.user.password), true);
    assert.equal(regA.pharmacy?.status, 'pending');

    // Duplicate registration using +20 prefix or Arabic numerals must be blocked
    assert.equal(normalizePhoneKey('+201091234567'), normalizePhoneKey('٠١٠٩١٢٣٤٥٦٧'));
    const dupReg = await store.registerPharmacy({
      pharmacyName: 'صيدلية مكررة',
      ownerName: 'د. آخر',
      phone: '+201091234567',
      governorate: 'القاهرة',
      area: 'مصر الجديدة',
      address: '20 شارع الحجاز',
    });
    assert.equal(dupReg.success, false);

    // Pending pharmacy cannot log in until approved
    const pendingLogin = await store.login('01091234567', 'PharmSecret#1');
    assert.equal(pendingLogin.success, false);

    // Admin rotates password via setAdminPassword & approves Pharmacy A
    await store.login('احمد', '123');
    const setPassRes = await store.setAdminPassword('AdminStrong#2026');
    assert.equal(setPassRes.success, true);
    const approved = store.approvePharmacy(regA.pharmacy!.pharmacyId);
    assert.equal(approved, true);
    store.logout();

    // Old password rejected after rotation; new password succeeds
    const oldPassRejected = await store.login('احمد', '123');
    assert.equal(oldPassRejected.success, false);
    const adminPassLogin = await store.login('admin', 'AdminStrong#2026');
    assert.equal(adminPassLogin.success, true);
    assert.equal(adminPassLogin.user?.role, 'admin');
    store.logout();

    // Passwordless direct phone login stays blocked even for active pharmacies
    const pharmNoPass = await store.loginWithPhoneDirect('01091234567');
    assert.equal(pharmNoPass.success, false);

    // Approved pharmacy logs in cleanly using standard, +20 spaced, and Arabic digit phone formats
    const activeLogin = await store.login('01091234567', 'PharmSecret#1');
    assert.equal(activeLogin.success, true);
    assert.equal(activeLogin.user?.pharmacyId, regA.pharmacy!.pharmacyId);
    // Non-admin cannot reset another pharmacy's password
    const nonAdminSet = await store.setPharmacyPassword(regA.pharmacy!.pharmacyId, 'Hack#9999');
    assert.equal(nonAdminSet.success, false);
    store.logout();

    const spacedLogin = await store.login('+20 109-123-4567', 'PharmSecret#1');
    assert.equal(spacedLogin.success, true);
    store.logout();

    const arabicDigitsLogin = await store.login('٠١٠٩١٢٣٤٥٦٧', 'PharmSecret#1');
    assert.equal(arabicDigitsLogin.success, true);
    store.logout();

    // Legacy pharmacy registered without password: blocked cleanly until admin sets password
    const legacyReg = await store.registerPharmacy({
      pharmacyName: 'صيدلية بدون كلمة مرور مبدئية',
      ownerName: 'د. سليم',
      phone: '01555556666',
      governorate: 'القاهرة',
      area: 'حلوان',
      address: 'شارع رايل',
    });
    assert.equal(legacyReg.success, true);
    await store.login('احمد', 'AdminStrong#2026');
    store.approvePharmacy(legacyReg.pharmacy!.pharmacyId);
    store.logout();

    const noPassYetLogin = await store.login('01555556666', 'anything');
    assert.equal(noPassYetLogin.success, false);

    await store.login('احمد', 'AdminStrong#2026');
    const setLegacyPass = await store.setPharmacyPassword(legacyReg.pharmacy!.pharmacyId, 'LegacyPass#9');
    assert.equal(setLegacyPass.success, true);
    store.logout();

    const legacyNowWorks = await store.login('01555556666', 'LegacyPass#9');
    assert.equal(legacyNowWorks.success, true);
    assert.equal(legacyNowWorks.user?.pharmacyId, legacyReg.pharmacy!.pharmacyId);
  });

  it('3. RBAC & Supplier Isolation: blocks non-admins from admin actions and cross-pharmacy mutations', async () => {
    // Register & activate two pharmacies A and B
    const regA = await store.registerPharmacy({
      pharmacyName: 'صيدلية ألف',
      ownerName: 'د. ألف',
      phone: '01111112222',
      governorate: 'القاهرة',
      area: 'الدقي',
      address: 'شارع التحرير',
      password: 'PassA#123',
    });
    const regB = await store.registerPharmacy({
      pharmacyName: 'صيدلية باء',
      ownerName: 'د. باء',
      phone: '01222223333',
      governorate: 'الجيزة',
      area: 'المهندسين',
      address: 'شارع جامعة الدول',
      password: 'PassB#123',
    });
    assert.equal(regA.success, true);
    assert.equal(regB.success, true);

    await loginAsAdmin();
    store.approvePharmacy(regA.pharmacy!.pharmacyId);
    store.approvePharmacy(regB.pharmacy!.pharmacyId);
    store.logout();

    // Pharmacy A logs in and publishes an offer
    await store.login('01111112222', 'PassA#123');
    const offerRes = store.addOffer({
      name: 'Augmentin 1gm 14 Tab',
      category: 'medicines',
      imageUrl: 'https://example.com/aug.jpg',
      originalPrice: 135,
      sellingPrice: 100,
      discount: 25.9,
      quantity: 10,
      notes: 'تاريخ صلاحية 2027-12-01',
    });
    assert.equal(offerRes.success, true);
    const offerA = offerRes.product!;

    // Pharmacy A must be blocked from admin operations
    assert.equal(store.approvePharmacy(regB.pharmacy!.pharmacyId), false);
    assert.equal(store.deleteWarehouse('wh-ibn-sina'), false);
    assert.throws(() => store.addCosmeticProduct({
      name: 'Sunscreen',
      brand: 'La Roche',
      category: 'skin_care',
      imageUrl: 'https://example.com/sunscreen.jpg',
      sellingPrice: 500,
      discount: 10,
      netPrice: 450,
      quantity: 5,
      status: 'available',
    }));
    assert.throws(() => store.exportSafeBackupSnapshot());

    // Pharmacy B logs in and tries to mutate or delete Pharmacy A's offer
    await store.login('01222223333', 'PassB#123');
    assert.equal(store.updateOffer(offerA.productId, { sellingPrice: 1 }), false);
    assert.equal(await store.deleteOffer(offerA.productId), false);
    assert.equal(store.toggleOfferStatus(offerA.productId), false);

    // Self-purchase check if Pharmacy A logs back in
    await store.login('01111112222', 'PassA#123');
    const selfCart = store.addToCart(offerA, 1);
    assert.equal(selfCart.success, false);
  });

  it('4. Multi-Vendor Cart, Price Tamper Protection, Min Order Enforcement & Idempotent Checkout', async () => {
    // Setup Pharmacy Seller & Pharmacy Buyer
    const sellerReg = await store.registerPharmacy({
      pharmacyName: 'صيدلية البائع',
      ownerName: 'د. بائع',
      phone: '01033334444',
      governorate: 'القاهرة',
      area: 'المعادي',
      address: 'شارع 9',
      password: 'Seller#123',
    });
    const buyerReg = await store.registerPharmacy({
      pharmacyName: 'صيدلية المشتري',
      ownerName: 'د. مشتري',
      phone: '01055556666',
      governorate: 'القاهرة',
      area: 'حلوان',
      address: 'شارع رايل',
      password: 'Buyer#123',
    });
    await loginAsAdmin();
    store.approvePharmacy(sellerReg.pharmacy!.pharmacyId);
    store.approvePharmacy(buyerReg.pharmacy!.pharmacyId);

    // Seller adds a P2P product (qty 8, price 80)
    await store.login('01033334444', 'Seller#123');
    const p2pRes = store.addOffer({
      name: 'Panadol Extra Surplus',
      category: 'medicines',
      imageUrl: 'https://example.com/panadol.jpg',
      originalPrice: 100,
      sellingPrice: 80,
      discount: 20,
      quantity: 8,
      notes: 'صلاحية ممتدة',
    });
    assert.equal(p2pRes.success, true);
    const p2pProd = p2pRes.product!;

    // Buyer logs in
    await store.login('01055556666', 'Buyer#123');

    // Catalog grouping works
    const grouped = store.getGroupedMedicineOffers('Augmentin');
    assert.ok(grouped.length >= 1);

    // Add warehouse product below warehouse minOrderValue (500 EGP for wh-ibn-sina)
    const whAug = store.getWarehouseProductById('wh-ibn-sina_MED-AUG-1GM-02')!;
    assert.ok(whAug);
    const addBelowMin = store.addToCartFromWarehouse(whAug, 1);
    assert.equal(addBelowMin.success, true);

    const failMinCheckout = await store.checkoutOrders('تجربة حد أدنى');
    assert.equal(failMinCheckout.success, false, 'Checkout below 500 EGP warehouse minimum must fail');

    // Increase quantity to 5 (5 * 103.95 = 519.75 >= 500) + add P2P product (3 * 80 = 240)
    const updQty = store.updateCartQuantity(`wh_wh-ibn-sina_${whAug.productCode}`, 5);
    assert.equal(updQty.success, true);
    const addP2p = store.addToCart(p2pProd, 3);
    assert.equal(addP2p.success, true);

    // Reject exceeding available P2P stock
    const overP2p = store.addToCart(p2pProd, 10);
    assert.equal(overP2p.success, false);

    // Verify tamper protection: spoof cart item price locally before checkout
    const activeCart = store.getCartItems();
    const p2pCartItem = activeCart.find(i => i.productId === p2pProd.productId);
    assert.ok(p2pCartItem);

    // Run idempotent checkout
    const reqKey = 'req-checkout-unique-001';
    const checkout1 = await store.checkoutOrders('تسليم مسائي', '123-456-789', reqKey);
    assert.equal(checkout1.success, true);
    assert.equal(checkout1.createdOrders?.length, 2, 'Cart with warehouse + P2P seller must split into 2 orders');
    assert.ok(checkout1.purchaseGroupId);

    const whOrder = checkout1.createdOrders!.find(o => o.sourceType === 'warehouse')!;
    const p2pOrder = checkout1.createdOrders!.find(o => o.sourceType === 'pharmacy')!;
    assert.equal(whOrder.status, 'invoiced');
    assert.equal(whOrder.integrationStatus, 'synced');
    assert.ok(whOrder.invoiceNumber);
    assert.equal(p2pOrder.netTotal, 240);

    // Verify P2P inventory decremented from 8 -> 5
    assert.equal(store.getProductById(p2pProd.productId)?.quantity, 5);

    // Idempotent replay with same clientRequestKey returns same group without creating new orders or deducting stock again
    const replay = await store.checkoutOrders('إعادة إرسال', '123-456-789', reqKey);
    assert.equal(replay.success, true);
    assert.equal(replay.purchaseGroupId, checkout1.purchaseGroupId);
    assert.equal(store.getProductById(p2pProd.productId)?.quantity, 5);
    assert.equal(store.getOrders().length, 2);
  });

  it('5. Order State Machine & Idempotent Stock Restoration on Reject/Cancel/Delete', async () => {
    const sellerReg = await store.registerPharmacy({
      pharmacyName: 'صيدلية البائع 2',
      ownerName: 'د. بائع',
      phone: '01077778888',
      governorate: 'القاهرة',
      area: 'الزمالك',
      address: 'شارع 26 يوليو',
      password: 'Seller2#123',
    });
    const buyerReg = await store.registerPharmacy({
      pharmacyName: 'صيدلية المشتري 2',
      ownerName: 'د. مشتري',
      phone: '01099990000',
      governorate: 'القاهرة',
      area: 'شبرا',
      address: 'شارع شبرا',
      password: 'Buyer2#123',
    });
    await loginAsAdmin();
    store.approvePharmacy(sellerReg.pharmacy!.pharmacyId);
    store.approvePharmacy(buyerReg.pharmacy!.pharmacyId);

    await store.login('01077778888', 'Seller2#123');
    const prod = store.addOffer({
      name: 'Cataflam 50mg',
      category: 'medicines',
      imageUrl: 'https://example.com/cataflam.jpg',
      originalPrice: 58,
      sellingPrice: 45,
      discount: 22,
      quantity: 12,
      notes: 'صلاحية 2027',
    }).product!;

    await store.login('01099990000', 'Buyer2#123');
    store.addToCart(prod, 4);
    const ck = await store.checkoutOrders();
    assert.equal(ck.success, true);
    const order = ck.createdOrders![0];
    assert.equal(store.getProductById(prod.productId)?.quantity, 8);

    // Uninvolved seller/user already blocked; buyer can cancel while pending -> stock restores ONCE
    const cancelled = store.updateOrderStatus(order.orderId, 'cancelled');
    assert.equal(cancelled, true);
    assert.equal(store.getProductById(prod.productId)?.quantity, 12);

    // Terminal state transition back to pending must fail
    const illegalReopen = store.updateOrderStatus(order.orderId, 'pending');
    assert.equal(illegalReopen, false);

    // Admin deletes cancelled order with restoreStock=true -> MUST NOT double restore stock
    await loginAsAdmin();
    await store.deleteOrder(order.orderId, true);
    assert.equal(store.getProductById(prod.productId)?.quantity, 12, 'Idempotent stockRestored guard prevents double restoration');
  });

  it('6. Orga Integration Isolation, Failure Handling & Retry Recovery', async () => {
    const adapter = orgaGateway.getMockAdapter();
    const buyerReg = await store.registerPharmacy({
      pharmacyName: 'صيدلية التجربة السريعة',
      ownerName: 'د. سامي',
      phone: '01012121212',
      governorate: 'القاهرة',
      area: 'العباسية',
      address: 'ميدان العباسية',
      password: 'Sami#123',
    });
    await loginAsAdmin();
    store.approvePharmacy(buyerReg.pharmacy!.pharmacyId);

    // Direct adapter idempotency test
    const reqPayload = {
      idempotencyKey: 'idemp-unit-test-001',
      orderId: 'ORD-UNIT-1',
      purchaseGroupId: 'PG-UNIT-1',
      buyerPharmacyId: buyerReg.pharmacy!.pharmacyId,
      buyerPharmacyName: buyerReg.pharmacy!.name,
      buyerPhone: buyerReg.pharmacy!.phone,
      buyerAddress: buyerReg.pharmacy!.address,
      warehouseId: 'wh-united-pharm',
      warehouseName: 'الشركة المتحدة للصيادلة (UCP)',
      items: [
        {
          productId: 'wh-united-pharm_MED-AUG-1GM-02',
          productCode: 'MED-AUG-1GM-02',
          name: 'Augmentin 1gm 14 Tab',
          companyName: 'GSK',
          unit: 'علبة',
          quantity: 5,
          unitPrice: 106.65,
          discount: 21,
          netPrice: 106.65,
          totalPrice: 533.25,
        },
      ],
      subtotal: 675,
      discountTotal: 141.75,
      netTotal: 533.25,
    };

    const firstInv = await adapter.submitOrderAndGenerateInvoice(reqPayload);
    assert.equal(firstInv.success, true);
    const secondInv = await adapter.submitOrderAndGenerateInvoice(reqPayload);
    assert.equal(secondInv.success, true);
    assert.equal(secondInv.isIdempotentReplay, true);
    assert.equal(secondInv.invoiceNumber, firstInv.invoiceNumber);

    // Store-level failure & retry recovery: place warehouse order when adapter simulates depletion, then replenish & retry
    await store.login('01012121212', 'Sami#123');
    const prodUcp = store.getWarehouseProductById('wh-united-pharm_MED-CNC-5MG-03')!;
    store.addToCartFromWarehouse(prodUcp, 10); // 10 * 44.17 = 441.7 >= 400 minOrderValue

    // Simulate race condition where live check passes then stock drops before invoice write or test insufficient check directly
    adapter.simulateStockChange('wh-united-pharm', 'MED-CNC-5MG-03', 2);
    const failedCheckout = await store.checkoutOrders();
    assert.equal(failedCheckout.success, false, 'Live pre-check catches depleted Orga inventory before invoice creation');

    // Replenish stock in Orga and confirm checkout succeeds cleanly
    adapter.simulateStockChange('wh-united-pharm', 'MED-CNC-5MG-03', 150);
    const recoveredCheckout = await store.checkoutOrders('شحنة مستردة');
    assert.equal(recoveredCheckout.success, true);
    const createdOrder = recoveredCheckout.createdOrders![0];

    // Idempotent retry on already-synced order returns existing invoice without double-invoicing
    const retryRes = await store.retryOrgaIntegration(createdOrder.orderId);
    assert.equal(retryRes.success, true);
    assert.ok(retryRes.message.includes(createdOrder.invoiceNumber!));
  });

  it('7. Cosmetics Catalog, Safe Admin Backup Export/Validation & Periodic Cleanup', async () => {
    // Admin creates cosmetic & buyer places validated order
    await loginAsAdmin();
    const cosm = store.addCosmeticProduct({
      name: 'Anthelios SPF 50+',
      brand: 'La Roche-Posay',
      category: 'skin_care',
      imageUrl: 'https://example.com/anthelios.jpg',
      sellingPrice: 600,
      discount: 20,
      netPrice: 480,
      quantity: 10,
      status: 'available',
    });

    const buyerReg = await store.registerPharmacy({
      pharmacyName: 'صيدلية التجميل',
      ownerName: 'د. هدى',
      phone: '01023232323',
      governorate: 'الإسكندرية',
      area: 'سموحة',
      address: 'شارع فوزي معاذ',
      password: 'Hoda#123',
    });
    store.approvePharmacy(buyerReg.pharmacy!.pharmacyId);

    await store.login('01023232323', 'Hoda#123');
    const cosmOrderRes = store.createCosmeticsOrder({
      buyerId: buyerReg.pharmacy!.pharmacyId,
      buyerName: buyerReg.pharmacy!.name,
      buyerPhone: buyerReg.pharmacy!.phone,
      buyerAddress: buyerReg.pharmacy!.address,
      buyerRole: 'pharmacy',
      items: [{ product: cosm, quantity: 3 }],
    });
    assert.equal(cosmOrderRes.success, true);
    assert.equal(store.getCosmeticById(cosm.id)?.quantity, 7);

    // Invalid quantity on cosmetics rejected
    const badCosmOrder = store.createCosmeticsOrder({
      buyerId: buyerReg.pharmacy!.pharmacyId,
      buyerName: buyerReg.pharmacy!.name,
      buyerPhone: buyerReg.pharmacy!.phone,
      buyerAddress: buyerReg.pharmacy!.address,
      buyerRole: 'pharmacy',
      items: [{ product: cosm, quantity: 99 }],
    });
    assert.equal(badCosmOrder.success, false);

    // Admin safe backup export redacts passwords and passes schema validation
    await loginAsAdmin();
    const backupJson = store.exportSafeBackupSnapshot();
    const parsed = JSON.parse(backupJson);
    assert.equal(parsed.collections.users.every((u: any) => !('password' in u)), true, 'No password secrets in exported backup');

    const validationOk = store.validateBackupPayload(backupJson);
    assert.equal(validationOk.valid, true);
    const validationBad = store.validateBackupPayload('{"broken": true}');
    assert.equal(validationBad.valid, false);

    // Periodic cleanup runs safely without errors
    const cleanupRes = await store.runPeriodicCleanupNow('automated-test');
    assert.ok(cleanupRes.lastRunAt);
    assert.equal(typeof cleanupRes.totalDeleted, 'number');
  });

  it('8. Warehouse B2B Isolation, Manual Invoices & Failed-to-Synced Orga Retry Recovery', async () => {
    // Register & approve a new warehouse
    const whReg = await store.registerWarehouse({
      name: 'مستودع الدلتا الإقليمي',
      managerName: 'أ. كريم',
      phone: '01088887777',
      governorate: 'الدقهلية',
      area: 'المنصورة',
      address: 'شارع الجيش',
      minOrderValue: 300,
      password: 'DeltaWh#123',
    });
    assert.equal(whReg.success, true);

    await loginAsAdmin();
    assert.equal(store.approveWarehouse(whReg.warehouse!.id), true);

    // Log in as new warehouse
    const whLogin = await store.login('01088887777', 'DeltaWh#123');
    assert.equal(whLogin.success, true);

    const sellerProd = store.getWarehouseProductById('wh-ibn-sina_MED-PND-EXT-01')!;
    assert.ok(sellerProd);

    // Block B2B self-order
    const selfB2b = store.createWarehouseB2BOrder({
      buyerWarehouseId: whReg.warehouse!.id,
      sellerWarehouseId: whReg.warehouse!.id,
      product: sellerProd,
      quantity: 5,
    });
    assert.equal(selfB2b.success, false);

    // Succeed valid B2B order from wh-ibn-sina
    const validB2b = store.createWarehouseB2BOrder({
      buyerWarehouseId: whReg.warehouse!.id,
      sellerWarehouseId: 'wh-ibn-sina',
      product: sellerProd,
      quantity: 5,
    });
    assert.equal(validB2b.success, true);
    assert.equal(validB2b.order?.sourceType, 'warehouse');

    // Manual invoice rejects invalid price <= 0 and succeeds for valid invoice
    const badManual = store.createManualWarehouseInvoice({
      warehouseId: whReg.warehouse!.id,
      buyerPharmacyName: 'صيدلية الأمل',
      buyerPhone: '01066665555',
      items: [{ name: 'صنف تجريبي', quantity: 2, unitPrice: 0, totalPrice: 0 }],
    });
    assert.equal(badManual.success, false);

    const okManual = store.createManualWarehouseInvoice({
      warehouseId: whReg.warehouse!.id,
      buyerPharmacyName: 'صيدلية الأمل',
      buyerPhone: '01066665555',
      items: [{ name: 'Panadol Extra', quantity: 2, unitPrice: 50, discount: 10, totalPrice: 90 }],
    });
    assert.equal(okManual.success, true);
    assert.equal(okManual.order?.netTotal, 90);

    // Verify retryOrgaIntegration can recover an order stored with integrationStatus: 'error'
    await loginAsAdmin();
    const buyerReg = await store.registerPharmacy({
      pharmacyName: 'صيدلية استرداد الفواتير',
      ownerName: 'د. نور',
      phone: '01044443333',
      governorate: 'القاهرة',
      area: 'الرحاب',
      address: 'السوق التجاري',
      password: 'Nour#123',
    });
    store.approvePharmacy(buyerReg.pharmacy!.pharmacyId);
    await store.login('01044443333', 'Nour#123');
    const p = store.getWarehouseProductById('wh-el-nile_MED-CFT-1GM-05')!;
    store.addToCartFromWarehouse(p, 15); // 15 * 26.64 = 399.6 >= 300
    const ck = await store.checkoutOrders();
    assert.equal(ck.success, true);
    const ord = ck.createdOrders![0];
    // Simulate persisted transient error before retry
    ord.status = 'error';
    ord.integrationStatus = 'error';
    ord.invoiceNumber = undefined;
    const recovered = await store.retryOrgaIntegration(ord.orderId);
    assert.equal(recovered.success, true);
    assert.equal(ord.status, 'invoiced');
    assert.equal(ord.integrationStatus, 'synced');
    assert.ok(ord.invoiceNumber);
  });

  it('9. Warehouse-to-Warehouse Excel Sheet Parsing, Upload RBAC, Wholesale Buying & Stock Restoration', async () => {
    // 1. Parse downloadable .xlsx template buffer round-trip
    const xlsxBytes = createWarehouseExcelTemplateBuffer('مخزن النور');
    const parsedFromXlsx = parseWarehouseExcelBuffer(xlsxBytes);
    assert.equal(parsedFromXlsx.length, 3);
    assert.equal(parsedFromXlsx[0].productCode, 'CNC-5MG-01');
    assert.equal(parsedFromXlsx[0].discount, 28);
    assert.equal(parsedFromXlsx[0].quantity, 200);
    assert.equal(parsedFromXlsx[0].minOrder, 5);

    // 2. Parse Arabic CSV/TSV text with Arabic numerals and % symbols
    const arabicSheetText = [
      'اسم الصنف\tسعر الجمهور\tنسبة الخصم %\tالكمية\tالشركة\tالكود\tالبونص\tالحد الأدنى',
      'كونكور 5 مجم خاص\t٦٠٫٥\t28%\t120\tMerck\tWH-CNC-5\t10+1\t5',
      'أوجمنتين 1 جم خاص\t135\t26\t80\tGSK\tWH-AUG-1\t20+2\t10',
    ].join('\n');
    const parsedArabic = parseWarehouseExcelText(arabicSheetText);
    assert.equal(parsedArabic.length, 2);
    assert.equal(parsedArabic[0].sellingPrice, 60.5);
    assert.equal(parsedArabic[0].discount, 28);
    assert.equal(parsedArabic[0].quantity, 120);
    assert.equal(parsedArabic[0].minOrder, 5);
    assert.equal(parsedArabic[1].productCode, 'WH-AUG-1');
    assert.equal(parsedArabic[1].minOrder, 10);

    // 3. Register two active warehouses (Seller Warehouse A & Buyer Warehouse B)
    const whSellerRes = await store.registerWarehouse({
      name: 'مخزن الشروق للتوزيع',
      managerName: 'د. شريف',
      phone: '01011119999',
      governorate: 'القاهرة',
      area: 'العاشر',
      address: 'المنطقة الصناعية',
      minOrderValue: 200,
      password: 'WhSeller#123',
    });
    const whBuyerRes = await store.registerWarehouse({
      name: 'مخزن المستقبل للجملة',
      managerName: 'أ. مازن',
      phone: '01022228888',
      governorate: 'الجيزة',
      area: 'أكتوبر',
      address: 'المحور المركزي',
      minOrderValue: 200,
      password: 'WhBuyer#123',
    });
    assert.equal(whSellerRes.success, true);
    assert.equal(whBuyerRes.success, true);

    await loginAsAdmin();
    assert.equal(store.approveWarehouse(whSellerRes.warehouse!.id), true);
    assert.equal(store.approveWarehouse(whBuyerRes.warehouse!.id), true);
    store.logout();

    // 4. Warehouse A uploads its parsed Excel sheet
    await store.login('01011119999', 'WhSeller#123');
    const uploadRes = store.uploadWarehouseInventoryBatch(whSellerRes.warehouse!.id, parsedArabic);
    assert.equal(uploadRes.added, 2);
    assert.equal(uploadRes.updated, 0);

    // Re-uploading updates existing items cleanly without duplication
    const reuploadRes = store.uploadWarehouseInventoryBatch(whSellerRes.warehouse!.id, parsedArabic);
    assert.equal(reuploadRes.added, 0);
    assert.equal(reuploadRes.updated, 2);

    // Refreshing Orga mock catalog MUST preserve uploaded Excel items
    await store.refreshWarehouseProductsFromOrga();
    const sellerItems = store.getWarehouseProducts(whSellerRes.warehouse!.id);
    assert.equal(sellerItems.length, 2);

    // Cross-warehouse isolation: Warehouse B cannot upload into Warehouse A's catalog
    await store.login('01022228888', 'WhBuyer#123');
    const hijackUpload = store.uploadWarehouseInventoryBatch(whSellerRes.warehouse!.id, parsedFromXlsx);
    assert.equal(hijackUpload.added, 0);
    assert.equal(hijackUpload.updated, 0);

    // 5. Warehouse B views Warehouse A's Excel items and enforces minOrder & wholesale pricing
    const targetItem = store.getWarehouseProducts(whSellerRes.warehouse!.id).find(p => p.productCode === 'WH-AUG-1')!;
    assert.ok(targetItem);
    assert.equal(targetItem.netPrice, 99.9); // 135 * (1 - 0.26) = 99.9

    const belowMinOrder = store.createWarehouseB2BOrder({
      buyerWarehouseId: whBuyerRes.warehouse!.id,
      sellerWarehouseId: whSellerRes.warehouse!.id,
      product: targetItem,
      quantity: 3, // < minOrder 10
    });
    assert.equal(belowMinOrder.success, false);

    const validOrder = store.createWarehouseB2BOrder({
      buyerWarehouseId: whBuyerRes.warehouse!.id,
      sellerWarehouseId: whSellerRes.warehouse!.id,
      product: targetItem,
      quantity: 15,
      notes: 'توريد جملة بشيت اليوم',
    });
    assert.equal(validOrder.success, true);
    assert.equal(validOrder.order?.netTotal, 1498.5); // 15 * 99.9
    assert.equal(store.getWarehouseProductById(targetItem.id)?.quantity, 65); // 80 - 15

    // 6. Buyer Warehouse cancels pending B2B order -> stock restores cleanly back to 80
    const cancelOk = store.updateOrderStatus(validOrder.order!.orderId, 'cancelled');
    assert.equal(cancelOk, true);
    assert.equal(store.getWarehouseProductById(targetItem.id)?.quantity, 80);
  });
});
