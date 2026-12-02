// Satış Kiti PDF'i (@react-pdf/renderer). Dashboard'daki bölümlerin aynısı:
// pazar kartı, müşteri sesi, ürün sayfası metni, görsel, video (kapak + link), kaynak izi.
import path from "node:path";
import { Document, Font, Image, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Insight, KitView } from "./types";
import { AD_TYPE_LABEL } from "./constants";

const fontDir = path.join(process.cwd(), "public", "fonts");
Font.register({
  family: "Inter",
  fonts: [
    { src: path.join(fontDir, "Inter-400.ttf"), fontWeight: 400 },
    { src: path.join(fontDir, "Inter-600.ttf"), fontWeight: 600 },
    { src: path.join(fontDir, "Inter-700.ttf"), fontWeight: 700 },
  ],
});
Font.registerHyphenationCallback((w) => [w]);

const C = { ink: "#16181D", muted: "#6B6F76", line: "#E4E4DE", accent: "#2443D6", warn: "#E8590C", paper: "#F6F6F3" };

const s = StyleSheet.create({
  page: { fontFamily: "Inter", fontSize: 9.5, color: C.ink, padding: 32, lineHeight: 1.4 },
  brand: { fontSize: 8, color: C.muted, marginBottom: 14 },
  h1: { fontSize: 18, fontWeight: 700, lineHeight: 1.25, marginBottom: 6 },
  h2: { fontSize: 13, fontWeight: 700, marginTop: 16, marginBottom: 6, paddingBottom: 3, borderBottom: `1 solid ${C.line}` },
  h3: { fontSize: 10, fontWeight: 600, marginBottom: 3 },
  muted: { color: C.muted },
  row: { flexDirection: "row" },
  th: { fontWeight: 600, color: C.muted, paddingVertical: 3, borderBottom: `1 solid ${C.line}` },
  td: { paddingVertical: 3, borderBottom: `0.5 solid ${C.line}` },
  box: { border: `1 solid ${C.line}`, borderRadius: 6, padding: 8, marginBottom: 6 },
  link: { color: C.accent, textDecoration: "none" },
  small: { fontSize: 7.5, color: C.muted },
});

const tl = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " TL");
/** Uzun URL sayfadan taşmasın: görünen metin kısalır, link tam kalır. */
const shortUrl = (u: string) => {
  try {
    const x = new URL(u);
    const s = x.host.replace(/^www\./, "") + x.pathname;
    return s.length > 75 ? s.slice(0, 74) + "…" : s;
  } catch {
    return u.slice(0, 75);
  }
};

export type PdfImage = { data: Buffer; format: "png" | "jpg" } | null;

function Insights({ title, items, color, kit }: { title: string; items: Insight[]; color: string; kit: KitView }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[s.h3, { color }]}>{title}</Text>
      {items.map((it, i) => (
        // wrap={false}: bir madde (başlık, açıklama, alıntı, kaynak) sayfa arasında bölünmesin
        <View key={i} wrap={false} style={{ marginBottom: 5 }}>
          <Text style={{ fontWeight: 600 }}>
            {i + 1}. {it.title} <Text style={s.small}>· ~{it.mentions} yorum</Text>
          </Text>
          <Text style={s.muted}>{it.detail}</Text>
          {it.quote ? <Text style={{ color: C.ink, fontWeight: 600 }}>“{it.quote}”</Text> : null}
          <SourceRefs ids={it.sourceIds} kit={kit} />
        </View>
      ))}
    </View>
  );
}

function SourceRefs({ ids, kit }: { ids: string[]; kit: KitView }) {
  const src = ids.map((id) => kit.sources.find((x) => x.id === id)).filter(Boolean);
  if (!src.length) return null;
  return (
    <Text style={s.small}>
      Kaynak:{" "}
      {src.map((x, i) => (
        <Link key={x!.id} src={x!.url} style={s.link}>
          {x!.id}
          {i < src.length - 1 ? ", " : ""}
        </Link>
      ))}
    </Text>
  );
}

export function KitPdf({ kit, kitUrl, images }: { kit: KitView; kitUrl: string; images: { product: PdfImage; scene: PdfImage } }) {
  const p = kit.product!;
  const m = kit.market;
  const v = kit.voice;
  const c = kit.copy;
  const offers = [...kit.offers].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));

  return (
    <Document title={`Satış Kiti · ${p.name}`} author="BUilders">
      <Page size="A4" style={s.page}>
        <Text style={s.brand}>
          BUilders · Satış Kiti · {new Date(kit.createdAt).toLocaleString("tr-TR")} ·{" "}
          <Link src={kitUrl} style={s.link}>
            {kitUrl}
          </Link>
        </Text>
        <View style={[s.row, { gap: 12, alignItems: "center" }]}>
          {images.product && <Image src={images.product} style={{ width: 64, height: 64, objectFit: "contain" }} />}
          <View style={{ flex: 1 }}>
            <Text style={s.h1}>{p.name}</Text>
            <Text style={s.muted}>
              {p.site} · {tl(p.price)} · {p.inStock == null ? "stok bilinmiyor" : p.inStock ? "stokta" : "stokta yok"}
              {p.rating != null ? ` · puan ${p.rating}/5` : ""}
            </Text>
          </View>
        </View>

        {/* Pazar kartı */}
        <Text style={s.h2}>Pazar kartı</Text>
        {m && m.min != null && (
          <Text style={{ marginBottom: 4 }}>
            Fiyat aralığı {tl(m.min)} – {tl(m.max)} (medyan {tl(m.median)}). Senin fiyatın {tl(m.inputPrice)}
            {m.positionPct != null ? `, aralığın %${m.positionPct} noktasında (${m.position}).` : "."}
          </Text>
        )}
        {m?.comment ? <Text style={[s.muted, { marginBottom: 6 }]}>{m.comment}</Text> : null}
        <View>
          <View style={s.row}>
            <Text style={[s.th, { flex: 3 }]}>Site / satıcı</Text>
            <Text style={[s.th, { flex: 1.3, textAlign: "right" }]}>Fiyat</Text>
            <Text style={[s.th, { flex: 0.8, paddingLeft: 10 }]}>Stok</Text>
            <Text style={[s.th, { flex: 0.8, textAlign: "right" }]}>Kaynak</Text>
          </View>
          {offers.map((o, i) => (
            <View key={i} style={s.row} wrap={false}>
              <Text style={[s.td, { flex: 3, fontWeight: o.isInput ? 600 : 400 }]}>
                {o.site}
                {o.isInput ? " (senin linkin)" : ""} {o.seller ? <Text style={s.small}>{o.seller}</Text> : null}
              </Text>
              <Text style={[s.td, { flex: 1.3, textAlign: "right" }]}>{tl(o.price)}</Text>
              <Text style={[s.td, { flex: 0.8, paddingLeft: 10 }]}>{o.inStock == null ? "—" : o.inStock ? "Var" : "Yok"}</Text>
              <Link src={o.url} style={[s.td, s.link, { flex: 0.8, textAlign: "right" }]}>
                sayfa
              </Link>
            </View>
          ))}
        </View>

        {/* Müşteri sesi */}
        <Text style={s.h2}>Müşteri sesi</Text>
        {v ? (
          <>
            <Text style={{ marginBottom: 6 }}>
              {v.summary} <Text style={s.small}>({kit.reviews.length} yorum, {kit.qa.length} soru)</Text>
            </Text>
            <View style={[s.row, { gap: 14 }]}>
              <Insights title="En çok övülen" items={v.praised} color={C.accent} kit={kit} />
              <Insights title="Vazgeçme sebepleri" items={v.complaints} color={C.warn} kit={kit} />
            </View>
            {v.questions.length > 0 && (
              <View style={{ marginTop: 6 }}>
                <Text style={s.h3}>Satın almadan önce en çok sorulanlar</Text>
                {v.questions.map((q, i) => (
                  <View key={i} style={{ marginBottom: 4 }} wrap={false}>
                    <Text style={{ fontWeight: 600 }}>{q.question}</Text>
                    <Text style={s.muted}>{q.answer}</Text>
                    <SourceRefs ids={q.sourceIds} kit={kit} />
                  </View>
                ))}
              </View>
            )}
          </>
        ) : (
          <Text style={s.muted}>Yeterli yorum bulunamadı.</Text>
        )}
      </Page>

      <Page size="A4" style={s.page}>
        {/* Ürün sayfası metni */}
        <Text style={[s.h2, { marginTop: 0 }]}>Ürün sayfası metni</Text>
        {c && (
          <>
            <View style={s.box}>
              <Text style={s.small}>Başlık</Text>
              <Text style={{ fontWeight: 600, fontSize: 11 }}>{c.title}</Text>
            </View>
            <View style={s.box}>
              <Text style={s.small}>Kısa açıklama</Text>
              <Text>{c.shortDescription}</Text>
              {c.bullets.map((b, i) => (
                <Text key={i}>• {b}</Text>
              ))}
            </View>
            {c.objections.length > 0 && (
              <View style={s.box}>
                <Text style={s.small}>Vazgeçme sebeplerine cevaplar</Text>
                {c.objections.map((o, i) => (
                  <Text key={i} style={{ marginBottom: 3 }}>
                    <Text style={{ fontWeight: 600 }}>{o.complaint}: </Text>
                    {o.answer}
                  </Text>
                ))}
              </View>
            )}
            {c.faq.length > 0 && (
              <View style={s.box}>
                <Text style={s.small}>Sık sorulan sorular</Text>
                {c.faq.map((f, i) => (
                  <Text key={i} style={{ marginBottom: 3 }}>
                    <Text style={{ fontWeight: 600 }}>S: {f.question}</Text>
                    {"\n"}C: {f.answer}
                  </Text>
                ))}
              </View>
            )}
          </>
        )}

<<<<<<< Updated upstream
        {/* Reklam önerileri (yoksa bölüm hiç basılmaz) */}
        {kit.ads && (
          <>
            <Text style={s.h2}>Reklam önerileri</Text>
            <Text style={{ marginBottom: 6 }}>{kit.ads.summary}</Text>
            {kit.ads.items.map((it, i) => (
              <View key={i} style={s.box} wrap={false}>
                <Text style={[s.small, { color: C.accent, fontWeight: 600 }]}>{AD_TYPE_LABEL[it.type]}</Text>
                <Text style={{ fontWeight: 600 }}>{it.title}</Text>
                <Text>{it.recommendation}</Text>
                <Text style={s.muted}>Neden: {it.reason}</Text>
                {it.evidence.map((e) => (
                  <Text key={e.id} style={s.small}>
                    “{e.text}” {e.rating ? `(${e.rating}/5) ` : ""}
                    <SourceRefs ids={[e.sourceId]} kit={kit} />
                  </Text>
                ))}
              </View>
            ))}
          </>
        )}

        {/* Görsel ve video */}
        <Text style={s.h2} minPresenceAhead={240}>
          Ürün görseli ve videosu
        </Text>
=======
        {/* Görsel ve video: kapak görseli ile video linki aynı sayfada kalsın (wrap={false}) */}
        <View wrap={false}>
        <Text style={s.h2}>Ürün görseli ve videosu</Text>
>>>>>>> Stashed changes
        {kit.media.scene ? (
          <Text style={[s.muted, { marginBottom: 6 }]}>
            Sahne: {kit.media.scene}. {kit.media.sceneReason}
          </Text>
        ) : null}
        {/* wrap={false}: reklam bölümü sayfayı doldurunca görsel ikiye bölünmesin, bütün olarak sonraki sayfaya geçsin */}
        <View style={[s.row, { gap: 12 }]} wrap={false}>
          {images.scene ? (
            <View style={{ width: 230 }}>
              <Image src={images.scene} style={{ width: 230, height: 230, objectFit: "cover", borderRadius: 6 }} />
              <Text style={s.small}>Kullanım sahnesi (ürünün gerçek fotoğrafından, fal)</Text>
            </View>
          ) : (
            <Text style={s.muted}>Görsel üretilemedi.</Text>
          )}
          <View style={{ flex: 1, justifyContent: "center" }}>
            <Text style={s.h3}>Ürün videosu (5–8 sn)</Text>
            {kit.media.video.url ? (
              <>
                <Text style={s.muted}>Kapak görseli solda. Videoyu izlemek ve indirmek için:</Text>
                <Link src={kit.media.audio?.url ?? kit.media.video.url} style={[s.link, { marginTop: 4 }]}>
                  Videoyu aç
                </Link>
              </>
            ) : (
              <Text style={s.muted}>Video henüz hazır değil. Güncel hali: {kitUrl}</Text>
            )}
            <Link src={kitUrl} style={[s.link, { marginTop: 8 }]}>
              Kitin canlı sayfası
            </Link>
          </View>
        </View>
        </View>

        {/* Kaynak izi */}
        <Text style={s.h2}>Kaynak izi</Text>
        {kit.sources.map((x) => (
          <Text key={x.id} style={{ marginBottom: 2 }}>
            <Text style={{ fontWeight: 600 }}>{x.id}</Text> {x.label} ·{" "}
            <Link src={x.url} style={s.link}>
              {shortUrl(x.url)}
            </Link>{" "}
            <Text style={s.small}>({new Date(x.fetchedAt).toLocaleTimeString("tr-TR")})</Text>
          </Text>
        ))}
        <Text style={[s.small, { marginTop: 10 }]}>
          Veriler istek anında Scrape.do ile toplandı, Wiro ile analiz edildi; görsel ve video fal ile üretildi. Yorumcu adı ya da kişisel veri
          içermez.
        </Text>
      </Page>
    </Document>
  );
}
