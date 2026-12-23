export interface AuthenticatedToken {
  uid: string;
  email: string | null;
  name: string | null;
  picture: string | null;
}

export interface UserProfile {
  id: string;
  firebaseUid: string;
  email: string | null;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface AuthMeResponse {
  user: UserProfile;
}
