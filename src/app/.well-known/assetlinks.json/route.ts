/**
 * Prova para o Android de que o APK pertence a este site (Trusted Web Activity).
 * Sem isso o APK abre com a barra do navegador no topo.
 * Configure ANDROID_PACOTE (ex.: br.com.brightbee.escola) e ANDROID_SHA256
 * (impressão digital do certificado; várias separadas por vírgula).
 */
export function GET() {
  const pacote = process.env.ANDROID_PACOTE;
  const digitais = (process.env.ANDROID_SHA256 ?? "")
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);
  const corpo =
    pacote && digitais.length
      ? [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: { namespace: "android_app", package_name: pacote, sha256_cert_fingerprints: digitais },
          },
        ]
      : [];
  return Response.json(corpo, { headers: { "Cache-Control": "public, max-age=3600" } });
}
