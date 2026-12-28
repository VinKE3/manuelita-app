export const WORKER_LABORS = ["Poda", "Raleo", "Cosecha", "Otras Labores"] as const;
export type WorkerLabor = (typeof WORKER_LABORS)[number];

export type WorkerProfile = {
  id: string;
  dni: string;
  fullName: string;
  phone: string | null;
  labor?: string | null;
  source?: string;
  crops: string[];
};

export type MobileFlyer = {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string;
  convocatoriaId: string | null;
  convocatoriaTitle: string | null;
  priority: number;
  createdAt: string;
};

export type MobileConvocatoria = {
  id: string;
  title: string;
  crop: string;
  modality: string;
  description: string;
  startDate: string;
  endDate: string;
  meetingPoint: string | null;
  maxCapacity: number;
  confirmedCount: number;
  hideWhenFull: boolean;
  status: "open" | "full" | "closed";
  flyerImageUrl: string | null;
  isConfirmedByMe: boolean;
  isFull: boolean;
  spotsRemaining: number;
  conflictingConvocatoriaTitle: string | null;
};

export type MobileFeedResponse = {
  flyers: MobileFlyer[];
  convocatorias: MobileConvocatoria[];
  fetchedAt: string;
};

export type ConfirmAttendanceResponse = {
  confirmed: boolean;
  confirmedCount: number;
  maxCapacity: number;
  spotsRemaining: number;
  status: "open" | "full" | "closed";
};

export type MobileVersionResponse = {
  latestNativeVersion: string;
  minNativeVersion: string;
  apkDownloadUrl: string;
  message: string | null;
};
