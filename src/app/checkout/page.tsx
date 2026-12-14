import { redirect } from "next/navigation";

export default async function Checkout({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  redirect(`/dashboard/buy?${new URLSearchParams(await searchParams)}`);
}
