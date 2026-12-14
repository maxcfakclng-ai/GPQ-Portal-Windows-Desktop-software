import React from 'react';
import {
  AlertCircle,
  Check,
  Edit2,
  Plus,
  RotateCcw,
  Settings2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  Buyer,
  GarmentOrder,
  GpqUser,
  InspectionResult,
  InspectionTypeOption,
  OrderCategoryOption,
  OrderLot,
  StandaloneInspectionRecord,
} from '../../types/erp';
import { OrderCategoryType } from '../orders/OrderEntryModal';

interface InspectionEntryModalProps {
  open: boolean;
  editingRecord: StandaloneInspectionRecord | null;
  buyers: Buyer[];
  users: GpqUser[];
  existingOrders: GarmentOrder[];
  orderLots?: OrderLot[];
  existingInspections: StandaloneInspectionRecord[];
  seasonCategories: OrderCategoryOption[];
  productGroupCategories: OrderCategoryOption[];
  productTypeCategories: OrderCategoryOption[];
  inspectionTypes: InspectionTypeOption[];
  isAdmin: boolean;
  activeUserId: string;
  onClose: () => void;
  onSaveInspection: (
    record: StandaloneInspectionRecord,
    addAnother: boolean
  ) => void;
  onCreateCategory: (
    type: OrderCategoryType,
    name: string
  ) => { ok: boolean; item?: OrderCategoryOption; error?: string };
  onRenameCategory: (
    type: OrderCategoryType,
    id: string,
    newName: string
  ) => { ok: boolean; error?: string };
  onDeleteCategory: (type: OrderCategoryType, id: string) => void;
  onQuickCreateBuyer?: (payload: {
    buyerName: string;
    buyerCode: string;
    country: string;
    assignedGpqId: string;
  }) => { ok: boolean; buyer?: Buyer; error?: string };
  onOpenTypeManager?: () => void;
}

interface InspectionFormState {
  merchandiserName: string;
  assignedGpqId: string;
  buyerId: string;
  customer: string;
  orderNumber: string;
  lotNumber: string;
  styleId: string;
  styleCode: string;
  styleDescription: string;
  season: string;
  productGroup: string;
  productTypeId: string;
  productType: string;
  shipDatePO: string;
  shipDateRevised: string;
  comboMainColorCode: string;
  totalOrderQty: string;
  totalShippedQty: string;
  allowShippedOverride: boolean;
  shippedOverrideReason: string;
  inspectionTypeId: string;
  inspectionResult: InspectionResult | '';
  inspectionDate: string;
  failReason: string;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function buildInitialState(
  editingRecord: StandaloneInspectionRecord | null,
  buyers: Buyer[],
  users: GpqUser[],
  productTypeCategories: OrderCategoryOption[],
  activeUserId: string
): InspectionFormState {
  if (editingRecord) {
    const matchedProductType =
      (editingRecord.productTypeId &&
        productTypeCategories.find((c) => c.id === editingRecord.productTypeId)) ||
      (editingRecord.productType
        ? productTypeCategories.find(
            (c) =>
              c.name.toLowerCase() ===
              (editingRecord.productType || '').trim().toLowerCase()
          )
        : undefined);

    return {
      merchandiserName: editingRecord.merchandiserName,
      assignedGpqId: editingRecord.assignedGpqId,
      buyerId: editingRecord.buyerId,
      customer: editingRecord.customer,
      orderNumber: editingRecord.orderNumber,
      lotNumber: editingRecord.lotNumber,
      styleId: editingRecord.styleId || '',
      styleCode: editingRecord.styleCode,
      styleDescription: editingRecord.styleDescription,
      season: editingRecord.season || '',
      productGroup: editingRecord.productGroup || '',
      productTypeId:
        matchedProductType?.id || editingRecord.productTypeId || '',
      productType:
        matchedProductType?.name || editingRecord.productType || '',
      shipDatePO: editingRecord.shipDatePO || '',
      shipDateRevised: editingRecord.shipDateRevised || '',
      comboMainColorCode: editingRecord.comboMainColorCode || '',
      totalOrderQty: String(editingRecord.totalOrderQty ?? ''),
      totalShippedQty: String(editingRecord.totalShippedQty ?? 0),
      allowShippedOverride: Boolean(editingRecord.shippedOverrideReason),
      shippedOverrideReason: editingRecord.shippedOverrideReason || '',
      inspectionTypeId: editingRecord.inspectionTypeId,
      inspectionResult: editingRecord.inspectionResult,
      inspectionDate: editingRecord.inspectionDate || getTodayIso(),
      failReason: editingRecord.failReason || '',
    };
  }

  const activeUsers = users.filter((u) => u.status === 'Active');
  const defaultGpq =
    activeUsers.find((u) => u.id === activeUserId)?.id ||
    activeUsers[0]?.id ||
    '';

  return {
    merchandiserName: '',
    assignedGpqId: defaultGpq,
    buyerId: buyers[0]?.id || '',
    customer: '',
    orderNumber: '',
    lotNumber: '',
    styleId: '',
    styleCode: '',
    styleDescription: '',
    season: '',
    productGroup: '',
    productTypeId: '',
    productType: '',
    shipDatePO: '',
    shipDateRevised: '',
    comboMainColorCode: '',
    totalOrderQty: '',
    totalShippedQty: '0',
    allowShippedOverride: false,
    shippedOverrideReason: '',
    inspectionTypeId: '',
    inspectionResult: '',
    inspectionDate: getTodayIso(),
    failReason: '',
  };
}

export const InspectionEntryModal: React.FC<InspectionEntryModalProps> = ({
  open,
  editingRecord,
  buyers,
  users,
  existingOrders,
  orderLots = [],
  existingInspections,
  seasonCategories,
  productGroupCategories,
  productTypeCategories,
  inspectionTypes,
  isAdmin,
  activeUserId,
  onClose,
  onSaveInspection,
  onCreateCategory,
  onRenameCategory,
  onDeleteCategory,
  onQuickCreateBuyer,
  onOpenTypeManager,
}) => {
  const [form, setForm] = React.useState<InspectionFormState>(() =>
    buildInitialState(
      editingRecord,
      buyers,
      users,
      productTypeCategories,
      activeUserId
    )
  );
  const [errorMsg, setErrorMsg] = React.useState('');
  const [savedToast, setSavedToast] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Category manager drawer state
  const [managingCategoryType, setManagingCategoryType] =
    React.useState<OrderCategoryType | null>(null);
  const [newCategoryName, setNewCategoryName] = React.useState('');
  const [categoryFeedback, setCategoryFeedback] = React.useState<{
    tone: 'error' | 'success';
    text: string;
  } | null>(null);
  const [renamingCategoryId, setRenamingCategoryId] = React.useState<
    string | null
  >(null);
  const [renameDraft, setRenameDraft] = React.useState('');
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(
    null
  );

  // Admin inline quick Add Buyer drawer
  const [quickBuyerOpen, setQuickBuyerOpen] = React.useState(false);
  const [quickBuyerName, setQuickBuyerName] = React.useState('');
  const [quickBuyerCode, setQuickBuyerCode] = React.useState('');
  const [quickBuyerCountry, setQuickBuyerCountry] = React.useState('');
  const [quickBuyerError, setQuickBuyerError] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setForm(
        buildInitialState(
          editingRecord,
          buyers,
          users,
          productTypeCategories,
          activeUserId
        )
      );
      setErrorMsg('');
      setSavedToast('');
      setIsSubmitting(false);
      setManagingCategoryType(null);
      setNewCategoryName('');
      setCategoryFeedback(null);
      setRenamingCategoryId(null);
      setRenameDraft('');
      setConfirmDeleteId(null);
      setQuickBuyerOpen(false);
      setQuickBuyerName('');
      setQuickBuyerCode('');
      setQuickBuyerCountry('');
      setQuickBuyerError('');
    }
  }, [open, editingRecord, buyers, users, productTypeCategories, activeUserId]);

  const activeUsers = React.useMemo(
    () => users.filter((u) => u.status === 'Active'),
    [users]
  );

  const sortedActiveTypes = React.useMemo(
    () =>
      inspectionTypes
        .filter((t) => t.active || t.id === form.inspectionTypeId)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [inspectionTypes, form.inspectionTypeId]
  );

  // Build unique suggestions from existing orders + standalone inspections
  const suggestions = React.useMemo(() => {
    const merchSet = new Set<string>();
    const customerSet = new Set<string>();
    const orderSet = new Set<string>();
    const styleLookup = new Map<
      string,
      {
        styleId: string;
        styleCode: string;
        styleDescription: string;
        season: string;
        productGroup: string;
        productTypeId?: string;
        productType?: string;
      }
    >();

    for (const o of existingOrders) {
      if (o.merchandiserName) merchSet.add(o.merchandiserName);
      if (o.customer) customerSet.add(o.customer);
      if (o.orderNumber) orderSet.add(o.orderNumber);
      if (o.styleCode) {
        const key = o.styleCode.trim().toLowerCase();
        if (!styleLookup.has(key)) {
          styleLookup.set(key, {
            styleId: o.id,
            styleCode: o.styleCode,
            styleDescription: o.styleDescription,
            season: o.season,
            productGroup: o.productGroup,
            productTypeId: o.productTypeId,
            productType: o.productType,
          });
        }
      }
    }

    for (const ins of existingInspections) {
      if (ins.merchandiserName) merchSet.add(ins.merchandiserName);
      if (ins.customer) customerSet.add(ins.customer);
      if (ins.orderNumber) orderSet.add(ins.orderNumber);
      if (ins.styleCode) {
        const key = ins.styleCode.trim().toLowerCase();
        if (!styleLookup.has(key)) {
          styleLookup.set(key, {
            styleId: ins.styleId || ins.id,
            styleCode: ins.styleCode,
            styleDescription: ins.styleDescription,
            season: ins.season,
            productGroup: ins.productGroup,
            productTypeId: ins.productTypeId,
            productType: ins.productType,
          });
        }
      }
    }

    return {
      merchandisers: Array.from(merchSet).sort(),
      customers: Array.from(customerSet).sort(),
      orders: Array.from(orderSet).sort(),
      styles: Array.from(styleLookup.values()).sort((a, b) =>
        a.styleCode.localeCompare(b.styleCode)
      ),
      styleLookup,
    };
  }, [existingOrders, existingInspections]);

  const matchedOrderForForm = React.useMemo(() => {
    const clean = form.orderNumber.trim().toLowerCase();
    if (!clean) return undefined;
    return existingOrders.find(
      (o) => o.orderNumber.trim().toLowerCase() === clean
    );
  }, [existingOrders, form.orderNumber]);

  const activeLotsForMatchedOrder = React.useMemo(() => {
    if (!matchedOrderForForm) return [];
    return orderLots
      .filter(
        (l) =>
          l.orderId === matchedOrderForForm.id && l.lotStatus !== 'ARCHIVED'
      )
      .sort((a, b) => a.lotNumber.localeCompare(b.lotNumber));
  }, [matchedOrderForForm, orderLots]);

  if (!open) return null;

  const matchedStyleInfo = form.styleCode.trim()
    ? suggestions.styleLookup.get(form.styleCode.trim().toLowerCase())
    : undefined;

  const hasMatchingSeasonOption =
    !form.season ||
    seasonCategories.some(
      (c) => c.name.toLowerCase() === form.season.trim().toLowerCase()
    );

  const hasMatchingProductGroupOption =
    !form.productGroup ||
    productGroupCategories.some(
      (c) => c.name.toLowerCase() === form.productGroup.trim().toLowerCase()
    );

  const hasMatchingProductTypeOption =
    !form.productTypeId ||
    productTypeCategories.some((c) => c.id === form.productTypeId);

  const activeCategoryList =
    managingCategoryType === 'season'
      ? seasonCategories
      : managingCategoryType === 'productGroup'
      ? productGroupCategories
      : managingCategoryType === 'productType'
      ? productTypeCategories
      : [];

  const managingCategoryLabel =
    managingCategoryType === 'season'
      ? 'Season'
      : managingCategoryType === 'productGroup'
      ? 'Product Group'
      : 'Product Type';

  const handleStyleCodeChange = (nextStyleCode: string) => {
    const matched = suggestions.styleLookup.get(
      nextStyleCode.trim().toLowerCase()
    );
    setForm((prev) => ({
      ...prev,
      styleCode: nextStyleCode,
      styleId: matched ? matched.styleId : '',
      styleDescription:
        !prev.styleDescription && matched
          ? matched.styleDescription
          : prev.styleDescription,
      season: !prev.season && matched ? matched.season : prev.season,
      productGroup:
        !prev.productGroup && matched ? matched.productGroup : prev.productGroup,
      productTypeId:
        !prev.productTypeId && matched?.productTypeId
          ? matched.productTypeId
          : prev.productTypeId,
      productType:
        !prev.productType && matched?.productType
          ? matched.productType
          : prev.productType,
    }));
  };

  const handleSelectConfiguredLot = (selectedLotNumber: string) => {
    const lot = activeLotsForMatchedOrder.find(
      (l) => l.lotNumber.toUpperCase() === selectedLotNumber.trim().toUpperCase()
    );
    if (!lot) {
      setForm((p) => ({ ...p, lotNumber: selectedLotNumber }));
      return;
    }
    const gpqCandidate = lot.gpqUserId || matchedOrderForForm?.assignedGpqId;
    const isGpqActive = gpqCandidate
      ? activeUsers.some((u) => u.id === gpqCandidate)
      : false;

    setForm((prev) => ({
      ...prev,
      lotNumber: lot.lotNumber,
      shipDatePO: lot.shipDatePO || matchedOrderForForm?.shipDatePO || prev.shipDatePO,
      shipDateRevised:
        lot.shipDateRevised ||
        matchedOrderForForm?.shipDateRevised ||
        prev.shipDateRevised,
      totalOrderQty: lot.lotQty > 0 ? String(lot.lotQty) : prev.totalOrderQty,
      assignedGpqId: isGpqActive && gpqCandidate ? gpqCandidate : prev.assignedGpqId,
    }));
  };

  const handleOrderNumberChange = (nextOrderNo: string) => {
    const matchedOrder = existingOrders.find(
      (o) => o.orderNumber.trim().toLowerCase() === nextOrderNo.trim().toLowerCase()
    );
    setForm((prev) => {
      if (!matchedOrder) {
        return { ...prev, orderNumber: nextOrderNo };
      }
      const totalQtyFromOrder = matchedOrder.colorLines.reduce(
        (sum, l) => sum + Math.max(0, Math.round(Number(l.quantity) || 0)),
        0
      );
      const orderGpqActive =
        matchedOrder.assignedGpqId &&
        activeUsers.some((u) => u.id === matchedOrder.assignedGpqId)
          ? matchedOrder.assignedGpqId
          : '';
      return {
        ...prev,
        orderNumber: nextOrderNo,
        merchandiserName: prev.merchandiserName || matchedOrder.merchandiserName,
        assignedGpqId: orderGpqActive || prev.assignedGpqId,
        buyerId: matchedOrder.buyerId || prev.buyerId,
        customer: prev.customer || matchedOrder.customer,
        styleId: prev.styleId || matchedOrder.id,
        styleCode: prev.styleCode || matchedOrder.styleCode,
        styleDescription: prev.styleDescription || matchedOrder.styleDescription,
        season: prev.season || matchedOrder.season,
        productGroup: prev.productGroup || matchedOrder.productGroup,
        productTypeId: prev.productTypeId || matchedOrder.productTypeId || '',
        productType: prev.productType || matchedOrder.productType || '',
        shipDatePO: prev.shipDatePO || matchedOrder.shipDatePO,
        shipDateRevised: prev.shipDateRevised || matchedOrder.shipDateRevised,
        comboMainColorCode:
          prev.comboMainColorCode || matchedOrder.comboMainColorCode,
        totalOrderQty:
          prev.totalOrderQty || (totalQtyFromOrder > 0 ? String(totalQtyFromOrder) : ''),
      };
    });
  };

  const handleOpenCategoryManager = (type: OrderCategoryType) => {
    setManagingCategoryType((prev) => (prev === type ? null : type));
    setNewCategoryName('');
    setCategoryFeedback(null);
    setRenamingCategoryId(null);
    setRenameDraft('');
    setConfirmDeleteId(null);
  };

  const handleAddCategorySubmit = () => {
    if (!managingCategoryType) return;
    const res = onCreateCategory(managingCategoryType, newCategoryName);
    if (!res.ok || !res.item) {
      setCategoryFeedback({
        tone: 'error',
        text: res.error || 'Could not add category.',
      });
      return;
    }
    const createdItem = res.item;
    setForm((prev) => ({
      ...prev,
      season: managingCategoryType === 'season' ? createdItem.name : prev.season,
      productGroup:
        managingCategoryType === 'productGroup'
          ? createdItem.name
          : prev.productGroup,
      productTypeId:
        managingCategoryType === 'productType'
          ? createdItem.id
          : prev.productTypeId,
      productType:
        managingCategoryType === 'productType'
          ? createdItem.name
          : prev.productType,
    }));
    setNewCategoryName('');
    setCategoryFeedback({
      tone: 'success',
      text: `Added "${createdItem.name}" and selected it.`,
    });
  };

  const handleConfirmRenameCategory = (cat: OrderCategoryOption) => {
    if (!managingCategoryType) return;
    const res = onRenameCategory(managingCategoryType, cat.id, renameDraft);
    if (!res.ok) {
      setCategoryFeedback({
        tone: 'error',
        text: res.error || 'Could not rename category.',
      });
      return;
    }
    const nextName = renameDraft.trim();
    setForm((prev) => ({
      ...prev,
      season:
        managingCategoryType === 'season' &&
        prev.season.toLowerCase() === cat.name.toLowerCase()
          ? nextName
          : prev.season,
      productGroup:
        managingCategoryType === 'productGroup' &&
        prev.productGroup.toLowerCase() === cat.name.toLowerCase()
          ? nextName
          : prev.productGroup,
      productType:
        managingCategoryType === 'productType' && prev.productTypeId === cat.id
          ? nextName
          : prev.productType,
    }));
    setRenamingCategoryId(null);
    setRenameDraft('');
    setCategoryFeedback({
      tone: 'success',
      text: `Renamed "${cat.name}" to "${nextName}".`,
    });
  };

  const handleConfirmDeleteCategory = (cat: OrderCategoryOption) => {
    if (!managingCategoryType) return;
    onDeleteCategory(managingCategoryType, cat.id);
    setForm((prev) => ({
      ...prev,
      season:
        managingCategoryType === 'season' &&
        prev.season.toLowerCase() === cat.name.toLowerCase()
          ? ''
          : prev.season,
      productGroup:
        managingCategoryType === 'productGroup' &&
        prev.productGroup.toLowerCase() === cat.name.toLowerCase()
          ? ''
          : prev.productGroup,
      productTypeId:
        managingCategoryType === 'productType' && prev.productTypeId === cat.id
          ? ''
          : prev.productTypeId,
      productType:
        managingCategoryType === 'productType' && prev.productTypeId === cat.id
          ? ''
          : prev.productType,
    }));
    setConfirmDeleteId(null);
    setCategoryFeedback({
      tone: 'success',
      text: `Deleted category "${cat.name}".`,
    });
  };

  const handleQuickBuyerSubmit = () => {
    if (!onQuickCreateBuyer) return;
    setQuickBuyerError('');
    const res = onQuickCreateBuyer({
      buyerName: quickBuyerName,
      buyerCode: quickBuyerCode,
      country: quickBuyerCountry,
      assignedGpqId: form.assignedGpqId || activeUsers[0]?.id || '',
    });
    if (!res.ok || !res.buyer) {
      setQuickBuyerError(res.error || 'Could not create buyer.');
      return;
    }
    setForm((prev) => ({ ...prev, buyerId: res.buyer!.id }));
    setQuickBuyerOpen(false);
    setQuickBuyerName('');
    setQuickBuyerCode('');
    setQuickBuyerCountry('');
  };

  const handleReset = () => {
    setForm(
      buildInitialState(
        editingRecord,
        buyers,
        users,
        productTypeCategories,
        activeUserId
      )
    );
    setErrorMsg('');
    setSavedToast('');
  };

  const validateAndSubmit = (addAnother: boolean) => {
    if (isSubmitting) return;
    setErrorMsg('');
    setSavedToast('');

    if (!form.merchandiserName.trim()) {
      setErrorMsg('1. Merchandiser Name is required.');
      return;
    }
    if (!form.assignedGpqId) {
      setErrorMsg('2. Assign GPQ Name is required.');
      return;
    }
    if (!form.buyerId) {
      setErrorMsg('3. Buyer is required.');
      return;
    }
    if (!form.customer.trim()) {
      setErrorMsg('4. Customer is required.');
      return;
    }
    if (!form.orderNumber.trim()) {
      setErrorMsg('5. Order Number is required.');
      return;
    }
    if (!form.lotNumber.trim()) {
      setErrorMsg('6. Lot Number is required.');
      return;
    }
    if (!form.styleCode.trim()) {
      setErrorMsg('7. Style Code is required.');
      return;
    }
    if (!form.styleDescription.trim()) {
      setErrorMsg('8. Style Description is required.');
      return;
    }
    if (!form.shipDatePO || !form.shipDateRevised) {
      setErrorMsg(
        'Both 12. Ship Date (PO) and 13. Ship Date (Revised) are required.'
      );
      return;
    }

    const parsedOrderQty = Math.round(Number(form.totalOrderQty));
    const parsedShippedQty = Math.round(Number(form.totalShippedQty || 0));

    if (!Number.isFinite(parsedOrderQty) || parsedOrderQty <= 0) {
      setErrorMsg('15. Total Order Qty (Pcs) must be greater than 0.');
      return;
    }
    if (!Number.isFinite(parsedShippedQty) || parsedShippedQty < 0) {
      setErrorMsg('16. Total Shipped Qty (Pcs) cannot be negative.');
      return;
    }

    const canOverrideShipped = isAdmin && form.allowShippedOverride;
    if (parsedShippedQty > parsedOrderQty && !canOverrideShipped) {
      setErrorMsg(
        '16. Total Shipped Qty (Pcs) cannot exceed Total Order Qty (Pcs).'
      );
      return;
    }
    if (
      parsedShippedQty > parsedOrderQty &&
      canOverrideShipped &&
      !form.shippedOverrideReason.trim()
    ) {
      setErrorMsg(
        'Please enter an Admin override reason when Total Shipped Qty exceeds Total Order Qty.'
      );
      return;
    }

    if (!form.inspectionTypeId) {
      setErrorMsg('17. Please select an Inspection Type.');
      return;
    }
    if (!form.inspectionResult) {
      setErrorMsg(
        '18. Inspection Result must be explicitly selected (Pass, Fail, or Pending).'
      );
      return;
    }
    if (!form.inspectionDate) {
      setErrorMsg('Inspection Date is required.');
      return;
    }

    setIsSubmitting(true);

    const selectedBuyer = buyers.find((b) => b.id === form.buyerId);
    const selectedGpq = users.find((u) => u.id === form.assignedGpqId);
    const selectedType = inspectionTypes.find(
      (t) => t.id === form.inspectionTypeId
    );
    const selectedProductType = productTypeCategories.find(
      (c) => c.id === form.productTypeId
    );
    const matchedOrder = existingOrders.find(
      (o) =>
        o.orderNumber.trim().toLowerCase() ===
        form.orderNumber.trim().toLowerCase()
    );

    const now = new Date().toISOString();
    const record: StandaloneInspectionRecord = {
      id:
        editingRecord?.id ||
        `sinsp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      merchandiserName: form.merchandiserName.trim(),
      assignedGpqId: form.assignedGpqId,
      assignedGpqName:
        selectedGpq?.fullName || editingRecord?.assignedGpqName || 'Unknown GPQ',
      buyerId: form.buyerId,
      buyerName:
        selectedBuyer?.buyerName || editingRecord?.buyerName || 'Unknown Buyer',
      customer: form.customer.trim(),
      orderId: matchedOrder?.id || editingRecord?.orderId,
      orderNumber: form.orderNumber.trim(),
      lotNumber: form.lotNumber.trim(),
      styleId:
        form.styleId || matchedStyleInfo?.styleId || editingRecord?.styleId,
      styleCode: form.styleCode.trim(),
      styleDescription: form.styleDescription.trim(),
      season: form.season.trim(),
      productGroup: form.productGroup.trim(),
      productTypeId: form.productTypeId || undefined,
      productType:
        selectedProductType?.name || form.productType.trim() || undefined,
      shipDatePO: form.shipDatePO,
      shipDateRevised: form.shipDateRevised,
      comboMainColorCode: form.comboMainColorCode.trim() || 'STD-01',
      totalOrderQty: parsedOrderQty,
      totalShippedQty: parsedShippedQty,
      shippedOverrideReason:
        parsedShippedQty > parsedOrderQty && canOverrideShipped
          ? form.shippedOverrideReason.trim()
          : undefined,
      inspectionTypeId: form.inspectionTypeId,
      inspectionTypeName:
        selectedType?.name || editingRecord?.inspectionTypeName || 'Inspection',
      inspectionResult: form.inspectionResult,
      inspectionDate: form.inspectionDate,
      failReason: form.failReason.trim() || undefined,
      isDemo: editingRecord ? editingRecord.isDemo : false,
      createdByUserId: editingRecord?.createdByUserId || activeUserId,
      createdAt: editingRecord?.createdAt || now,
      updatedAt: now,
    };

    onSaveInspection(record, addAnother);

    if (addAnother) {
      setForm(
        buildInitialState(null, buyers, users, productTypeCategories, activeUserId)
      );
      setSavedToast(
        `Saved ${record.inspectionTypeName} (${record.inspectionResult}) for ${record.orderNumber} / ${record.lotNumber}. Ready for next entry.`
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspection-form-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#111824] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div>
            <h2
              id="inspection-form-title"
              className="text-base font-bold text-slate-100"
            >
              {editingRecord
                ? `Edit Inspection Record · ${editingRecord.orderNumber} (${editingRecord.lotNumber})`
                : 'Inspection Entry Form'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Standalone order &amp; quality inspection entry for inspection-only buyers — operates independently from regular follow-up worksheets
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close inspection entry form"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {errorMsg && (
            <div className="flex items-center gap-2.5 rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {savedToast && (
            <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200">
              <Check className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{savedToast}</span>
            </div>
          )}

          {/* Datalists for intelligent lookup / reuse without locking custom values */}
          <datalist id="insp-merchandiser-list">
            {suggestions.merchandisers.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <datalist id="insp-customer-list">
            {suggestions.customers.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <datalist id="insp-order-list">
            {suggestions.orders.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
          <datalist id="insp-style-list">
            {suggestions.styles.map((s) => (
              <option key={s.styleCode} value={s.styleCode}>
                {s.styleDescription}
              </option>
            ))}
          </datalist>

          {/* A. Basic Information (1 - 11) */}
          <section>
            <div className="mb-3 border-b border-[#1E2736] pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                A. Basic Information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* 1. Merchandiser Name */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  1. Merchandiser Name *
                </label>
                <input
                  type="text"
                  list="insp-merchandiser-list"
                  value={form.merchandiserName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, merchandiserName: e.target.value }))
                  }
                  placeholder="Select or enter merchandiser"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* 2. Assign GPQ Name */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  2. Assign GPQ Name *
                </label>
                <select
                  value={form.assignedGpqId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, assignedGpqId: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">Select GPQ Member</option>
                  {activeUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.employeeId})
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Buyer */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-300">
                    3. Buyer *
                  </label>
                  {isAdmin && onQuickCreateBuyer && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickBuyerOpen((prev) => !prev);
                        setQuickBuyerError('');
                      }}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-sky-400 hover:bg-sky-500/10 hover:text-sky-300"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Buyer</span>
                    </button>
                  )}
                </div>
                <select
                  value={form.buyerId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, buyerId: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">Select Buyer</option>
                  {buyers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.buyerName} ({b.buyerCode})
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Customer */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  4. Customer *
                </label>
                <input
                  type="text"
                  list="insp-customer-list"
                  value={form.customer}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, customer: e.target.value }))
                  }
                  placeholder="Select or enter customer"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* 5. Order Number */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  5. Order Number *
                </label>
                <input
                  type="text"
                  list="insp-order-list"
                  value={form.orderNumber}
                  onChange={(e) => handleOrderNumberChange(e.target.value)}
                  placeholder="e.g. INS-26011 (multiple lots allowed)"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* 6. Lot Number */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-300">
                    6. Lot Number *
                  </label>
                  {activeLotsForMatchedOrder.length > 0 && (
                    <span className="font-mono text-[10px] text-sky-400">
                      {activeLotsForMatchedOrder.length} lot(s) on order
                    </span>
                  )}
                </div>
                {activeLotsForMatchedOrder.length > 0 ? (
                  <div className="space-y-1.5">
                    <select
                      value={
                        activeLotsForMatchedOrder.some(
                          (l) =>
                            l.lotNumber.toUpperCase() ===
                            form.lotNumber.trim().toUpperCase()
                        )
                          ? form.lotNumber.trim().toUpperCase()
                          : '__CUSTOM__'
                      }
                      onChange={(e) => {
                        if (e.target.value === '__CUSTOM__') {
                          setForm((p) => ({ ...p, lotNumber: '' }));
                        } else {
                          handleSelectConfiguredLot(e.target.value);
                        }
                      }}
                      className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    >
                      <option value="">Select Order Lot...</option>
                      {activeLotsForMatchedOrder.map((l) => (
                        <option key={l.id} value={l.lotNumber.toUpperCase()}>
                          {l.lotNumber} · {l.lotQty.toLocaleString()} pcs · Rev:{' '}
                          {l.shipDateRevised || '—'}
                        </option>
                      ))}
                      <option value="__CUSTOM__">Custom Lot Number...</option>
                    </select>
                    {(!form.lotNumber ||
                      !activeLotsForMatchedOrder.some(
                        (l) =>
                          l.lotNumber.toUpperCase() ===
                          form.lotNumber.trim().toUpperCase()
                      )) && (
                      <input
                        type="text"
                        value={form.lotNumber}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, lotNumber: e.target.value }))
                        }
                        placeholder="Enter custom lot (e.g. LOT-01)"
                        className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                      />
                    )}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={form.lotNumber}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, lotNumber: e.target.value }))
                    }
                    placeholder="e.g. LOT-01"
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  />
                )}
              </div>

              {/* 7. Style Code */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-300">
                    7. Style Code *
                  </label>
                  {matchedStyleInfo && (
                    <span className="font-mono text-[10px] text-emerald-400">
                      Matched style record
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  list="insp-style-list"
                  value={form.styleCode}
                  onChange={(e) => handleStyleCodeChange(e.target.value)}
                  placeholder="e.g. NL-PK-408"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* 8. Style Description */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  8. Style Description *
                </label>
                <input
                  type="text"
                  value={form.styleDescription}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, styleDescription: e.target.value }))
                  }
                  placeholder="e.g. Mens Pique Polo Short Sleeve"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* 9. Season */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-300">
                    9. Season
                  </label>
                  <button
                    type="button"
                    onClick={() => handleOpenCategoryManager('season')}
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                      managingCategoryType === 'season'
                        ? 'bg-sky-500/20 text-sky-300'
                        : 'text-sky-400 hover:bg-sky-500/10 hover:text-sky-300'
                    }`}
                  >
                    {isAdmin ? (
                      <>
                        <Plus className="h-3 w-3" />
                        <span>Add / Manage</span>
                      </>
                    ) : (
                      <>
                        <Settings2 className="h-3 w-3" />
                        <span>View List</span>
                      </>
                    )}
                  </button>
                </div>
                <select
                  value={form.season}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, season: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">
                    {seasonCategories.length === 0
                      ? 'No Season categories created yet'
                      : 'Select Season'}
                  </option>
                  {!hasMatchingSeasonOption && form.season && (
                    <option value={form.season}>
                      {form.season} (Existing Record)
                    </option>
                  )}
                  {seasonCategories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 10. Product Group */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-300">
                    10. Product Group
                  </label>
                  <button
                    type="button"
                    onClick={() => handleOpenCategoryManager('productGroup')}
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                      managingCategoryType === 'productGroup'
                        ? 'bg-sky-500/20 text-sky-300'
                        : 'text-sky-400 hover:bg-sky-500/10 hover:text-sky-300'
                    }`}
                  >
                    {isAdmin ? (
                      <>
                        <Plus className="h-3 w-3" />
                        <span>Add / Manage</span>
                      </>
                    ) : (
                      <>
                        <Settings2 className="h-3 w-3" />
                        <span>View List</span>
                      </>
                    )}
                  </button>
                </div>
                <select
                  value={form.productGroup}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, productGroup: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">
                    {productGroupCategories.length === 0
                      ? 'No Product Group categories created yet'
                      : 'Select Product Group'}
                  </option>
                  {!hasMatchingProductGroupOption && form.productGroup && (
                    <option value={form.productGroup}>
                      {form.productGroup} (Existing Record)
                    </option>
                  )}
                  {productGroupCategories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 11. Product Type */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-300">
                    11. Product Type
                  </label>
                  <button
                    type="button"
                    onClick={() => handleOpenCategoryManager('productType')}
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                      managingCategoryType === 'productType'
                        ? 'bg-sky-500/20 text-sky-300'
                        : 'text-sky-400 hover:bg-sky-500/10 hover:text-sky-300'
                    }`}
                  >
                    {isAdmin ? (
                      <>
                        <Plus className="h-3 w-3" />
                        <span>Add / Manage</span>
                      </>
                    ) : (
                      <>
                        <Settings2 className="h-3 w-3" />
                        <span>View List</span>
                      </>
                    )}
                  </button>
                </div>
                <select
                  value={form.productTypeId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const found = productTypeCategories.find(
                      (c) => c.id === nextId
                    );
                    setForm((p) => ({
                      ...p,
                      productTypeId: nextId,
                      productType: found?.name || '',
                    }));
                  }}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">
                    {productTypeCategories.length === 0
                      ? 'No Product Type categories created yet'
                      : 'Select Product Type'}
                  </option>
                  {!hasMatchingProductTypeOption && form.productTypeId && (
                    <option value={form.productTypeId}>
                      {form.productType || form.productTypeId} (Existing Record)
                    </option>
                  )}
                  {productTypeCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Admin Inline Quick Add Buyer Drawer */}
            {quickBuyerOpen && isAdmin && onQuickCreateBuyer && (
              <div className="mt-4 rounded-xl border border-[#2A3950] bg-[#0D131E] p-4">
                <div className="flex items-center justify-between border-b border-[#1E2736] pb-2">
                  <h4 className="text-xs font-semibold text-sky-300">
                    Quick Add Buyer to Database
                  </h4>
                  <button
                    type="button"
                    onClick={() => setQuickBuyerOpen(false)}
                    className="text-xs text-slate-400 hover:text-slate-200"
                  >
                    Close
                  </button>
                </div>
                {quickBuyerError && (
                  <div className="mt-2 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-[11px] text-red-200">
                    {quickBuyerError}
                  </div>
                )}
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <input
                    type="text"
                    value={quickBuyerName}
                    onChange={(e) => setQuickBuyerName(e.target.value)}
                    placeholder="Buyer Name *"
                    className="rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={quickBuyerCode}
                    onChange={(e) => setQuickBuyerCode(e.target.value)}
                    placeholder="Buyer Code (e.g. ZRA-ES) *"
                    className="rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={quickBuyerCountry}
                    onChange={(e) => setQuickBuyerCountry(e.target.value)}
                    placeholder="Country (e.g. Spain)"
                    className="rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleQuickBuyerSubmit}
                    className="rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                  >
                    Create &amp; Select Buyer
                  </button>
                </div>
              </div>
            )}

            {/* Inline Category Management Drawer */}
            {managingCategoryType && (
              <div className="mt-4 rounded-xl border border-[#2A3950] bg-[#0D131E] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2736] pb-2.5">
                  <div>
                    <h4 className="text-xs font-semibold text-sky-300">
                      Manage {managingCategoryLabel} Categories (
                      {activeCategoryList.length})
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      {isAdmin
                        ? 'Create, rename, or remove categories stored permanently in the database.'
                        : 'Administrator access is required to create, rename, or delete categories.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setManagingCategoryType(null)}
                    className="rounded-md border border-[#283549] bg-[#131A26] px-2.5 py-1 text-[11px] text-slate-300 hover:text-slate-100"
                  >
                    Done
                  </button>
                </div>

                {categoryFeedback && (
                  <div
                    className={`mt-3 rounded-lg border px-3 py-2 text-[11px] ${
                      categoryFeedback.tone === 'error'
                        ? 'border-red-500/40 bg-red-950/30 text-red-200'
                        : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                    }`}
                  >
                    {categoryFeedback.text}
                  </div>
                )}

                {isAdmin && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCategorySubmit();
                        }
                      }}
                      placeholder={`Enter new ${managingCategoryLabel} name`}
                      className="min-w-[240px] flex-1 rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCategorySubmit}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add {managingCategoryLabel}</span>
                    </button>
                  </div>
                )}

                <div className="mt-3 space-y-1.5">
                  {activeCategoryList.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[#232E40] bg-[#0B0F17] px-3 py-4 text-center text-xs text-slate-500">
                      No {managingCategoryLabel} categories saved yet.
                    </div>
                  ) : (
                    activeCategoryList.map((cat) => {
                      const isRenaming = renamingCategoryId === cat.id;
                      const isConfirmingDelete = confirmDeleteId === cat.id;

                      return (
                        <div
                          key={cat.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E2736] bg-[#111824] px-3 py-2"
                        >
                          {isRenaming ? (
                            <div className="flex flex-1 flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleConfirmRenameCategory(cat);
                                  } else if (e.key === 'Escape') {
                                    setRenamingCategoryId(null);
                                  }
                                }}
                                autoFocus
                                className="min-w-[180px] flex-1 rounded border border-sky-500 bg-[#0B0F17] px-2.5 py-1 text-xs text-slate-100 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleConfirmRenameCategory(cat)}
                                className="rounded bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-sky-400"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingCategoryId(null)}
                                className="rounded border border-[#283549] px-2.5 py-1 text-[11px] text-slate-300 hover:bg-[#192334]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setForm((prev) => ({
                                    ...prev,
                                    season:
                                      managingCategoryType === 'season'
                                        ? cat.name
                                        : prev.season,
                                    productGroup:
                                      managingCategoryType === 'productGroup'
                                        ? cat.name
                                        : prev.productGroup,
                                    productTypeId:
                                      managingCategoryType === 'productType'
                                        ? cat.id
                                        : prev.productTypeId,
                                    productType:
                                      managingCategoryType === 'productType'
                                        ? cat.name
                                        : prev.productType,
                                  }));
                                }}
                                className="text-left text-xs font-medium text-slate-100 hover:text-sky-300"
                              >
                                {cat.name}
                              </button>

                              {isAdmin && (
                                <div className="flex items-center gap-1.5">
                                  {isConfirmingDelete ? (
                                    <>
                                      <span className="text-[11px] text-red-300">
                                        Delete?
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleConfirmDeleteCategory(cat)
                                        }
                                        className="rounded bg-red-500 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-400"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="rounded border border-[#283549] px-2 py-1 text-[11px] text-slate-300 hover:bg-[#192334]"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRenamingCategoryId(cat.id);
                                          setRenameDraft(cat.name);
                                          setConfirmDeleteId(null);
                                          setCategoryFeedback(null);
                                        }}
                                        className="inline-flex items-center gap-1 rounded border border-[#283549] bg-[#0B0F17] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-500/50 hover:text-sky-300"
                                      >
                                        <Edit2 className="h-3 w-3" />
                                        <span>Rename</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setConfirmDeleteId(cat.id);
                                          setRenamingCategoryId(null);
                                          setCategoryFeedback(null);
                                        }}
                                        className="inline-flex items-center gap-1 rounded border border-[#283549] bg-[#0B0F17] px-2 py-1 text-[11px] text-slate-400 hover:border-red-500/50 hover:text-red-400"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                        <span>Delete</span>
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </section>

          {/* B. Shipment Information (12 - 14) */}
          <section>
            <div className="mb-3 border-b border-[#1E2736] pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                B. Shipment Information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {/* 12. Ship Date (PO) */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  12. Ship Date (PO) *
                </label>
                <input
                  type="date"
                  value={form.shipDatePO}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, shipDatePO: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* 13. Ship Date (Revised) */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  13. Ship Date (Revised) *
                </label>
                <input
                  type="date"
                  value={form.shipDateRevised}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, shipDateRevised: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* 14. Combo / Main Color Code */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  14. Combo / Main Color Code
                </label>
                <input
                  type="text"
                  value={form.comboMainColorCode}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, comboMainColorCode: e.target.value }))
                  }
                  placeholder="e.g. NVY-01 / Combo A"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* C. Order Quantity Information (15 - 16) */}
          <section>
            <div className="mb-3 border-b border-[#1E2736] pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                C. Order Quantity Information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* 15. Total Order Qty (Pcs) */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  15. Total Order Qty (Pcs) *
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={form.totalOrderQty}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, totalOrderQty: e.target.value }))
                  }
                  placeholder="Enter total pieces (> 0)"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* 16. Total Shipped Qty (Pcs) */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  16. Total Shipped Qty (Pcs)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={form.totalShippedQty}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, totalShippedQty: e.target.value }))
                  }
                  placeholder="0"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            {isAdmin &&
              Number(form.totalShippedQty || 0) >
                Number(form.totalOrderQty || 0) && (
                <div className="mt-3 rounded-lg border border-amber-500/35 bg-amber-950/20 p-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-amber-300">
                    <input
                      type="checkbox"
                      checked={form.allowShippedOverride}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          allowShippedOverride: e.target.checked,
                        }))
                      }
                      className="h-3.5 w-3.5 rounded border-amber-500 bg-[#0B0F17]"
                    />
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Admin Authorized Override: Allow shipped qty above order qty
                    </span>
                  </label>
                  {form.allowShippedOverride && (
                    <input
                      type="text"
                      value={form.shippedOverrideReason}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          shippedOverrideReason: e.target.value,
                        }))
                      }
                      placeholder="Enter authorized over-shipment tolerance reason *"
                      className="mt-2 w-full rounded-lg border border-amber-500/40 bg-[#0B0F17] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  )}
                </div>
              )}
          </section>

          {/* D. Inspection Information (17 - 18) */}
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2736] pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                D. Inspection Information
              </h3>
              {isAdmin && onOpenTypeManager && (
                <button
                  type="button"
                  onClick={onOpenTypeManager}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#283549] bg-[#141C2B] px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:border-sky-500/40 hover:bg-[#192436]"
                >
                  <Settings2 className="h-3 w-3" />
                  <span>Manage Inspection Types</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {/* 17. Inspection Type */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  17. Inspection Type *
                </label>
                <select
                  value={form.inspectionTypeId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, inspectionTypeId: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">Select Inspection Type</option>
                  {sortedActiveTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {!t.active ? ' (Inactive)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* 18. Inspection Result (NO Preselection) */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  18. Inspection Result *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: 'PASS', label: 'Pass' },
                      { value: 'FAIL', label: 'Fail' },
                      { value: 'PENDING', label: 'Pending' },
                    ] as { value: InspectionResult; label: string }[]
                  ).map((opt) => {
                    const selected = form.inspectionResult === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({ ...p, inspectionResult: opt.value }))
                        }
                        className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                          selected
                            ? opt.value === 'PASS'
                              ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                              : opt.value === 'FAIL'
                              ? 'border-red-500 bg-red-500/20 text-red-300'
                              : 'border-amber-500 bg-amber-500/20 text-amber-300'
                            : 'border-[#283549] bg-[#0B0F17] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Inspection Date */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Inspection Date *
                </label>
                <input
                  type="date"
                  value={form.inspectionDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, inspectionDate: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Inspection Notes / Defect Summary{' '}
                {form.inspectionResult === 'FAIL' ? '(Recommended for Fail)' : '(Optional)'}
              </label>
              <textarea
                rows={2}
                value={form.failReason}
                onChange={(e) =>
                  setForm((p) => ({ ...p, failReason: e.target.value }))
                }
                placeholder="AQL sample findings, measurement notes, defect summary, or corrective remarks..."
                className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </section>
        </div>

        {/* Footer Actions: SAVE INSPECTION, SAVE & ADD ANOTHER, RESET, CANCEL */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2736] bg-[#141C2A] px-6 py-4">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A374C] bg-[#0D131E] px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-[#182235]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>RESET</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#2A374C] bg-[#0D131E] px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-[#182235]"
            >
              CANCEL
            </button>

            {!editingRecord && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => validateAndSubmit(true)}
                className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-4 py-2 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/25 disabled:opacity-50"
              >
                SAVE &amp; ADD ANOTHER
              </button>
            )}

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => validateAndSubmit(false)}
              className="rounded-lg bg-sky-500 px-5 py-2 text-xs font-bold tracking-wide text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-50"
            >
              {editingRecord ? 'UPDATE INSPECTION' : 'SAVE INSPECTION'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
