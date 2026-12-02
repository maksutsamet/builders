// Paylaşılabilir Satış Kiti sayfası. Ajan çalışırken ilerlemeyi,
// bitince dashboard'u gösterir (aynı sayfa, veriler geldikçe dolar).
import { KitScreen } from "@/components/KitScreen";

export default async function KitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string | string[] }> }) {
  const { id } = await params;
  // ?tab= ile paylaşılan link doğru sekmede açılır
  const { tab } = await searchParams;
  return <KitScreen id={id} initialTab={typeof tab === "string" ? tab : undefined} />;
}
