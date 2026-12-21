const crypto = require("crypto");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");

  const clearStateCookie = "ipm_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/instagram; Max-Age=0";
  const query = req.query || {};

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send(page("Método não permitido", "A Meta deve retornar por uma solicitação GET."));
  }

  if (query.error || query.error_reason) {
    res.setHeader("Set-Cookie", clearStateCookie);
    return res.status(400).send(page("Autorização não concluída", "O acesso foi cancelado ou não autorizado. Volte ao painel e tente novamente."));
  }

  const cookieHeader = req.headers.cookie || "";
  const cookieState = cookieHeader.split(";").map(v => v.trim()).find(v => v.startsWith("ipm_oauth_state="))?.slice("ipm_oauth_state=".length);
  const returnedState = typeof query.state === "string" ? query.state : "";

  if (!cookieState || !returnedState || cookieState.length !== returnedState.length ||
      !crypto.timingSafeEqual(Buffer.from(cookieState), Buffer.from(returnedState))) {
    res.setHeader("Set-Cookie", clearStateCookie);
    return res.status(400).send(page("Sessão de autorização inválida", "Não foi possível validar a sessão de login. Volte ao painel e inicie novamente."));
  }

  res.setHeader("Set-Cookie", clearStateCookie);

  const code = typeof query.code === "string" ? query.code : "";
  if (!code) {
    return res.status(400).send(page("Código de autorização ausente", "A Meta não retornou o código necessário. Confira a configuração e tente novamente."));
  }

  const { META_APP_ID, META_APP_SECRET } = process.env;
  if (!META_APP_ID || !META_APP_SECRET) {
    return res.status(500).send(page("Configuração incompleta", "As credenciais do aplicativo não estão disponíveis no servidor."));
  }

  const redirectUri = "https://instagram-professional-manager-git-feature-a3e9ce-googlecom133.vercel.app/api/instagram/callback";

  try {
    const tokenUrl = new URL("https://graph.facebook.com/v27.0/oauth/access_token");
    tokenUrl.search = new URLSearchParams({
      client_id: META_APP_ID,
      client_secret: META_APP_SECRET,
      redirect_uri: redirectUri,
      code
    }).toString();

    const tokenResponse = await fetch(tokenUrl, { method: "GET", headers: { Accept: "application/json" } });
    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.access_token) {
      return res.status(400).send(page("Não foi possível concluir a autorização", "A Meta não aceitou a troca do código. Confira o App ID, App Secret, configuração e URL de retorno."));
    }

    const accountsUrl = new URL("https://graph.facebook.com/v27.0/me/assigned_instagram_accounts");
    accountsUrl.search = new URLSearchParams({
      fields: "id,username",
      access_token: tokenData.access_token
    }).toString();

    const accountsResponse = await fetch(accountsUrl, { headers: { Accept: "application/json" } });
    const accountsData = await accountsResponse.json();

    if (!accountsResponse.ok || accountsData.error) {
      return res.status(400).send(page("Autorização recebida, mas não foi possível listar as contas", "Confira se a configuração concedeu a permissão instagram_basic e se uma conta profissional foi compartilhada."));
    }

    const usernames = Array.isArray(accountsData.data)
      ? accountsData.data.map(account => account && typeof account.username === "string" ? "@" + account.username : "").filter(Boolean)
      : [];

    // This verification build intentionally does not persist or expose the access token.
    return res.status(200).send(page(
      "Autorização concluída",
      usernames.length
        ? "A Meta autorizou o acesso. Contas compartilhadas: " + usernames.join(", ") + ". Esta etapa é apenas um teste: o token ainda não foi salvo no banco de dados."
        : "A Meta autorizou o acesso, mas não retornou contas compartilhadas. Confira os ativos selecionados na configuração. O token não foi salvo nesta etapa."
    ));
  } catch (error) {
    return res.status(502).send(page("Falha ao comunicar com a Meta", "O servidor não conseguiu concluir a verificação. Tente novamente mais tarde."));
  }
};

function page(title, message) {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${safeTitle} | Instagram Professional Manager</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#101018;color:#f7f5fb;font:15px/1.6 system-ui,sans-serif}main{width:min(100%,560px);padding:30px;border:1px solid #30303d;border-radius:18px;background:#191923}h1{font-size:24px;margin:0 0 12px}p{color:#c4c1ce;margin:0}small{display:block;margin-top:24px;color:#9290a0}</style></head>
<body><main><h1>${safeTitle}</h1><p>${safeMessage}</p><small>Instagram Professional Manager</small></main></body></html>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
