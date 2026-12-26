// Optional OpenAI-compatible task planner. It proposes structured intents only;
// all execution remains behind TaskEngine's allowlist and capability checks.
async function planTask(text, { endpoint, apiKey, model }) {
  if (!endpoint || !apiKey || !model) throw new Error('AI planner is not configured.');
  const response = await fetch(endpoint.replace(/\/$/, '') + '/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      messages: [
        { role: 'system', content: 'Convert the player request into JSON only: {"intent":"status|follow|home|explore|gather|mine|craft|build|farm|guard|chat|unknown","target":"","needsConfirmation":true}. Never output commands, code, or instructions to bypass server permissions. Do not claim an action was performed.' },
        { role: 'user', content: String(text).slice(0, 500) }
      ]
    }),
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('AI provider returned HTTP ' + response.status);
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('AI provider returned no plan.');
  const parsed = JSON.parse(content.replace(/^\s*```json|\s*```$/g, '').trim());
  const allowed = new Set(['status','follow','home','explore','gather','mine','craft','build','farm','guard','chat','unknown']);
  if (!allowed.has(parsed.intent)) parsed.intent = 'unknown';
  parsed.target = String(parsed.target || '').slice(0, 100);
  parsed.needsConfirmation = true;
  return parsed;
}
module.exports = { planTask };
