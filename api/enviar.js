// Función serverless de Vercel: recibe la carta y la reenvía por correo a Kikes (vía Resend).
// Variables de entorno necesarias (se configuran en Vercel → Settings → Environment Variables):
//   RESEND_API_KEY  -> la API key de tu cuenta Resend (resend.com)
//   MAIL_TO         -> correo de Kikes donde deben llegar las cartas (ej. laura.pulido@kikes.com.co)
//   MAIL_FROM       -> (opcional) remitente; por defecto onboarding@resend.dev
module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método no permitido' });
    return;
  }
  try {
    var body = req.body || {};
    var comparendo = String(body.comparendo || '').trim();
    var placa = String(body.placa || '').trim();
    var filename = String(body.filename || '').trim();
    var contentBase64 = body.contentBase64;

    if (!contentBase64) { res.status(400).json({ error: 'Falta el archivo.' }); return; }

    var apiKey = process.env.RESEND_API_KEY;
    var to = process.env.MAIL_TO;
    var from = process.env.MAIL_FROM || 'onboarding@resend.dev';
    if (!apiKey || !to) {
      res.status(500).json({ error: 'Falta configurar RESEND_API_KEY o MAIL_TO en Vercel.' });
      return;
    }

    var comp = comparendo || 'sin-numero';
    var asunto = 'Carta de cambio de contraventor — Comparendo ' + comp + (placa ? ' — Placa ' + placa : '');
    var safeName = filename || ('carta-' + comp + '.pdf');
    var html =
      '<p>El renting subió la <b>carta de cambio de contraventor</b> desde la página de Kikes.</p>' +
      '<ul>' +
      '<li><b>Comparendo:</b> ' + comp + '</li>' +
      (placa ? '<li><b>Placa:</b> ' + placa + '</li>' : '') +
      '<li><b>Archivo:</b> ' + safeName + '</li>' +
      '</ul>' +
      '<p>La carta va <b>adjunta</b> a este correo.</p>';

    var r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'Cartas Renting Kikes <' + from + '>',
        to: [to],
        subject: asunto,
        html: html,
        attachments: [{ filename: safeName, content: contentBase64 }]
      })
    });

    if (!r.ok) {
      var detalle = '';
      try { detalle = (await r.text()).slice(0, 300); } catch (e) {}
      res.status(502).json({ error: 'No se pudo enviar el correo.', detalle: detalle });
      return;
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error inesperado: ' + (e && e.message ? e.message : e) });
  }
};
