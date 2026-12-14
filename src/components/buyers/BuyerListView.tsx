import React from 'react';
import {
  Building2,
  ClipboardCheck,
  ClipboardList,
  Edit3,
  FilePlus2,
  FileSpreadsheet,
  Globe,
  ImagePlus,
  Layers,
  Mail,
  Maximize2,
  Minimize2,
  Phone,
  Plus,
  Search,
  Settings2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  Buyer,
  BuyerFollowUpConfigItem,
  FollowUpLevel,
  FollowUpRecord,
  FollowUpSelectionType,
  GarmentOrder,
  GpqInspectionAttemptRecord,
  GpqUser,
  InspectionTypeOption,
  OrderCategoryOption,
  OrderLot,
  PortalDatabase,
  ProductionHistoryRecord,
  StandaloneInspectionRecord,
} from '../../types/erp';
import { uploadAssetFile } from '../../services/storageAdapter';
import {
  formatDateShort,
  formatNumber,
  getOrderQuantities,
} from '../../utils/calculations';
import {
  formatPercentOrNA,
  resolveAllOrderLots,
} from '../../utils/productionHistoryEngine';
import { SafeImage } from '../common/SafeImage';
import { BuyerFollowUpConfigPanel } from './BuyerFollowUpConfigPanel';
import { BuyerFollowUpSheet } from './BuyerFollowUpSheet';

interface BuyerListViewProps {
  buyers: Buyer[];
  orders: GarmentOrder[];
  users: GpqUser[];
  activeUser: GpqUser;
  buyerFollowUpConfigs: BuyerFollowUpConfigItem[];
  followUpRecords: FollowUpRecord[];
  productTypeCategories: OrderCategoryOption[];
  orderLots: OrderLot[];
  productionHistoryRecords: ProductionHistoryRecord[];
  standaloneInspections: StandaloneInspectionRecord[];
  inspectionTypes: InspectionTypeOption[];
  gpqInspectionAttempts: GpqInspectionAttemptRecord[];
  db: PortalDatabase;
  onSaveBuyer: (buyer: Buyer, isNew: boolean) => void;
  onUpdateOrderRemarks: (orderId: string, remarks: string) => void;
  onEditOrder: (order: GarmentOrder) => void;
  onOpenClosingReport: (params: {
    buyerId: string;
    orderId: string;
    lotId?: string;
    editingRecord?: ProductionHistoryRecord | null;
  }) => void;
  onOpenLotManager: (orderId: string) => void;
  onSaveFollowUpRecord: (payload: {
    orderId: string;
    buyerId: string;
    categoryId: string;
    colorLineId?: string;
    followUpLevel: FollowUpLevel;
    date: string;
    comment: string;
    secondaryComment?: string;
    destinations: string[];
  }) => void;
  onClearFollowUpRecord: (
    orderId: string,
    buyerId: string,
    categoryId: string,
    colorLineId?: string
  ) => void;
  onAddDestinationOption: (
    buyerId: string,
    categoryId: string,
    newDestination: string
  ) => void;
  onAddFollowUpCategory: (
    buyerId: string,
    payload: {
      name: string;
      followUpLevel: FollowUpLevel;
      dateEnabled: boolean;
      selectionType: FollowUpSelectionType;
      multipleSelection: boolean;
      statusOptions: string[];
      secondaryOptions?: string[];
      destinationOptions?: string[];
      insertPosition: number;
    }
  ) => void;
  onUpdateFollowUpCategory: (
    configId: string,
    payload: {
      name: string;
      followUpLevel: FollowUpLevel;
      dateEnabled: boolean;
      selectionType: FollowUpSelectionType;
      multipleSelection: boolean;
      statusOptions: string[];
      secondaryOptions?: string[];
      destinationOptions?: string[];
      targetPosition: number;
      active: boolean;
      seedColorsFromOrderRecord?: boolean;
    }
  ) => void;
  onMoveFollowUpCategory: (
    buyerId: string,
    configId: string,
    newPosition: number
  ) => void;
  onDeleteOrArchiveFollowUpCategory: (
    item: BuyerFollowUpConfigItem,
    hasRecords: boolean
  ) => void;
  onRestoreArchivedFollowUpCategory: (configId: string) => void;
  onSyncDefaultCategories: (buyerId: string) => void;
}

type BuyerDetailTab = 'followup' | 'config' | 'orders' | 'profile';

export const BuyerListView: React.FC<BuyerListViewProps> = ({
  buyers,
  orders,
  users,
  activeUser,
  buyerFollowUpConfigs,
  followUpRecords,
  productTypeCategories,
  productionHistoryRecords,
  db,
  onSaveBuyer,
  onUpdateOrderRemarks,
  onEditOrder,
  onOpenClosingReport,
  onOpenLotManager,
  onSaveFollowUpRecord,
  onClearFollowUpRecord,
  onAddDestinationOption,
  onAddFollowUpCategory,
  onUpdateFollowUpCategory,
  onMoveFollowUpCategory,
  onDeleteOrArchiveFollowUpCategory,
  onRestoreArchivedFollowUpCategory,
  onSyncDefaultCategories,
}) => {
  const productTypeLookup = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of productTypeCategories) {
      map.set(cat.id, cat.name);
    }
    return map;
  }, [productTypeCategories]);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedBuyerId, setSelectedBuyerId] = React.useState<string>(
    buyers[0]?.id || ''
  );
  const [detailTab, setDetailTab] = React.useState<BuyerDetailTab>('followup');
  const [sheetFullWidth, setSheetFullWidth] = React.useState(false);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingBuyer, setEditingBuyer] = React.useState<Buyer | null>(null);

  // Follow-up remarks inline edit
  const [editingOrderId, setEditingOrderId] = React.useState<string | null>(null);
  const [remarksDraft, setRemarksDraft] = React.useState('');
  const [expandedOrderLotsMap, setExpandedOrderLotsMap] = React.useState<
    Record<string, boolean>
  >({});

  // Buyer modal form state
  const [formName, setFormName] = React.useState('');
  const [formCode, setFormCode] = React.useState('');
  const [formContact, setFormContact] = React.useState('');
  const [formEmail, setFormEmail] = React.useState('');
  const [formPhone, setFormPhone] = React.useState('');
  const [formCountry, setFormCountry] = React.useState('');
  const [formGpqId, setFormGpqId] = React.useState('');
  const [formSummary, setFormSummary] = React.useState('');
  const [formLogoUrl, setFormLogoUrl] = React.useState('');
  const [formError, setFormError] = React.useState('');

  const filteredBuyers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return buyers;
    return buyers.filter(
      (b) =>
        b.buyerName.toLowerCase().includes(q) ||
        b.buyerCode.toLowerCase().includes(q) ||
        b.country.toLowerCase().includes(q)
    );
  }, [buyers, searchQuery]);

  const activeBuyer =
    buyers.find((b) => b.id === selectedBuyerId) || filteredBuyers[0] || null;

  const buyerOrders = React.useMemo(() => {
    if (!activeBuyer) return [];
    return orders.filter((o) => o.buyerId === activeBuyer.id);
  }, [orders, activeBuyer]);

  const buyerTotals = React.useMemo(() => {
    let totalQty = 0;
    let shippedQty = 0;
    for (const o of buyerOrders) {
      const q = getOrderQuantities(o);
      totalQty += q.totalQty;
      shippedQty += q.shippedQty;
    }
    return {
      orderCount: buyerOrders.length,
      totalQty,
      shippedQty,
      onProcessQty: Math.max(0, totalQty - shippedQty),
    };
  }, [buyerOrders]);

  const gpqMap = React.useMemo(() => {
    const map = new Map<string, GpqUser>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const { closureByOrderId } = React.useMemo(() => resolveAllOrderLots(db), [db]);

  const activeReportByLotId = React.useMemo(() => {
    const map = new Map<string, ProductionHistoryRecord>();
    for (const r of productionHistoryRecords) {
      if (r.status === 'ACTIVE') map.set(r.lotId, r);
    }
    return map;
  }, [productionHistoryRecords]);

  const openAddModal = () => {
    setEditingBuyer(null);
    setFormName('');
    setFormCode('');
    setFormContact('');
    setFormEmail('');
    setFormPhone('');
    setFormCountry('');
    setFormGpqId(users.find((u) => u.status === 'Active')?.id || '');
    setFormSummary('');
    setFormLogoUrl('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (buyer: Buyer) => {
    setEditingBuyer(buyer);
    setFormName(buyer.buyerName);
    setFormCode(buyer.buyerCode);
    setFormContact(buyer.contactPerson);
    setFormEmail(buyer.contactEmail);
    setFormPhone(buyer.contactPhone);
    setFormCountry(buyer.country);
    setFormGpqId(buyer.assignedGpqId);
    setFormSummary(buyer.followUpSummary);
    setFormLogoUrl(buyer.logoUrl || '');
    setFormError('');
    setModalOpen(true);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const uploaded = await uploadAssetFile(file, 'artwork');
    if (uploaded.ok && uploaded.url) {
      setFormLogoUrl(uploaded.url);
    } else if (uploaded.error) {
      setFormError(uploaded.error);
    }
  };

  const handleBuyerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formCode.trim()) {
      setFormError('Buyer Name and Buyer Code are required.');
      return;
    }

    const dupCode = buyers.find(
      (b) =>
        b.buyerCode.toLowerCase() === formCode.trim().toLowerCase() &&
        b.id !== editingBuyer?.id
    );
    if (dupCode) {
      setFormError(`Buyer Code "${formCode.trim()}" already exists.`);
      return;
    }

    const now = new Date().toISOString();
    const payload: Buyer = {
      id: editingBuyer?.id || `buy-${Date.now()}`,
      buyerName: formName.trim(),
      buyerCode: formCode.trim().toUpperCase(),
      logoUrl: formLogoUrl || undefined,
      contactPerson: formContact.trim() || 'Merchandising Desk',
      contactEmail: formEmail.trim(),
      contactPhone: formPhone.trim(),
      country: formCountry.trim() || 'International',
      assignedGpqId: formGpqId,
      followUpSummary: formSummary.trim(),
      isDemo: editingBuyer ? editingBuyer.isDemo : false,
      createdAt: editingBuyer?.createdAt || now,
      updatedAt: now,
    };

    onSaveBuyer(payload, !editingBuyer);
    setSelectedBuyerId(payload.id);
    setModalOpen(false);
  };

  const canEditBuyers = activeUser.role === 'ADMIN_HEAD';

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-100">
            Buyer List & Follow-Up Sheets
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Dedicated buyer profiles, assigned GPQ owners, and live order follow-up sheets
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Add New Buyer</span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Buyer Directory */}
        {!sheetFullWidth && (
          <aside className="rounded-xl border border-[#232E40] bg-[#131A26] p-4 lg:col-span-3">
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search buyer name, code, country..."
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] py-2 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            {filteredBuyers.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No buyers match your search.
              </div>
            ) : (
              filteredBuyers.map((buyer) => {
                const isSelected = activeBuyer?.id === buyer.id;
                const assignedGpq = gpqMap.get(buyer.assignedGpqId);
                const count = orders.filter((o) => o.buyerId === buyer.id).length;

                return (
                  <button
                    key={buyer.id}
                    type="button"
                    onClick={() => setSelectedBuyerId(buyer.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'border-sky-500/45 bg-sky-500/10'
                        : 'border-[#1E2736] bg-[#0E141F] hover:border-[#2C3A50]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {buyer.logoUrl ? (
                          <SafeImage
                            src={buyer.logoUrl}
                            alt={buyer.buyerName}
                            className="h-8 w-8 rounded-md object-cover border border-[#263244]"
                            fallback={
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#263244] bg-[#162030] font-mono text-[11px] font-semibold text-sky-300">
                                {buyer.buyerCode.slice(0, 3)}
                              </div>
                            }
                          />
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#263244] bg-[#162030] font-mono text-[11px] font-semibold text-sky-300">
                            {buyer.buyerCode.slice(0, 3)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-slate-100">
                            {buyer.buyerName}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {buyer.buyerCode} · {buyer.country}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
                        {count} POs
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-white/5 pt-2 text-[11px] text-slate-400">
                      <span>
                        GPQ: {assignedGpq?.fullName || 'Unassigned'}
                      </span>
                      <span>{buyer.isDemo ? 'DEMO' : 'LIVE'}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
          </aside>
        )}

        {/* Right: Selected Buyer Workspace */}
        <div
          className={`space-y-4 ${
            sheetFullWidth ? 'lg:col-span-12' : 'lg:col-span-9'
          }`}
        >
          {!activeBuyer ? (
            <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-10 text-center text-sm text-slate-400">
              Select a buyer from the directory or click Add New Buyer.
            </div>
          ) : (
            <>
              {/* Buyer Summary Card */}
              <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    {activeBuyer.logoUrl ? (
                      <SafeImage
                        src={activeBuyer.logoUrl}
                        alt={activeBuyer.buyerName}
                        className="h-12 w-12 rounded-lg object-cover border border-[#283549]"
                        fallback={
                          <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/15 font-mono text-sm font-bold text-sky-300">
                            {activeBuyer.buyerCode.slice(0, 4)}
                          </div>
                        }
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/15 font-mono text-sm font-bold text-sky-300">
                        {activeBuyer.buyerCode.slice(0, 4)}
                      </div>
                    )}
                    <div>
                      <h3 className="text-lg font-bold text-slate-100">
                        {activeBuyer.buyerName}
                      </h3>
                      <div className="mt-0.5 text-xs text-slate-400">
                        Code: <span className="font-mono text-slate-300">{activeBuyer.buyerCode}</span> ·{' '}
                        {activeBuyer.country} · Assigned GPQ:{' '}
                        <span className="text-slate-200 font-medium">
                          {gpqMap.get(activeBuyer.assignedGpqId)?.fullName || 'Unassigned'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditModal(activeBuyer)}
                    disabled={!canEditBuyers && activeBuyer.assignedGpqId !== activeUser.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#0E141F] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300 disabled:opacity-40"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Buyer Info</span>
                  </button>
                </div>

                {/* Buyer Metrics Strip */}
                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#1E2736] pt-4 sm:grid-cols-4">
                  <div>
                    <div className="text-[11px] text-slate-400">Associated Orders</div>
                    <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
                      {buyerTotals.orderCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Total Order Qty</div>
                    <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
                      {formatNumber(buyerTotals.totalQty)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Shipped Qty</div>
                    <div className="mt-1 font-mono text-lg font-bold text-emerald-400 tabular-nums">
                      {formatNumber(buyerTotals.shippedQty)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">On-Process Qty</div>
                    <div className="mt-1 font-mono text-lg font-bold text-amber-400 tabular-nums">
                      {formatNumber(buyerTotals.onProcessQty)}
                    </div>
                  </div>
                </div>

                {/* Sub-view Switcher */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0B0F17] p-1">
                    <button
                      type="button"
                      onClick={() => setDetailTab('followup')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        detailTab === 'followup'
                          ? 'bg-[#192334] text-sky-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      <span>Buyer-Wise Follow-Up Sheet</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDetailTab('config')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        detailTab === 'config'
                          ? 'bg-[#192334] text-sky-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      <span>Follow-Up Sheet Configuration</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDetailTab('orders')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        detailTab === 'orders'
                          ? 'bg-[#192334] text-sky-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      <span>Buyer-Wise Orders ({buyerOrders.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDetailTab('profile')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        detailTab === 'profile'
                          ? 'bg-[#192334] text-sky-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      <span>Buyer Profile</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSheetFullWidth((prev) => !prev)}
                    className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
                    title={
                      sheetFullWidth
                        ? 'Show Buyer Directory sidebar'
                        : 'Expand workspace full width'
                    }
                  >
                    {sheetFullWidth ? (
                      <>
                        <Minimize2 className="h-3.5 w-3.5" />
                        <span>Show Buyer List</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5" />
                        <span>Full-Width Sheet</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Tab 1: Excel-Style Buyer Follow-Up Worksheet */}
              {detailTab === 'followup' && (
                <BuyerFollowUpSheet
                  buyer={activeBuyer}
                  orders={buyerOrders}
                  users={users}
                  configs={buyerFollowUpConfigs}
                  followUpRecords={followUpRecords}
                  productTypeCategories={productTypeCategories}
                  activeUser={activeUser}
                  closureByOrderId={closureByOrderId}
                  productionHistoryRecords={productionHistoryRecords}
                  onSaveFollowUpRecord={onSaveFollowUpRecord}
                  onClearFollowUpRecord={onClearFollowUpRecord}
                  onAddDestinationOption={onAddDestinationOption}
                  onEditOrder={onEditOrder}
                  onOpenClosingReport={onOpenClosingReport}
                  onOpenLotManager={onOpenLotManager}
                />
              )}

              {/* Tab 2: Buyer-Wise Follow-Up Configuration */}
              {detailTab === 'config' && (
                <BuyerFollowUpConfigPanel
                  buyer={activeBuyer}
                  configs={buyerFollowUpConfigs}
                  followUpRecords={followUpRecords}
                  isAdmin={canEditBuyers}
                  onAddCategory={onAddFollowUpCategory}
                  onUpdateCategory={onUpdateFollowUpCategory}
                  onMoveCategory={onMoveFollowUpCategory}
                  onDeleteOrArchiveCategory={onDeleteOrArchiveFollowUpCategory}
                  onRestoreArchivedCategory={onRestoreArchivedFollowUpCategory}
                  onSyncDefaultCategories={onSyncDefaultCategories}
                />
              )}

              {/* Tab 2: Buyer-Wise Orders */}
              {detailTab === 'orders' && (
                <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-5">
                  <h4 className="mb-3 text-sm font-semibold text-slate-100">
                    Associated Orders ({buyerOrders.length})
                  </h4>
                  <div className="space-y-3">
                    {buyerOrders.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-500">
                        No orders recorded for {activeBuyer.buyerName}.
                      </div>
                    ) : (
                      buyerOrders.map((order) => {
                        const qty = getOrderQuantities(order);
                        const resolvedProductType =
                          (order.productTypeId &&
                            productTypeLookup.get(order.productTypeId)) ||
                          order.productType ||
                          '';
                        const closure = closureByOrderId.get(order.id);
                        const resolvedGpqId =
                          order.assignedGpqId || activeBuyer.assignedGpqId;
                        const orderGpqUser = resolvedGpqId
                          ? gpqMap.get(resolvedGpqId)
                          : undefined;
                        const isLotExpanded =
                          expandedOrderLotsMap[order.id] ??
                          Boolean(closure && closure.totalLotsCount > 1);

                        return (
                          <div
                            key={order.id}
                            className="rounded-lg border border-[#1E2736] bg-[#0D131E] p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-4">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-sm font-semibold text-sky-400">
                                    {order.orderNumber}
                                  </span>
                                  <span className="text-slate-600">·</span>
                                  <span className="font-mono text-xs text-slate-300">
                                    {order.styleCode}
                                  </span>
                                  {closure && !closure.hasConfiguredLots && (
                                    <span className="font-mono text-[10px] text-amber-400">
                                      · Lots Not Configured
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 text-xs text-slate-300">
                                  {order.styleDescription}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                                  <span>
                                    Merchandiser:{' '}
                                    <span className="text-slate-200">
                                      {order.merchandiserName}
                                    </span>
                                  </span>
                                  <span>·</span>
                                  <span>
                                    Assigned GPQ:{' '}
                                    <span className="font-medium text-sky-300">
                                      {orderGpqUser
                                        ? `${orderGpqUser.fullName} (${orderGpqUser.employeeId})`
                                        : 'Unassigned'}
                                      {orderGpqUser &&
                                      orderGpqUser.status !== 'Active'
                                        ? ' [Inactive]'
                                        : ''}
                                    </span>
                                  </span>
                                  <span>·</span>
                                  <span>
                                    Rev. Ship:{' '}
                                    {formatDateShort(order.shipDateRevised)}
                                  </span>
                                  {order.season && (
                                    <span>· Season: {order.season}</span>
                                  )}
                                  {order.productGroup && (
                                    <span>· Group: {order.productGroup}</span>
                                  )}
                                  {resolvedProductType && (
                                    <span>· Type: {resolvedProductType}</span>
                                  )}
                                </div>
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {order.colorLines.map((line) => (
                                    <span
                                      key={line.id}
                                      className="rounded border border-[#232E40] bg-[#131A26] px-2 py-0.5 font-mono text-[11px] text-slate-300 tabular-nums"
                                    >
                                      <span className="font-sans font-medium text-slate-200">
                                        {line.colorName}
                                      </span>
                                      {' · '}
                                      {line.pcsPerPack} pcs/pack
                                      {' · '}
                                      {formatNumber(line.quantity)} pcs
                                    </span>
                                  ))}
                                </div>
                                <div className="mt-2">
                                  {editingOrderId === order.id ? (
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        value={remarksDraft}
                                        onChange={(e) =>
                                          setRemarksDraft(e.target.value)
                                        }
                                        className="w-64 rounded border border-sky-500 bg-[#0B0F17] px-2 py-1 text-xs text-slate-100 focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onUpdateOrderRemarks(
                                            order.id,
                                            remarksDraft.trim()
                                          );
                                          setEditingOrderId(null);
                                        }}
                                        className="rounded bg-sky-500 px-2 py-1 text-[11px] font-semibold text-slate-950"
                                      >
                                        Save
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingOrderId(order.id);
                                        setRemarksDraft(
                                          order.followUpRemarks || ''
                                        );
                                      }}
                                      className="text-left text-[11px] text-slate-400 hover:text-sky-300"
                                    >
                                      {order.followUpRemarks ||
                                        '+ Add order remark'}
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2.5">
                                <div className="text-right font-mono tabular-nums">
                                  <div className="text-xs font-semibold text-slate-100">
                                    {formatNumber(qty.totalQty)} pcs
                                  </div>
                                  <div className="text-[11px] text-emerald-400">
                                    {formatNumber(qty.shippedQty)} shipped
                                  </div>
                                </div>
                                {closure && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedOrderLotsMap((prev) => ({
                                        ...prev,
                                        [order.id]: !isLotExpanded,
                                      }))
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#283549] bg-[#131A26] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
                                  >
                                    <Layers className="h-3.5 w-3.5 text-sky-400" />
                                    <span>
                                      {closure.hasConfiguredLots
                                        ? `${closure.lots.length} Lot${
                                            closure.lots.length === 1 ? '' : 's'
                                          }`
                                        : 'Lot Info'}
                                    </span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onOpenLotManager(order.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#283549] bg-[#131A26] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
                                >
                                  <span>Manage Lots</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onEditOrder(order)}
                                  className="rounded-lg border border-[#283549] bg-[#131A26] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
                                >
                                  Open Order
                                </button>
                              </div>
                            </div>

                            {/* Collapsible Per-Order Lot Schedule & Closing Status Table */}
                            {closure && isLotExpanded && (
                              <div className="mt-3 overflow-x-auto rounded-lg border border-[#232E40] bg-[#0B0F17]">
                                <table className="w-full text-left text-[11px]">
                                  <thead className="border-b border-[#1E2736] bg-[#121A28] text-slate-400">
                                    <tr>
                                      <th className="px-3 py-2 font-semibold">
                                        Lot Number
                                      </th>
                                      <th className="px-3 py-2 text-right font-semibold">
                                        Lot Qty
                                      </th>
                                      <th className="px-3 py-2 font-semibold">
                                        PO Ship Date
                                      </th>
                                      <th className="px-3 py-2 font-semibold">
                                        Rev. Ship Date
                                      </th>
                                      <th className="px-3 py-2 font-semibold">
                                        Final Inspection
                                      </th>
                                      <th className="px-3 py-2 font-semibold">
                                        Closing Status
                                      </th>
                                      <th className="px-3 py-2 font-semibold">
                                        Closing Metrics
                                      </th>
                                      <th className="px-3 py-2 text-right font-semibold">
                                        Report
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#1A2332]">
                                    {closure.lots.map((lot) => {
                                      const rep = activeReportByLotId.get(
                                        lot.id
                                      );
                                      return (
                                        <tr
                                          key={lot.id}
                                          className="hover:bg-[#111824]"
                                        >
                                          <td className="px-3 py-2 font-mono font-semibold text-slate-100">
                                            {lot.lotNumber}
                                            {lot.isLegacyUnconfigured && (
                                              <span className="ml-1.5 font-sans text-[10px] font-normal text-amber-400">
                                                (Unconfigured)
                                              </span>
                                            )}
                                          </td>
                                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                                            {formatNumber(lot.lotQty)} pcs
                                          </td>
                                          <td className="px-3 py-2 font-mono text-slate-300">
                                            {formatDateShort(lot.shipDatePO)}
                                          </td>
                                          <td className="px-3 py-2 font-mono text-slate-200">
                                            {formatDateShort(
                                              lot.shipDateRevised
                                            )}
                                          </td>
                                          <td className="px-3 py-2">
                                            {lot.finalInspectionCompleted ? (
                                              <span className="font-medium text-emerald-400">
                                                PASS ·{' '}
                                                {formatDateShort(
                                                  lot.finalInspectionDate || ''
                                                )}
                                              </span>
                                            ) : (
                                              <span className="text-amber-300">
                                                {lot.finalInspectionResult ||
                                                  'PENDING'}
                                              </span>
                                            )}
                                          </td>
                                          <td className="px-3 py-2">
                                            <span
                                              className={`font-medium ${
                                                lot.effectiveShippedClosed
                                                  ? 'text-emerald-300'
                                                  : 'text-sky-300'
                                              }`}
                                            >
                                              {lot.effectiveShippedClosed
                                                ? 'Shipped / Closed'
                                                : 'On-Process'}
                                            </span>
                                          </td>
                                          <td className="px-3 py-2 font-mono text-[10px] text-slate-300">
                                            {rep
                                              ? `Rej ${formatPercentOrNA(
                                                  rep.calculated.rejectionPct
                                                )} · Ship ${formatNumber(
                                                  rep.inputs.shippedQty
                                                )} · Left ${formatNumber(
                                                  rep.calculated.leftoverQty
                                                )}`
                                              : '—'}
                                          </td>
                                          <td className="px-3 py-2 text-right">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onOpenClosingReport({
                                                  buyerId: activeBuyer.id,
                                                  orderId: order.id,
                                                  lotId: lot.id,
                                                  editingRecord: rep || null,
                                                })
                                              }
                                              className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                                            >
                                              {rep ? (
                                                <>
                                                  <ClipboardCheck className="h-3 w-3" />
                                                  <span>
                                                    Rev #{rep.revisionNumber}
                                                  </span>
                                                </>
                                              ) : (
                                                <>
                                                  <FilePlus2 className="h-3 w-3" />
                                                  <span>Closing Report</span>
                                                </>
                                              )}
                                            </button>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              )}

              {/* Tab 3: Buyer Profile */}
              {detailTab === 'profile' && (
                <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-5">
                  <h4 className="mb-4 text-sm font-semibold text-slate-100">
                    Buyer Contact & Account Profile
                  </h4>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="flex items-start gap-3 rounded-lg border border-[#1E2736] bg-[#0D131E] p-3.5">
                      <UserCheck className="mt-0.5 h-4 w-4 text-sky-400" />
                      <div>
                        <div className="text-[11px] text-slate-400">
                          Primary Contact Person
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-slate-100">
                          {activeBuyer.contactPerson || '—'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 rounded-lg border border-[#1E2736] bg-[#0D131E] p-3.5">
                      <Mail className="mt-0.5 h-4 w-4 text-sky-400" />
                      <div>
                        <div className="text-[11px] text-slate-400">
                          Contact Email
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-slate-100">
                          {activeBuyer.contactEmail || '—'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 rounded-lg border border-[#1E2736] bg-[#0D131E] p-3.5">
                      <Phone className="mt-0.5 h-4 w-4 text-sky-400" />
                      <div>
                        <div className="text-[11px] text-slate-400">
                          Contact Phone
                        </div>
                        <div className="mt-0.5 font-mono text-xs font-medium text-slate-100">
                          {activeBuyer.contactPhone || '—'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 rounded-lg border border-[#1E2736] bg-[#0D131E] p-3.5">
                      <Globe className="mt-0.5 h-4 w-4 text-sky-400" />
                      <div>
                        <div className="text-[11px] text-slate-400">
                          Market / Country
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-slate-100">
                          {activeBuyer.country || '—'}
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Buyer Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleBuyerSubmit}
            className="w-full max-w-lg rounded-xl border border-[#283549] bg-[#121926] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1E2736] pb-3">
              <h3 className="text-base font-semibold text-slate-100">
                {editingBuyer ? `Edit Buyer · ${editingBuyer.buyerCode}` : 'Add New Buyer'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mt-3 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-300">
                {formError}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Buyer Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Buyer Code *
                </label>
                <input
                  type="text"
                  required
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value)}
                  placeholder="e.g. NORD-EU"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Contact Person
                </label>
                <input
                  type="text"
                  value={formContact}
                  onChange={(e) => setFormContact(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Country
                </label>
                <input
                  type="text"
                  value={formCountry}
                  onChange={(e) => setFormCountry(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Contact Email
                </label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Contact Phone
                </label>
                <input
                  type="text"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Assigned GPQ Owner
                </label>
                <select
                  value={formGpqId}
                  onChange={(e) => setFormGpqId(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.employeeId})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Follow-Up Protocol Notes
                </label>
                <textarea
                  rows={2}
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-300 hover:border-sky-500/40">
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{formLogoUrl ? 'Replace Buyer Logo' : 'Upload Buyer Logo (Optional)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-[#283549] bg-[#172030] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#1E2A3F]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                Save Buyer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
