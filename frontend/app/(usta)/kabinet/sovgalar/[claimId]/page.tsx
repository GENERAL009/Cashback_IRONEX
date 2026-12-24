import type { Metadata } from "next";
import { ClaimDetails } from "@/features/gifts/claim-details";

export const metadata: Metadata = { title: "Sovg'a so'rovi" };

export default async function Page({ params }: { params: Promise<{ claimId: string }> }) {
  const { claimId } = await params;
  return <ClaimDetails claimId={claimId} />;
}
