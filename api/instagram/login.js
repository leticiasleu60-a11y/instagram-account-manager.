const crypto = require("crypto");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send("Método não permitido.");
  }

  const { META_APP_ID, META_LOGIN_CONFIG_ID } = process.env;
  const redirectUri = "https://instagram-professional-manager-git-feature-a3e9ce-googlecom133.vercel.app/api/instagram/callback";

  if (!META_APP_ID || !META_LOGIN_CONFIG_ID) {
    return res.status(500).send("Configuração do login incompleta no servidor.");
  }

  const state = crypto.randomBytes(32).toString("hex");
  res.setHeader("Set-Cookie", `ipm_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api/instagram; Max-Age=600`);

  const authorize = new URL("https://www.facebook.com/dialog/oauth");
  authorize.search = new URLSearchParams({
    client_id: META_APP_ID,
    config_id: META_LOGIN_CONFIG_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    prompt: "login"
  }).toString();
  authorize.searchParams.set("state", state);

  return res.redirect(302, authorize.toString());
};
