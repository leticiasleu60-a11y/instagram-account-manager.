// Vercel Serverless Function: OAuth callback for Meta Unified Login.
// This endpoint receives Meta's redirect. It deliberately does not exchange
// or expose the authorization code yet; token exchange and secure persistence
// will be added with the database-backed connection flow.
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send(page("Método não permitido", "A Meta deve retornar a esta página por uma solicitação GET."));
  }

  const query = req.query || {};
  if (query.error || query.error_reason) {
    return res.status(400).send(page(
      "Autorização não concluída",
      "O acesso não foi autorizado ou foi cancelado. Volte ao Instagram Professional Manager e tente novamente."
    ));
  }

  if (typeof query.code !== "string" || !query.code.trim()) {
    return res.status(400).send(page(
      "Retorno recebido sem código",
      "A Meta retornou para o endereço correto, mas não enviou um código de autorização. Confira a configuração de login do aplicativo."
    ));
  }

  // Never print the one-time authorization code or tokens into the page/logs.
  return res.status(200).send(page(
    "Retorno da Meta recebido",
    "A Meta retornou ao Instagram Professional Manager com um código de autorização. A conexão ainda não foi finalizada: a próxima etapa será trocar esse código por um token no servidor e salvá-lo com segurança."
  ));
};

function page(title, message) {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>${safeTitle} | Instagram Professional Manager</title>
  <style>
    *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#101018;color:#f7f5fb;font:15px/1.6 system-ui,sans-serif}
    main{width:min(100%,560px);padding:30px;border:1px solid #30303d;border-radius:18px;background:#191923}
    h1{font-size:24px;margin:0 0 12px}p{color:#c4c1ce;margin:0}
    small{display:block;margin-top:24px;color:#9290a0}
  </style>
</head>
<body><main><h1>${safeTitle}</h1><p>${safeMessage}</p><small>Instagram Professional Manager</small></main></body>
</html>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
