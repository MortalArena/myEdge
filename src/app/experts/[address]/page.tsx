import { redirect } from 'next/navigation';

export default async function ExpertProfileRedirect({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  redirect(`/trader/${address}`);
}
