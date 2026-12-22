import { create } from 'zustand';
import { RepairRequest, RepairStatus } from '../types';
import { db } from '../lib/firebase';
import { sendAdminEmailTrigger } from '../services/emailService';
import { sendCustomerSms } from '../services/smsService';
import { useNotificationStore } from './useNotificationStore';
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

interface RepairsState {
  repairRequests: RepairRequest[];
  isFirebaseSynced: boolean;
  isLoading: boolean;

  initFirebaseSync: () => void;
  forceRefresh: () => Promise<void>;

  createRepairTicket: (req: Omit<RepairRequest, 'id' | 'requestNumber' | 'status' | 'createdAt'>) => Promise<RepairRequest>;
  dispatchTechnician: (ticketId: string, techName: string, techPhone?: string, techId?: string, techEmail?: string) => Promise<void>;
  respondToRepairAssignment: (ticketId: string, action: 'ACCEPTED' | 'REJECTED', techNotes?: string, techPhone?: string) => Promise<void>;
  updateRepairTechProgress: (ticketId: string, status: RepairStatus, techNotes?: string) => Promise<void>;
  updateRepairStatus: (ticketId: string, status: RepairStatus) => Promise<void>;
}

const recentRepairSubmissions = new Map<string, { timestamp: number; ticket: RepairRequest }>();

const REPAIRS_CACHE_KEY = 'yma_cached_repairs_v1';

const loadCachedRepairs = (): RepairRequest[] => {
  try {
    const raw = localStorage.getItem(REPAIRS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Error reading cached repairs:', e);
  }
  return [];
};

const initialRepairs = loadCachedRepairs();

export const useRepairsStore = create<RepairsState>((set, get) => ({
  repairRequests: initialRepairs,
  isFirebaseSynced: false,
  isLoading: initialRepairs.length === 0,

  initFirebaseSync: () => {
    if (get().isFirebaseSynced) return;
    set({ isFirebaseSynced: true });

    const repairsRef = collection(db, 'repairs');
    onSnapshot(
      repairsRef,
      (snapshot) => {
        const remoteRepairs: RepairRequest[] = snapshot.docs
          .map((d) => ({ ...(d.data() as any), id: (d.data() as any)?.id || d.id }))
          .filter((r) => r && !r._testTag) as RepairRequest[];
        try {
          localStorage.setItem(REPAIRS_CACHE_KEY, JSON.stringify(remoteRepairs));
        } catch (e) {}
        set({ repairRequests: remoteRepairs, isLoading: false });
      },
      (err) => {
        console.error('Firestore repairs sync error:', err);
        set({ isLoading: false });
      }
    );
  },

  forceRefresh: async () => {
    set({ repairRequests: [], isLoading: true, isFirebaseSynced: false });
    get().initFirebaseSync();
  },

  createRepairTicket: async (ticketData) => {
    // Deduplication check: prevent multi-clicks / duplicate submissions within 5 seconds
    const dedupKey = `${ticketData.userId || ticketData.phone || ''}_${ticketData.equipmentType}_${ticketData.region}_${ticketData.description}`;
    const now = Date.now();
    const existing = recentRepairSubmissions.get(dedupKey);
    if (existing && now - existing.timestamp < 5000) {
      console.warn('Duplicate repair ticket detected, returning existing ticket:', existing.ticket.requestNumber);
      return existing.ticket;
    }

    const randomNum = Math.floor(10000 + Math.random() * 90000);
    const id = `rep-${Date.now()}`;
    const newTicket: RepairRequest = {
      ...ticketData,
      id,
      requestNumber: `RPR-${randomNum}`,
      status: 'Received',
      createdAt: new Date().toLocaleString(),
    };

    // Cache submission key
    recentRepairSubmissions.set(dedupKey, { timestamp: now, ticket: newTicket });
    setTimeout(() => {
      recentRepairSubmissions.delete(dedupKey);
    }, 60000);

    const cleanTicket = JSON.parse(JSON.stringify(newTicket));

    set((state) => ({ repairRequests: [newTicket, ...state.repairRequests] }));

    try {
      await setDoc(doc(db, 'repairs', id), cleanTicket);
    } catch (err) {
      console.error('Error creating repair ticket in Firebase:', err);
    }

    // Trigger notification for admin & customer
    useNotificationStore.getState().addNotification({
      title: `Tiketi ya Dharura Imepokelewa: #${newTicket.requestNumber}`,
      titleSw: `Tiketi ya Dharura Imepokelewa: #${newTicket.requestNumber}`,
      message: `Habari ${newTicket.customerName}, tiketi yako ya matengenezo (${newTicket.equipmentType}) imepokelewa. Tutatuma mhandisi hivi punde.`,
      messageSw: `Habari ${newTicket.customerName}, tiketi yako ya matengenezo (${newTicket.equipmentType}) imepokelewa. Tutatuma mhandisi hivi punde.`,
      type: 'maintenance',
      isPush: true,
      userId: newTicket.userId || newTicket.phone,
      userEmail: (newTicket as any).email,
      targetRole: 'CUSTOMER',
      url: '/account',
    });

    useNotificationStore.getState().addNotification({
      title: `🚨 Tiketi Mpya ya Dharura: #${newTicket.requestNumber}`,
      titleSw: `🚨 Tiketi Mpya ya Dharura: #${newTicket.requestNumber}`,
      message: `Mteja ${newTicket.customerName} (${newTicket.phone}) amefungua tiketi ya dharura (${newTicket.equipmentType}) eneo la ${newTicket.region}.`,
      messageSw: `Mteja ${newTicket.customerName} (${newTicket.phone}) amefungua tiketi ya dharura (${newTicket.equipmentType}) eneo la ${newTicket.region}.`,
      type: 'maintenance',
      isPush: true,
      targetRole: 'ADMIN',
      url: '/admin',
    });

    // Trigger real-time admin email notification
    sendAdminEmailTrigger({
      type: 'repair',
      data: {
        requestNumber: newTicket.requestNumber,
        customerName: newTicket.customerName,
        phone: newTicket.phone,
        location: `${newTicket.region}`,
        equipmentType: newTicket.equipmentType,
        problemDescription: newTicket.description,
      },
    }).catch((e) => console.error('Error triggering repair email alert:', e));

    return newTicket;
  },

  dispatchTechnician: async (ticketId, techName, techPhone, techId, techEmail) => {
    const target = get().repairRequests.find((r) => r.id === ticketId);
    const assignedPhone = techPhone || target?.assignedTechnicianPhone || '';

    const patch = {
      assignedTechnician: techName,
      assignedTechnicianPhone: assignedPhone,
      assignedTechnicianId: techId || '',
      assignedTechnicianEmail: techEmail || '',
      techResponseStatus: 'PENDING' as const,
      status: 'Technician Dispatched' as RepairStatus,
    };

    set((state) => ({
      repairRequests: state.repairRequests.map((r) =>
        r.id === ticketId ? { ...r, ...patch } : r
      ),
    }));

    try {
      await updateDoc(doc(db, 'repairs', ticketId), patch);
    } catch (err) {
      console.error('Error dispatching technician in Firebase:', err);
    }

    if (target) {
      useNotificationStore.getState().addNotification({
        title: `Fundi Apangiwa: Tiketi #${target.requestNumber}`,
        titleSw: `Fundi Apangiwa: Tiketi #${target.requestNumber}`,
        message: `Fundi ${techName}${assignedPhone ? ` (Simu: ${assignedPhone})` : ''} amepangiwa tiketi ya matengenezo #${target.requestNumber}.`,
        messageSw: `Fundi ${techName}${assignedPhone ? ` (Simu: ${assignedPhone})` : ''} amepangiwa tiketi ya matengenezo #${target.requestNumber}.`,
        type: 'maintenance',
        isPush: true,
      });

      // Send real-time SMS to Customer notifying technician is dispatched
      if (target.phone) {
        sendCustomerSms({
          recipient: target.phone,
          customerName: target.customerName,
          requestNumber: target.requestNumber,
          technicianName: techName,
          technicianPhone: assignedPhone,
          serviceName: target.equipmentType ? `Matengenezo: ${target.equipmentType}` : 'Matengenezo ya Sola',
          type: 'repair_assigned',
        }).catch((err) => console.error('Error dispatching repair technician assigned SMS to customer:', err));
      }
    }
  },

  respondToRepairAssignment: async (ticketId, action, techNotes = '', techPhone = '') => {
    const target = get().repairRequests.find((r) => r.id === ticketId);
    const newStatus: RepairStatus = action === 'ACCEPTED' ? 'Accepted' : 'Rejected';
    const now = new Date().toLocaleString();
    const phoneToSave = techPhone || target?.assignedTechnicianPhone || '';

    const patch = {
      techResponseStatus: action,
      status: newStatus,
      techResponseDate: now,
      assignedTechnicianPhone: phoneToSave,
      ...(techNotes ? { techNotes } : {}),
    };

    set((state) => ({
      repairRequests: state.repairRequests.map((r) =>
        r.id === ticketId ? { ...r, ...patch } : r
      ),
    }));

    try {
      await updateDoc(doc(db, 'repairs', ticketId), patch);
    } catch (err) {
      console.error('Error updating repair response in Firebase:', err);
    }

    if (target) {
      const isAcc = action === 'ACCEPTED';
      useNotificationStore.getState().addNotification({
        title: isAcc ? `✅ Fundi Amekubali Tiketi #${target.requestNumber}` : `❌ Fundi Amekataa Tiketi #${target.requestNumber}`,
        titleSw: isAcc ? `✅ Fundi Amekubali Tiketi #${target.requestNumber}` : `❌ Fundi Amekataa Tiketi #${target.requestNumber}`,
        message: isAcc
          ? `Fundi ${target.assignedTechnician}${phoneToSave ? ` (Simu: ${phoneToSave})` : ''} amekubali rasmi tiketi ya matengenezo.`
          : `Fundi ${target.assignedTechnician} amekataa tiketi #${target.requestNumber}. Admin anapanga fundi mwingine.`,
        messageSw: isAcc
          ? `Fundi ${target.assignedTechnician}${phoneToSave ? ` (Simu: ${phoneToSave})` : ''} amekubali rasmi tiketi ya matengenezo.`
          : `Fundi ${target.assignedTechnician} amekataa tiketi #${target.requestNumber}. Admin anapanga fundi mwingine.`,
        type: 'maintenance',
        isPush: true,
      });
    }
  },

  updateRepairTechProgress: async (ticketId, status, techNotes) => {
    const target = get().repairRequests.find((r) => r.id === ticketId);
    const patch: any = { status };
    if (techNotes) patch.techNotes = techNotes;

    set((state) => ({
      repairRequests: state.repairRequests.map((r) =>
        r.id === ticketId ? { ...r, ...patch } : r
      ),
    }));

    try {
      await updateDoc(doc(db, 'repairs', ticketId), patch);
    } catch (err) {
      console.error('Error updating repair technician progress in Firebase:', err);
    }

    if (target) {
      const techPhone = target.assignedTechnicianPhone || '';
      const isResolved = (status as string) === 'Resolved' || (status as string) === 'Completed' || (status as string) === 'Imerekebishwa';
      const notifTitle = isResolved
        ? `✅ MATENGENEZO YAMEKAMILIKA! Tiketi #${target.requestNumber}`
        : `🔄 Maendeleo ya Matengenezo: Tiketi #${target.requestNumber}`;
      const notifMsg = isResolved
        ? `TAARIFA: Fundi ${target.assignedTechnician || 'Mhandisi'}${techPhone ? ` (Simu: ${techPhone})` : ''} ametatua na kukamilisha matengenezo ya Tiketi #${target.requestNumber}! Mteja: ${target.customerName}. Field Notes: ${techNotes || 'Matengenezo yamekamilika.'}`
        : `Fundi ${target.assignedTechnician || 'Mhandisi'}${techPhone ? ` (Simu: ${techPhone})` : ''} amesasisha hali: ${status}. Ripoti: ${techNotes || 'Kazi inaendelea.'}`;

      useNotificationStore.getState().addNotification({
        title: notifTitle,
        titleSw: notifTitle,
        message: notifMsg,
        messageSw: notifMsg,
        type: 'maintenance',
        isPush: true,
      });

      // If repair is resolved/completed, send instant SMS confirmation to the customer
      if (isResolved && target.phone) {
        sendCustomerSms({
          recipient: target.phone,
          customerName: target.customerName,
          requestNumber: target.requestNumber,
          technicianName: target.assignedTechnician || 'Fundi wa Dharura',
          technicianPhone: techPhone,
          serviceName: target.equipmentType ? `Matengenezo: ${target.equipmentType}` : 'Matengenezo ya Sola',
          type: 'repair_completed',
        }).catch((err) => console.error('Error dispatching repair completed SMS to customer:', err));
      }
    }
  },

  updateRepairStatus: async (ticketId, status) => {
    const target = get().repairRequests.find((r) => r.id === ticketId);

    set((state) => ({
      repairRequests: state.repairRequests.map((r) =>
        r.id === ticketId ? { ...r, status } : r
      ),
    }));

    try {
      await updateDoc(doc(db, 'repairs', ticketId), { status });
    } catch (err) {
      console.error('Error updating repair status in Firebase:', err);
    }

    if (target && target.phone) {
      const isResolved = (status as string) === 'Resolved' || (status as string) === 'Completed' || (status as string) === 'Imerekebishwa';
      if (isResolved) {
        sendCustomerSms({
          recipient: target.phone,
          customerName: target.customerName,
          requestNumber: target.requestNumber,
          technicianName: target.assignedTechnician || 'Fundi wa Dharura',
          technicianPhone: target.assignedTechnicianPhone,
          serviceName: target.equipmentType ? `Matengenezo: ${target.equipmentType}` : 'Matengenezo ya Sola',
          type: 'repair_completed',
        }).catch((err) => console.error('Error dispatching repair completed SMS to customer (admin):', err));
      }
    }
  },
}));

// Initialize Firebase sync automatically
useRepairsStore.getState().initFirebaseSync();
