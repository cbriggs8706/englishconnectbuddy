import { ProfilePageClient } from "./profile-page-client";

type ProfilePageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const authErrorParam = resolvedSearchParams.authError;
  const authError = Array.isArray(authErrorParam) ? authErrorParam[0] : authErrorParam;

  return <ProfilePageClient authError={authError} />;
}
