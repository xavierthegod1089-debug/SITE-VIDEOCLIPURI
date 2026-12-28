// Se lipeste in Cloudflare > Workers. Necesita: binding "AI" (Workers AI) si secretul PASSWORD.
export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type' };
    const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (!env.PASSWORD || req.headers.get('Authorization') !== 'Bearer ' + env.PASSWORD) return json({ error: { message: 'Parola gresita' } }, 401);
    try {
      const body = await req.json(), path = new URL(req.url).pathname;
      if (path === '/v1/chat/completions') {
        const r = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', { messages: body.messages, max_tokens: 4000 });
        const content = typeof r.response === 'string' ? r.response : JSON.stringify(r.response);
        return json({ choices: [{ message: { content } }] });
      }
      if (path === '/image') {
        const r = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt: body.prompt.slice(0, 2000), steps: 4 });
        return json({ image: r.image });
      }
      return json({ error: { message: 'Ruta necunoscuta' } }, 404);
    } catch (e) {
      return json({ error: { message: e.message } }, 500);
    }
  }
};
