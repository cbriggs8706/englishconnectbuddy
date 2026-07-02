import type { Profile } from "@englishconnectbuddy/types";
import { normalizeEmail } from "./session";

export function isConfiguredAdminEmail(userEmail: string | null | undefined, adminEmail: string | null | undefined) {
  const configured = normalizeEmail(adminEmail);
  return Boolean(configured && normalizeEmail(userEmail) === configured);
}

export function profileHasAdminAccess(profile: Pick<Profile, "is_admin"> | null | undefined) {
  return Boolean(profile?.is_admin);
}

export function profileHasVolunteerAccess(profile: Pick<Profile, "is_volunteer"> | null | undefined) {
  return Boolean(profile?.is_volunteer);
}

export function applyAdminEmailOverride<TProfile extends Pick<Profile, "is_admin">>(
  profile: TProfile,
  userEmail: string | null | undefined,
  adminEmail: string | null | undefined,
): TProfile {
  if (!isConfiguredAdminEmail(userEmail, adminEmail)) {
    return profile;
  }

  return {
    ...profile,
    is_admin: true,
  };
}
