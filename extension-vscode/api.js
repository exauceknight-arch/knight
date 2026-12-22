'use strict';

/** Découpe un flux SSE « chat completions » et renvoie les morceaux de texte. */
async function* readDeltas(body) {
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      const json = JSON.parse(data);
      if (json.error) throw new Error(json.error.message || 'Erreur du serveur');
      const text = json.choices?.[0]?.delta?.content;
      if (text) yield text;
    }
  }
}

async function* streamChat({ baseUrl, apiKey, model, messages, signal }) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ model, messages, stream: true }),
    signal,
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 500);
    throw new Error(`Erreur ${res.status} : ${detail}`);
  }
  yield* readDeltas(res.body);
}

module.exports = { readDeltas, streamChat };
