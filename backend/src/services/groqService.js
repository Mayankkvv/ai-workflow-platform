// Groq chat completion service.
// Model is chosen in this order: model sent by the workflow node -> GROQ_MODEL env var -> default.
// Retired models are automatically swapped for their replacements so old saved workflows keep working.

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

const FALLBACK_MODEL = "openai/gpt-oss-120b";

// Groq retired these models. Left side = old name, right side = replacement.
const DEPRECATED_MODEL_MAP = {
  "llama-3.3-70b-versatile": "openai/gpt-oss-120b",
  "llama-3.1-8b-instant": "openai/gpt-oss-20b",
};

// Pick the model to use and replace it if it has been retired.
const resolveModel = (requestedModel) => {
  // Read the env var here (not at the top of the file) so it works
  // even if dotenv loads after this file is imported.
  const chosen = requestedModel || process.env.GROQ_MODEL || FALLBACK_MODEL;
  const replacement = DEPRECATED_MODEL_MAP[chosen];

  if (replacement) {
    console.warn(
      `[Groq] Model "${chosen}" is retired. Using "${replacement}" instead.`
    );
    return replacement;
  }

  return chosen;
};

export const generateCompletion = async (prompt, model) => {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is not set in the environment variables.");
  }

  const resolvedModel = resolveModel(model);

  let response;
  try {
    response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: resolvedModel,
        messages: [{ role: "user", content: prompt }],
      }),
    });
  } catch (networkError) {
    throw new Error(`Could not reach Groq API: ${networkError.message}`);
  }

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      `Groq API error (${response.status}) using model "${resolvedModel}": ${errorBody}`
    );
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("Groq API returned an empty response.");
  }

  return content;
};