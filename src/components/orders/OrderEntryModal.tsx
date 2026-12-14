import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Edit2,
  History,
  ImagePlus,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { DEMO_IMAGES } from '../../data/demoSeed';
import {
  Buyer,
  GarmentOrder,
  GpqUser,
  OrderCategoryOption,
  OrderColorLine,
  OrderLot,
  OrderLotRevision,
  PortalDatabase,
  ProductionHistoryRecord,
  StandaloneInspectionRecord,
} from '../../types/erp';
import { uploadAssetFile } from '../../services/storageAdapter';
import { formatDateShort, formatNumber } from '../../utils/calculations';
import {
  checkLotProtectedForDeletion,
  OrderFormLotDraft,
} from '../../utils/productionHistoryEngine';
import { SafeImage } from '../common/SafeImage';

export type OrderCategoryType = 'season' | 'productGroup' | 'productType';

export interface SaveOrderWithLotsRequest {
  order: GarmentOrder;
  lotDrafts: OrderFormLotDraft[];
  configureLots: boolean;
  confirmQtyMismatch?: boolean;
  qtyMismatchNote?: string;
}

interface OrderEntryModalProps {
  open: boolean;
  editingOrder: GarmentOrder | null;
  buyers: Buyer[];
  users: GpqUser[];
  activeUser: GpqUser;
  existingOrders: GarmentOrder[];
  orderLots: OrderLot[];
  productionHistoryRecords: ProductionHistoryRecord[];
  standaloneInspections: StandaloneInspectionRecord[];
  seasonCategories: OrderCategoryOption[];
  productGroupCategories: OrderCategoryOption[];
  productTypeCategories: OrderCategoryOption[];
  isAdmin: boolean;
  activeUserId: string;
  onClose: () => void;
  onSaveOrderWithLots: (
    payload: SaveOrderWithLotsRequest,
    addAnother: boolean
  ) => { ok: boolean; requiresQtyConfirmation?: boolean; error?: string };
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
}

interface InternalLotDraft extends OrderFormLotDraft {
  clientKey: string;
  history?: OrderLotRevision[];
  finalInspectionCompleted?: boolean;
  finalInspectionDate?: string;
  physicalShippedQty?: number;
}

function makeEmptyColorLine(): OrderColorLine {
  return {
    id: `cl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    colorName: '',
    pcsPerPack: 0,
    quantity: 0,
    shippedQty: 0,
    readyForPP: false,
    readyForFinal: false,
  };
}

function makeEmptyLotDraft(
  index: number,
  defaultQty = 0,
  defaultShipPO = '',
  defaultShipRev = ''
): InternalLotDraft {
  return {
    clientKey: `lotdraft-${Date.now()}-${index}-${Math.random()
      .toString(36)
      .slice(2, 6)}`,
    lotNumber: `LOT-${String(index).padStart(2, '0')}`,
    lotQty: Math.max(0, Math.round(defaultQty)),
    shipDatePO: defaultShipPO,
    shipDateRevised: defaultShipRev,
    notes: '',
  };
}

interface OrderFormState {
  merchandiserName: string;
  assignedGpqId: string;
  buyerId: string;
  customer: string;
  orderNumber: string;
  styleCode: string;
  styleDescription: string;
  season: string;
  productGroup: string;
  productTypeId: string;
  productType: string;
  shipDatePO: string;
  shipDateRevised: string;
  comboMainColorCode: string;
  productImageUrl: string;
  followUpRemarks: string;
  colorLines: OrderColorLine[];
  configureLots: boolean;
  lotDrafts: InternalLotDraft[];
  confirmQtyMismatch: boolean;
  qtyMismatchNote: string;
}

function buildInitialState(
  editingOrder: GarmentOrder | null,
  buyers: Buyer[],
  users: GpqUser[],
  orderLots: OrderLot[],
  productTypeCategories: OrderCategoryOption[]
): OrderFormState {
  if (editingOrder) {
    const matchedProductType =
      (editingOrder.productTypeId &&
        productTypeCategories.find((c) => c.id === editingOrder.productTypeId)) ||
      (editingOrder.productType
        ? productTypeCategories.find(
            (c) =>
              c.name.toLowerCase() ===
              (editingOrder.productType || '').trim().toLowerCase()
          )
        : undefined);

    const existingLots = orderLots.filter(
      (l) => l.orderId === editingOrder.id && l.lotStatus !== 'ARCHIVED'
    );
    const hasConfiguredLots = existingLots.length > 0;

    // Resolve existing order GPQ safely: preserve existing order assignment even if inactive;
    // only fallback to buyer GPQ if it exists and is Active.
    const buyer = buyers.find((b) => b.id === editingOrder.buyerId);
    const buyerGpq = buyer?.assignedGpqId
      ? users.find((u) => u.id === buyer.assignedGpqId)
      : undefined;
    const fallbackGpqId =
      editingOrder.assignedGpqId ||
      (buyerGpq && buyerGpq.status === 'Active' ? buyerGpq.id : '');

    return {
      merchandiserName: editingOrder.merchandiserName,
      assignedGpqId: fallbackGpqId,
      buyerId: editingOrder.buyerId,
      customer: editingOrder.customer,
      orderNumber: editingOrder.orderNumber,
      styleCode: editingOrder.styleCode,
      styleDescription: editingOrder.styleDescription,
      season: editingOrder.season || '',
      productGroup: editingOrder.productGroup || '',
      productTypeId:
        matchedProductType?.id || editingOrder.productTypeId || '',
      productType:
        matchedProductType?.name || editingOrder.productType || '',
      shipDatePO: editingOrder.shipDatePO,
      shipDateRevised: editingOrder.shipDateRevised,
      comboMainColorCode: editingOrder.comboMainColorCode,
      productImageUrl: editingOrder.productImageUrl || '',
      followUpRemarks: editingOrder.followUpRemarks || '',
      colorLines: editingOrder.colorLines.map((l) => ({ ...l })),
      configureLots: hasConfiguredLots,
      lotDrafts: hasConfiguredLots
        ? existingLots.map((lot, idx) => ({
            clientKey: lot.id || `lot-${idx}`,
            id: lot.id,
            lotNumber: lot.lotNumber,
            lotQty: lot.lotQty,
            shipDatePO: lot.shipDatePO || editingOrder.shipDatePO || '',
            shipDateRevised:
              lot.shipDateRevised || editingOrder.shipDateRevised || '',
            notes: lot.notes || '',
            history: lot.history || [],
            finalInspectionCompleted: lot.finalInspectionCompleted,
            finalInspectionDate: lot.finalInspectionDate,
            physicalShippedQty: lot.physicalShippedQty,
          }))
        : [],
      confirmQtyMismatch: false,
      qtyMismatchNote: '',
    };
  }

  const firstBuyer = buyers[0];
  const buyerDefaultGpq = firstBuyer?.assignedGpqId
    ? users.find(
        (u) => u.id === firstBuyer.assignedGpqId && u.status === 'Active'
      )
    : undefined;

  return {
    merchandiserName: '',
    assignedGpqId: buyerDefaultGpq?.id || '',
    buyerId: firstBuyer?.id || '',
    customer: '',
    orderNumber: '',
    styleCode: '',
    styleDescription: '',
    season: '',
    productGroup: '',
    productTypeId: '',
    productType: '',
    shipDatePO: '',
    shipDateRevised: '',
    comboMainColorCode: '',
    productImageUrl: '',
    followUpRemarks: '',
    colorLines: [makeEmptyColorLine()],
    configureLots: true,
    lotDrafts: [makeEmptyLotDraft(1, 0, '', '')],
    confirmQtyMismatch: false,
    qtyMismatchNote: '',
  };
}

export const OrderEntryModal: React.FC<OrderEntryModalProps> = ({
  open,
  editingOrder,
  buyers,
  users,
  activeUser,
  existingOrders,
  orderLots,
  productionHistoryRecords,
  standaloneInspections,
  seasonCategories,
  productGroupCategories,
  productTypeCategories,
  isAdmin,
  activeUserId,
  onClose,
  onSaveOrderWithLots,
  onCreateCategory,
  onRenameCategory,
  onDeleteCategory,
}) => {
  const [form, setForm] = React.useState<OrderFormState>(() =>
    buildInitialState(editingOrder, buyers, users, orderLots, productTypeCategories)
  );
  const [errorMsg, setErrorMsg] = React.useState<string>('');
  const [savedToast, setSavedToast] = React.useState<string>('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [lotQtyManuallyEdited, setLotQtyManuallyEdited] = React.useState(false);
  const [gpqManuallyPicked, setGpqManuallyPicked] = React.useState(false);

  // Searchable Assigned GPQ selector UI
  const [gpqMenuOpen, setGpqMenuOpen] = React.useState(false);
  const [gpqSearchQuery, setGpqSearchQuery] = React.useState('');
  const gpqPickerRef = React.useRef<HTMLDivElement | null>(null);

  // Expanded revision history per lot
  const [expandedHistoryKeys, setExpandedHistoryKeys] = React.useState<
    Record<string, boolean>
  >({});

  // Category manager panel state ('season' | 'productGroup' | 'productType' | null)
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

  React.useEffect(() => {
    if (open) {
      setForm(
        buildInitialState(
          editingOrder,
          buyers,
          users,
          orderLots,
          productTypeCategories
        )
      );
      setErrorMsg('');
      setSavedToast('');
      setIsSubmitting(false);
      setLotQtyManuallyEdited(Boolean(editingOrder));
      setGpqManuallyPicked(Boolean(editingOrder));
      setGpqMenuOpen(false);
      setGpqSearchQuery('');
      setExpandedHistoryKeys({});
      setManagingCategoryType(null);
      setNewCategoryName('');
      setCategoryFeedback(null);
      setRenamingCategoryId(null);
      setRenameDraft('');
      setConfirmDeleteId(null);
    }
  }, [open, editingOrder, buyers, users, orderLots, productTypeCategories]);

  React.useEffect(() => {
    if (!gpqMenuOpen) return;
    const handleOutsideClick = (ev: MouseEvent) => {
      if (
        gpqPickerRef.current &&
        !gpqPickerRef.current.contains(ev.target as Node)
      ) {
        setGpqMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [gpqMenuOpen]);

  // Real-time automatic Total Order Quantity calculation (Strictly sum of Color-Wise Quantities)
  const totalOrderQuantity = React.useMemo(() => {
    return form.colorLines.reduce((sum, row) => {
      const q = Math.max(0, Math.round(Number(row.quantity) || 0));
      return sum + q;
    }, 0);
  }, [form.colorLines]);

  // Auto-sync single initial lot quantity on new orders until manually changed or split
  React.useEffect(() => {
    if (!open || editingOrder || !form.configureLots || lotQtyManuallyEdited) {
      return;
    }
    if (form.lotDrafts.length === 1) {
      setForm((prev) => {
        if (prev.lotDrafts.length !== 1) return prev;
        if (prev.lotDrafts[0].lotQty === totalOrderQuantity) return prev;
        return {
          ...prev,
          lotDrafts: [{ ...prev.lotDrafts[0], lotQty: totalOrderQuantity }],
        };
      });
    }
  }, [
    open,
    editingOrder,
    form.configureLots,
    form.lotDrafts.length,
    lotQtyManuallyEdited,
    totalOrderQuantity,
  ]);

  const totalAllocatedLotQty = React.useMemo(() => {
    if (!form.configureLots) return 0;
    return form.lotDrafts.reduce(
      (sum, lot) => sum + Math.max(0, Math.round(Number(lot.lotQty) || 0)),
      0
    );
  }, [form.configureLots, form.lotDrafts]);

  const lotQtyVariance = totalAllocatedLotQty - totalOrderQuantity;
  const hasQtyMismatch = form.configureLots && lotQtyVariance !== 0;

  const activeGpqUsers = React.useMemo(
    () =>
      users
        .filter((u) => u.status === 'Active')
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [users]
  );

  const inactiveGpqUsers = React.useMemo(
    () =>
      users
        .filter((u) => u.status !== 'Active')
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [users]
  );

  const filteredActiveGpq = React.useMemo(() => {
    const q = gpqSearchQuery.trim().toLowerCase();
    if (!q) return activeGpqUsers;
    return activeGpqUsers.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.employeeId.toLowerCase().includes(q) ||
        u.designation.toLowerCase().includes(q)
    );
  }, [activeGpqUsers, gpqSearchQuery]);

  const filteredInactiveGpq = React.useMemo(() => {
    const q = gpqSearchQuery.trim().toLowerCase();
    if (!q) return inactiveGpqUsers;
    return inactiveGpqUsers.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.employeeId.toLowerCase().includes(q)
    );
  }, [inactiveGpqUsers, gpqSearchQuery]);

  if (!open) return null;

  const selectedGpqUser = users.find((u) => u.id === form.assignedGpqId);
  const canChangeAssignedGpq =
    !editingOrder || !editingOrder.assignedGpqId || isAdmin;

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
      text: `Added "${createdItem.name}" and selected it for this order.`,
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

  const handleBuyerChange = (nextBuyerId: string) => {
    setForm((prev) => {
      let nextGpqId = prev.assignedGpqId;
      if (!editingOrder && !gpqManuallyPicked) {
        const b = buyers.find((x) => x.id === nextBuyerId);
        const buyerGpq = b?.assignedGpqId
          ? users.find(
              (u) => u.id === b.assignedGpqId && u.status === 'Active'
            )
          : undefined;
        nextGpqId = buyerGpq?.id || '';
      }
      return { ...prev, buyerId: nextBuyerId, assignedGpqId: nextGpqId };
    });
  };

  const handleReset = () => {
    setForm(
      buildInitialState(
        editingOrder,
        buyers,
        users,
        orderLots,
        productTypeCategories
      )
    );
    setErrorMsg('');
    setSavedToast('');
    setLotQtyManuallyEdited(Boolean(editingOrder));
    setGpqManuallyPicked(Boolean(editingOrder));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    const uploaded = await uploadAssetFile(file, 'artwork');
    if (uploaded.ok && uploaded.url) {
      setForm((prev) => ({
        ...prev,
        productImageUrl: uploaded.url!,
      }));
      setErrorMsg('');
    } else if (uploaded.error) {
      setErrorMsg(uploaded.error);
    }
  };

  const handleAddColorRow = () => {
    setForm((prev) => ({
      ...prev,
      colorLines: [...prev.colorLines, makeEmptyColorLine()],
    }));
  };

  const handleRemoveColorRow = (lineId: string) => {
    if (form.colorLines.length <= 1) {
      setErrorMsg('An order must contain at least one color & quantity row.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      colorLines: prev.colorLines.filter((l) => l.id !== lineId),
    }));
  };

  const handleUpdateColorRow = (
    lineId: string,
    patch: Partial<OrderColorLine>
  ) => {
    setForm((prev) => ({
      ...prev,
      colorLines: prev.colorLines.map((l) => {
        if (l.id !== lineId) return l;
        const next = { ...l, ...patch };
        const cleanQty = Math.max(0, Math.round(Number(next.quantity) || 0));
        const cleanShipped = Math.min(
          cleanQty,
          Math.max(0, Math.round(Number(next.shippedQty) || 0))
        );
        const cleanPcsPerPack = Math.max(
          0,
          Math.round(Number(next.pcsPerPack) || 0)
        );
        return {
          ...next,
          quantity: cleanQty,
          shippedQty: cleanShipped,
          pcsPerPack: cleanPcsPerPack,
        };
      }),
    }));
  };

  // Lot handlers
  const handleEnableLegacyLotConfiguration = () => {
    setLotQtyManuallyEdited(true);
    setForm((prev) => ({
      ...prev,
      configureLots: true,
      lotDrafts:
        prev.lotDrafts.length > 0
          ? prev.lotDrafts
          : [
              makeEmptyLotDraft(
                1,
                totalOrderQuantity,
                prev.shipDatePO || '',
                prev.shipDateRevised || ''
              ),
            ],
    }));
  };

  const handleAddLotDraft = () => {
    setLotQtyManuallyEdited(true);
    setForm((prev) => {
      const nextNum = prev.lotDrafts.length + 1;
      const existingAllocated = prev.lotDrafts.reduce(
        (s, d) => s + Math.max(0, Math.round(Number(d.lotQty) || 0)),
        0
      );
      const remaining = Math.max(0, totalOrderQuantity - existingAllocated);
      const prevLast = prev.lotDrafts[prev.lotDrafts.length - 1];
      return {
        ...prev,
        configureLots: true,
        lotDrafts: [
          ...prev.lotDrafts,
          makeEmptyLotDraft(
            nextNum,
            remaining,
            prevLast?.shipDatePO || '',
            prevLast?.shipDateRevised || ''
          ),
        ],
      };
    });
  };

  const handleUpdateLotDraft = (
    clientKey: string,
    patch: Partial<InternalLotDraft>
  ) => {
    if (patch.lotQty !== undefined) {
      setLotQtyManuallyEdited(true);
    }
    setForm((prev) => ({
      ...prev,
      lotDrafts: prev.lotDrafts.map((d) => {
        if (d.clientKey !== clientKey) return d;
        const next = { ...d, ...patch };
        if (patch.lotQty !== undefined) {
          next.lotQty = Math.max(0, Math.round(Number(patch.lotQty) || 0));
        }
        return next;
      }),
    }));
  };

  const getLotDeletionProtection = (draft: InternalLotDraft) => {
    if (!editingOrder || !draft.id) {
      return { protected: false, reasons: [] as string[] };
    }
    return checkLotProtectedForDeletion(
      {
        productionHistoryRecords,
        standaloneInspections,
      } as PortalDatabase,
      {
        id: draft.id,
        lotNumber: draft.lotNumber,
        finalInspectionCompleted: Boolean(draft.finalInspectionCompleted),
        finalInspectionResult: draft.finalInspectionCompleted
          ? 'PASS'
          : 'PENDING',
        physicalShippedQty: draft.physicalShippedQty || 0,
      },
      editingOrder
    );
  };

  const handleRemoveLotDraft = (draft: InternalLotDraft) => {
    if (form.lotDrafts.length <= 1) {
      setErrorMsg('At least one lot entry is required when lots are configured.');
      return;
    }
    const protection = getLotDeletionProtection(draft);
    if (protection.protected) {
      setErrorMsg(
        `Cannot remove ${draft.lotNumber}: protected by existing ${protection.reasons.join(', ')}. Use Lot Management archive controls instead.`
      );
      return;
    }
    setLotQtyManuallyEdited(true);
    setForm((prev) => ({
      ...prev,
      lotDrafts: prev.lotDrafts.filter((d) => d.clientKey !== draft.clientKey),
    }));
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
      setErrorMsg('2. Assigned GPQ is required.');
      return;
    }
    if (!form.buyerId) {
      setErrorMsg('3. Buyer is required.');
      return;
    }
    if (!form.customer.trim()) {
      setErrorMsg('4. Customer name is required.');
      return;
    }
    if (!form.orderNumber.trim()) {
      setErrorMsg('5. Order Number is required.');
      return;
    }
    if (!form.styleCode.trim()) {
      setErrorMsg('6. Style Code is required.');
      return;
    }
    if (!form.styleDescription.trim()) {
      setErrorMsg('7. Style Description is required.');
      return;
    }

    // Duplicate Order Number check
    const normalizedOrderNo = form.orderNumber.trim().toLowerCase();
    const duplicate = existingOrders.find(
      (o) =>
        o.orderNumber.trim().toLowerCase() === normalizedOrderNo &&
        o.id !== editingOrder?.id
    );
    if (duplicate) {
      setErrorMsg(
        `Order Number "${form.orderNumber.trim()}" already exists in the database.`
      );
      return;
    }

    if (form.colorLines.length === 0) {
      setErrorMsg('Please add at least one color row.');
      return;
    }

    for (let i = 0; i < form.colorLines.length; i++) {
      const row = form.colorLines[i];
      if (!row.colorName.trim()) {
        setErrorMsg(`Color Row #${i + 1}: Color name cannot be empty.`);
        return;
      }
      if (!Number.isFinite(row.pcsPerPack) || row.pcsPerPack < 1) {
        setErrorMsg(
          `Color Row #${i + 1}: Pcs / Pack is mandatory and must be at least 1 piece per pack.`
        );
        return;
      }
      if (!Number.isFinite(row.quantity) || row.quantity <= 0) {
        setErrorMsg(
          `Color Row #${i + 1}: Color-Wise Quantity must be greater than 0.`
        );
        return;
      }
    }

    let orderShipPO = form.shipDatePO;
    let orderShipRevised = form.shipDateRevised;

    if (form.configureLots) {
      if (form.lotDrafts.length === 0) {
        setErrorMsg('Please add at least one lot in Lot & Shipment Information.');
        return;
      }
      const seenLotNos = new Set<string>();
      for (let i = 0; i < form.lotDrafts.length; i++) {
        const lot = form.lotDrafts[i];
        const cleanNo = lot.lotNumber.trim().toUpperCase();
        if (!cleanNo) {
          setErrorMsg(`Lot #${i + 1}: Lot Number / Lot Name is required.`);
          return;
        }
        if (seenLotNos.has(cleanNo)) {
          setErrorMsg(
            `Duplicate Lot Number "${cleanNo}". Each lot within this order must have a unique Lot Number.`
          );
          return;
        }
        seenLotNos.add(cleanNo);
        if (!Number.isFinite(lot.lotQty) || lot.lotQty < 0) {
          setErrorMsg(`Lot ${cleanNo}: Lot Quantity must be 0 or greater.`);
          return;
        }
        if (!lot.shipDatePO || !lot.shipDateRevised) {
          setErrorMsg(
            `Lot ${cleanNo}: Both PO Shipment Date and Revised Shipment Date are required.`
          );
          return;
        }
      }

      if (hasQtyMismatch) {
        if (!form.confirmQtyMismatch) {
          setErrorMsg(
            `Allocated Lot Quantities (${formatNumber(
              totalAllocatedLotQty
            )} pcs) do not match Total Order Qty (${formatNumber(
              totalOrderQuantity
            )} pcs). Adjust lot quantities or confirm authorized override below.`
          );
          return;
        }
        if (!form.qtyMismatchNote.trim()) {
          setErrorMsg(
            'Please provide a justification note for the Lot vs Order Quantity mismatch override.'
          );
          return;
        }
      }

      const poDates = form.lotDrafts
        .map((d) => d.shipDatePO)
        .filter(Boolean)
        .sort();
      const revDates = form.lotDrafts
        .map((d) => d.shipDateRevised)
        .filter(Boolean)
        .sort();
      if (poDates[0]) orderShipPO = poDates[0];
      if (revDates[0]) orderShipRevised = revDates[0];
    } else {
      if (!orderShipPO || !orderShipRevised) {
        setErrorMsg(
          'Both Ship Date (PO) and Ship Date (Revised) are required.'
        );
        return;
      }
    }

    setIsSubmitting(true);
    const buyer = buyers.find((b) => b.id === form.buyerId);
    const now = new Date().toISOString();

    const selectedProductType = productTypeCategories.find(
      (c) => c.id === form.productTypeId
    );

    const cleanedColorLines: OrderColorLine[] = form.colorLines.map((row) => ({
      ...row,
      colorName: row.colorName.trim(),
      pcsPerPack: Math.round(row.pcsPerPack),
      quantity: Math.round(row.quantity),
      shippedQty: editingOrder
        ? Math.min(Math.round(row.quantity), Math.round(row.shippedQty || 0))
        : 0,
      artworkUrl: row.artworkUrl || form.productImageUrl || undefined,
    }));

    const orderPayload: GarmentOrder = {
      id:
        editingOrder?.id ||
        `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      merchandiserName: form.merchandiserName.trim(),
      assignedGpqId: form.assignedGpqId,
      buyerId: form.buyerId,
      buyerName: buyer?.buyerName || editingOrder?.buyerName || 'Unknown Buyer',
      customer: form.customer.trim(),
      orderNumber: form.orderNumber.trim(),
      styleCode: form.styleCode.trim(),
      styleDescription: form.styleDescription.trim(),
      season: form.season.trim(),
      productGroup: form.productGroup.trim(),
      productTypeId: form.productTypeId || undefined,
      productType:
        selectedProductType?.name || form.productType.trim() || undefined,
      shipDatePO: orderShipPO,
      shipDateRevised: orderShipRevised,
      comboMainColorCode: form.comboMainColorCode.trim() || 'STD-01',
      productImageUrl: form.productImageUrl || undefined,
      colorLines: cleanedColorLines,
      inspections: editingOrder?.inspections || [],
      followUpRemarks: form.followUpRemarks.trim() || undefined,
      isDemo: editingOrder ? editingOrder.isDemo : false,
      createdByUserId: editingOrder?.createdByUserId || activeUserId,
      createdAt: editingOrder?.createdAt || now,
      updatedAt: now,
    };

    const lotDraftPayload: OrderFormLotDraft[] = form.configureLots
      ? form.lotDrafts.map((d) => ({
          id: d.id,
          lotNumber: d.lotNumber.trim().toUpperCase(),
          lotQty: Math.max(0, Math.round(Number(d.lotQty) || 0)),
          shipDatePO: d.shipDatePO,
          shipDateRevised: d.shipDateRevised,
          notes: d.notes?.trim() || undefined,
        }))
      : [];

    const result = onSaveOrderWithLots(
      {
        order: orderPayload,
        lotDrafts: lotDraftPayload,
        configureLots: form.configureLots,
        confirmQtyMismatch: form.confirmQtyMismatch,
        qtyMismatchNote: form.qtyMismatchNote,
      },
      addAnother
    );

    if (!result.ok) {
      setErrorMsg(result.error || 'Could not save order and lots.');
      setIsSubmitting(false);
      return;
    }

    if (addAnother) {
      const prevOrderNo = orderPayload.orderNumber;
      setForm(
        buildInitialState(null, buyers, users, orderLots, productTypeCategories)
      );
      setLotQtyManuallyEdited(false);
      setGpqManuallyPicked(false);
      setSavedToast(`Saved Order ${prevOrderNo}. Form ready for next entry.`);
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-form-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#111824] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div>
            <h2
              id="order-form-title"
              className="text-base font-bold text-slate-100"
            >
              {editingOrder
                ? `Edit Order · ${editingOrder.orderNumber}`
                : 'New Order Entry Form'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Assign GPQ owner, enter order specifications, color-wise pack quantities, and independent production lots
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close order entry form"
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

          {/* Section 1: Order Information */}
          <section>
            <div className="mb-3 border-b border-[#1E2736] pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                Order Information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  1. Merchandiser Name *
                </label>
                <input
                  type="text"
                  value={form.merchandiserName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, merchandiserName: e.target.value }))
                  }
                  placeholder="e.g. Farhana Kabir"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* Searchable Assigned GPQ Selector */}
              <div ref={gpqPickerRef} className="relative">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-300">
                    2. Assigned GPQ *
                  </label>
                  {!canChangeAssignedGpq && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-amber-300">
                      <Lock className="h-2.5 w-2.5" />
                      <span>Admin to reassign</span>
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!canChangeAssignedGpq}
                  onClick={() => {
                    if (!canChangeAssignedGpq) return;
                    setGpqMenuOpen((v) => !v);
                  }}
                  aria-haspopup="listbox"
                  aria-expanded={gpqMenuOpen}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    !canChangeAssignedGpq
                      ? 'cursor-not-allowed border-[#222D3F] bg-[#0B0F17]/70 text-slate-300 opacity-85'
                      : 'border-[#283549] bg-[#0B0F17] text-slate-100 hover:border-sky-500/60 focus:border-sky-500 focus:outline-none'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2 truncate">
                    <UserCheck className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                    {selectedGpqUser ? (
                      <span className="truncate">
                        {selectedGpqUser.fullName}{' '}
                        <span className="font-mono text-[11px] text-slate-400">
                          · {selectedGpqUser.employeeId}
                        </span>
                        {selectedGpqUser.status !== 'Active' && (
                          <span className="ml-1.5 font-mono text-[10px] text-amber-400">
                            (Inactive - Retained)
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-slate-500">
                        Select Assigned GPQ Member...
                      </span>
                    )}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>

                {gpqMenuOpen && canChangeAssignedGpq && (
                  <div className="absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-[#2D3C54] bg-[#0E1522] shadow-2xl">
                    <div className="flex items-center gap-2 border-b border-[#1E2736] bg-[#131C2C] px-3 py-2">
                      <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <input
                        type="text"
                        value={gpqSearchQuery}
                        onChange={(e) => setGpqSearchQuery(e.target.value)}
                        placeholder="Search GPQ name or Employee ID..."
                        autoFocus
                        className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
                      />
                      {gpqSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setGpqSearchQuery('')}
                          className="text-slate-500 hover:text-slate-200"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    <div className="max-h-56 overflow-y-auto p-1.5">
                      {filteredActiveGpq.length === 0 ? (
                        <div className="px-3 py-3 text-center text-[11px] text-slate-500">
                          No Active GPQ members match &quot;{gpqSearchQuery}&quot;.
                        </div>
                      ) : (
                        filteredActiveGpq.map((u) => {
                          const isSelected = form.assignedGpqId === u.id;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                setGpqManuallyPicked(true);
                                setForm((p) => ({ ...p, assignedGpqId: u.id }));
                                setGpqMenuOpen(false);
                                setGpqSearchQuery('');
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                                isSelected
                                  ? 'bg-sky-500/20 text-sky-200'
                                  : 'text-slate-200 hover:bg-[#192334]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="truncate font-medium">
                                  {u.fullName}
                                </div>
                                <div className="truncate font-mono text-[10px] text-slate-400">
                                  {u.employeeId} · {u.designation}
                                </div>
                              </div>
                              {isSelected && (
                                <Check className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                              )}
                            </button>
                          );
                        })
                      )}

                      {filteredInactiveGpq.length > 0 && (
                        <div className="mt-1.5 border-t border-[#1E2736] pt-1.5">
                          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Inactive Profiles (Disabled for New Assignment)
                          </div>
                          {filteredInactiveGpq.map((u) => (
                            <div
                              key={u.id}
                              className="flex cursor-not-allowed items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-500 opacity-60"
                              title="Inactive GPQ profiles cannot be assigned to new or updated orders"
                            >
                              <div className="min-w-0">
                                <div className="truncate">{u.fullName}</div>
                                <div className="truncate font-mono text-[10px]">
                                  {u.employeeId} · Inactive
                                </div>
                              </div>
                              <Lock className="h-3 w-3 shrink-0" />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  3. Buyer *
                </label>
                <select
                  value={form.buyerId}
                  onChange={(e) => handleBuyerChange(e.target.value)}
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

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  4. Customer *
                </label>
                <input
                  type="text"
                  value={form.customer}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, customer: e.target.value }))
                  }
                  placeholder="e.g. Nordic Loom Retail AB"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  5. Order Number *
                </label>
                <input
                  type="text"
                  value={form.orderNumber}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, orderNumber: e.target.value }))
                  }
                  placeholder="e.g. NL-26104"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  6. Style Code *
                </label>
                <input
                  type="text"
                  value={form.styleCode}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, styleCode: e.target.value }))
                  }
                  placeholder="e.g. NL-PK-512"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  7. Style Description *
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

              {/* 8. Season */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-300">
                    8. Season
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

              {/* 9. Product Group */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-300">
                    9. Product Group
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

              {/* 10. Product Type */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-300">
                    10. Product Type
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

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  11. Combo / Main Color Code
                </label>
                <input
                  type="text"
                  value={form.comboMainColorCode}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      comboMainColorCode: e.target.value,
                    }))
                  }
                  placeholder="e.g. NVY-01 / Combo A"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Follow-up Remarks (Optional)
                </label>
                <input
                  type="text"
                  value={form.followUpRemarks}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, followUpRemarks: e.target.value }))
                  }
                  placeholder="Production or lab-dip notes..."
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* Legacy order-level dates only shown when editing an unconfigured legacy order */}
              {!form.configureLots && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-amber-300">
                      Ship Date (PO) * (Legacy Order Date)
                    </label>
                    <input
                      type="date"
                      value={form.shipDatePO}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, shipDatePO: e.target.value }))
                      }
                      className="w-full rounded-lg border border-amber-500/40 bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-amber-300">
                      Ship Date (Revised) * (Legacy Order Date)
                    </label>
                    <input
                      type="date"
                      value={form.shipDateRevised}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          shipDateRevised: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-amber-500/40 bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </>
              )}
            </div>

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
                      placeholder={
                        managingCategoryType === 'season'
                          ? 'Enter new Season name'
                          : managingCategoryType === 'productGroup'
                          ? 'Enter new Product Group name'
                          : 'Enter new Product Type name'
                      }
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
                                title="Click to select this category"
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
                                        title={`Rename ${cat.name}`}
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
                                        title={`Delete ${cat.name}`}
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

          {/* Section 2: Color & Quantity Information */}
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] pb-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                  Color & Quantity Information
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Pcs / Pack = individual pieces of that color included in one pack. Total Order Qty = sum of all Color-Wise Quantities.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddColorRow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/25"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Color Row</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[#232E40]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#232E40] bg-[#0D131E] text-slate-300">
                    <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold w-10">
                      #
                    </th>
                    <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold min-w-[200px]">
                      Color *
                    </th>
                    <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold w-44">
                      Pcs / Pack *
                    </th>
                    <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold w-48">
                      Color-Wise Qty *
                    </th>
                    <th className="px-3 py-2.5 text-center font-semibold w-20">
                      Remove
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2736] bg-[#0B0F17]">
                  {form.colorLines.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="border-r border-[#1E2736] px-3 py-2 font-mono text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border-r border-[#1E2736] px-2 py-1.5">
                        <input
                          type="text"
                          value={row.colorName}
                          onChange={(e) =>
                            handleUpdateColorRow(row.id, {
                              colorName: e.target.value,
                            })
                          }
                          placeholder="e.g. Black"
                          className="w-full rounded border border-[#263244] bg-[#111824] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                        />
                      </td>
                      <td className="border-r border-[#1E2736] px-2 py-1.5">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={row.pcsPerPack > 0 ? row.pcsPerPack : ''}
                          onChange={(e) =>
                            handleUpdateColorRow(row.id, {
                              pcsPerPack:
                                e.target.value === ''
                                  ? 0
                                  : Number(e.target.value),
                            })
                          }
                          placeholder="e.g. 3"
                          className="w-full rounded border border-[#263244] bg-[#111824] px-2.5 py-1.5 text-right font-mono text-xs text-slate-100 placeholder:text-slate-600 tabular-nums focus:border-sky-500 focus:outline-none"
                        />
                      </td>
                      <td className="border-r border-[#1E2736] px-2 py-1.5">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={row.quantity > 0 ? row.quantity : ''}
                          onChange={(e) =>
                            handleUpdateColorRow(row.id, {
                              quantity:
                                e.target.value === ''
                                  ? 0
                                  : Number(e.target.value),
                            })
                          }
                          placeholder="e.g. 3000"
                          className="w-full rounded border border-[#263244] bg-[#111824] px-2.5 py-1.5 text-right font-mono text-xs text-slate-100 placeholder:text-slate-600 tabular-nums focus:border-sky-500 focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveColorRow(row.id)}
                          className="rounded p-1 text-slate-500 hover:bg-red-950/40 hover:text-red-400"
                          title="Remove color row"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Auto-Calculated Total Order Quantity Readout */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#232E40] bg-[#0D131E] px-4 py-3">
              <div className="text-xs text-slate-400">
                Total Order Quantity (Sum of Color-Wise Quantities across{' '}
                {form.colorLines.length} color{' '}
                {form.colorLines.length === 1 ? 'entry' : 'entries'})
              </div>
              <div className="font-mono text-sm tabular-nums">
                <span className="mr-2 text-xs text-slate-400">
                  Total Order Qty:
                </span>
                <span className="text-base font-bold text-sky-400">
                  {formatNumber(totalOrderQuantity)} pcs
                </span>
              </div>
            </div>
          </section>

          {/* Section 3: Lot & Shipment Information */}
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] pb-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-sky-400" />
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                    Lot & Shipment Information
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Each lot tracks its own Lot Qty, PO Shipment Date, Revised Shipment Date, Final Inspection closure, and Production Closing Report.
                  </p>
                </div>
              </div>
              {form.configureLots ? (
                <button
                  type="button"
                  onClick={handleAddLotDraft}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add New Lot (+)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleEnableLegacyLotConfiguration}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Configure / Add Lot Allocation (+)</span>
                </button>
              )}
            </div>

            {!form.configureLots ? (
              <div className="rounded-xl border border-amber-500/35 bg-amber-950/15 px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>Lots Not Configured (Legacy Order Preserved)</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300">
                      This existing order has no explicit lot breakdown in the database yet. Legacy PO & Revised dates above remain preserved without generating fake lot records. Click &quot;Configure / Add Lot Allocation (+)&quot; when ready to split or assign lots.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {form.lotDrafts.map((lot, idx) => {
                  const protection = getLotDeletionProtection(lot);
                  const hasHistory = Boolean(lot.history && lot.history.length > 0);
                  const isHistoryOpen = Boolean(
                    expandedHistoryKeys[lot.clientKey]
                  );

                  return (
                    <div
                      key={lot.clientKey}
                      className="rounded-xl border border-[#243043] bg-[#0D131E] p-3.5"
                    >
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-sky-300">
                            Lot #{idx + 1}
                          </span>
                          {lot.finalInspectionCompleted && (
                            <span className="font-mono text-[10px] font-medium text-emerald-400">
                              · Final Insp. PASS (
                              {formatDateShort(lot.finalInspectionDate || '')})
                            </span>
                          )}
                          {(lot.physicalShippedQty || 0) > 0 && (
                            <span className="font-mono text-[10px] text-slate-400">
                              · Shipped {formatNumber(lot.physicalShippedQty || 0)} pcs
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {hasHistory && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedHistoryKeys((prev) => ({
                                  ...prev,
                                  [lot.clientKey]: !prev[lot.clientKey],
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded border border-[#2A374C] bg-[#131C2B] px-2 py-0.5 text-[11px] text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
                            >
                              <History className="h-3 w-3" />
                              <span>
                                Revisions ({lot.history?.length || 0})
                              </span>
                              {isHistoryOpen ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={
                              form.lotDrafts.length <= 1 || protection.protected
                            }
                            onClick={() => handleRemoveLotDraft(lot)}
                            title={
                              protection.protected
                                ? `Protected: ${protection.reasons.join(', ')}`
                                : form.lotDrafts.length <= 1
                                ? 'At least one lot is required'
                                : `Remove ${lot.lotNumber}`
                            }
                            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] transition-colors ${
                              protection.protected
                                ? 'cursor-not-allowed border border-amber-500/30 bg-amber-950/20 text-amber-300/80'
                                : form.lotDrafts.length <= 1
                                ? 'cursor-not-allowed text-slate-600'
                                : 'text-slate-400 hover:bg-red-950/40 hover:text-red-400'
                            }`}
                          >
                            {protection.protected ? (
                              <>
                                <Lock className="h-3 w-3" />
                                <span>Protected</span>
                              </>
                            ) : (
                              <>
                                <Trash2 className="h-3 w-3" />
                                <span>Remove</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                        <div className="lg:col-span-2">
                          <label className="mb-1 block text-[11px] font-medium text-slate-300">
                            Lot Number / Name *
                          </label>
                          <input
                            type="text"
                            value={lot.lotNumber}
                            onChange={(e) =>
                              handleUpdateLotDraft(lot.clientKey, {
                                lotNumber: e.target.value,
                              })
                            }
                            placeholder="LOT-01"
                            className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                          />
                        </div>

                        <div className="lg:col-span-2">
                          <label className="mb-1 block text-[11px] font-medium text-slate-300">
                            Lot Quantity *
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={lot.lotQty}
                            onChange={(e) =>
                              handleUpdateLotDraft(lot.clientKey, {
                                lotQty: Number(e.target.value),
                              })
                            }
                            className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-right font-mono text-xs text-slate-100 tabular-nums focus:border-sky-500 focus:outline-none"
                          />
                        </div>

                        <div className="lg:col-span-2">
                          <label className="mb-1 block text-[11px] font-medium text-slate-300">
                            PO Shipment Date *
                          </label>
                          <input
                            type="date"
                            value={lot.shipDatePO}
                            onChange={(e) =>
                              handleUpdateLotDraft(lot.clientKey, {
                                shipDatePO: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                          />
                        </div>

                        <div className="lg:col-span-2">
                          <label className="mb-1 block text-[11px] font-medium text-slate-300">
                            Revised Ship Date *
                          </label>
                          <input
                            type="date"
                            value={lot.shipDateRevised}
                            onChange={(e) =>
                              handleUpdateLotDraft(lot.clientKey, {
                                shipDateRevised: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                          />
                        </div>

                        <div className="lg:col-span-4">
                          <label className="mb-1 block text-[11px] font-medium text-slate-300">
                            Lot Remarks (Optional)
                          </label>
                          <input
                            type="text"
                            value={lot.notes || ''}
                            onChange={(e) =>
                              handleUpdateLotDraft(lot.clientKey, {
                                notes: e.target.value,
                              })
                            }
                            placeholder="Vessel split, port, or packaging remarks..."
                            className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      {isHistoryOpen && lot.history && lot.history.length > 0 && (
                        <div className="mt-3 space-y-1.5 border-t border-[#1E2736] pt-2.5">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Lot Revision History
                          </div>
                          {lot.history.map((rev) => (
                            <div
                              key={rev.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#1E2736] bg-[#0B0F17] px-2.5 py-1.5 text-[11px]"
                            >
                              <span className="text-slate-200">
                                {rev.changeSummary}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {rev.revisedByName} ·{' '}
                                {rev.revisedAt.slice(0, 16).replace('T', ' ')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Live Reconciliation Bar */}
                <div
                  className={`rounded-xl border px-4 py-3 ${
                    hasQtyMismatch
                      ? 'border-amber-500/45 bg-amber-950/20'
                      : 'border-emerald-500/35 bg-emerald-950/15'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div className="flex flex-wrap items-center gap-4">
                      <div>
                        <span className="text-slate-400">Total Order Qty: </span>
                        <span className="font-mono font-bold text-slate-100 tabular-nums">
                          {formatNumber(totalOrderQuantity)} pcs
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">
                          Allocated Lot Qty ({form.lotDrafts.length}{' '}
                          {form.lotDrafts.length === 1 ? 'lot' : 'lots'}):{' '}
                        </span>
                        <span className="font-mono font-bold text-sky-300 tabular-nums">
                          {formatNumber(totalAllocatedLotQty)} pcs
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">Variance: </span>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            lotQtyVariance === 0
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {lotQtyVariance > 0 ? '+' : ''}
                          {formatNumber(lotQtyVariance)} pcs
                        </span>
                      </div>
                    </div>

                    {!hasQtyMismatch && totalOrderQuantity > 0 && (
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                        <Check className="h-3.5 w-3.5" />
                        <span>Lot allocation matches Total Order Qty</span>
                      </span>
                    )}
                  </div>

                  {hasQtyMismatch && (
                    <div className="mt-3 space-y-2 border-t border-amber-500/25 pt-2.5">
                      <div className="flex items-center gap-2 text-xs text-amber-200">
                        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
                        <span>
                          Lot quantities must equal Total Order Qty ({formatNumber(totalOrderQuantity)} pcs), or require explicit authorized confirmation with justification.
                        </span>
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                        <input
                          type="checkbox"
                          checked={form.confirmQtyMismatch}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              confirmQtyMismatch: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 rounded border-amber-500 bg-[#0B0F17] text-amber-500"
                        />
                        <span>
                          Confirm authorized variance between Total Order Qty and Allocated Lot Qty
                        </span>
                      </label>
                      {form.confirmQtyMismatch && (
                        <input
                          type="text"
                          value={form.qtyMismatchNote}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              qtyMismatchNote: e.target.value,
                            }))
                          }
                          placeholder="Mandatory justification note (e.g. +2% cutting buffer or unscheduled balance lot) *"
                          className="w-full rounded-lg border border-amber-500/40 bg-[#0B0F17] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Section 4: Product Image */}
          <section>
            <div className="mb-3 border-b border-[#1E2736] pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                Product Picture & Color Artwork
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-5">
                <div className="flex h-44 items-center justify-center overflow-hidden rounded-xl border border-dashed border-[#2B394F] bg-[#0B0F17] p-2">
                  {form.productImageUrl ? (
                    <SafeImage
                      src={form.productImageUrl}
                      alt="Product artwork preview"
                      className="h-full w-full rounded-lg object-contain"
                      missingLabel="Artwork file missing from uploads folder"
                    />
                  ) : (
                    <div className="text-center text-xs text-slate-500">
                      <ImagePlus className="mx-auto mb-2 h-7 w-7 text-slate-600" />
                      <span>Upload garment photo or choose sample below</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-3 md:col-span-7">
                <div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#2C3A50] bg-[#162032] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:text-sky-300">
                    <ImagePlus className="h-4 w-4" />
                    <span>Upload Product Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                  </label>
                  {form.productImageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({ ...p, productImageUrl: '' }))
                      }
                      className="ml-2 rounded-lg border border-[#2C3A50] bg-[#131A26] px-3 py-2 text-xs text-slate-400 hover:text-red-400"
                    >
                      Remove Image
                    </button>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-slate-400">
                    Quick Studio Sample Garment Presets (for demo entry):
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: 'Polo Shirt', url: DEMO_IMAGES.poloNavy },
                      { label: 'Denim Jacket', url: DEMO_IMAGES.denimJacket },
                      { label: 'Fleece Hoodie', url: DEMO_IMAGES.fleeceHoodie },
                      { label: 'Twill Chino', url: DEMO_IMAGES.chinoTrouser },
                      { label: 'Linen Shirt', url: DEMO_IMAGES.linenBlouse },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({ ...p, productImageUrl: preset.url }))
                        }
                        className={`rounded-md border px-2.5 py-1 text-[11px] transition-colors ${
                          form.productImageUrl === preset.url
                            ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                            : 'border-[#263244] bg-[#0B0F17] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Form Actions Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#111824] px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-[#1A2436]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>RESET</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#283549] bg-[#111824] px-4 py-2 text-xs font-medium text-slate-300 hover:bg-[#1A2436]"
            >
              CANCEL
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!editingOrder && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => validateAndSubmit(true)}
                className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-4 py-2 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/25 disabled:opacity-50"
              >
                SAVE & ADD ANOTHER
              </button>
            )}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => validateAndSubmit(false)}
              className="rounded-lg bg-sky-500 px-5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-50"
            >
              SAVE ORDER
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
