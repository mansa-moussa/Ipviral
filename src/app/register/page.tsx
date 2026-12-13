import { AuthForm } from "@/components/AuthForm";
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <div className="px-4"><AuthForm mode="register" next={(await searchParams).next} /></div>;
}
