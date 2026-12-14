import React from 'react';
import { CheckCircle2, Info } from 'lucide-react';
import { BuyerListView } from './components/buyers/BuyerListView';
import { ConfirmDialog } from './components/common/ConfirmDialog';
import { DemoDataManagementModal } from './components/admin/DemoDataManagementPanel';
import { OrderTrackerDashboard } from './components/dashboard/OrderTrackerDashboard';
import { GpqPerformanceDashboard } from './components/gpq/GpqPerformanceDashboard';
import { InspectionDetailModal } from './components/inspections/InspectionDetailModal';
import { InspectionEntryModal } from './components/inspections/InspectionEntryModal';
import { InspectionModuleView } from './components/inspections/InspectionModuleView';
import { InspectionTypeManagerModal } from './components/inspections/InspectionTypeManagerModal';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { MonthlyPerformanceDashboard } from './components/monthly/MonthlyPerformanceDashboard';
import {
  OrderEntryModal,
  SaveOrderWithLotsRequest,
} from './components/orders/OrderEntryModal';
import { LotManagementModal } from './components/production/LotManagementModal';
import { ProductionHistoryDashboard } from './components/production/ProductionHistoryDashboard';
import { ProductionHistoryFormModal } from './components/production/ProductionHistoryFormModal';
import { ReadinessRuleConfigView } from './components/readiness/ReadinessRuleConfigView';
import { UserProfileView } from './components/users/UserProfileView';
import { createDemoSeedDatabase } from './data/demoSeed';
import { createComprehensiveDemoDatabase } from './data/fullDemoEnvironmentGenerator';
import {
  CATEGORY_TO_INSPECTION_STAGE,
  createBlankFollowUpRecordsForOrder,
  createDefaultBuyerFollowUpConfig,
  DEFAULT_FOLLOWUP_CATEGORIES,
} from './data/followUpDefaults';
import {
  commitGpqSubmissionToServer,
  designateLocalFolder,
  downloadFullBackupBundle,
  executeValidatedBackupRestore,
  exportBackupToDesktopFolder,
  fetchServerDatabase,
  getActiveWorkspaceMode,
  hasLocalDemoData,
  inspectBackupJsonText,
  inspectDesktopBackupFolder,
  loadDatabase,
  loadDatabaseFromIndexedDb,
  resetDemoWorkspaceStore,
  saveDatabase,
  setActiveWorkspaceMode,
  syncDatabaseToServer,
  validateBackupPayload,
} from './services/storageAdapter';
import { validateDemoDatabase } from './utils/demoValidator';
import {
  applyGpqDailySubmissionTransaction,
  GpqDailySubmissionPayload,
} from './utils/gpqPerformanceEngine';
import {
  computeMonthlyMemberPassport,
  MONTH_NAMES,
} from './utils/monthlyPerformanceEngine';
import {
  computeReadinessSnapshots,
  validateBuyerReadinessRule,
} from './utils/readinessEngine';
import {
  applyProductionHistoryTransaction,
  archiveOrderLotTransaction,
  archiveProductionHistoryTransaction,
  saveOrderLotTransaction,
  saveOrderWithLotsTransaction,
  UpsertProductionHistoryPayload,
} from './utils/productionHistoryEngine';
import {
  ActiveNavSection,
  AuditAction,
  AuditLogEntry,
  Buyer,
  BuyerFollowUpConfigItem,
  BuyerReadinessRule,
  DemoValidationReport,
  FollowUpCategory,
  FollowUpHistoryEntry,
  FollowUpLevel,
  FollowUpRecord,
  FollowUpSelectionType,
  GarmentOrder,
  GpqUser,
  InspectionRecord,
  InspectionResult,
  InspectionStage,
  InspectionTypeOption,
  MonthlyCalendarSetting,
  MonthlyManagerReview,
  MonthlyPerformanceSnapshot,
  MonthlyRecognitionRule,
  MonthlyScoringConfig,
  OrderCategoryOption,
  PortalDatabase,
  ProductionHistoryRecord,
  ReadinessPath,
  ReadinessRuleVersion,
  ReadinessTypeDefinition,
  StandaloneInspectionRecord,
  WorkspaceMode,
} from './types/erp';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info';
}

export default function App() {
  const [workspaceMode, setWorkspaceMode] = React.useState<WorkspaceMode>(() =>
    getActiveWorkspaceMode()
  );
  const [db, setDb] = React.useState<PortalDatabase>(() =>
    loadDatabase(getActiveWorkspaceMode())
  );
  const [activeUserId, setActiveUserId] = React.useState<string>(() => {
    const initial = loadDatabase(getActiveWorkspaceMode());
    return (
      initial.users.find((u) => u.role === 'ADMIN_HEAD' && u.status === 'Active')?.id ||
      initial.users[0]?.id ||
      'usr-head-01'
    );
  });
  const [activeSection, setActiveSection] = React.useState<ActiveNavSection>(
    'dashboard-order-tracker'
  );

  // Demo Sandbox management state (strictly isolated from active Real DB)
  const [demoManagerOpen, setDemoManagerOpen] = React.useState(false);
  const [demoBusy, setDemoBusy] = React.useState(false);
  const [demoExistsOnServer, setDemoExistsOnServer] = React.useState(false);
  const [demoDbSnapshot, setDemoDbSnapshot] = React.useState<PortalDatabase | null>(
    () => (hasLocalDemoData() ? loadDatabase('DEMO') : null)
  );
  const [demoValidationReport, setDemoValidationReport] =
    React.useState<DemoValidationReport | null>(null);
  const [demoSeedCounter, setDemoSeedCounter] = React.useState(0);

  // Sync demoDbSnapshot cleanly outside state updater when active workspace is DEMO
  React.useEffect(() => {
    if (workspaceMode === 'DEMO' && db.orders.length > 0) {
      setDemoDbSnapshot(db);
    }
  }, [db, workspaceMode]);

  // Hydrate active workspace (Server -> IndexedDB -> localStorage) & inspect Demo server presence on mount
  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      const mode = getActiveWorkspaceMode();
      const serverRes = await fetchServerDatabase(mode);
      if (cancelled) return;
      if (serverRes.exists && serverRes.data) {
        setDb(serverRes.data);
        setActiveUserId((curr) =>
          serverRes.data!.users.some((u) => u.id === curr)
            ? curr
            : serverRes.data!.users.find((u) => u.role === 'ADMIN_HEAD')?.id ||
              serverRes.data!.users[0]?.id ||
              curr
        );
        if (mode === 'DEMO') {
          setDemoExistsOnServer(true);
          setDemoDbSnapshot(serverRes.data);
        }
      } else {
        const idbCached = await loadDatabaseFromIndexedDb(mode);
        if (cancelled) return;
        if (idbCached && idbCached.orders.length > 0) {
          setDb(idbCached);
          setActiveUserId((curr) =>
            idbCached.users.some((u) => u.id === curr)
              ? curr
              : idbCached.users.find((u) => u.role === 'ADMIN_HEAD')?.id ||
                idbCached.users[0]?.id ||
                curr
          );
          if (mode === 'DEMO') {
            setDemoDbSnapshot(idbCached);
          }
          await syncDatabaseToServer(idbCached, mode);
        } else if (mode === 'REAL') {
          await syncDatabaseToServer(loadDatabase('REAL'), 'REAL');
        }
      }

      if (mode === 'REAL') {
        const demoRes = await fetchServerDatabase('DEMO');
        if (!cancelled && demoRes.exists && demoRes.data) {
          setDemoExistsOnServer(true);
          setDemoDbSnapshot(demoRes.data);
        } else if (!cancelled) {
          const idbDemo = await loadDatabaseFromIndexedDb('DEMO');
          if (!cancelled && idbDemo && idbDemo.orders.length > 0) {
            setDemoDbSnapshot(idbDemo);
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const [ruleConfigFocus, setRuleConfigFocus] = React.useState<{
    buyerId: string;
    readinessTypeId: string;
  } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  // Order Entry Modal state
  const [orderModalOpen, setOrderModalOpen] = React.useState(false);
  const [editingOrder, setEditingOrder] = React.useState<GarmentOrder | null>(
    null
  );

  // Standalone Inspection Entry & Management state
  const [inspectionModalOpen, setInspectionModalOpen] = React.useState(false);
  const [editingInspection, setEditingInspection] =
    React.useState<StandaloneInspectionRecord | null>(null);
  const [viewingInspection, setViewingInspection] =
    React.useState<StandaloneInspectionRecord | null>(null);
  const [typeManagerOpen, setTypeManagerOpen] = React.useState(false);

  // Production History & Lot Management Modal State
  const [productionHistoryModalState, setProductionHistoryModalState] =
    React.useState<{
      open: boolean;
      editingRecord: ProductionHistoryRecord | null;
      buyerId?: string;
      orderId?: string;
      lotId?: string;
    }>({ open: false, editingRecord: null });

  const [lotManagerState, setLotManagerState] = React.useState<{
    open: boolean;
    orderId?: string;
  }>({ open: false });

  // Confirmation Dialog state
  const [confirmState, setConfirmState] = React.useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    destructive: boolean;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    destructive: true,
    onConfirm: () => {},
  });

  const [toast, setToast] = React.useState<ToastMessage | null>(null);

  const showToast = React.useCallback(
    (text: string, tone: 'success' | 'info' = 'success') => {
      const id = Date.now();
      setToast({ id, text, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3600);
    },
    []
  );

  const activeUser = React.useMemo(
    () => db.users.find((u) => u.id === activeUserId) || db.users[0],
    [db.users, activeUserId]
  );

  const commitDb = React.useCallback(
    (
      updater: (prev: PortalDatabase) => PortalDatabase,
      audit?: {
        action: AuditAction;
        entityType: AuditLogEntry['entityType'];
        entityLabel: string;
        details: string;
      }
    ) => {
      setDb((prev) => {
        const nextBase = updater(prev);
        const actor =
          nextBase.users.find((u) => u.id === activeUserId)?.fullName ||
          'GPQ Operator';
        const nextLogs = audit
          ? [
              {
                id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                timestamp: new Date().toISOString(),
                actorName: actor,
                ...audit,
              },
              ...nextBase.auditLogs,
            ]
          : nextBase.auditLogs;

        const nextEvaluations = computeReadinessSnapshots(
          nextBase.orders,
          nextBase.buyers,
          nextBase.readinessTypes,
          nextBase.buyerReadinessRules,
          nextBase.buyerFollowUpConfigs,
          nextBase.followUpRecords
        );

        const targetMode = prev.workspaceMode || workspaceMode;
        const saved = saveDatabase(
          {
            ...nextBase,
            orderReadinessEvaluations: nextEvaluations,
            auditLogs: nextLogs,
          },
          targetMode
        );
        return saved;
      });
    },
    [activeUserId, workspaceMode]
  );

  // Order + Lots Atomic CRUD
  const handleSaveOrderWithLots = (
    payload: SaveOrderWithLotsRequest,
    addAnother: boolean
  ): { ok: boolean; requiresQtyConfirmation?: boolean; error?: string } => {
    const isEdit = db.orders.some((o) => o.id === payload.order.id);
    const res = saveOrderWithLotsTransaction(db, payload, activeUser);
    if (!res.ok || !res.data || !res.order) {
      return {
        ok: false,
        requiresQtyConfirmation: res.requiresQtyConfirmation,
        error: res.error || 'Failed to save order and lot configuration.',
      };
    }

    const targetMode = db.workspaceMode || workspaceMode;
    const saved = saveDatabase(res.data, targetMode);
    setDb(saved);

    showToast(
      `Order ${res.order.orderNumber} ${isEdit ? 'updated' : 'saved'} (${
        payload.configureLots
          ? `${res.lots?.length || 0} lot(s)`
          : 'legacy schedule'
      }).`
    );
    if (!addAnother) {
      setOrderModalOpen(false);
      setEditingOrder(null);
    }
    return { ok: true };
  };

  const handleRequestDeleteOrder = (order: GarmentOrder) => {
    setConfirmState({
      open: true,
      title: `Delete Order ${order.orderNumber}?`,
      message: `This will permanently remove Order ${order.orderNumber} (${order.styleCode}), its inspection records, lot allocations, and follow-up sheet entries. This action is logged in the audit trail.`,
      confirmLabel: 'Delete Order',
      destructive: true,
      onConfirm: () => {
        commitDb(
          (prev) => ({
            ...prev,
            orders: prev.orders.filter((o) => o.id !== order.id),
            orderLots: (prev.orderLots || []).filter(
              (l) => l.orderId !== order.id
            ),
            followUpRecords: prev.followUpRecords.filter(
              (r) => r.orderId !== order.id
            ),
          }),
          {
            action: 'DELETE',
            entityType: 'Order',
            entityLabel: order.orderNumber,
            details: `Permanently deleted ${order.buyerName} · ${order.styleCode}`,
          }
        );
        setConfirmState((s) => ({ ...s, open: false }));
        showToast(`Deleted Order ${order.orderNumber}.`, 'info');
      },
    });
  };

  // Season, Product Group & Product Type Category Management (Admin only)
  const handleCreateOrderCategory = (
    type: 'season' | 'productGroup' | 'productType',
    rawName: string
  ): { ok: boolean; item?: OrderCategoryOption; error?: string } => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      return {
        ok: false,
        error: 'Only the Administrator can create new categories.',
      };
    }
    const cleanName = rawName.trim();
    if (!cleanName) {
      return { ok: false, error: 'Category name cannot be empty.' };
    }
    const existingList =
      type === 'season'
        ? db.seasonCategories
        : type === 'productGroup'
        ? db.productGroupCategories
        : db.productTypeCategories;
    const dup = existingList.find(
      (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) {
      return {
        ok: false,
        error: `"${dup.name}" already exists.`,
      };
    }

    const typeLabel =
      type === 'season'
        ? 'Season'
        : type === 'productGroup'
        ? 'Product Group'
        : 'Product Type';
    const prefix =
      type === 'season' ? 'sea' : type === 'productGroup' ? 'pg' : 'pt';
    const now = new Date().toISOString();
    const newItem: OrderCategoryOption = {
      id: `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      createdAt: now,
      updatedAt: now,
    };

    commitDb(
      (prev) => ({
        ...prev,
        seasonCategories:
          type === 'season'
            ? [...prev.seasonCategories, newItem]
            : prev.seasonCategories,
        productGroupCategories:
          type === 'productGroup'
            ? [...prev.productGroupCategories, newItem]
            : prev.productGroupCategories,
        productTypeCategories:
          type === 'productType'
            ? [...prev.productTypeCategories, newItem]
            : prev.productTypeCategories,
      }),
      {
        action: 'CREATE',
        entityType: 'OrderCategory',
        entityLabel: cleanName,
        details: `Created ${typeLabel} category "${cleanName}"`,
      }
    );
    showToast(`Added ${typeLabel} category "${cleanName}".`);
    return { ok: true, item: newItem };
  };

  const handleRenameOrderCategory = (
    type: 'season' | 'productGroup' | 'productType',
    id: string,
    rawNewName: string
  ): { ok: boolean; error?: string } => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      return {
        ok: false,
        error: 'Only the Administrator can rename categories.',
      };
    }
    const cleanName = rawNewName.trim();
    if (!cleanName) {
      return { ok: false, error: 'Category name cannot be empty.' };
    }
    const existingList =
      type === 'season'
        ? db.seasonCategories
        : type === 'productGroup'
        ? db.productGroupCategories
        : db.productTypeCategories;
    const target = existingList.find((c) => c.id === id);
    if (!target) {
      return { ok: false, error: 'Category not found.' };
    }
    const dup = existingList.find(
      (c) =>
        c.id !== id && c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) {
      return { ok: false, error: `"${dup.name}" already exists.` };
    }

    const typeLabel =
      type === 'season'
        ? 'Season'
        : type === 'productGroup'
        ? 'Product Group'
        : 'Product Type';
    const now = new Date().toISOString();
    commitDb(
      (prev) => ({
        ...prev,
        seasonCategories:
          type === 'season'
            ? prev.seasonCategories.map((c) =>
                c.id === id ? { ...c, name: cleanName, updatedAt: now } : c
              )
            : prev.seasonCategories,
        productGroupCategories:
          type === 'productGroup'
            ? prev.productGroupCategories.map((c) =>
                c.id === id ? { ...c, name: cleanName, updatedAt: now } : c
              )
            : prev.productGroupCategories,
        productTypeCategories:
          type === 'productType'
            ? prev.productTypeCategories.map((c) =>
                c.id === id ? { ...c, name: cleanName, updatedAt: now } : c
              )
            : prev.productTypeCategories,
      }),
      {
        action: 'UPDATE',
        entityType: 'OrderCategory',
        entityLabel: cleanName,
        details: `Renamed ${typeLabel} category from "${target.name}" to "${cleanName}"`,
      }
    );
    showToast(`Renamed category to "${cleanName}".`);
    return { ok: true };
  };

  const handleDeleteOrderCategory = (
    type: 'season' | 'productGroup' | 'productType',
    id: string
  ) => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      showToast('Only the Administrator can delete categories.', 'info');
      return;
    }
    const existingList =
      type === 'season'
        ? db.seasonCategories
        : type === 'productGroup'
        ? db.productGroupCategories
        : db.productTypeCategories;
    const target = existingList.find((c) => c.id === id);
    if (!target) return;

    const typeLabel =
      type === 'season'
        ? 'Season'
        : type === 'productGroup'
        ? 'Product Group'
        : 'Product Type';
    commitDb(
      (prev) => ({
        ...prev,
        seasonCategories:
          type === 'season'
            ? prev.seasonCategories.filter((c) => c.id !== id)
            : prev.seasonCategories,
        productGroupCategories:
          type === 'productGroup'
            ? prev.productGroupCategories.filter((c) => c.id !== id)
            : prev.productGroupCategories,
        productTypeCategories:
          type === 'productType'
            ? prev.productTypeCategories.filter((c) => c.id !== id)
            : prev.productTypeCategories,
      }),
      {
        action: 'DELETE',
        entityType: 'OrderCategory',
        entityLabel: target.name,
        details: `Deleted ${typeLabel} category "${target.name}" (existing order records preserved)`,
      }
    );
    showToast(`Deleted category "${target.name}".`, 'info');
  };

  const handleQuickUpdateInspection = (
    orderId: string,
    stage: InspectionStage,
    colorLineId: string,
    result: InspectionResult,
    failReason?: string
  ) => {
    const targetOrder = db.orders.find((o) => o.id === orderId);
    const targetColor = targetOrder?.colorLines.find((c) => c.id === colorLineId);
    if (!targetOrder || !targetColor) return;

    const today = new Date().toISOString().slice(0, 10);

    commitDb(
      (prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          const existingIdx = o.inspections.findIndex(
            (i) => i.stage === stage && i.colorLineId === colorLineId
          );
          const nextRec: InspectionRecord = {
            id:
              existingIdx >= 0
                ? o.inspections[existingIdx].id
                : `insp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            stage,
            colorLineId,
            colorName: targetColor.colorName,
            result,
            failReason: result === 'FAIL' ? failReason : undefined,
            inspectorId: activeUser.id,
            inspectedAt: today,
          };
          const updatedInspections =
            existingIdx >= 0
              ? o.inspections.map((item, idx) =>
                  idx === existingIdx ? nextRec : item
                )
              : [...o.inspections, nextRec];
          return {
            ...o,
            inspections: updatedInspections,
            updatedAt: new Date().toISOString(),
          };
        }),
      }),
      {
        action: 'UPDATE',
        entityType: 'Order',
        entityLabel: targetOrder.orderNumber,
        details: `${stage} inspection for ${targetColor.colorName} set to ${result}`,
      }
    );

    showToast(
      `${targetOrder.orderNumber} (${targetColor.colorName}) — ${stage}: ${result}`
    );
  };

  // Buyer CRUD
  const handleSaveBuyer = (buyer: Buyer, isNew: boolean) => {
    commitDb(
      (prev) => {
        const nextConfigs = isNew
          ? [
              ...prev.buyerFollowUpConfigs,
              ...createDefaultBuyerFollowUpConfig(
                buyer.id,
                DEFAULT_FOLLOWUP_CATEGORIES
              ),
            ]
          : prev.buyerFollowUpConfigs;

        return {
          ...prev,
          buyers: isNew
            ? [buyer, ...prev.buyers]
            : prev.buyers.map((b) => (b.id === buyer.id ? buyer : b)),
          orders: prev.orders.map((o) =>
            o.buyerId === buyer.id ? { ...o, buyerName: buyer.buyerName } : o
          ),
          buyerFollowUpConfigs: nextConfigs,
        };
      },
      {
        action: isNew ? 'CREATE' : 'UPDATE',
        entityType: 'Buyer',
        entityLabel: buyer.buyerCode,
        details: `${isNew ? 'Added' : 'Updated'} buyer profile ${buyer.buyerName}`,
      }
    );
    showToast(`Buyer ${buyer.buyerName} saved.`);
  };

  const handleQuickCreateBuyer = (payload: {
    buyerName: string;
    buyerCode: string;
    country: string;
    assignedGpqId: string;
  }): { ok: boolean; buyer?: Buyer; error?: string } => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      return {
        ok: false,
        error: 'Only the Administrator can create new buyers.',
      };
    }
    const cleanName = payload.buyerName.trim();
    const cleanCode = payload.buyerCode.trim().toUpperCase();
    if (!cleanName || !cleanCode) {
      return { ok: false, error: 'Buyer Name and Buyer Code are required.' };
    }
    const dup = db.buyers.find(
      (b) =>
        b.buyerName.trim().toLowerCase() === cleanName.toLowerCase() ||
        b.buyerCode.trim().toLowerCase() === cleanCode.toLowerCase()
    );
    if (dup) {
      return {
        ok: false,
        error: `Buyer "${dup.buyerName}" (${dup.buyerCode}) already exists.`,
      };
    }
    const now = new Date().toISOString();
    const newBuyer: Buyer = {
      id: `buy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      buyerCode: cleanCode,
      buyerName: cleanName,
      contactPerson: '',
      contactEmail: '',
      contactPhone: '',
      country: payload.country.trim() || 'International',
      assignedGpqId: payload.assignedGpqId || db.users[0]?.id || '',
      followUpSummary: 'Inspection-only buyer profile',
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };
    handleSaveBuyer(newBuyer, true);
    return { ok: true, buyer: newBuyer };
  };

  // Standalone Inspection Entry CRUD (Strictly isolated from GarmentOrder / FollowUpRecord)
  const handleSaveStandaloneInspection = (
    record: StandaloneInspectionRecord,
    addAnother: boolean
  ) => {
    const isEdit = db.standaloneInspections.some((r) => r.id === record.id);
    commitDb(
      (prev) => ({
        ...prev,
        standaloneInspections: isEdit
          ? prev.standaloneInspections.map((r) =>
              r.id === record.id ? record : r
            )
          : [record, ...prev.standaloneInspections],
      }),
      {
        action: isEdit ? 'UPDATE' : 'CREATE',
        entityType: 'InspectionRecord',
        entityLabel: `${record.orderNumber} / ${record.lotNumber}`,
        details: `${isEdit ? 'Updated' : 'Recorded'} ${record.inspectionTypeName} (${record.inspectionResult}) for ${record.buyerName}`,
      }
    );
    showToast(
      `${record.inspectionTypeName} (${record.inspectionResult}) ${
        isEdit ? 'updated' : 'saved'
      } for ${record.orderNumber} / ${record.lotNumber}.`
    );
    if (!addAnother) {
      setInspectionModalOpen(false);
      setEditingInspection(null);
    }
  };

  const handleDeleteStandaloneInspection = (
    record: StandaloneInspectionRecord
  ) => {
    setConfirmState({
      open: true,
      title: `Delete Inspection Record ${record.orderNumber} (${record.lotNumber})?`,
      message: `This permanently deletes this ${record.inspectionTypeName} (${record.inspectionResult}) inspection record and recalculates Dashboard 01 counts. Regular follow-up worksheets are not affected.`,
      confirmLabel: 'Delete Record',
      destructive: true,
      onConfirm: () => {
        commitDb(
          (prev) => ({
            ...prev,
            standaloneInspections: prev.standaloneInspections.filter(
              (r) => r.id !== record.id
            ),
          }),
          {
            action: 'DELETE',
            entityType: 'InspectionRecord',
            entityLabel: `${record.orderNumber} / ${record.lotNumber}`,
            details: `Deleted ${record.inspectionTypeName} (${record.inspectionResult}) for ${record.buyerName}`,
          }
        );
        setConfirmState((s) => ({ ...s, open: false }));
        showToast(
          `Deleted inspection record ${record.orderNumber} (${record.lotNumber}).`,
          'info'
        );
      },
    });
  };

  // Inspection Type Management (Admin only)
  const handleCreateInspectionType = (payload: {
    name: string;
    dashboardTile?: InspectionStage;
  }): { ok: boolean; error?: string } => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      return {
        ok: false,
        error: 'Only the Administrator can add inspection types.',
      };
    }
    const cleanName = payload.name.trim();
    if (!cleanName) {
      return { ok: false, error: 'Inspection Type name cannot be empty.' };
    }
    const dup = db.inspectionTypes.find(
      (t) => t.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) {
      return { ok: false, error: `"${dup.name}" already exists.` };
    }
    const now = new Date().toISOString();
    const maxOrder = db.inspectionTypes.reduce(
      (max, t) => Math.max(max, t.displayOrder),
      0
    );
    const newType: InspectionTypeOption = {
      id: `insp-type-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      dashboardTile: payload.dashboardTile,
      displayOrder: maxOrder + 1,
      active: true,
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    };
    commitDb(
      (prev) => ({
        ...prev,
        inspectionTypes: [...prev.inspectionTypes, newType],
      }),
      {
        action: 'CREATE',
        entityType: 'InspectionType',
        entityLabel: cleanName,
        details: `Created inspection type "${cleanName}"${
          payload.dashboardTile ? ` mapped to ${payload.dashboardTile}` : ''
        }`,
      }
    );
    showToast(`Added inspection type "${cleanName}".`);
    return { ok: true };
  };

  const handleUpdateInspectionType = (
    id: string,
    payload: { name: string; dashboardTile?: InspectionStage }
  ): { ok: boolean; error?: string } => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      return {
        ok: false,
        error: 'Only the Administrator can edit inspection types.',
      };
    }
    const cleanName = payload.name.trim();
    if (!cleanName) {
      return { ok: false, error: 'Inspection Type name cannot be empty.' };
    }
    const dup = db.inspectionTypes.find(
      (t) => t.id !== id && t.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) {
      return { ok: false, error: `"${dup.name}" already exists.` };
    }
    const now = new Date().toISOString();
    commitDb(
      (prev) => ({
        ...prev,
        inspectionTypes: prev.inspectionTypes.map((t) =>
          t.id === id
            ? {
                ...t,
                name: cleanName,
                dashboardTile: payload.dashboardTile,
                updatedAt: now,
              }
            : t
        ),
        standaloneInspections: prev.standaloneInspections.map((r) =>
          r.inspectionTypeId === id ? { ...r, inspectionTypeName: cleanName } : r
        ),
      }),
      {
        action: 'UPDATE',
        entityType: 'InspectionType',
        entityLabel: cleanName,
        details: `Updated inspection type "${cleanName}"`,
      }
    );
    showToast(`Updated inspection type "${cleanName}".`);
    return { ok: true };
  };

  const handleMoveInspectionType = (id: string, direction: 'up' | 'down') => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    commitDb(
      (prev) => {
        const sorted = [...prev.inspectionTypes].sort(
          (a, b) => a.displayOrder - b.displayOrder
        );
        const idx = sorted.findIndex((t) => t.id === id);
        if (idx === -1) return prev;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
        const next = [...sorted];
        const [moved] = next.splice(idx, 1);
        next.splice(swapIdx, 0, moved);
        const normalized = next.map((item, i) => ({
          ...item,
          displayOrder: i + 1,
          updatedAt: new Date().toISOString(),
        }));
        return { ...prev, inspectionTypes: normalized };
      },
      {
        action: 'UPDATE',
        entityType: 'InspectionType',
        entityLabel: id,
        details: `Reordered inspection type (${direction})`,
      }
    );
  };

  const handleToggleInspectionTypeActive = (id: string) => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    const target = db.inspectionTypes.find((t) => t.id === id);
    if (!target) return;
    const nextActive = !target.active;
    commitDb(
      (prev) => ({
        ...prev,
        inspectionTypes: prev.inspectionTypes.map((t) =>
          t.id === id
            ? { ...t, active: nextActive, updatedAt: new Date().toISOString() }
            : t
        ),
      }),
      {
        action: 'UPDATE',
        entityType: 'InspectionType',
        entityLabel: target.name,
        details: `${nextActive ? 'Activated' : 'Deactivated'} inspection type "${target.name}"`,
      }
    );
    showToast(
      `${target.name} ${nextActive ? 'activated' : 'deactivated'}.`,
      'info'
    );
  };

  // Phase 02: Follow-Up Records & Buyer-Wise Sheet Configuration (Order-Wise & Color-Wise)
  const handleSaveFollowUpRecord = (payload: {
    orderId: string;
    buyerId: string;
    categoryId: string;
    colorLineId?: string;
    followUpLevel: FollowUpLevel;
    date: string;
    comment: string;
    secondaryComment?: string;
    destinations: string[];
  }) => {
    const targetOrder = db.orders.find((o) => o.id === payload.orderId);
    const targetConfig = db.buyerFollowUpConfigs.find(
      (c) => c.buyerId === payload.buyerId && c.categoryId === payload.categoryId
    );
    const targetColorLine = payload.colorLineId
      ? targetOrder?.colorLines.find((l) => l.id === payload.colorLineId)
      : undefined;
    const now = new Date().toISOString();
    const isColorWise =
      payload.followUpLevel === 'COLOR_WISE' && Boolean(payload.colorLineId);

    commitDb(
      (prev) => {
        const existingIdx = prev.followUpRecords.findIndex((r) => {
          if (
            r.orderId !== payload.orderId ||
            r.buyerId !== payload.buyerId ||
            r.categoryId !== payload.categoryId
          ) {
            return false;
          }
          if (isColorWise) {
            return r.colorLineId === payload.colorLineId;
          }
          return !r.colorLineId && r.followUpLevel !== 'COLOR_WISE';
        });

        const prevRec =
          existingIdx >= 0 ? prev.followUpRecords[existingIdx] : undefined;
        const historyEntry: FollowUpHistoryEntry = {
          id: `fuh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          updatedAt: now,
          updatedByUserId: activeUser.id,
          updatedByUserName: activeUser.fullName,
          date: payload.date,
          comment: payload.comment,
          secondaryComment: payload.secondaryComment,
          destinations: [...payload.destinations],
          level: payload.followUpLevel,
          colorLineId: isColorWise ? payload.colorLineId : undefined,
          colorName: targetColorLine?.colorName,
        };

        const nextRecord: FollowUpRecord = {
          id: isColorWise
            ? `fur-${payload.orderId}-${payload.categoryId}-${payload.colorLineId}`
            : prevRec?.id || `fur-${payload.orderId}-${payload.categoryId}`,
          buyerId: payload.buyerId,
          orderId: payload.orderId,
          colorLineId: isColorWise ? payload.colorLineId : undefined,
          categoryId: payload.categoryId,
          followUpLevel: payload.followUpLevel,
          date: payload.date,
          comment: payload.comment,
          secondaryComment: payload.secondaryComment,
          destinations: payload.destinations,
          updatedByUserId: activeUser.id,
          updatedByUserName: activeUser.fullName,
          updatedAt: now,
          history: [historyEntry, ...(prevRec?.history || [])],
        };

        const nextRecords =
          existingIdx >= 0
            ? prev.followUpRecords.map((r, i) =>
                i === existingIdx ? nextRecord : r
              )
            : [...prev.followUpRecords, nextRecord];

        // Sync inspection-stage categories to Order Tracker inspection status
        const mappedStage = CATEGORY_TO_INSPECTION_STAGE[payload.categoryId];
        let nextOrders = prev.orders;
        if (mappedStage) {
          const upper = payload.comment.toUpperCase();
          const mappedResult: InspectionResult | null =
            upper === 'PASS' ? 'PASS' : upper === 'FAIL' ? 'FAIL' : null;
          if (mappedResult) {
            nextOrders = prev.orders.map((o) => {
              if (o.id !== payload.orderId) return o;
              const syncLine =
                (isColorWise &&
                  o.colorLines.find((l) => l.id === payload.colorLineId)) ||
                o.colorLines[0];
              if (!syncLine) return o;
              const inspIdx = o.inspections.findIndex(
                (i) => i.stage === mappedStage && i.colorLineId === syncLine.id
              );
              const syncedInsp: InspectionRecord = {
                id:
                  inspIdx >= 0
                    ? o.inspections[inspIdx].id
                    : `insp-sync-${Date.now()}-${syncLine.id}`,
                stage: mappedStage,
                colorLineId: syncLine.id,
                colorName: syncLine.colorName,
                result: mappedResult,
                failReason:
                  mappedResult === 'FAIL'
                    ? `${targetConfig?.name || mappedStage} marked Fail${
                        payload.secondaryComment
                          ? ` (${payload.secondaryComment})`
                          : ''
                      } in Buyer Follow-Up Sheet`
                    : undefined,
                inspectorId: activeUser.id,
                inspectedAt: payload.date || now.slice(0, 10),
              };
              const updatedInspections =
                inspIdx >= 0
                  ? o.inspections.map((it, idx) =>
                      idx === inspIdx ? syncedInsp : it
                    )
                  : [...o.inspections, syncedInsp];
              return { ...o, inspections: updatedInspections, updatedAt: now };
            });
          }
        }

        return {
          ...prev,
          orders: nextOrders,
          followUpRecords: nextRecords,
        };
      },
      {
        action: 'UPDATE',
        entityType: 'FollowUpRecord',
        entityLabel: targetOrder?.orderNumber || payload.orderId,
        details: `Updated ${targetConfig?.name || payload.categoryId} (${
          isColorWise
            ? `Color: ${targetColorLine?.colorName || payload.colorLineId}`
            : 'Order-Wise'
        }): ${payload.date ? `${payload.date} · ` : ''}${payload.comment}${
          payload.secondaryComment ? ` (${payload.secondaryComment})` : ''
        }`,
      }
    );

    showToast(
      `Saved ${targetConfig?.name || 'follow-up'}${
        targetColorLine ? ` (${targetColorLine.colorName})` : ''
      } for ${targetOrder?.orderNumber || 'order'}.`
    );
  };

  const handleClearFollowUpRecord = (
    orderId: string,
    buyerId: string,
    categoryId: string,
    colorLineId?: string
  ) => {
    const targetOrder = db.orders.find((o) => o.id === orderId);
    const targetConfig = db.buyerFollowUpConfigs.find(
      (c) => c.buyerId === buyerId && c.categoryId === categoryId
    );
    const now = new Date().toISOString();
    const mappedStage = CATEGORY_TO_INSPECTION_STAGE[categoryId];

    commitDb(
      (prev) => ({
        ...prev,
        orders: mappedStage
          ? prev.orders.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    inspections: o.inspections.filter((i) => {
                      if (
                        !(
                          i.stage === mappedStage &&
                          i.id.startsWith('insp-sync-')
                        )
                      ) {
                        return true;
                      }
                      if (colorLineId) {
                        return i.colorLineId !== colorLineId;
                      }
                      return false;
                    }),
                  }
                : o
            )
          : prev.orders,
        followUpRecords: prev.followUpRecords.map((r) => {
          const matchesTarget = colorLineId
            ? r.orderId === orderId &&
              r.buyerId === buyerId &&
              r.categoryId === categoryId &&
              r.colorLineId === colorLineId
            : r.orderId === orderId &&
              r.buyerId === buyerId &&
              r.categoryId === categoryId &&
              !r.colorLineId &&
              r.followUpLevel !== 'COLOR_WISE';

          if (!matchesTarget) return r;

          const clearedHistory: FollowUpHistoryEntry = {
            id: `fuh-clr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            updatedAt: now,
            updatedByUserId: activeUser.id,
            updatedByUserName: activeUser.fullName,
            date: '',
            comment: 'Cleared',
            destinations: [],
            level: colorLineId ? 'COLOR_WISE' : 'ORDER_WISE',
            colorLineId,
          };

          return {
            ...r,
            date: '',
            comment: '',
            secondaryComment: '',
            destinations: [],
            updatedByUserId: activeUser.id,
            updatedByUserName: activeUser.fullName,
            updatedAt: now,
            history: [clearedHistory, ...(r.history || [])],
          };
        }),
      }),
      {
        action: 'UPDATE',
        entityType: 'FollowUpRecord',
        entityLabel: targetOrder?.orderNumber || orderId,
        details: `Cleared follow-up entry for ${targetConfig?.name || categoryId}`,
      }
    );
    showToast(`Cleared ${targetConfig?.name || 'follow-up'} cell.`, 'info');
  };

  const handleAddDestinationOption = (
    buyerId: string,
    categoryId: string,
    newDestination: string
  ) => {
    commitDb(
      (prev) => ({
        ...prev,
        buyerFollowUpConfigs: prev.buyerFollowUpConfigs.map((cfg) => {
          if (cfg.buyerId !== buyerId || cfg.categoryId !== categoryId) return cfg;
          const current = cfg.destinationOptions || [];
          if (current.some((d) => d.toLowerCase() === newDestination.toLowerCase())) {
            return cfg;
          }
          return {
            ...cfg,
            destinationOptions: [...current, newDestination],
            updatedAt: new Date().toISOString(),
          };
        }),
      }),
      {
        action: 'UPDATE',
        entityType: 'FollowUpConfig',
        entityLabel: newDestination,
        details: `Added dynamic destination option "${newDestination}"`,
      }
    );
  };

  const handleAddFollowUpCategory = (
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
  ) => {
    const now = new Date().toISOString();
    const newCatId = `cat-custom-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;

    const newCategory: FollowUpCategory = {
      id: newCatId,
      name: payload.name,
      followUpLevel: payload.followUpLevel,
      dateEnabled: payload.dateEnabled,
      selectionType: payload.selectionType,
      multipleSelection: payload.multipleSelection,
      statusOptions: payload.statusOptions,
      secondaryOptions: payload.secondaryOptions,
      destinationOptions: payload.destinationOptions,
      isCustom: true,
      createdAt: now,
    };

    commitDb(
      (prev) => {
        const activeList = prev.buyerFollowUpConfigs
          .filter((c) => c.buyerId === buyerId && !c.archived)
          .sort((a, b) => a.position - b.position);

        const clampedIdx = Math.max(
          0,
          Math.min(activeList.length, payload.insertPosition - 1)
        );

        const newItem: BuyerFollowUpConfigItem = {
          id: `cfg-${buyerId}-${newCatId}`,
          buyerId,
          categoryId: newCatId,
          position: clampedIdx + 1,
          name: payload.name,
          followUpLevel: payload.followUpLevel,
          dateEnabled: payload.dateEnabled,
          selectionType: payload.selectionType,
          multipleSelection: payload.multipleSelection,
          statusOptions: payload.statusOptions,
          secondaryOptions: payload.secondaryOptions,
          destinationOptions: payload.destinationOptions,
          archived: false,
          updatedAt: now,
        };

        const reorderedActive = [...activeList];
        reorderedActive.splice(clampedIdx, 0, newItem);
        const normalizedActive = reorderedActive.map((item, idx) => ({
          ...item,
          position: idx + 1,
        }));

        const others = prev.buyerFollowUpConfigs.filter(
          (c) => !(c.buyerId === buyerId && !c.archived)
        );

        // Create blank records for existing orders of this buyer matching followUpLevel
        const buyerOrders = prev.orders.filter((o) => o.buyerId === buyerId);
        const blankNewRecords: FollowUpRecord[] = [];
        for (const o of buyerOrders) {
          if (payload.followUpLevel === 'COLOR_WISE') {
            for (const line of o.colorLines) {
              blankNewRecords.push({
                id: `fur-${o.id}-${newCatId}-${line.id}`,
                buyerId,
                orderId: o.id,
                colorLineId: line.id,
                categoryId: newCatId,
                followUpLevel: 'COLOR_WISE',
                date: '',
                comment: '',
                secondaryComment: '',
                destinations: [],
                updatedByUserId: '',
                updatedByUserName: '',
                updatedAt: '',
                history: [],
              });
            }
          } else {
            blankNewRecords.push({
              id: `fur-${o.id}-${newCatId}`,
              buyerId,
              orderId: o.id,
              categoryId: newCatId,
              followUpLevel: 'ORDER_WISE',
              date: '',
              comment: '',
              secondaryComment: '',
              destinations: [],
              updatedByUserId: '',
              updatedByUserName: '',
              updatedAt: '',
              history: [],
            });
          }
        }

        return {
          ...prev,
          followUpCategories: [...prev.followUpCategories, newCategory],
          buyerFollowUpConfigs: [...others, ...normalizedActive],
          followUpRecords: [...prev.followUpRecords, ...blankNewRecords],
        };
      },
      {
        action: 'CREATE',
        entityType: 'FollowUpConfig',
        entityLabel: payload.name,
        details: `Added ${
          payload.followUpLevel === 'COLOR_WISE' ? 'Color-Wise' : 'Order-Wise'
        } follow-up category at position #${payload.insertPosition}`,
      }
    );

    showToast(
      `Added ${
        payload.followUpLevel === 'COLOR_WISE' ? 'Color-Wise' : 'Order-Wise'
      } category "${payload.name}" at position #${payload.insertPosition}.`
    );
  };

  const handleUpdateFollowUpCategory = (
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
  ) => {
    const now = new Date().toISOString();
    commitDb(
      (prev) => {
        const target = prev.buyerFollowUpConfigs.find((c) => c.id === configId);
        if (!target) return prev;

        const updatedTarget: BuyerFollowUpConfigItem = {
          ...target,
          name: payload.name,
          followUpLevel: payload.followUpLevel,
          dateEnabled: payload.dateEnabled,
          selectionType: payload.selectionType,
          multipleSelection: payload.multipleSelection,
          statusOptions: payload.statusOptions,
          secondaryOptions: payload.secondaryOptions,
          destinationOptions: payload.destinationOptions,
          archived: !payload.active,
          updatedAt: now,
        };

        const activeWithoutTarget = prev.buyerFollowUpConfigs
          .filter(
            (c) => c.buyerId === target.buyerId && !c.archived && c.id !== configId
          )
          .sort((a, b) => a.position - b.position);

        let normalizedActive = activeWithoutTarget;
        if (payload.active) {
          const insertIdx = Math.max(
            0,
            Math.min(activeWithoutTarget.length, payload.targetPosition - 1)
          );
          const reordered = [...activeWithoutTarget];
          reordered.splice(insertIdx, 0, updatedTarget);
          normalizedActive = reordered.map((item, idx) => ({
            ...item,
            position: idx + 1,
          }));
        } else {
          normalizedActive = activeWithoutTarget.map((item, idx) => ({
            ...item,
            position: idx + 1,
          }));
        }

        const otherBuyersOrArchived = prev.buyerFollowUpConfigs.filter(
          (c) =>
            !(c.buyerId === target.buyerId && !c.archived) && c.id !== configId
        );

        const nextConfigs = payload.active
          ? [...otherBuyersOrArchived, ...normalizedActive]
          : [...otherBuyersOrArchived, updatedTarget, ...normalizedActive];

        // Optionally seed Color-Wise entries from existing Order-Wise records on explicit Admin confirmation
        let nextRecords = prev.followUpRecords;
        if (
          payload.followUpLevel === 'COLOR_WISE' &&
          payload.seedColorsFromOrderRecord
        ) {
          const existingColorKeys = new Set(
            prev.followUpRecords
              .filter(
                (r) =>
                  r.buyerId === target.buyerId &&
                  r.categoryId === target.categoryId &&
                  Boolean(r.colorLineId)
              )
              .map((r) => `${r.orderId}::${r.colorLineId}`)
          );

          const seededRecords: FollowUpRecord[] = [];
          const buyerOrders = prev.orders.filter(
            (o) => o.buyerId === target.buyerId
          );

          for (const order of buyerOrders) {
            const orderLevelRec = prev.followUpRecords.find(
              (r) =>
                r.buyerId === target.buyerId &&
                r.orderId === order.id &&
                r.categoryId === target.categoryId &&
                !r.colorLineId &&
                r.followUpLevel !== 'COLOR_WISE'
            );
            if (
              !orderLevelRec ||
              (!orderLevelRec.date &&
                !orderLevelRec.comment &&
                !orderLevelRec.secondaryComment &&
                orderLevelRec.destinations.length === 0)
            ) {
              continue;
            }

            for (const line of order.colorLines) {
              const key = `${order.id}::${line.id}`;
              if (existingColorKeys.has(key)) continue;
              seededRecords.push({
                id: `fur-${order.id}-${target.categoryId}-${line.id}`,
                buyerId: target.buyerId,
                orderId: order.id,
                colorLineId: line.id,
                categoryId: target.categoryId,
                followUpLevel: 'COLOR_WISE',
                date: orderLevelRec.date,
                comment: orderLevelRec.comment,
                secondaryComment: orderLevelRec.secondaryComment,
                destinations: [...orderLevelRec.destinations],
                updatedByUserId: activeUser.id,
                updatedByUserName: activeUser.fullName,
                updatedAt: now,
                history: [
                  {
                    id: `fuh-seed-${Date.now()}-${line.id}`,
                    updatedAt: now,
                    updatedByUserId: activeUser.id,
                    updatedByUserName: activeUser.fullName,
                    date: orderLevelRec.date,
                    comment: orderLevelRec.comment,
                    secondaryComment: orderLevelRec.secondaryComment,
                    destinations: [...orderLevelRec.destinations],
                    level: 'COLOR_WISE',
                    colorLineId: line.id,
                    colorName: line.colorName,
                  },
                ],
              });
            }
          }

          if (seededRecords.length > 0) {
            nextRecords = [...prev.followUpRecords, ...seededRecords];
          }
        }

        return {
          ...prev,
          buyerFollowUpConfigs: nextConfigs,
          followUpRecords: nextRecords,
        };
      },
      {
        action: 'UPDATE',
        entityType: 'FollowUpConfig',
        entityLabel: payload.name,
        details: `Updated category "${payload.name}" (${
          payload.followUpLevel === 'COLOR_WISE' ? 'Color-Wise' : 'Order-Wise'
        }, ${payload.active ? 'Active' : 'Inactive'}) — historical records preserved`,
      }
    );
    showToast(`Updated category "${payload.name}".`);
  };

  const handleMoveFollowUpCategory = (
    buyerId: string,
    configId: string,
    newPosition: number
  ) => {
    commitDb(
      (prev) => {
        const active = prev.buyerFollowUpConfigs
          .filter((c) => c.buyerId === buyerId && !c.archived)
          .sort((a, b) => a.position - b.position);

        const currentIdx = active.findIndex((c) => c.id === configId);
        if (currentIdx === -1) return prev;

        const [moved] = active.splice(currentIdx, 1);
        const targetIdx = Math.max(0, Math.min(active.length, newPosition - 1));
        active.splice(targetIdx, 0, moved);

        const normalized = active.map((item, idx) => ({
          ...item,
          position: idx + 1,
          updatedAt: new Date().toISOString(),
        }));

        const others = prev.buyerFollowUpConfigs.filter(
          (c) => !(c.buyerId === buyerId && !c.archived)
        );

        return {
          ...prev,
          buyerFollowUpConfigs: [...others, ...normalized],
        };
      },
      {
        action: 'UPDATE',
        entityType: 'FollowUpConfig',
        entityLabel: buyerId,
        details: `Reordered category column to position #${newPosition}`,
      }
    );
  };

  const handleDeleteOrArchiveFollowUpCategory = (
    item: BuyerFollowUpConfigItem,
    hasRecords: boolean
  ) => {
    setConfirmState({
      open: true,
      title: hasRecords
        ? `Archive "${item.name}"?`
        : `Delete "${item.name}"?`,
      message: hasRecords
        ? `This category already has saved order follow-up records. Archiving hides it from the active worksheet while preserving all historical data so it can be restored anytime.`
        : `No follow-up records are saved in "${item.name}" for this buyer. Remove it from this buyer's follow-up configuration?`,
      confirmLabel: hasRecords ? 'Archive Category' : 'Delete Category',
      destructive: !hasRecords,
      onConfirm: () => {
        commitDb(
          (prev) => {
            if (hasRecords) {
              const updated = prev.buyerFollowUpConfigs.map((c) =>
                c.id === item.id
                  ? { ...c, archived: true, updatedAt: new Date().toISOString() }
                  : c
              );
              const active = updated
                .filter((c) => c.buyerId === item.buyerId && !c.archived)
                .sort((a, b) => a.position - b.position)
                .map((c, idx) => ({ ...c, position: idx + 1 }));
              const others = updated.filter(
                (c) => !(c.buyerId === item.buyerId && !c.archived)
              );
              return { ...prev, buyerFollowUpConfigs: [...others, ...active] };
            } else {
              const remaining = prev.buyerFollowUpConfigs.filter(
                (c) => c.id !== item.id
              );
              const active = remaining
                .filter((c) => c.buyerId === item.buyerId && !c.archived)
                .sort((a, b) => a.position - b.position)
                .map((c, idx) => ({ ...c, position: idx + 1 }));
              const others = remaining.filter(
                (c) => !(c.buyerId === item.buyerId && !c.archived)
              );
              return { ...prev, buyerFollowUpConfigs: [...others, ...active] };
            }
          },
          {
            action: 'DELETE',
            entityType: 'FollowUpConfig',
            entityLabel: item.name,
            details: hasRecords
              ? 'Archived category (historical records preserved)'
              : 'Removed unused category from buyer configuration',
          }
        );
        setConfirmState((s) => ({ ...s, open: false }));
        showToast(
          hasRecords
            ? `Archived "${item.name}" (data preserved).`
            : `Removed "${item.name}".`,
          'info'
        );
      },
    });
  };

  const handleRestoreArchivedFollowUpCategory = (configId: string) => {
    commitDb(
      (prev) => {
        const target = prev.buyerFollowUpConfigs.find((c) => c.id === configId);
        if (!target) return prev;
        const activeCount = prev.buyerFollowUpConfigs.filter(
          (c) => c.buyerId === target.buyerId && !c.archived
        ).length;
        return {
          ...prev,
          buyerFollowUpConfigs: prev.buyerFollowUpConfigs.map((c) =>
            c.id === configId
              ? {
                  ...c,
                  archived: false,
                  position: activeCount + 1,
                  updatedAt: new Date().toISOString(),
                }
              : c
          ),
        };
      },
      {
        action: 'RESTORE',
        entityType: 'FollowUpConfig',
        entityLabel: configId,
        details: 'Restored archived follow-up category to active sheet',
      }
    );
    showToast('Restored archived category.');
  };

  const handleSyncDefaultCategories = (buyerId: string) => {
    commitDb(
      (prev) => {
        const existingCatIds = new Set(
          prev.buyerFollowUpConfigs
            .filter((c) => c.buyerId === buyerId)
            .map((c) => c.categoryId)
        );
        const missingDefaults = DEFAULT_FOLLOWUP_CATEGORIES.filter(
          (d) => !existingCatIds.has(d.id)
        );
        if (missingDefaults.length === 0) return prev;

        const currentActiveCount = prev.buyerFollowUpConfigs.filter(
          (c) => c.buyerId === buyerId && !c.archived
        ).length;
        const now = new Date().toISOString();

        const addedConfigs: BuyerFollowUpConfigItem[] = missingDefaults.map(
          (cat, i) => ({
            id: `cfg-${buyerId}-${cat.id}`,
            buyerId,
            categoryId: cat.id,
            position: currentActiveCount + i + 1,
            name: cat.name,
            dateEnabled: cat.dateEnabled,
            selectionType: cat.selectionType,
            multipleSelection: cat.multipleSelection,
            statusOptions: [...cat.statusOptions],
            secondaryOptions: cat.secondaryOptions
              ? [...cat.secondaryOptions]
              : undefined,
            destinationOptions: cat.destinationOptions
              ? [...cat.destinationOptions]
              : undefined,
            archived: false,
            updatedAt: now,
          })
        );

        return {
          ...prev,
          buyerFollowUpConfigs: [...prev.buyerFollowUpConfigs, ...addedConfigs],
        };
      },
      {
        action: 'RESTORE',
        entityType: 'FollowUpConfig',
        entityLabel: buyerId,
        details: 'Synced missing default follow-up categories',
      }
    );
    showToast('Missing default categories restored to buyer sheet.');
  };

  const handleUpdateOrderRemarks = (orderId: string, remarks: string) => {
    const target = db.orders.find((o) => o.id === orderId);
    if (!target) return;
    commitDb(
      (prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? { ...o, followUpRemarks: remarks, updatedAt: new Date().toISOString() }
            : o
        ),
      }),
      {
        action: 'UPDATE',
        entityType: 'Order',
        entityLabel: target.orderNumber,
        details: 'Updated buyer follow-up sheet remarks',
      }
    );
    showToast(`Follow-up remarks saved for ${target.orderNumber}.`);
  };

  // Buyer-Wise Readiness Rule Engine CRUD & Versioning (Admin only)
  const handleSaveReadinessRule = (payload: {
    buyerId: string;
    readinessTypeId: string;
    paths: ReadinessPath[];
    changeSummary: string;
    activateOnSave: boolean;
  }): { ok: boolean; error?: string } => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      return { ok: false, error: 'Only the Administrator can configure readiness rules.' };
    }
    const issues = validateBuyerReadinessRule(
      payload.paths,
      payload.buyerId,
      db.buyerFollowUpConfigs
    );
    if (issues.length > 0) {
      return { ok: false, error: issues[0].message };
    }

    const buyer = db.buyers.find((b) => b.id === payload.buyerId);
    const rt = db.readinessTypes.find((t) => t.id === payload.readinessTypeId);
    const now = new Date().toISOString();
    const existing = db.buyerReadinessRules.find(
      (r) =>
        r.buyerId === payload.buyerId &&
        r.readinessTypeId === payload.readinessTypeId
    );
    const nextVersion = existing ? existing.currentVersion + 1 : 1;
    const ruleId =
      existing?.id || `rule-${payload.buyerId}-${payload.readinessTypeId}`;

    const nextRule: BuyerReadinessRule = {
      id: ruleId,
      buyerId: payload.buyerId,
      readinessTypeId: payload.readinessTypeId,
      currentVersion: nextVersion,
      publicationStatus: payload.activateOnSave ? 'PUBLISHED' : 'INACTIVE',
      active: payload.activateOnSave,
      paths: payload.paths,
      createdByUserId: existing?.createdByUserId || activeUser.id,
      createdByUserName: existing?.createdByUserName || activeUser.fullName,
      createdAt: existing?.createdAt || now,
      updatedByUserId: activeUser.id,
      updatedByUserName: activeUser.fullName,
      updatedAt: now,
    };

    const versionRecord: ReadinessRuleVersion = {
      id: `ver-${ruleId}-v${nextVersion}-${Date.now()}`,
      ruleId,
      buyerId: payload.buyerId,
      readinessTypeId: payload.readinessTypeId,
      version: nextVersion,
      publicationStatus: nextRule.publicationStatus,
      previousConfigSnapshot: existing ? existing.paths : null,
      newConfigSnapshot: payload.paths,
      changeSummary: payload.changeSummary,
      createdByUserId: nextRule.createdByUserId,
      createdByUserName: nextRule.createdByUserName,
      modifiedByUserId: activeUser.id,
      modifiedByUserName: activeUser.fullName,
      createdAt: now,
    };

    commitDb(
      (prev) => ({
        ...prev,
        buyerReadinessRules: existing
          ? prev.buyerReadinessRules.map((r) => (r.id === ruleId ? nextRule : r))
          : [...prev.buyerReadinessRules, nextRule],
        readinessRuleVersions: [versionRecord, ...prev.readinessRuleVersions],
      }),
      {
        action: existing ? 'UPDATE' : 'CREATE',
        entityType: 'ReadinessRule',
        entityLabel: `${buyer?.buyerName || payload.buyerId} · ${
          rt?.name || payload.readinessTypeId
        }`,
        details: `Published rule v${nextVersion}: ${payload.changeSummary}`,
      }
    );

    showToast(
      `Published ${rt?.name || 'Readiness'} rule v${nextVersion} for ${
        buyer?.buyerName || 'buyer'
      }.`
    );
    return { ok: true };
  };

  const handleToggleReadinessRuleActive = (ruleId: string, nextActive: boolean) => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    const existing = db.buyerReadinessRules.find((r) => r.id === ruleId);
    if (!existing) return;
    const buyer = db.buyers.find((b) => b.id === existing.buyerId);
    const rt = db.readinessTypes.find((t) => t.id === existing.readinessTypeId);
    const now = new Date().toISOString();

    commitDb(
      (prev) => ({
        ...prev,
        buyerReadinessRules: prev.buyerReadinessRules.map((r) =>
          r.id === ruleId
            ? {
                ...r,
                active: nextActive,
                publicationStatus: nextActive ? 'PUBLISHED' : 'INACTIVE',
                updatedByUserId: activeUser.id,
                updatedByUserName: activeUser.fullName,
                updatedAt: now,
              }
            : r
        ),
      }),
      {
        action: 'UPDATE',
        entityType: 'ReadinessRule',
        entityLabel: `${buyer?.buyerName || existing.buyerId} · ${
          rt?.name || existing.readinessTypeId
        }`,
        details: `${nextActive ? 'Activated' : 'Deactivated'} rule v${
          existing.currentVersion
        } (history preserved)`,
      }
    );
    showToast(
      `${rt?.name || 'Rule'} ${nextActive ? 'activated' : 'deactivated'} for ${
        buyer?.buyerName || 'buyer'
      }.`,
      'info'
    );
  };

  const handleCreateReadinessType = (payload: {
    name: string;
    readyLabel: string;
    notReadyLabel: string;
    description: string;
  }): { ok: boolean; item?: ReadinessTypeDefinition; error?: string } => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      return { ok: false, error: 'Only the Administrator can create readiness types.' };
    }
    const cleanName = payload.name.trim();
    if (!cleanName) {
      return { ok: false, error: 'Readiness Type Name is required.' };
    }
    const dup = db.readinessTypes.find(
      (t) => t.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) {
      return { ok: false, error: `"${dup.name}" already exists.` };
    }

    const now = new Date().toISOString();
    const maxOrder = db.readinessTypes.reduce(
      (max, t) => Math.max(max, t.displayOrder),
      0
    );
    const item: ReadinessTypeDefinition = {
      id: `rt-custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      code: cleanName
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_|_$/g, ''),
      name: cleanName,
      readyLabel: payload.readyLabel.trim() || cleanName,
      notReadyLabel: payload.notReadyLabel.trim() || `Not ${cleanName}`,
      description: payload.description.trim(),
      isSystemDefault: false,
      active: true,
      displayOrder: maxOrder + 1,
      createdAt: now,
      updatedAt: now,
    };

    commitDb(
      (prev) => ({
        ...prev,
        readinessTypes: [...prev.readinessTypes, item],
      }),
      {
        action: 'CREATE',
        entityType: 'ReadinessType',
        entityLabel: cleanName,
        details: `Created custom Readiness Type "${cleanName}"`,
      }
    );
    showToast(`Added Readiness Type "${cleanName}".`);
    return { ok: true, item };
  };

  const handleCopyReadinessRulesFromBuyer = (
    sourceBuyerId: string,
    targetBuyerId: string,
    overwriteExisting: boolean
  ): { ok: boolean; copiedCount: number; error?: string } => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      return { ok: false, copiedCount: 0, error: 'Admin role required.' };
    }
    const sourceRules = db.buyerReadinessRules.filter(
      (r) => r.buyerId === sourceBuyerId
    );
    if (sourceRules.length === 0) {
      return {
        ok: false,
        copiedCount: 0,
        error: 'Selected source buyer has no readiness rules to copy.',
      };
    }

    const sourceBuyer = db.buyers.find((b) => b.id === sourceBuyerId);
    const targetBuyer = db.buyers.find((b) => b.id === targetBuyerId);
    const now = new Date().toISOString();
    let copiedCount = 0;

    commitDb(
      (prev) => {
        const nextRules = [...prev.buyerReadinessRules];
        const nextVersions = [...prev.readinessRuleVersions];

        for (const src of sourceRules) {
          const existingIdx = nextRules.findIndex(
            (r) =>
              r.buyerId === targetBuyerId &&
              r.readinessTypeId === src.readinessTypeId
          );
          if (existingIdx >= 0 && !overwriteExisting) continue;

          const prevRule = existingIdx >= 0 ? nextRules[existingIdx] : undefined;
          const nextVer = prevRule ? prevRule.currentVersion + 1 : 1;
          const newRuleId =
            prevRule?.id || `rule-${targetBuyerId}-${src.readinessTypeId}`;
          const clonedPaths: ReadinessPath[] = JSON.parse(JSON.stringify(src.paths));

          const newRule: BuyerReadinessRule = {
            id: newRuleId,
            buyerId: targetBuyerId,
            readinessTypeId: src.readinessTypeId,
            currentVersion: nextVer,
            publicationStatus: src.publicationStatus,
            active: src.active,
            paths: clonedPaths,
            createdByUserId: prevRule?.createdByUserId || activeUser.id,
            createdByUserName: prevRule?.createdByUserName || activeUser.fullName,
            createdAt: prevRule?.createdAt || now,
            updatedByUserId: activeUser.id,
            updatedByUserName: activeUser.fullName,
            updatedAt: now,
          };

          if (existingIdx >= 0) {
            nextRules[existingIdx] = newRule;
          } else {
            nextRules.push(newRule);
          }

          nextVersions.unshift({
            id: `ver-${newRuleId}-v${nextVer}-${Date.now()}`,
            ruleId: newRuleId,
            buyerId: targetBuyerId,
            readinessTypeId: src.readinessTypeId,
            version: nextVer,
            publicationStatus: newRule.publicationStatus,
            previousConfigSnapshot: prevRule ? prevRule.paths : null,
            newConfigSnapshot: clonedPaths,
            changeSummary: `Copied explicitly from ${
              sourceBuyer?.buyerName || sourceBuyerId
            } (v${src.currentVersion})`,
            createdByUserId: newRule.createdByUserId,
            createdByUserName: newRule.createdByUserName,
            modifiedByUserId: activeUser.id,
            modifiedByUserName: activeUser.fullName,
            createdAt: now,
          });
          copiedCount += 1;
        }

        return {
          ...prev,
          buyerReadinessRules: nextRules,
          readinessRuleVersions: nextVersions,
        };
      },
      {
        action: 'CREATE',
        entityType: 'ReadinessRule',
        entityLabel: targetBuyer?.buyerName || targetBuyerId,
        details: `Copied ${copiedCount} readiness rule(s) from ${
          sourceBuyer?.buyerName || sourceBuyerId
        }`,
      }
    );

    if (copiedCount > 0) {
      showToast(
        `Copied ${copiedCount} readiness rule(s) to ${
          targetBuyer?.buyerName || 'buyer'
        }.`
      );
    }
    return { ok: true, copiedCount };
  };

  const handleRestoreReadinessRuleVersion = (version: ReadinessRuleVersion) => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    handleSaveReadinessRule({
      buyerId: version.buyerId,
      readinessTypeId: version.readinessTypeId,
      paths: JSON.parse(JSON.stringify(version.newConfigSnapshot)),
      changeSummary: `Restored configuration from v${version.version}`,
      activateOnSave: true,
    });
  };

  const handleAddMissingCategoryToBuyer = (
    buyerId: string,
    category: FollowUpCategory
  ) => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    const now = new Date().toISOString();
    commitDb(
      (prev) => {
        const alreadyHas = prev.buyerFollowUpConfigs.some(
          (c) => c.buyerId === buyerId && c.categoryId === category.id
        );
        const activeCount = prev.buyerFollowUpConfigs.filter(
          (c) => c.buyerId === buyerId && !c.archived
        ).length;

        const nextConfigs = alreadyHas
          ? prev.buyerFollowUpConfigs.map((c) =>
              c.buyerId === buyerId && c.categoryId === category.id
                ? { ...c, archived: false, position: activeCount + 1, updatedAt: now }
                : c
            )
          : [
              ...prev.buyerFollowUpConfigs,
              {
                id: `cfg-${buyerId}-${category.id}`,
                buyerId,
                categoryId: category.id,
                position: activeCount + 1,
                name: category.name,
                followUpLevel: category.followUpLevel || 'ORDER_WISE',
                dateEnabled: category.dateEnabled,
                selectionType: category.selectionType,
                multipleSelection: category.multipleSelection,
                statusOptions: [...category.statusOptions],
                secondaryOptions: category.secondaryOptions
                  ? [...category.secondaryOptions]
                  : undefined,
                destinationOptions: category.destinationOptions
                  ? [...category.destinationOptions]
                  : undefined,
                archived: false,
                updatedAt: now,
              },
            ];

        const nextCategories = prev.followUpCategories.some(
          (c) => c.id === category.id
        )
          ? prev.followUpCategories
          : [...prev.followUpCategories, category];

        return {
          ...prev,
          followUpCategories: nextCategories,
          buyerFollowUpConfigs: nextConfigs,
        };
      },
      {
        action: 'UPDATE',
        entityType: 'FollowUpConfig',
        entityLabel: category.name,
        details: `Added/restored "${category.name}" to buyer follow-up sheet for readiness rule compatibility`,
      }
    );
    showToast(`Added "${category.name}" to buyer's Follow-Up Sheet.`);
  };

  // GPQ Users CRUD
  const handleSaveUser = (user: GpqUser, isNew: boolean) => {
    commitDb(
      (prev) => ({
        ...prev,
        users: isNew
          ? [...prev.users, user]
          : prev.users.map((u) => (u.id === user.id ? user : u)),
      }),
      {
        action: isNew ? 'CREATE' : 'UPDATE',
        entityType: 'User',
        entityLabel: user.employeeId,
        details: `${isNew ? 'Created' : 'Updated'} GPQ profile for ${user.fullName}`,
      }
    );
    showToast(`GPQ profile ${user.fullName} saved.`);
  };

  const handleToggleUserStatus = (user: GpqUser) => {
    const nextStatus = user.status === 'Active' ? 'Inactive' : 'Active';
    commitDb(
      (prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === user.id
            ? { ...u, status: nextStatus, updatedAt: new Date().toISOString() }
            : u
        ),
      }),
      {
        action: 'UPDATE',
        entityType: 'User',
        entityLabel: user.employeeId,
        details: `Set account status to ${nextStatus}`,
      }
    );
    showToast(`${user.fullName} is now ${nextStatus}.`, 'info');
  };

  // Local Storage Folder & Backup / Restore
  const handleDesignateFolder = async () => {
    const res = await designateLocalFolder(db);
    if (res.ok && res.folderName) {
      commitDb(
        (prev) => ({
          ...prev,
          storageFolderLabel: `Local Folder: ${res.folderName}`,
        }),
        {
          action: 'BACKUP',
          entityType: 'Database',
          entityLabel: res.folderName,
          details: `Bound local computer folder "${res.folderName}" for auto-sync`,
        }
      );
      showToast(`Auto-sync linked to folder "${res.folderName}".`);
    } else if (res.error) {
      showToast(res.error, 'info');
    }
  };

  const handleDownloadBackup = async () => {
    const res = await downloadFullBackupBundle(db, true);
    commitDb((prev) => prev, {
      action: 'BACKUP',
      entityType: 'Database',
      entityLabel: res.fileName,
      details: `Exported ${
        res.includesUploads ? 'full portal bundle (REAL, DEMO & uploads)' : 'workspace JSON snapshot'
      } (${db.orders.length} orders, ${db.buyers.length} buyers)`,
    });
    showToast(`Downloaded backup file ${res.fileName}.`);
  };

  const handleExportDesktopBackupFolder = async () => {
    const res = await exportBackupToDesktopFolder(true);
    if (res.canceled) return;
    if (!res.ok) {
      showToast(res.error || 'Failed to export backup folder.', 'info');
      return;
    }
    commitDb((prev) => prev, {
      action: 'BACKUP',
      entityType: 'Database',
      entityLabel: res.folderName || 'Desktop Folder Backup',
      details: `Exported full desktop backup (REAL, DEMO, uploads & settings) to ${res.backupFolderPath}`,
    });
    showToast(`Full backup exported to ${res.backupFolderPath}.`);
  };

  const handleRestoreDesktopBackupFolder = async () => {
    const check = await inspectDesktopBackupFolder();
    if (check.canceled) return;
    if (!check.valid || !check.sourceDir) {
      showToast(check.error || 'Selected folder is not a valid GPQ Portal backup.', 'info');
      return;
    }
    const realOrders = check.summary?.real?.orders || 0;
    const demoOrders = check.summary?.demo?.orders || 0;
    const uploads = check.summary?.uploadFilesCount || 0;

    setConfirmState({
      open: true,
      title: 'Restore Full GPQ Portal From Backup Folder?',
      message: `Validated backup folder "${check.sourceDir}" (REAL: ${realOrders} orders, DEMO: ${demoOrders} orders, Uploads: ${uploads} files). A pre-restore safety snapshot will be saved automatically before restoring.`,
      confirmLabel: 'Create Safety Backup & Restore',
      destructive: false,
      onConfirm: () => {
        setConfirmState((s) => ({ ...s, open: false }));
        void (async () => {
          const restored = await executeValidatedBackupRestore({
            sourceDir: check.sourceDir,
            targetWorkspace: workspaceMode,
          });
          if (!restored.ok) {
            showToast(restored.error || 'Restore failed.', 'info');
            return;
          }
          const activeRestored =
            workspaceMode === 'DEMO'
              ? restored.demoDatabase || restored.realDatabase
              : restored.realDatabase;
          if (activeRestored) {
            setDb(activeRestored);
            setActiveUserId(activeRestored.users[0]?.id || activeUserId);
          }
          if (restored.demoDatabase) {
            setDemoDbSnapshot(restored.demoDatabase);
            setDemoExistsOnServer(true);
          }
          showToast(
            `Restored backup cleanly (${restored.restoredUploads || 0} uploaded files). Pre-restore safety snapshot saved.`
          );
        })();
      },
    });
  };

  const handleRestoreBackupFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const rawText = reader.result;
      void (async () => {
        const check = await inspectBackupJsonText(rawText);
        if (!check.valid) {
          showToast(check.error || 'Invalid backup file.', 'info');
          return;
        }

        const realOrders = check.summary?.real?.orders || 0;
        const realBuyers = check.summary?.real?.buyers || 0;
        const realUsers = check.summary?.real?.users || 0;
        const demoOrders = check.summary?.demo?.orders || 0;
        const uploadFilesCount = check.summary?.uploadFilesCount || 0;

        setConfirmState({
          open: true,
          title:
            check.format === 'full-bundle-v2'
              ? 'Restore Full GPQ Portal Backup Bundle?'
              : 'Restore Workspace From Backup?',
          message:
            check.format === 'full-bundle-v2'
              ? `Validated full bundle "${file.name}" (REAL: ${realOrders} orders, DEMO: ${demoOrders} orders, Uploads: ${uploadFilesCount} files). A pre-restore safety backup will be created automatically before restoring.`
              : `This will replace ${workspaceMode} workspace records with ${realOrders} orders, ${realBuyers} buyers, and ${realUsers} GPQ profiles from "${file.name}" after creating an automatic safety backup.`,
          confirmLabel: 'Create Safety Backup & Restore',
          destructive: false,
          onConfirm: () => {
            setConfirmState((s) => ({ ...s, open: false }));
            void (async () => {
              if (check.rawBundle) {
                const backendRes = await executeValidatedBackupRestore({
                  rawBundle: check.rawBundle,
                  targetWorkspace: workspaceMode,
                });
                if (backendRes.ok) {
                  const activeRestored =
                    workspaceMode === 'DEMO'
                      ? backendRes.demoDatabase || backendRes.realDatabase
                      : backendRes.realDatabase;
                  if (activeRestored) {
                    setDb(activeRestored);
                    setActiveUserId(activeRestored.users[0]?.id || activeUserId);
                  }
                  if (backendRes.demoDatabase) {
                    setDemoDbSnapshot(backendRes.demoDatabase);
                    setDemoExistsOnServer(true);
                  }
                  showToast('Database restored successfully with automatic pre-restore safety backup.');
                  return;
                }
              }

              // Offline single-file fallback when backend is unreachable
              const fallbackCheck = validateBackupPayload(rawText);
              if (!fallbackCheck.valid || !fallbackCheck.data) {
                showToast(fallbackCheck.error || 'Unable to restore backup offline.', 'info');
                return;
              }
              const restored = fallbackCheck.data;
              const updated = saveDatabase(
                {
                  ...restored,
                  storageFolderLabel: `Restored: ${file.name}`,
                  auditLogs: [
                    {
                      id: `aud-${Date.now()}`,
                      timestamp: new Date().toISOString(),
                      actorName: activeUser.fullName,
                      action: 'RESTORE',
                      entityType: 'Database',
                      entityLabel: file.name,
                      details: `Restored ${restored.orders.length} orders and ${restored.buyers.length} buyers`,
                    },
                    ...restored.auditLogs,
                  ],
                },
                workspaceMode
              );
              setDb(updated);
              setActiveUserId(updated.users[0]?.id || activeUserId);
              showToast('Database restored successfully from backup.');
            })();
          },
        });
      })();
    };
    reader.readAsText(file);
  };

  const handleClearDemoData = () => {
    setConfirmState({
      open: true,
      title: 'Clear Demonstration Preview Records?',
      message:
        'This removes only the initial demonstration orders, buyers, and activities while preserving all live records you have entered.',
      confirmLabel: 'Clear Demo Data',
      destructive: true,
      onConfirm: () => {
        commitDb(
          (prev) => {
            const keptBuyers = prev.buyers.filter((b) => !b.isDemo);
            const keptBuyerIds = new Set(keptBuyers.map((b) => b.id));
            const keptOrders = prev.orders.filter((o) => !o.isDemo);
            const keptOrderIds = new Set(keptOrders.map((o) => o.id));
            return {
              ...prev,
              orders: keptOrders,
              buyers: keptBuyers,
              activities: prev.activities.filter((a) => !a.isDemo),
              followUpRecords: prev.followUpRecords.filter((r) =>
                keptOrderIds.has(r.orderId)
              ),
              buyerReadinessRules: prev.buyerReadinessRules.filter((r) =>
                keptBuyerIds.has(r.buyerId)
              ),
              readinessRuleVersions: prev.readinessRuleVersions.filter((v) =>
                keptBuyerIds.has(v.buyerId)
              ),
            };
          },
          {
            action: 'DELETE',
            entityType: 'Database',
            entityLabel: 'Demo Seed Data',
            details: 'Cleared demonstration preview records for live production use',
          }
        );
        setConfirmState((s) => ({ ...s, open: false }));
        showToast('Demonstration records cleared.', 'info');
      },
    });
  };

  const handleRestoreDemoSeed = () => {
    setConfirmState({
      open: true,
      title: 'Reload Starter Seed Records?',
      message:
        'This restores the compact starter workspace (4 buyers, initial orders, 4 GPQ accounts) in your current workspace. Download a backup first if you want to save existing edits.',
      confirmLabel: 'Reload Starter Seed',
      destructive: false,
      onConfirm: () => {
        const seed = createDemoSeedDatabase();
        const saved = saveDatabase(seed, workspaceMode);
        setDb(saved);
        setActiveUserId(saved.users[0].id);
        setConfirmState((s) => ({ ...s, open: false }));
        showToast('Starter seed dataset reloaded.');
      },
    });
  };

  // =========================================================================
  // ISOLATED DEMO ENVIRONMENT HANDLERS (Never touches REAL Database!)
  // =========================================================================
  const getRealDbSnapshotForValidation = async (): Promise<PortalDatabase | null> => {
    if (workspaceMode === 'REAL') return db;
    const serverReal = await fetchServerDatabase('REAL');
    if (serverReal.exists && serverReal.data) return serverReal.data;
    return loadDatabase('REAL');
  };

  const executeGenerateDemoData = async (isRegenerate: boolean) => {
    setDemoBusy(true);
    try {
      const nextOffset = isRegenerate
        ? 20261211 + (demoSeedCounter + 1) * 7919
        : 20261211;
      if (isRegenerate) setDemoSeedCounter((c) => c + 1);

      const generated = createComprehensiveDemoDatabase(nextOffset);
      const savedDemo = saveDatabase(generated, 'DEMO');
      await syncDatabaseToServer(savedDemo, 'DEMO');

      const realSnapshot = await getRealDbSnapshotForValidation();
      const report = validateDemoDatabase(savedDemo, realSnapshot);

      setDemoDbSnapshot(savedDemo);
      setDemoExistsOnServer(true);
      setDemoValidationReport(report);

      if (workspaceMode === 'DEMO') {
        setDb(savedDemo);
        setActiveUserId(
          savedDemo.users.find((u) => u.role === 'ADMIN_HEAD')?.id ||
            savedDemo.users[0].id
        );
      }

      showToast(
        `Demo Environment ${isRegenerate ? 'regenerated' : 'generated'}: ${
          savedDemo.orders.length
        } orders across ${savedDemo.buyers.length} buyers (${
          report.passedCount
        }/${report.checks.length} checks passed).`
      );
    } finally {
      setDemoBusy(false);
    }
  };

  const handleGenerateDemoData = () => {
    void executeGenerateDemoData(false);
  };

  const handleRegenerateDemoData = () => {
    setConfirmState({
      open: true,
      title: 'Regenerate Demo Environment?',
      message:
        'This replaces only the isolated Demo Sandbox dataset with a freshly generated 220-order, 2+ month dataset. Your Real Production database will remain 100% untouched.',
      confirmLabel: 'Regenerate Demo Data',
      destructive: false,
      onConfirm: () => {
        setConfirmState((s) => ({ ...s, open: false }));
        void executeGenerateDemoData(true);
      },
    });
  };

  const handleValidateDemoData = async () => {
    setDemoBusy(true);
    try {
      let targetDemo = workspaceMode === 'DEMO' ? db : demoDbSnapshot;
      if (!targetDemo || targetDemo.orders.length === 0) {
        const res = await fetchServerDatabase('DEMO');
        if (res.exists && res.data) {
          targetDemo = res.data;
        } else {
          targetDemo = (await loadDatabaseFromIndexedDb('DEMO')) || loadDatabase('DEMO');
        }
      }
      const realSnapshot = await getRealDbSnapshotForValidation();
      const report = validateDemoDatabase(targetDemo, realSnapshot);
      setDemoDbSnapshot(targetDemo);
      setDemoValidationReport(report);
      showToast(
        report.overallPassed
          ? `Validation passed (${report.passedCount}/${report.checks.length} checks).`
          : `Validation found ${report.failedCount} issue(s).`,
        report.overallPassed ? 'success' : 'info'
      );
    } finally {
      setDemoBusy(false);
    }
  };

  const handleResetDemoData = () => {
    setConfirmState({
      open: true,
      title: 'Reset Isolated Demo Environment?',
      message:
        'This deletes ONLY the Demo Sandbox data (Demo orders, Demo follow-ups, Demo activities). Your Real Production database and local backups will NOT be touched.',
      confirmLabel: 'Reset Demo Data Only',
      destructive: true,
      onConfirm: () => {
        setConfirmState((s) => ({ ...s, open: false }));
        void (async () => {
          setDemoBusy(true);
          try {
            const res = await resetDemoWorkspaceStore();
            setDemoDbSnapshot(null);
            setDemoExistsOnServer(false);
            setDemoValidationReport(null);
            if (workspaceMode === 'DEMO') {
              setDb(res.emptyShell);
              setActiveUserId(res.emptyShell.users[0].id);
            }
            showToast(
              res.ok
                ? 'Demo Environment reset cleanly. Real Production data untouched.'
                : res.error || 'Demo local store cleared.',
              'info'
            );
          } finally {
            setDemoBusy(false);
          }
        })();
      },
    });
  };

  const handleEnterDemoMode = async () => {
    setDemoBusy(true);
    try {
      // Save current REAL workspace cleanly before switching
      if (workspaceMode === 'REAL') {
        const savedReal = saveDatabase(db, 'REAL');
        await syncDatabaseToServer(savedReal, 'REAL');
      }

      // Load existing Demo DB from server / IndexedDB / localStorage or generate 220-order Demo DB automatically
      let nextDemo: PortalDatabase | null = null;
      const serverDemo = await fetchServerDatabase('DEMO');
      if (serverDemo.exists && serverDemo.data && serverDemo.data.orders.length > 0) {
        nextDemo = serverDemo.data;
      } else {
        const idbDemo = await loadDatabaseFromIndexedDb('DEMO');
        if (idbDemo && idbDemo.orders.length > 0) {
          nextDemo = idbDemo;
          await syncDatabaseToServer(nextDemo, 'DEMO');
        } else {
          const localDemo = loadDatabase('DEMO');
          if (localDemo.orders.length > 0) {
            nextDemo = localDemo;
            await syncDatabaseToServer(nextDemo, 'DEMO');
          }
        }
      }

      if (!nextDemo) {
        const generated = createComprehensiveDemoDatabase(20261211);
        nextDemo = saveDatabase(generated, 'DEMO');
        await syncDatabaseToServer(nextDemo, 'DEMO');
      }

      const realSnapshot = await getRealDbSnapshotForValidation();
      const report = validateDemoDatabase(nextDemo, realSnapshot);

      setActiveWorkspaceMode('DEMO');
      setWorkspaceMode('DEMO');
      setDb(nextDemo);
      setDemoDbSnapshot(nextDemo);
      setDemoExistsOnServer(true);
      setDemoValidationReport(report);
      setActiveUserId(
        nextDemo.users.find((u) => u.role === 'ADMIN_HEAD' && u.status === 'Active')
          ?.id || nextDemo.users[0].id
      );
      showToast(
        `Entered Demo Environment (${nextDemo.orders.length} demo orders · Real database protected).`,
        'info'
      );
    } finally {
      setDemoBusy(false);
    }
  };

  const handleReturnToRealMode = async () => {
    setDemoBusy(true);
    try {
      if (workspaceMode === 'DEMO') {
        const savedDemo = saveDatabase(db, 'DEMO');
        await syncDatabaseToServer(savedDemo, 'DEMO');
        setDemoDbSnapshot(savedDemo);
      }

      setActiveWorkspaceMode('REAL');
      setWorkspaceMode('REAL');

      const serverReal = await fetchServerDatabase('REAL');
      let nextReal: PortalDatabase;
      if (serverReal.exists && serverReal.data) {
        nextReal = serverReal.data;
      } else {
        nextReal = (await loadDatabaseFromIndexedDb('REAL')) || loadDatabase('REAL');
      }

      setDb(nextReal);
      setActiveUserId(
        nextReal.users.find((u) => u.role === 'ADMIN_HEAD' && u.status === 'Active')
          ?.id ||
          nextReal.users[0]?.id ||
          'usr-head-01'
      );
      setDemoManagerOpen(false);
      showToast(
        `Returned to Real Production Environment (${nextReal.orders.length} live orders).`,
        'success'
      );
    } finally {
      setDemoBusy(false);
    }
  };

  // GPQ Daily Activity & Performance Tracker handlers
  const handleSubmitGpqDailyActivity = async (
    payload: GpqDailySubmissionPayload
  ): Promise<{
    ok: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
  }> => {
    const txResult = applyGpqDailySubmissionTransaction(db, payload, activeUser);
    if (!txResult.ok || !txResult.data || !txResult.submissionId) {
      return {
        ok: false,
        error: txResult.error || 'Validation failed.',
        fieldErrors: txResult.fieldErrors,
      };
    }

    const serverRes = await commitGpqSubmissionToServer({
      nextDb: txResult.data,
      submissionId: txResult.submissionId,
      gpqUserId: payload.gpqUserId,
      activityDate: payload.activityDate,
      submissionStatus: payload.submissionStatus,
      mode: workspaceMode,
    });

    if (!serverRes.ok || !serverRes.data) {
      return {
        ok: false,
        error:
          serverRes.error ||
          'Database transaction failed. Changes were rolled back cleanly.',
      };
    }

    setDb(serverRes.data);
    if (workspaceMode === 'DEMO') {
      setDemoDbSnapshot(serverRes.data);
    }
    showToast(
      payload.submissionStatus === 'DRAFT'
        ? `Saved draft daily activity for ${payload.activityDate}.`
        : `Daily activity submitted and synced for ${payload.activityDate}.`
    );
    return { ok: true };
  };

  const handleCreateGpqCategory = (
    kind: 'sampleTypes' | 'testCategories',
    rawName: string
  ): { ok: boolean; error?: string } => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      return { ok: false, error: 'Only the Administrator can add categories.' };
    }
    const cleanName = rawName.trim();
    if (!cleanName) {
      return { ok: false, error: 'Category name is required.' };
    }
    const list = kind === 'sampleTypes' ? db.gpqSampleTypes : db.gpqTestCategories;
    const dup = list.find(
      (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) {
      return { ok: false, error: `"${dup.name}" already exists.` };
    }
    const now = new Date().toISOString();
    const maxOrder = list.reduce((m, c) => Math.max(m, c.displayOrder), 0);
    const newItem = {
      id: `${kind === 'sampleTypes' ? 'st' : 'tc'}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 5)}`,
      name: cleanName,
      displayOrder: maxOrder + 1,
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    commitDb(
      (prev) => ({
        ...prev,
        gpqSampleTypes:
          kind === 'sampleTypes'
            ? [...prev.gpqSampleTypes, newItem]
            : prev.gpqSampleTypes,
        gpqTestCategories:
          kind === 'testCategories'
            ? [...prev.gpqTestCategories, newItem]
            : prev.gpqTestCategories,
      }),
      {
        action: 'CREATE',
        entityType: 'GpqCategory',
        entityLabel: cleanName,
        details: `Added ${
          kind === 'sampleTypes' ? 'Sample Type' : 'Test Garment Category'
        } "${cleanName}"`,
      }
    );
    showToast(`Added "${cleanName}".`);
    return { ok: true };
  };

  const handleRenameGpqCategory = (
    kind: 'sampleTypes' | 'testCategories',
    id: string,
    rawNewName: string
  ): { ok: boolean; error?: string } => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      return { ok: false, error: 'Only the Administrator can rename categories.' };
    }
    const cleanName = rawNewName.trim();
    if (!cleanName) {
      return { ok: false, error: 'Category name is required.' };
    }
    const list = kind === 'sampleTypes' ? db.gpqSampleTypes : db.gpqTestCategories;
    const dup = list.find(
      (c) => c.id !== id && c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) {
      return { ok: false, error: `"${dup.name}" already exists.` };
    }
    const now = new Date().toISOString();

    commitDb(
      (prev) => ({
        ...prev,
        gpqSampleTypes:
          kind === 'sampleTypes'
            ? prev.gpqSampleTypes.map((c) =>
                c.id === id ? { ...c, name: cleanName, updatedAt: now } : c
              )
            : prev.gpqSampleTypes,
        gpqTestCategories:
          kind === 'testCategories'
            ? prev.gpqTestCategories.map((c) =>
                c.id === id ? { ...c, name: cleanName, updatedAt: now } : c
              )
            : prev.gpqTestCategories,
        gpqActivityEntries: prev.gpqActivityEntries.map((e) => {
          if (kind === 'sampleTypes' && e.sampleTypeId === id) {
            return { ...e, sampleTypeName: cleanName };
          }
          if (kind === 'testCategories' && e.testCategoryId === id) {
            return { ...e, testCategoryName: cleanName };
          }
          return e;
        }),
      }),
      {
        action: 'UPDATE',
        entityType: 'GpqCategory',
        entityLabel: cleanName,
        details: `Renamed ${
          kind === 'sampleTypes' ? 'Sample Type' : 'Test Category'
        } to "${cleanName}"`,
      }
    );
    showToast(`Renamed category to "${cleanName}".`);
    return { ok: true };
  };

  const handleMoveGpqCategory = (
    kind: 'sampleTypes' | 'testCategories',
    id: string,
    direction: 'up' | 'down'
  ) => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    commitDb(
      (prev) => {
        const list = [
          ...(kind === 'sampleTypes'
            ? prev.gpqSampleTypes
            : prev.gpqTestCategories),
        ].sort((a, b) => a.displayOrder - b.displayOrder);
        const idx = list.findIndex((c) => c.id === id);
        if (idx === -1) return prev;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= list.length) return prev;
        const [moved] = list.splice(idx, 1);
        list.splice(swapIdx, 0, moved);
        const now = new Date().toISOString();
        const normalized = list.map((item, i) => ({
          ...item,
          displayOrder: i + 1,
          updatedAt: now,
        }));
        return {
          ...prev,
          gpqSampleTypes:
            kind === 'sampleTypes' ? normalized : prev.gpqSampleTypes,
          gpqTestCategories:
            kind === 'testCategories' ? normalized : prev.gpqTestCategories,
        };
      },
      {
        action: 'UPDATE',
        entityType: 'GpqCategory',
        entityLabel: id,
        details: `Reordered ${kind} category (${direction})`,
      }
    );
  };

  const handleToggleGpqCategoryActive = (
    kind: 'sampleTypes' | 'testCategories',
    id: string
  ) => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    const list = kind === 'sampleTypes' ? db.gpqSampleTypes : db.gpqTestCategories;
    const target = list.find((c) => c.id === id);
    if (!target) return;
    const nextActive = !target.active;
    const now = new Date().toISOString();
    commitDb(
      (prev) => ({
        ...prev,
        gpqSampleTypes:
          kind === 'sampleTypes'
            ? prev.gpqSampleTypes.map((c) =>
                c.id === id ? { ...c, active: nextActive, updatedAt: now } : c
              )
            : prev.gpqSampleTypes,
        gpqTestCategories:
          kind === 'testCategories'
            ? prev.gpqTestCategories.map((c) =>
                c.id === id ? { ...c, active: nextActive, updatedAt: now } : c
              )
            : prev.gpqTestCategories,
      }),
      {
        action: 'UPDATE',
        entityType: 'GpqCategory',
        entityLabel: target.name,
        details: `${nextActive ? 'Activated' : 'Deactivated'} "${target.name}"`,
      }
    );
    showToast(
      `"${target.name}" ${nextActive ? 'activated' : 'deactivated'}.`,
      'info'
    );
  };

  // Monthly Performance Card Governance, Review & Closing Snapshot Handlers
  const handleSaveMonthlyScoringConfig = (
    nextConfig: MonthlyScoringConfig
  ): { ok: boolean; error?: string } => {
    if (activeUser.role !== 'ADMIN_HEAD') {
      return { ok: false, error: 'Only Department Head / Admin can update scoring rules.' };
    }
    const activeSum = nextConfig.criteria
      .filter((c) => c.active)
      .reduce((s, c) => s + (Number(c.weight) || 0), 0);
    if (nextConfig.approved && Math.abs(activeSum - 100) > 0.01) {
      return {
        ok: false,
        error: `Active criterion weights must equal 100% before publishing (currently ${activeSum}%).`,
      };
    }

    const now = new Date().toISOString();
    const stampedConfig: MonthlyScoringConfig = {
      ...nextConfig,
      approvedByUserId: nextConfig.approved ? activeUser.id : undefined,
      approvedByUserName: nextConfig.approved ? activeUser.fullName : undefined,
      approvedAt: nextConfig.approved ? now : undefined,
      updatedAt: now,
    };

    commitDb(
      (prev) => ({
        ...prev,
        monthlyScoringConfig: stampedConfig,
      }),
      {
        action: 'UPDATE',
        entityType: 'MonthlyScoringConfig',
        entityLabel: `Formula v${stampedConfig.version}`,
        details: stampedConfig.approved
          ? `Approved & published Monthly Performance scoring formula (v${stampedConfig.version})`
          : `Saved Monthly Performance scoring formula with scoring disabled`,
      }
    );
    showToast(
      stampedConfig.approved
        ? 'Monthly scoring formula approved and published.'
        : 'Monthly scoring disabled ("Score Not Configured" active).',
      'success'
    );
    return { ok: true };
  };

  const handleSaveMonthlyCalendarSetting = (setting: {
    year: number;
    month: number;
    workingDays: number;
    countOfficialOutsideWorkAsPresent: boolean;
    countApprovedLeaveAsExcused: boolean;
    notes: string;
  }) => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    const now = new Date().toISOString();
    const id = `cal-${setting.year}-${String(setting.month).padStart(2, '0')}`;
    const record: MonthlyCalendarSetting = {
      id,
      year: setting.year,
      month: setting.month,
      workingDays: setting.workingDays,
      countOfficialOutsideWorkAsPresent:
        setting.countOfficialOutsideWorkAsPresent,
      countApprovedLeaveAsExcused: setting.countApprovedLeaveAsExcused,
      notes: setting.notes.trim() || undefined,
      configuredByUserName: activeUser.fullName,
      updatedAt: now,
    };
    const label = `${MONTH_NAMES[setting.month - 1]} ${setting.year}`;
    commitDb(
      (prev) => {
        const exists = prev.monthlyCalendarSettings.some((c) => c.id === id);
        return {
          ...prev,
          monthlyCalendarSettings: exists
            ? prev.monthlyCalendarSettings.map((c) => (c.id === id ? record : c))
            : [...prev.monthlyCalendarSettings, record],
        };
      },
      {
        action: 'UPDATE',
        entityType: 'MonthlyCalendar',
        entityLabel: label,
        details: `Set ${setting.workingDays} working day(s) for ${label}`,
      }
    );
    showToast(`Working-day calendar saved for ${label}.`, 'success');
  };

  const handleSaveMonthlyRecognitionRules = (
    rules: MonthlyRecognitionRule[]
  ) => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    const now = new Date().toISOString();
    const stamped = rules.map((r) => ({
      ...r,
      updatedByUserName: activeUser.fullName,
      updatedAt: now,
    }));
    const activeCount = stamped.filter((r) => r.active).length;
    commitDb(
      (prev) => ({
        ...prev,
        monthlyRecognitionRules: stamped,
      }),
      {
        action: 'UPDATE',
        entityType: 'MonthlyRecognitionRule',
        entityLabel: 'Recognition Rules',
        details: `Updated Monthly Recognition rules (${activeCount} active)`,
      }
    );
    showToast(`Saved recognition rules (${activeCount} active).`, 'success');
  };

  const handleSaveMonthlyManagerReview = (input: {
    gpqUserId: string;
    year: number;
    month: number;
    keyAchievements: string;
    areasForImprovement: string;
    managerComments: string;
    nextMonthFocus: string;
    nextMonthTarget: string;
    recognitionNote: string;
  }) => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    const now = new Date().toISOString();
    const reviewDate = now.slice(0, 10);
    const id = `mrev-${input.gpqUserId}-${input.year}-${String(
      input.month
    ).padStart(2, '0')}`;
    const targetUser = db.users.find((u) => u.id === input.gpqUserId);
    const periodLabel = `${MONTH_NAMES[input.month - 1]} ${input.year}`;

    commitDb(
      (prev) => {
        const existing = prev.monthlyManagerReviews.find((r) => r.id === id);
        const prevHistory = existing?.history || [];
        const historyEntry = existing
          ? [
              {
                id: `mrhist-${Date.now()}`,
                editedAt: existing.updatedAt,
                editedByUserId: existing.reviewedByUserId,
                editedByUserName: existing.reviewedByUserName,
                keyAchievements: existing.keyAchievements,
                areasForImprovement: existing.areasForImprovement,
                managerComments: existing.managerComments,
                nextMonthFocus: existing.nextMonthFocus,
                nextMonthTarget: existing.nextMonthTarget,
                recognitionNote: existing.recognitionNote,
              },
              ...prevHistory,
            ]
          : [];

        const nextReview: MonthlyManagerReview = {
          id,
          gpqUserId: input.gpqUserId,
          year: input.year,
          month: input.month,
          keyAchievements: input.keyAchievements.trim(),
          areasForImprovement: input.areasForImprovement.trim(),
          managerComments: input.managerComments.trim(),
          nextMonthFocus: input.nextMonthFocus.trim(),
          nextMonthTarget: input.nextMonthTarget.trim(),
          recognitionNote: input.recognitionNote.trim() || undefined,
          reviewedByUserId: activeUser.id,
          reviewedByUserName: activeUser.fullName,
          reviewDate,
          updatedAt: now,
          history: historyEntry,
        };

        return {
          ...prev,
          monthlyManagerReviews: existing
            ? prev.monthlyManagerReviews.map((r) =>
                r.id === id ? nextReview : r
              )
            : [nextReview, ...prev.monthlyManagerReviews],
        };
      },
      {
        action: 'UPDATE',
        entityType: 'MonthlyReview',
        entityLabel: `${targetUser?.fullName || input.gpqUserId} · ${periodLabel}`,
        details: `Saved manager monthly review for ${periodLabel}`,
      }
    );
    showToast(`Manager review saved for ${periodLabel}.`, 'success');
  };

  const handleFinalizeMonthlySnapshot = (params: {
    gpqUserId: string;
    year: number;
    month: number;
    closingNotes: string;
  }) => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    const passport = computeMonthlyMemberPassport(db, {
      gpqUserId: params.gpqUserId,
      year: params.year,
      month: params.month,
      ignoreSnapshot: true,
    });
    if (!passport) return;

    const now = new Date().toISOString();
    const m = passport.liveMetrics;
    const id = `msnap-${params.gpqUserId}-${params.year}-${String(
      params.month
    ).padStart(2, '0')}`;
    const snapshot: MonthlyPerformanceSnapshot = {
      id,
      gpqUserId: m.userId,
      employeeId: m.employeeId,
      gpqMemberName: m.fullName,
      year: params.year,
      month: params.month,
      status: 'FINALIZED',
      finalizedAt: now,
      finalizedByUserId: activeUser.id,
      finalizedByUserName: activeUser.fullName,
      closingNotes: params.closingNotes.trim() || undefined,
      missingEntryDaysAtClose: m.missingEntryDates.length,
      metricsJson: JSON.stringify(m),
      revisions: [],
    };

    commitDb(
      (prev) => ({
        ...prev,
        monthlyPerformanceSnapshots: [
          snapshot,
          ...prev.monthlyPerformanceSnapshots.filter((s) => s.id !== id),
        ],
      }),
      {
        action: 'CREATE',
        entityType: 'MonthlySnapshot',
        entityLabel: `${m.fullName} · ${m.monthLabel}`,
        details: `Finalized and locked Monthly Performance Card for ${m.monthLabel}`,
      }
    );
    showToast(
      `Finalized ${m.fullName}'s Monthly Performance Card for ${m.monthLabel}.`,
      'success'
    );
  };

  const handleReviseMonthlySnapshot = (params: {
    gpqUserId: string;
    year: number;
    month: number;
    reason: string;
  }) => {
    if (activeUser.role !== 'ADMIN_HEAD') return;
    const passport = computeMonthlyMemberPassport(db, {
      gpqUserId: params.gpqUserId,
      year: params.year,
      month: params.month,
      ignoreSnapshot: true,
    });
    if (!passport) return;

    const now = new Date().toISOString();
    const m = passport.liveMetrics;
    const id = `msnap-${params.gpqUserId}-${params.year}-${String(
      params.month
    ).padStart(2, '0')}`;

    commitDb(
      (prev) => {
        const existing = prev.monthlyPerformanceSnapshots.find(
          (s) => s.id === id
        );
        if (!existing) return prev;

        let prevScore: number | null = null;
        try {
          const parsedPrev = JSON.parse(existing.metricsJson) as {
            scoreEvaluation?: { totalScore?: number | null };
          };
          prevScore = parsedPrev.scoreEvaluation?.totalScore ?? null;
        } catch {
          prevScore = null;
        }

        const updated: MonthlyPerformanceSnapshot = {
          ...existing,
          finalizedAt: now,
          finalizedByUserId: activeUser.id,
          finalizedByUserName: activeUser.fullName,
          missingEntryDaysAtClose: m.missingEntryDates.length,
          metricsJson: JSON.stringify(m),
          revisions: [
            {
              id: `mrevsn-${Date.now()}`,
              revisedAt: now,
              revisedByUserId: activeUser.id,
              revisedByUserName: activeUser.fullName,
              reason: params.reason.trim(),
              previousFinalizedAt: existing.finalizedAt,
              previousFinalizedByUserName: existing.finalizedByUserName,
              previousScore: prevScore,
              previousMetricsJson: existing.metricsJson,
            },
            ...existing.revisions,
          ],
        };

        return {
          ...prev,
          monthlyPerformanceSnapshots: prev.monthlyPerformanceSnapshots.map((s) =>
            s.id === id ? updated : s
          ),
        };
      },
      {
        action: 'UPDATE',
        entityType: 'MonthlySnapshot',
        entityLabel: `${m.fullName} · ${m.monthLabel}`,
        details: `Committed authorized snapshot revision: ${params.reason.trim()}`,
      }
    );
    showToast(
      `Authorized revision saved for ${m.fullName} (${m.monthLabel}). Previous snapshot preserved.`,
      'success'
    );
  };

  // Production History / Order Closing Report & Lot Management Handlers
  const handleOpenClosingReport = (params: {
    buyerId?: string;
    orderId?: string;
    lotId?: string;
    editingRecord?: ProductionHistoryRecord | null;
  }) => {
    setProductionHistoryModalState({
      open: true,
      editingRecord: params.editingRecord || null,
      buyerId: params.buyerId,
      orderId: params.orderId,
      lotId: params.lotId,
    });
  };

  const handleOpenLotManager = (orderId?: string) => {
    setLotManagerState({ open: true, orderId });
  };

  const handleSaveProductionHistory = (
    payload: UpsertProductionHistoryPayload
  ): { ok: boolean; error?: string } => {
    const res = applyProductionHistoryTransaction(db, payload, activeUser);
    if (!res.ok || !res.data || !res.record) {
      return { ok: false, error: res.error || 'Failed to save closing report.' };
    }
    const targetMode = db.workspaceMode || workspaceMode;
    const saved = saveDatabase(res.data, targetMode);
    setDb(saved);
    showToast(
      payload.editingRecordId
        ? `Saved revision #${res.record.revisionNumber} for ${res.record.orderNumber} (${res.record.lotNumber}).`
        : `Saved Order Closing Report for ${res.record.orderNumber} (${res.record.lotNumber}).`,
      'success'
    );
    return { ok: true };
  };

  const handleArchiveProductionHistory = (
    recordId: string,
    reason: string
  ): { ok: boolean; error?: string } => {
    const res = archiveProductionHistoryTransaction(
      db,
      recordId,
      reason,
      activeUser
    );
    if (!res.ok || !res.data) {
      return { ok: false, error: res.error || 'Archive failed.' };
    }
    const targetMode = db.workspaceMode || workspaceMode;
    const saved = saveDatabase(res.data, targetMode);
    setDb(saved);
    showToast('Production closing report archived (history preserved).', 'info');
    return { ok: true };
  };

  const handleSaveOrderLot = (payload: {
    editingLotId?: string;
    orderId: string;
    lotNumber: string;
    lotQty: number;
    shipDatePO?: string;
    shipDateRevised?: string;
    finalInspectionCompleted: boolean;
    finalInspectionDate: string;
    physicalShippedQty: number;
    gpqUserId: string;
    notes: string;
  }): { ok: boolean; error?: string } => {
    const res = saveOrderLotTransaction(db, payload, activeUser);
    if (!res.ok || !res.data || !res.lot) {
      return { ok: false, error: res.error || 'Failed to save lot.' };
    }
    const targetMode = db.workspaceMode || workspaceMode;
    const saved = saveDatabase(res.data, targetMode);
    setDb(saved);
    showToast(
      `Saved ${res.lot.lotNumber} (${res.lot.orderNumber}).`,
      'success'
    );
    return { ok: true };
  };

  const handleArchiveOrderLot = (
    lotId: string,
    reason: string
  ): { ok: boolean; error?: string } => {
    const res = archiveOrderLotTransaction(db, lotId, reason, activeUser);
    if (!res.ok || !res.data) {
      return { ok: false, error: res.error || 'Failed to archive lot.' };
    }
    const targetMode = db.workspaceMode || workspaceMode;
    const saved = saveDatabase(res.data, targetMode);
    setDb(saved);
    showToast('Lot archived safely (audit history preserved).', 'info');
    return { ok: true };
  };

  const demoOrderCount = db.orders.filter((o) => o.isDemo).length;
  const liveOrderCount = db.orders.length - demoOrderCount;

  return (
    <div className="flex min-h-screen bg-[#0B0F17] text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        counts={{
          orders: db.orders.length,
          buyers: db.buyers.length,
          inspections: db.standaloneInspections.length,
          gpqSubmissions: db.gpqDailySubmissions.filter(
            (s) => s.submissionStatus === 'SUBMITTED'
          ).length,
          monthlySnapshots: db.monthlyPerformanceSnapshots.length,
          productionHistory: (db.productionHistoryRecords || []).filter(
            (r) => r.status === 'ACTIVE'
          ).length,
          users: db.users.length,
          readinessRules: db.buyerReadinessRules.filter((r) => r.active).length,
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeSection={activeSection}
          activeUser={activeUser}
          allUsers={db.users}
          workspaceMode={workspaceMode}
          totalOrdersCount={db.orders.length}
          totalBuyersCount={db.buyers.length}
          onSwitchUser={(id) => {
            setActiveUserId(id);
            const switched = db.users.find((u) => u.id === id);
            if (switched) {
              showToast(`Switched active session to ${switched.fullName}.`, 'info');
            }
          }}
          sidebarOpen={mobileMenuOpen}
          onOpenMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
          onOpenUserProfile={() => setActiveSection('user-profile')}
          onOpenNewOrder={() => {
            setEditingOrder(null);
            setOrderModalOpen(true);
          }}
          onOpenNewInspection={() => {
            setEditingInspection(null);
            setInspectionModalOpen(true);
          }}
          onEnterDemoMode={() => void handleEnterDemoMode()}
          onReturnToRealMode={() => void handleReturnToRealMode()}
          onOpenDemoManager={() => setDemoManagerOpen(true)}
          demoOrderCount={demoOrderCount}
          liveOrderCount={liveOrderCount}
        />

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
          {activeSection === 'dashboard-order-tracker' && (
            <OrderTrackerDashboard
              orders={db.orders}
              buyers={db.buyers}
              users={db.users}
              productTypeCategories={db.productTypeCategories}
              standaloneInspections={db.standaloneInspections}
              inspectionTypes={db.inspectionTypes}
              buyerFollowUpConfigs={db.buyerFollowUpConfigs}
              followUpRecords={db.followUpRecords}
              readinessTypes={db.readinessTypes}
              buyerReadinessRules={db.buyerReadinessRules}
              orderLots={db.orderLots || []}
              productionHistoryRecords={db.productionHistoryRecords || []}
              gpqInspectionAttempts={db.gpqInspectionAttempts || []}
              activeUser={activeUser}
              onOpenNewOrder={() => {
                setEditingOrder(null);
                setOrderModalOpen(true);
              }}
              onEditOrder={(order) => {
                setEditingOrder(order);
                setOrderModalOpen(true);
              }}
              onDeleteOrder={handleRequestDeleteOrder}
              onQuickUpdateInspection={handleQuickUpdateInspection}
              onOpenNewInspection={() => {
                setEditingInspection(null);
                setInspectionModalOpen(true);
              }}
              onEditStandaloneInspection={(record) => {
                setEditingInspection(record);
                setInspectionModalOpen(true);
              }}
              onOpenRuleConfig={(buyerId, readinessTypeId) => {
                setRuleConfigFocus({ buyerId, readinessTypeId });
                setActiveSection('readiness-rules');
              }}
              onOpenLotManager={handleOpenLotManager}
              onOpenClosingReport={handleOpenClosingReport}
            />
          )}

          {activeSection === 'dashboard-gpq-performance' && (
            <GpqPerformanceDashboard
              db={db}
              activeUser={activeUser}
              onSubmitDailyActivity={handleSubmitGpqDailyActivity}
              onCreateCategory={handleCreateGpqCategory}
              onRenameCategory={handleRenameGpqCategory}
              onMoveCategory={handleMoveGpqCategory}
              onToggleCategoryActive={handleToggleGpqCategoryActive}
            />
          )}

          {activeSection === 'dashboard-monthly-card' && (
            <MonthlyPerformanceDashboard
              db={db}
              activeUser={activeUser}
              onSaveScoringConfig={handleSaveMonthlyScoringConfig}
              onSaveCalendarSetting={handleSaveMonthlyCalendarSetting}
              onSaveRecognitionRules={handleSaveMonthlyRecognitionRules}
              onSaveManagerReview={handleSaveMonthlyManagerReview}
              onFinalizeSnapshot={handleFinalizeMonthlySnapshot}
              onReviseSnapshot={handleReviseMonthlySnapshot}
            />
          )}

          {activeSection === 'dashboard-production-history' && (
            <ProductionHistoryDashboard
              db={db}
              activeUser={activeUser}
              onOpenClosingReport={handleOpenClosingReport}
              onOpenLotManager={handleOpenLotManager}
            />
          )}

          {activeSection === 'buyer-list' && (
            <BuyerListView
              buyers={db.buyers}
              orders={db.orders}
              users={db.users}
              activeUser={activeUser}
              buyerFollowUpConfigs={db.buyerFollowUpConfigs}
              followUpRecords={db.followUpRecords}
              productTypeCategories={db.productTypeCategories}
              orderLots={db.orderLots || []}
              productionHistoryRecords={db.productionHistoryRecords || []}
              standaloneInspections={db.standaloneInspections}
              inspectionTypes={db.inspectionTypes}
              gpqInspectionAttempts={db.gpqInspectionAttempts}
              db={db}
              onSaveBuyer={handleSaveBuyer}
              onUpdateOrderRemarks={handleUpdateOrderRemarks}
              onEditOrder={(order) => {
                setEditingOrder(order);
                setOrderModalOpen(true);
              }}
              onOpenClosingReport={handleOpenClosingReport}
              onOpenLotManager={handleOpenLotManager}
              onSaveFollowUpRecord={handleSaveFollowUpRecord}
              onClearFollowUpRecord={handleClearFollowUpRecord}
              onAddDestinationOption={handleAddDestinationOption}
              onAddFollowUpCategory={handleAddFollowUpCategory}
              onUpdateFollowUpCategory={handleUpdateFollowUpCategory}
              onMoveFollowUpCategory={handleMoveFollowUpCategory}
              onDeleteOrArchiveFollowUpCategory={
                handleDeleteOrArchiveFollowUpCategory
              }
              onRestoreArchivedFollowUpCategory={
                handleRestoreArchivedFollowUpCategory
              }
              onSyncDefaultCategories={handleSyncDefaultCategories}
            />
          )}

          {activeSection === 'inspection-entry' && (
            <InspectionModuleView
              records={db.standaloneInspections}
              buyers={db.buyers}
              users={db.users}
              inspectionTypes={db.inspectionTypes}
              isAdmin={activeUser.role === 'ADMIN_HEAD'}
              onOpenNewInspection={() => {
                setEditingInspection(null);
                setInspectionModalOpen(true);
              }}
              onEditInspection={(rec) => {
                setEditingInspection(rec);
                setInspectionModalOpen(true);
              }}
              onDeleteInspection={handleDeleteStandaloneInspection}
              onViewInspection={(rec) => setViewingInspection(rec)}
              onOpenTypeManager={() => setTypeManagerOpen(true)}
            />
          )}

          {activeSection === 'readiness-rules' && (
            <ReadinessRuleConfigView
              buyers={db.buyers}
              readinessTypes={db.readinessTypes}
              buyerReadinessRules={db.buyerReadinessRules}
              readinessRuleVersions={db.readinessRuleVersions}
              buyerFollowUpConfigs={db.buyerFollowUpConfigs}
              followUpCategories={db.followUpCategories}
              activeUser={activeUser}
              initialBuyerId={ruleConfigFocus?.buyerId}
              initialReadinessTypeId={ruleConfigFocus?.readinessTypeId}
              onSaveRule={handleSaveReadinessRule}
              onToggleRuleActive={handleToggleReadinessRuleActive}
              onCreateReadinessType={handleCreateReadinessType}
              onCopyRulesFromBuyer={handleCopyReadinessRulesFromBuyer}
              onRestoreVersion={handleRestoreReadinessRuleVersion}
              onAddMissingCategoryToBuyer={handleAddMissingCategoryToBuyer}
            />
          )}

          {activeSection === 'user-profile' && (
            <UserProfileView
              users={db.users}
              buyers={db.buyers}
              activeUser={activeUser}
              auditLogs={db.auditLogs}
              storageFolderLabel={db.storageFolderLabel}
              lastSavedAt={db.lastSavedAt}
              workspaceMode={workspaceMode}
              demoDbSnapshot={demoDbSnapshot}
              demoExists={demoExistsOnServer || Boolean(demoDbSnapshot)}
              demoValidationReport={demoValidationReport}
              demoBusy={demoBusy}
              onEnterDemoMode={() => void handleEnterDemoMode()}
              onReturnToRealMode={() => void handleReturnToRealMode()}
              onGenerateDemoData={handleGenerateDemoData}
              onRegenerateDemoData={handleRegenerateDemoData}
              onValidateDemoData={() => void handleValidateDemoData()}
              onResetDemoData={handleResetDemoData}
              onSwitchUser={(id) => {
                setActiveUserId(id);
                const switched = db.users.find((u) => u.id === id);
                if (switched) {
                  showToast(`Switched active session to ${switched.fullName}.`, 'info');
                }
              }}
              onSaveUser={handleSaveUser}
              onToggleUserStatus={handleToggleUserStatus}
              onDesignateLocalFolder={handleDesignateFolder}
              onDownloadBackup={handleDownloadBackup}
              onRestoreBackupFile={handleRestoreBackupFile}
              onExportDesktopBackupFolder={handleExportDesktopBackupFolder}
              onRestoreDesktopBackupFolder={handleRestoreDesktopBackupFolder}
              onClearDemoData={handleClearDemoData}
              onRestoreDemoSeed={handleRestoreDemoSeed}
            />
          )}
        </main>
      </div>

      {/* Admin Demo Data Management Modal */}
      <DemoDataManagementModal
        open={demoManagerOpen}
        onClose={() => setDemoManagerOpen(false)}
        workspaceMode={workspaceMode}
        demoDb={workspaceMode === 'DEMO' ? db : demoDbSnapshot}
        demoExists={demoExistsOnServer || Boolean(demoDbSnapshot)}
        validationReport={demoValidationReport}
        isBusy={demoBusy}
        onEnterDemoMode={() => void handleEnterDemoMode()}
        onReturnToRealMode={() => void handleReturnToRealMode()}
        onGenerateDemoData={handleGenerateDemoData}
        onRegenerateDemoData={handleRegenerateDemoData}
        onValidateDemoData={() => void handleValidateDemoData()}
        onResetDemoData={handleResetDemoData}
      />

      {/* New / Edit Order Modal */}
      <OrderEntryModal
        open={orderModalOpen}
        editingOrder={editingOrder}
        buyers={db.buyers}
        users={db.users}
        activeUser={activeUser}
        existingOrders={db.orders}
        orderLots={db.orderLots || []}
        productionHistoryRecords={db.productionHistoryRecords || []}
        standaloneInspections={db.standaloneInspections}
        seasonCategories={db.seasonCategories}
        productGroupCategories={db.productGroupCategories}
        productTypeCategories={db.productTypeCategories}
        isAdmin={activeUser.role === 'ADMIN_HEAD'}
        activeUserId={activeUser.id}
        onClose={() => {
          setOrderModalOpen(false);
          setEditingOrder(null);
        }}
        onSaveOrderWithLots={handleSaveOrderWithLots}
        onCreateCategory={handleCreateOrderCategory}
        onRenameCategory={handleRenameOrderCategory}
        onDeleteCategory={handleDeleteOrderCategory}
      />

      {/* Standalone Inspection Entry Form Modal */}
      <InspectionEntryModal
        open={inspectionModalOpen}
        editingRecord={editingInspection}
        buyers={db.buyers}
        users={db.users}
        existingOrders={db.orders}
        orderLots={db.orderLots || []}
        existingInspections={db.standaloneInspections}
        seasonCategories={db.seasonCategories}
        productGroupCategories={db.productGroupCategories}
        productTypeCategories={db.productTypeCategories}
        inspectionTypes={db.inspectionTypes}
        isAdmin={activeUser.role === 'ADMIN_HEAD'}
        activeUserId={activeUser.id}
        onClose={() => {
          setInspectionModalOpen(false);
          setEditingInspection(null);
        }}
        onSaveInspection={handleSaveStandaloneInspection}
        onCreateCategory={handleCreateOrderCategory}
        onRenameCategory={handleRenameOrderCategory}
        onDeleteCategory={handleDeleteOrderCategory}
        onQuickCreateBuyer={handleQuickCreateBuyer}
        onOpenTypeManager={() => setTypeManagerOpen(true)}
      />

      {/* Inspection Type Management Modal */}
      <InspectionTypeManagerModal
        open={typeManagerOpen}
        inspectionTypes={db.inspectionTypes}
        isAdmin={activeUser.role === 'ADMIN_HEAD'}
        onClose={() => setTypeManagerOpen(false)}
        onCreateType={handleCreateInspectionType}
        onUpdateType={handleUpdateInspectionType}
        onMoveType={handleMoveInspectionType}
        onToggleActive={handleToggleInspectionTypeActive}
      />

      {/* Inspection Record Full Detail Modal */}
      <InspectionDetailModal
        record={viewingInspection}
        allRecords={db.standaloneInspections}
        onClose={() => setViewingInspection(null)}
        onEdit={(rec) => {
          setEditingInspection(rec);
          setInspectionModalOpen(true);
        }}
      />

      {/* Production History / Order Closing Report Form Modal */}
      <ProductionHistoryFormModal
        open={productionHistoryModalState.open}
        db={db}
        activeUser={activeUser}
        editingRecord={productionHistoryModalState.editingRecord}
        presetBuyerId={productionHistoryModalState.buyerId}
        presetOrderId={productionHistoryModalState.orderId}
        presetLotId={productionHistoryModalState.lotId}
        onClose={() =>
          setProductionHistoryModalState({ open: false, editingRecord: null })
        }
        onSave={handleSaveProductionHistory}
        onArchive={handleArchiveProductionHistory}
        onOpenLotManager={(ordId) => handleOpenLotManager(ordId)}
      />

      {/* Order Lot & Final Inspection Closure Management Modal */}
      <LotManagementModal
        open={lotManagerState.open}
        db={db}
        activeUser={activeUser}
        initialOrderId={lotManagerState.orderId}
        onClose={() => setLotManagerState({ open: false })}
        onSaveLot={handleSaveOrderLot}
        onArchiveLot={handleArchiveOrderLot}
        onOpenClosingReportForLot={(lot, existingRep) =>
          handleOpenClosingReport({
            buyerId: lot.buyerId,
            orderId: lot.orderId,
            lotId: lot.id,
            editingRecord: existingRep || null,
          })
        }
      />

      {/* Global Confirmation Modal */}
      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        destructive={confirmState.destructive}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />

      {/* Non-intrusive Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-[#2C3A50] bg-[#131B29] px-4 py-3 text-xs font-medium text-slate-100 shadow-2xl"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-sky-400" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
