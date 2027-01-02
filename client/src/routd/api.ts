import type {
  RoutdAdminAgency,
  RoutdAdminAgencyListResponse,
  RoutdAdviserAddRequest,
  RoutdAdviserAddResponse,
  RoutdAgencyTrip,
  RoutdAgencyUpdateRequest,
  RoutdBureauResponse,
  RoutdClient,
  RoutdClientCreateRequest,
  RoutdClientCreateResponse,
  RoutdContextResponse,
  RoutdDelivery,
  RoutdShare,
  RoutdSharedContentResponse,
  RoutdTripCreateRequest,
  RoutdTripUpdateRequest,
} from '@trek/shared';
import { apiClient } from '../api/client';

/**
 * The ROUTD agency endpoints. Online-only on purpose: the management screen
 * changes accounts and sends invitations, which cannot be queued for later.
 */
const BUREAU = '/routd/bureau';
const ADMIN = '/routd/admin';

export const bureauApi = {
  overview: () => apiClient.get<RoutdBureauResponse>(BUREAU).then((r) => r.data),
  update: (body: RoutdAgencyUpdateRequest) => apiClient.put<RoutdBureauResponse>(BUREAU, body).then((r) => r.data),
  clients: () => apiClient.get<{ clients: RoutdClient[] }>(`${BUREAU}/clients`).then((r) => r.data.clients),
  addClient: (body: RoutdClientCreateRequest) =>
    apiClient.post<RoutdClientCreateResponse>(`${BUREAU}/clients`, body).then((r) => r.data),
  inviteClient: (clientId: number) =>
    apiClient.post<{ delivery: RoutdDelivery }>(`${BUREAU}/clients/${clientId}/invite`).then((r) => r.data.delivery),
  trips: () => apiClient.get<{ trips: RoutdAgencyTrip[] }>(`${BUREAU}/trips`).then((r) => r.data.trips),
  createTrip: (body: RoutdTripCreateRequest) =>
    apiClient.post<{ trip: RoutdAgencyTrip }>(`${BUREAU}/trips`, body).then((r) => r.data.trip),
  updateTrip: (tripId: number, body: RoutdTripUpdateRequest) =>
    apiClient.patch<{ trip: RoutdAgencyTrip }>(`${BUREAU}/trips/${tripId}`, body).then((r) => r.data.trip),
  inviteToTrip: (tripId: number) =>
    apiClient.post<{ delivery: RoutdDelivery }>(`${BUREAU}/trips/${tripId}/invite`).then((r) => r.data.delivery),
  sharesOf: (clientId: number) =>
    apiClient.get<{ shares: RoutdShare[] }>(`${BUREAU}/clients/${clientId}/shares`).then((r) => r.data.shares),
  share: (shareId: number) =>
    apiClient.get<RoutdSharedContentResponse>(`${BUREAU}/shares/${shareId}`).then((r) => r.data),
};

export const routdMyApi = {
  context: () => apiClient.get<RoutdContextResponse>('/routd/my/context').then((r) => r.data),
};

export const routdAdminApi = {
  agencies: () => apiClient.get<RoutdAdminAgencyListResponse>(`${ADMIN}/agencies`).then((r) => r.data),
  createAgency: (name: string) => apiClient.post<RoutdAdminAgency>(`${ADMIN}/agencies`, { name }).then((r) => r.data),
  addAdviser: (agencyId: number, body: RoutdAdviserAddRequest) =>
    apiClient.post<RoutdAdviserAddResponse>(`${ADMIN}/agencies/${agencyId}/advisers`, body).then((r) => r.data),
};

/** A shared story's photo, through the ROUTD route that checks the share. */
export function sharedPhotoUrl(shareId: number, photoId: number, size: 'thumbnail' | 'preview' = 'thumbnail') {
  return `/api${BUREAU}/shares/${shareId}/photos/${photoId}/${size}`;
}
