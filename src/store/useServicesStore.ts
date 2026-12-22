import { create } from 'zustand';
import { SolarService, ServiceRequest, ServiceStatus } from '../types';
import { db } from '../lib/firebase';
import { useNotificationStore } from './useNotificationStore';
import { sendAdminEmailTrigger } from '../services/emailService';
import { sendCustomerSms } from '../services/smsService';
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';

interface ServicesState {
  services: SolarService[];
  serviceRequests: ServiceRequest[];
  isFirebaseSynced: boolean;
  isLoading: boolean;

  initFirebaseSync: () => void;

  addService: (service: Omit<SolarService, 'id'>) => Promise<SolarService>;
  editService: (id: string, updated: Partial<SolarService>) => Promise<void>;
  deleteService: (id: string) => Promise<void>;

  createServiceRequest: (req: Omit<ServiceRequest, 'id' | 'requestNumber' | 'status' | 'createdAt'>) => Promise<ServiceRequest>;
  assignEngineer: (requestId: string, engineerName: string, engineerPhone?: string, engineerId?: string, engineerEmail?: string) => Promise<void>;
  respondToServiceAssignment: (requestId: string, action: 'ACCEPTED' | 'REJECTED', techNotes?: string, techPhone?: string) => Promise<void>;
  updateServiceTechProgress: (requestId: string, status: ServiceStatus, techNotes?: string) => Promise<void>;
  updateRequestStatus: (requestId: string, status: ServiceStatus) => Promise<void>;
  clearAllServicesAndRequests: () => Promise<void>;
}

const recentServiceSubmissions = new Map<string, { timestamp: number; req: ServiceRequest }>();

const SERVICES_CACHE_KEY = 'yma_cached_services_v1';
const REQUESTS_CACHE_KEY = 'yma_cached_requests_v1';

const normalizeService = (raw: any, docId?: string): SolarService => ({
  ...raw,
  id: String(raw?.id || docId || `s-${Date.now()}`),
  name: String(raw?.name || raw?.title || 'Solar Service'),
  nameSw: String(raw?.nameSw || raw?.name || raw?.title || 'Huduma ya Sola'),
  category: String(raw?.category || 'Installation'),
  basePriceTzs: Number(raw?.basePriceTzs ?? raw?.priceTzs ?? raw?.price ?? 0) || 0,
  durationHours: String(raw?.durationHours || '2 - 4 Hours'),
  description: String(raw?.description || ''),
  descriptionSw: String(raw?.descriptionSw || raw?.description || ''),
  imageUrl: String(raw?.imageUrl || ''),
  features: Array.isArray(raw?.features) ? raw.features : [],
});

const loadCachedServices = (): SolarService[] => {
  try {
    const raw = localStorage.getItem(SERVICES_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .filter((item) => item && !item._testTag)
          .map((item) => normalizeService(item));
      }
    }
  } catch (e) {
    console.error('Error reading cached services:', e);
  }
  return [];
};

const loadCachedRequests = (): ServiceRequest[] => {
  try {
    const raw = localStorage.getItem(REQUESTS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((item) => item && !item._testTag);
    }
  } catch (e) {
    console.error('Error reading cached service requests:', e);
  }
  return [];
};

const initialServices = loadCachedServices();
const initialRequests = loadCachedRequests();

export const useServicesStore = create<ServicesState>((set, get) => ({
  services: initialServices,
  serviceRequests: initialRequests,
  isFirebaseSynced: false,
  isLoading: initialServices.length === 0,

  initFirebaseSync: () => {
    if (get().isFirebaseSynced) return;
    set({ isFirebaseSynced: true });

    // Sync Services catalog
    const servicesRef = collection(db, 'services');
    onSnapshot(
      servicesRef,
      (snapshot) => {
        if (snapshot.docs.length > 0) {
          const remoteServices: SolarService[] = snapshot.docs
            .map((d) => ({ data: d.data(), docId: d.id }))
            .filter(({ data }) => data && !data._testTag)
            .map(({ data, docId }) => normalizeService(data, docId));
          try {
            localStorage.setItem(SERVICES_CACHE_KEY, JSON.stringify(remoteServices));
          } catch (e) {}
          set({ services: remoteServices, isLoading: false });
        } else {
          set({ services: [], isLoading: false });
        }
      },
      (err) => {
        console.error('Firestore services sync error:', err);
        set({ isLoading: false });
      }
    );

    // Sync Service Requests
    const serviceRequestsRef = collection(db, 'serviceRequests');
    onSnapshot(
      serviceRequestsRef,
      (snapshot) => {
        const remoteReqs: ServiceRequest[] = snapshot.docs
          .map((d) => ({ ...(d.data() as any), id: (d.data() as any)?.id || d.id }))
          .filter((r) => r && !r._testTag) as ServiceRequest[];
        try {
          localStorage.setItem(REQUESTS_CACHE_KEY, JSON.stringify(remoteReqs));
        } catch (e) {}
        set({ serviceRequests: remoteReqs });
      },
      (err) => console.error('Firestore serviceRequests sync error:', err)
    );
  },

  addService: async (serviceData) => {
    const id = `s-${Date.now()}`;
    const newService: SolarService = {
      ...serviceData,
      id,
    };

    set((state) => ({ services: [...state.services, newService] }));

    try {
      await setDoc(doc(db, 'services', id), newService);
    } catch (err) {
      console.error('Error saving service to Firebase:', err);
    }

    return newService;
  },

  editService: async (id, updated) => {
    set((state) => ({
      services: state.services.map((s) => (s.id === id ? { ...s, ...updated } : s)),
    }));

    try {
      await updateDoc(doc(db, 'services', id), updated);
    } catch (err) {
      console.error('Error updating service in Firebase:', err);
    }
  },

  deleteService: async (id) => {
    set((state) => ({
      services: state.services.filter((s) => s.id !== id),
    }));

    try {
      await deleteDoc(doc(db, 'services', id));
    } catch (err) {
      console.error('Error deleting service from Firebase:', err);
    }
  },

  createServiceRequest: async (reqData) => {
    // Deduplication check: prevent multi-clicks / duplicate submissions within 5 seconds
    const dedupKey = `${reqData.userId || reqData.phone || ''}_${reqData.serviceId}_${reqData.preferredDate}_${reqData.timeSlot}`;
    const now = Date.now();
    const existing = recentServiceSubmissions.get(dedupKey);
    if (existing && now - existing.timestamp < 5000) {
      console.warn('Duplicate service request detected, returning existing request:', existing.req.requestNumber);
      return existing.req;
    }

    const randomNum = Math.floor(10000 + Math.random() * 90000);
    const id = `sr-${Date.now()}`;
    const newReq: ServiceRequest = {
      ...reqData,
      id,
      requestNumber: `SRV-${randomNum}`,
      status: 'Queued',
      createdAt: new Date().toISOString().split('T')[0],
    };

    // Cache submission key
    recentServiceSubmissions.set(dedupKey, { timestamp: now, req: newReq });
    // Clean old entries after 1 minute
    setTimeout(() => {
      recentServiceSubmissions.delete(dedupKey);
    }, 60000);

    const cleanReq = JSON.parse(JSON.stringify(newReq));
    set((state) => ({ serviceRequests: [newReq, ...state.serviceRequests] }));

    try {
      await setDoc(doc(db, 'serviceRequests', id), cleanReq);
    } catch (err) {
      console.error('Error creating service request in Firebase:', err);
    }

    // Notify customer
    useNotificationStore.getState().addNotification({
      title: `Ombi la Huduma Limepokelewa: #${newReq.requestNumber}`,
      titleSw: `Ombi la Huduma Limepokelewa: #${newReq.requestNumber}`,
      message: `Habari ${newReq.customerName}, ombi lako la ${newReq.serviceName} limepokelewa. Mhandisi atawasiliana nawe hivi punde.`,
      messageSw: `Habari ${newReq.customerName}, ombi lako la ${newReq.serviceName} limepokelewa. Mhandisi atawasiliana nawe hivi punde.`,
      type: 'maintenance',
      isPush: true,
      userId: newReq.userId || newReq.phone,
      userEmail: newReq.email,
      targetRole: 'CUSTOMER',
      url: '/account',
    });

    // Notify admin (all roles including STAFF_ADMIN receive this)
    useNotificationStore.getState().addNotification({
      title: `Ombi Jipya la Huduma: #${newReq.requestNumber}`,
      titleSw: `Ombi Jipya la Huduma: #${newReq.requestNumber}`,
      message: `Mteja ${newReq.customerName} (${newReq.phone}) amefanya ombi la huduma (${newReq.serviceName}). Eneo: ${newReq.region}, ${newReq.district}.`,
      messageSw: `Mteja ${newReq.customerName} (${newReq.phone}) amefanya ombi la huduma (${newReq.serviceName}). Eneo: ${newReq.region}, ${newReq.district}.`,
      type: 'maintenance',
      isPush: true,
      targetRole: 'ADMIN',
      url: '/admin',
    });

    // Trigger real-time admin email notification for all admins & staff
    sendAdminEmailTrigger({
      type: 'service',
      data: {
        requestNumber: newReq.requestNumber,
        customerName: newReq.customerName,
        phone: newReq.phone,
        serviceName: newReq.serviceName,
        location: `${newReq.region}, ${newReq.district}`,
        preferredDate: newReq.preferredDate,
        timeSlot: newReq.timeSlot,
        notes: newReq.notes,
      },
    }).catch((e) => console.error('Error triggering service booking email alert:', e));

    return newReq;
  },

  assignEngineer: async (requestId, engineerName, engineerPhone, engineerId, engineerEmail) => {
    const target = get().serviceRequests.find((r) => r.id === requestId);
    const assignedPhone = engineerPhone || target?.assignedTechnicianPhone || '';

    const patch = {
      assignedTechnician: engineerName,
      assignedTechnicianPhone: assignedPhone,
      assignedTechnicianId: engineerId || '',
      assignedTechnicianEmail: engineerEmail || '',
      techResponseStatus: 'PENDING' as const,
      status: 'Technician Dispatched' as ServiceStatus,
    };

    set((state) => ({
      serviceRequests: state.serviceRequests.map((r) =>
        r.id === requestId ? { ...r, ...patch } : r
      ),
    }));

    try {
      await updateDoc(doc(db, 'serviceRequests', requestId), patch);
    } catch (err) {
      console.error('Error assigning engineer in Firebase:', err);
    }

    if (target) {
      useNotificationStore.getState().addNotification({
        title: `Mhandisi Apangiwa: Huduma #${target.requestNumber}`,
        titleSw: `Mhandisi Apangiwa: Huduma #${target.requestNumber}`,
        message: `Mhandisi ${engineerName}${assignedPhone ? ` (Simu: ${assignedPhone})` : ''} amepangiwa ombi la huduma #${target.requestNumber}.`,
        messageSw: `Mhandisi ${engineerName}${assignedPhone ? ` (Simu: ${assignedPhone})` : ''} amepangiwa ombi la huduma #${target.requestNumber}.`,
        type: 'maintenance',
        isPush: true,
      });

      // Send real-time SMS to Customer notifying them of the assigned technician
      if (target.phone) {
        sendCustomerSms({
          recipient: target.phone,
          customerName: target.customerName,
          requestNumber: target.requestNumber,
          serviceName: target.serviceName,
          technicianName: engineerName,
          technicianPhone: assignedPhone,
          type: 'technician_assigned',
        }).catch((err) => console.error('Error dispatching technician assignment SMS to customer:', err));
      }
    }
  },

  respondToServiceAssignment: async (requestId, action, techNotes = '', techPhone = '') => {
    const target = get().serviceRequests.find((r) => r.id === requestId);
    const newStatus: ServiceStatus = action === 'ACCEPTED' ? 'Accepted' : 'Rejected';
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
      serviceRequests: state.serviceRequests.map((r) =>
        r.id === requestId ? { ...r, ...patch } : r
      ),
    }));

    try {
      await updateDoc(doc(db, 'serviceRequests', requestId), patch);
    } catch (err) {
      console.error('Error recording technician response in Firebase:', err);
    }

    if (target) {
      const isAcc = action === 'ACCEPTED';
      useNotificationStore.getState().addNotification({
        title: isAcc ? `✅ Fundi Amekubali Huduma #${target.requestNumber}` : `❌ Fundi Amekataa Huduma #${target.requestNumber}`,
        titleSw: isAcc ? `✅ Fundi Amekubali Huduma #${target.requestNumber}` : `❌ Fundi Amekataa Huduma #${target.requestNumber}`,
        message: isAcc
          ? `Mhandisi ${target.assignedTechnician}${phoneToSave ? ` (Simu: ${phoneToSave})` : ''} amekubali ombi la ufungaji #${target.requestNumber}.`
          : `Mhandisi ${target.assignedTechnician} amekataa ombi la ufungaji #${target.requestNumber}.`,
        messageSw: isAcc
          ? `Mhandisi ${target.assignedTechnician}${phoneToSave ? ` (Simu: ${phoneToSave})` : ''} amekubali ombi la ufungaji #${target.requestNumber}.`
          : `Mhandisi ${target.assignedTechnician} amekataa ombi la ufungaji #${target.requestNumber}.`,
        type: 'maintenance',
        isPush: true,
      });
    }
  },

  updateServiceTechProgress: async (requestId, status, techNotes) => {
    const target = get().serviceRequests.find((r) => r.id === requestId);
    const patch: any = { status };
    if (techNotes) patch.techNotes = techNotes;

    set((state) => ({
      serviceRequests: state.serviceRequests.map((r) =>
        r.id === requestId ? { ...r, ...patch } : r
      ),
    }));

    try {
      await updateDoc(doc(db, 'serviceRequests', requestId), patch);
    } catch (err) {
      console.error('Error updating technician service progress in Firebase:', err);
    }

    if (target) {
      const techPhone = target.assignedTechnicianPhone || '';
      const isCompleted = (status as string) === 'Completed' || (status as string) === 'Imekamilika';
      const notifTitle = isCompleted
        ? `✅ KAZI IMEKAMILIKA! Huduma #${target.requestNumber}`
        : `🔄 Maendeleo ya Ufungaji: Huduma #${target.requestNumber}`;
      const notifMsg = isCompleted
        ? `TAARIFA: Fundi ${target.assignedTechnician || 'Mhandisi'}${techPhone ? ` (Simu: ${techPhone})` : ''} ameweka kazi ya ufungaji #${target.requestNumber} kuwa IMEKAMILIKA! Mteja: ${target.customerName}. Field Notes: ${techNotes || 'Kazi imekamilika.'}`
        : `Fundi ${target.assignedTechnician || 'Mhandisi'}${techPhone ? ` (Simu: ${techPhone})` : ''} amesasisha hali: ${status}. Ripoti: ${techNotes || 'Kazi inaendelea.'}`;

      useNotificationStore.getState().addNotification({
        title: notifTitle,
        titleSw: notifTitle,
        message: notifMsg,
        messageSw: notifMsg,
        type: 'maintenance',
        isPush: true,
      });

      // If job is completed, send instant SMS confirmation to the customer
      if (isCompleted && target.phone) {
        sendCustomerSms({
          recipient: target.phone,
          customerName: target.customerName,
          requestNumber: target.requestNumber,
          serviceName: target.serviceName,
          technicianName: target.assignedTechnician || 'Mhandisi Wetu',
          technicianPhone: techPhone,
          type: 'job_completed',
        }).catch((err) => console.error('Error dispatching job completion SMS to customer:', err));
      }
    }
  },

  updateRequestStatus: async (requestId, status) => {
    const target = get().serviceRequests.find((r) => r.id === requestId);

    set((state) => ({
      serviceRequests: state.serviceRequests.map((r) =>
        r.id === requestId ? { ...r, status } : r
      ),
    }));

    try {
      await updateDoc(doc(db, 'serviceRequests', requestId), { status });
    } catch (err) {
      console.error('Error updating request status in Firebase:', err);
    }

    // If marked completed by admin, send confirmation SMS to customer
    if (target && target.phone) {
      const isCompleted = (status as string) === 'Completed' || (status as string) === 'Imekamilika';
      if (isCompleted) {
        sendCustomerSms({
          recipient: target.phone,
          customerName: target.customerName,
          requestNumber: target.requestNumber,
          serviceName: target.serviceName,
          technicianName: target.assignedTechnician || 'Mhandisi Wetu',
          technicianPhone: target.assignedTechnicianPhone,
          type: 'job_completed',
        }).catch((err) => console.error('Error dispatching completion SMS to customer (admin):', err));
      }
    }
  },

  clearAllServicesAndRequests: async () => {
    const currentServices = get().services;
    const currentRequests = get().serviceRequests;

    set({ services: [], serviceRequests: [] });

    for (const s of currentServices) {
      deleteDoc(doc(db, 'services', s.id)).catch(() => {});
    }
    for (const req of currentRequests) {
      deleteDoc(doc(db, 'serviceRequests', req.id)).catch(() => {});
    }
  },
}));

// Initialize Firebase sync automatically
useServicesStore.getState().initFirebaseSync();
