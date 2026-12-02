// Paylaşılabilir Satış Kiti sayfası. Ajan çalışırken ilerlemeyi,
// bitince dashboard'u gösterir (aynı sayfa, veriler geldikçe dolar).
import { KitScreen } from "@/components/KitScreen";

export default async function KitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <KitScreen id={id} />;
}
