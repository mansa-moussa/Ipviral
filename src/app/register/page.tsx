import { AuthForm } from "@/components/AuthForm";
import { googleEnabled } from "@/lib/google";

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  return <div className="px-4"><AuthForm mode="register" next={sp.next} error={sp.error} google={googleEnabled()} /></div>;
}
