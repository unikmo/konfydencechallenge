import VerifyEmailPage from "@/app/account/verify/page";

export { metadata } from "@/app/account/verify/page";

export const dynamic = "force-dynamic";

export default async function GermanVerifyEmailPage(props: {
  searchParams: Promise<{ email?: string; next?: string; error?: string; sent?: string; lang?: string }>;
}) {
  const sp = await props.searchParams;
  return VerifyEmailPage({ searchParams: Promise.resolve({ ...sp, lang: "de" }) });
}
