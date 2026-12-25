export type WorkerProfile = {
  id: string;
  dni: string;
  fullName: string;
  phone: string | null;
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
  meetingPoint: string | null;
  maxCapacity: number;
  confirmedCount: number;
  hideWhenFull: boolean;
  status: "open" | "full" | "closed";
  flyerImageUrl: string | null;
  isConfirmedByMe: boolean;
  isFull: boolean;
  spotsRemaining: number;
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
