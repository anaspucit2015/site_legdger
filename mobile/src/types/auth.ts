export type Role = 'admin' | 'site_supervisor' | 'accountant' | 'contractor';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};
