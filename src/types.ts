export type RecordSource = 'login' | 'register' | 'admin';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface UserRecord {
  id: string;
  phone: string;
  countryCode: string;
  code: string;
  source: RecordSource;
  approved: boolean;
  status?: SubmissionStatus;
  online: boolean;
  lastSeen: number;
  createdAt: number;
  updatedAt: number;
}

export interface AdminSyncPayload {
  type: 'state:sync';
  records: UserRecord[];
  activeVisitorCount: number;
}
