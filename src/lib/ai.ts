import 'server-only';
import { HttpError } from '@/lib/http';

// The one place that talks to an AI service. Groq's free plan is used today; its API follows the
// common "chat completions" format, so another service can take its place by changing this file.

const API_URL = 'https://api.groq.com/openai/v1';
/** Follows a JSON schema exactly, which not every model can. */
const MODEL = 'openai/gpt-oss-120b';
/** Room for the answer. With the question, it must stay under the free plan's 8,000 tokens a minute. */
const MAX_ANSWER_TOKENS = 4000;
const TIMEOUT_MS = 45_000;

export const isAiConfigured = () => Boolean(process.env.GROQ_API_KEY);

type Question = {
  instructions: string;
  text: string;
  /** A name for the answer's format, and the format as a strict JSON schema. */
  name: string;
  format: object;
};

/** Asks the AI, and returns the JSON it answers with. The caller must still check its contents. */
export async function askForJson({ instructions, text, name, format }: Question): Promise<unknown> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new HttpError(503, 'This is not available on this site right now.');

  let response: Response;
  let body: string;
  try {
    response = await fetch(`${process.env.GROQ_API_URL || API_URL}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || MODEL,
        messages: [
          { role: 'system', content: instructions },
          { role: 'user', content: text },
        ],
        response_format: { type: 'json_schema', json_schema: { name, strict: true, schema: format } },
        reasoning_effort: 'low',
        include_reasoning: false,
        max_completion_tokens: MAX_ANSWER_TOKENS,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await response.text();
  } catch (error) {
    console.error('The AI service did not answer:', (error as Error).message);
    throw new HttpError(504, 'The AI did not answer in time. Please try again in a minute.');
  }

  if (!response.ok) {
    // Only the service's error code: its messages can repeat parts of what was sent.
    const code = /"code"\s*:\s*"([\w-]+)"/.exec(body)?.[1] ?? '';
    console.error('The AI service refused:', response.status, code);
    if (response.status === 429) {
      const wait = Number(response.headers.get('retry-after'));
      throw new HttpError(
        429,
        wait > 120
          ? 'Today’s free AI limit for this site is used up. Please try again tomorrow.'
          : 'The AI is busy. Please try again in a minute.',
      );
    }
    if (response.status === 413) throw new HttpError(413, 'This text is too long for the AI.');
    throw new HttpError(502, 'The AI could not do this right now. Please try again later.');
  }

  try {
    const { choices } = JSON.parse(body) as { choices: { message: { content: string } }[] };
    return JSON.parse(choices[0].message.content);
  } catch {
    // Also when the answer was cut off because it became too long.
    console.error('The AI service gave an answer that is not JSON');
    throw new HttpError(502, 'The AI gave an incomplete answer. Please try again.');
  }
}
