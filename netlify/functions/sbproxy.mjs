// Netlify Function：把 /sb/... 的請求在伺服器端轉送到 Supabase，再原樣回傳。
// 瀏覽器只跟 khitshu.netlify.app 講話，完全不碰 supabase.co，
// 因此 iCloud 私密轉送 / 廣告攔截 / DNS 封鎖都擋不到。

const SUPABASE = "https://exkutbjiquikghlqkbfj.supabase.co";

export default async (req) => {
  try {
    const url = new URL(req.url);

    // 取出 /.netlify/functions/sbproxy/ 後面的真正路徑，例如 rest/v1/sites
    const marker = "/sbproxy/";
    const i = url.pathname.indexOf(marker);
    const sub = i >= 0 ? url.pathname.slice(i + marker.length) : "";
    const target = SUPABASE + "/" + sub + url.search;

    // 複製來自瀏覽器的標頭（含 apikey / Authorization / Prefer 等），
    // 但移除會干擾轉送的標頭。
    const headers = new Headers(req.headers);
    headers.delete("host");
    headers.delete("connection");
    headers.delete("content-length");
    headers.delete("accept-encoding");

    const init = { method: req.method, headers };
    if (req.method !== "GET" && req.method !== "HEAD") {
      init.body = await req.arrayBuffer(); // 支援 JSON 與圖片等二進位上傳
    }

    const resp = await fetch(target, init);
    const buf = await resp.arrayBuffer();

    // 回傳給瀏覽器：移除壓縮/長度相關標頭（內容已被解壓），避免瀏覽器解碼錯誤。
    const out = new Headers(resp.headers);
    out.delete("content-encoding");
    out.delete("content-length");
    out.delete("transfer-encoding");

    return new Response(buf, { status: resp.status, headers: out });
  } catch (e) {
    return new Response(
      "Proxy error: " + (e && e.message ? e.message : String(e)),
      { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } }
    );
  }
};
