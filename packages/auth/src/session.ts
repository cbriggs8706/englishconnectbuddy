export type AuthUser = {
  id: string;
  email?: string | null;
  name?: string | null;
};

export type AuthSessionContract = {
  user: AuthUser | null;
};

export function normalizeEmail(email?: string | null) {
  return email?.trim().toLowerCase() ?? "";
}

export function sessionUserFromUnknown(value: {
  id?: string | null;
  email?: string | null;
  name?: string | null;
} | null | undefined): AuthUser | null {
  if (!value?.id) return null;
  return {
    id: value.id,
    email: value.email ?? null,
    name: value.name ?? null,
  };
}
