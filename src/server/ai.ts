import crypto from 'node:crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { AiContextMode, AiConversation, AiMessage } from '../shared/types.ts';
import { fetchPdfBuffer } from './browserProxy.ts';
import { getDb } from './db.ts';

const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);

function createAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Open Settings > Secrets in AI Studio to attach a valid Gemini API key.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientModelError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('500') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('overloaded') ||
    msg.includes('internal') ||
    msg.includes('deadline_exceeded') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed') ||
    msg.includes('network')
  );
}

function extractCleanAiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const outer = JSON.parse(raw) as { error?: { message?: string } | string };
    const innerMsg =
      typeof outer.error === 'string' ? outer.error : outer.error?.message;
    if (innerMsg) {
      try {
        const inner = JSON.parse(innerMsg) as { error?: { message?: string } };
        if (inner.error?.message) return inner.error.message;
      } catch {
        return innerMsg;
      }
    }
  } catch {
    // not raw JSON
  }
  return raw;
}

function getModelFallbackChain(primary: string): string[] {
  const normalized = ALLOWED_MODELS.has(primary) ? primary : 'gemini-4-hydrogen';
  const secondary =
    normalized === 'gemini-4-hydrogen' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
  // Multiple attempts alternating primary & fallback with backoff for 503/429 demand spikes
  return [normalized, secondary, secondary, normalized];
}

export async function testAiProviderHealth(modelName = 'gemini-4-hydrogen'): Promise<{
  ok: boolean;
  model: string;
  latencyMs: number;
  message: string;
}> {
  const chain = getModelFallbackChain(modelName);
  const ai = createAiClient();
  let lastError: unknown;

  for (let i = 0; i < chain.length; i++) {
    const candidate = chain[i];
    const start = Date.now();
    try {
      const response = await ai.models.generateContent({
        model: candidate,
        contents: 'Reply with OK.',
        config: {
          ...(candidate === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });
      const latencyMs = Date.now() - start;
      const fallbackNote =
        candidate !== modelName ? ` (fallback from ${modelName} due to high demand)` : '';
      return {
        ok: Boolean(response.text),
        model: candidate,
        latencyMs,
        message: `Connected to ${candidate} (${latencyMs} ms)${fallbackNote}.`,
      };
    } catch (err) {
      lastError = err;
      if (!isTransientModelError(err)) {
        throw new Error(extractCleanAiError(err));
      }
      await new Promise((r) => setTimeout(r, 300 * (i + 1)));
    }
  }

  throw new Error(extractCleanAiError(lastError));
}

export function listConversations(): AiConversation[] {
  const db = getDb();
  return db
    .prepare(
      'SELECT id, title, created_at as createdAt, updated_at as updatedAt FROM ai_conversations ORDER BY updated_at DESC'
    )
    .all() as unknown as AiConversation[];
}

export function createConversation(title = 'New Research Session'): AiConversation {
  const db = getDb();
  const now = Date.now();
  const id = `conv-${crypto.randomUUID()}`;
  db.prepare(
    'INSERT INTO ai_conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)'
  ).run(id, title.slice(0, 120), now, now);
  return { id, title: title.slice(0, 120), createdAt: now, updatedAt: now };
}

export function renameConversation(id: string, title: string): void {
  const db = getDb();
  db.prepare('UPDATE ai_conversations SET title = ?, updated_at = ? WHERE id = ?').run(
    title.slice(0, 120),
    Date.now(),
    id
  );
}

export function deleteConversation(id: string): void {
  const db = getDb();
  db.prepare('DELETE FROM ai_conversations WHERE id = ?').run(id);
}

export function getConversationMessages(conversationId: string): AiMessage[] {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT id, conversation_id as conversationId, role, content, context_summary as contextSummary, sources, created_at as createdAt FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC'
    )
    .all(conversationId) as Array<{
    id: string;
    conversationId: string;
    role: 'user' | 'assistant';
    content: string;
    contextSummary: string | null;
    sources: string | null;
    createdAt: number;
  }>;

  return rows.map((row) => ({
    ...row,
    sources: row.sources ? JSON.parse(row.sources) : undefined,
  }));
}

export interface AiStreamInput {
  conversationId?: string;
  prompt: string;
  model?: string;
  taskType?:
    | 'chat'
    | 'summarize'
    | 'key_points'
    | 'explain'
    | 'multi_tab'
    | 'writing'
    | 'research'
    | 'translate'
    | 'pdf';
  contextMode: AiContextMode;
  contextPages?: Array<{ title: string; url: string; content: string }>;
  selectedText?: string;
  pdfUrl?: string;
  saveConversation?: boolean;
}

export async function* streamAiResponse(
  input: AiStreamInput
): AsyncGenerator<{ type: 'meta' | 'chunk' | 'done'; data: unknown }> {
  // Never pretend to read a webpage if extraction failed
  if (
    (input.contextMode === 'current_page' || input.contextMode === 'selected_tabs') &&
    !input.pdfUrl
  ) {
    const validPages = (input.contextPages || []).filter((p) => p.content && p.content.trim().length > 0);
    if (validPages.length === 0) {
      throw new Error(
        'Page content extraction failed or returned no readable text for the selected tab(s). EXORA AI will not guess or pretend to read an unextracted page. Switch context mode to "No page context" or paste text manually.'
      );
    }
  }

  const ai = createAiClient();
  const model = input.model && ALLOWED_MODELS.has(input.model) ? input.model : 'gemini-4-hydrogen';
  const db = getDb();

  let pdfPart: { inlineData: { mimeType: string; data: string } } | null = null;
  if (input.pdfUrl) {
    const pdf = await fetchPdfBuffer(input.pdfUrl);
    pdfPart = {
      inlineData: {
        mimeType: 'application/pdf',
        data: pdf.buffer.toString('base64'),
      },
    };
  }

  let conversationId = input.conversationId;
  const save = input.saveConversation !== false;

  if (save) {
    if (!conversationId) {
      const autoTitle = input.prompt.trim().slice(0, 56) || 'EXORA AI Session';
      const created = createConversation(autoTitle);
      conversationId = created.id;
    }
    const userMsgId = `msg-${crypto.randomUUID()}`;
    const contextSummary = buildContextSummary(input);
    db.prepare(
      'INSERT INTO ai_messages (id, conversation_id, role, content, context_summary, sources, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      userMsgId,
      conversationId,
      'user',
      input.prompt,
      contextSummary,
      input.contextPages?.length
        ? JSON.stringify(input.contextPages.map((p) => ({ title: p.title, url: p.url })))
        : null,
      Date.now()
    );
  }

  yield {
    type: 'meta',
    data: {
      conversationId,
      model,
      contextSummary: buildContextSummary(input),
      sources: input.contextPages?.map((p) => ({ title: p.title, url: p.url })) || [],
    },
  };

  const historyMessages =
    conversationId && save ? getConversationMessages(conversationId).slice(-10, -1) : [];

  const systemInstruction = [
    'You are EXORA AI, the integrated research and browsing assistant inside EXORA Browser by Avora Group, Pakistan.',
    'Be accurate, structured, and concise. Never fabricate citations, URLs, or facts that are not present in the provided context or established knowledge.',
    'If page text or a PDF is provided, ground your answer strictly in that extracted content and cite source titles/URLs explicitly. If context is partial or missing, state that limitation clearly.',
    'Format output in clean Markdown with clear headings, bullet points, or comparison tables when helpful.',
  ].join(' ');

  const contextBlock = buildPromptContextBlock(input);
  const conversationTranscript = historyMessages
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n');

  const fullTextPrompt = [
    conversationTranscript ? `Prior conversation:\n${conversationTranscript}` : '',
    contextBlock,
    `User request:\n${input.prompt}`,
  ]
    .filter(Boolean)
    .join('\n\n---\n\n');

  const contentsPayload = pdfPart
    ? { parts: [pdfPart, { text: fullTextPrompt }] }
    : fullTextPrompt;

  const fallbackChain = getModelFallbackChain(model);
  let accumulated = '';
  let lastStreamError: unknown;

  for (let idx = 0; idx < fallbackChain.length; idx++) {
    const activeModel = fallbackChain[idx];
    let yieldedAnyChunk = false;
    try {
      const responseStream = await ai.models.generateContentStream({
        model: activeModel,
        contents: contentsPayload,
        config: {
          systemInstruction,
          ...(activeModel === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });

      for await (const chunk of responseStream) {
        const text = chunk.text;
        if (typeof text === 'string' && text.length > 0) {
          yieldedAnyChunk = true;
          accumulated += text;
          yield { type: 'chunk', data: { text } };
        }
      }

      if (!yieldedAnyChunk) {
        const direct = await ai.models.generateContent({
          model: activeModel,
          contents: contentsPayload,
          config: {
            systemInstruction,
            ...(activeModel === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        });
        const fallbackText = direct.text;
        if (typeof fallbackText === 'string' && fallbackText.trim().length > 0) {
          yieldedAnyChunk = true;
          accumulated += fallbackText;
          yield { type: 'chunk', data: { text: fallbackText } };
        }
      }

      if (yieldedAnyChunk) {
        lastStreamError = null;
        break;
      }
    } catch (err) {
      lastStreamError = err;
      if (yieldedAnyChunk || !isTransientModelError(err) || idx === fallbackChain.length - 1) {
        throw new Error(extractCleanAiError(err));
      }
      await new Promise((r) => setTimeout(r, 350 * (idx + 1)));
    }
  }

  if (lastStreamError && !accumulated) {
    throw new Error(extractCleanAiError(lastStreamError));
  }
  if (!accumulated) {
    throw new Error('EXORA AI received an empty response from the model. Please try your request again.');
  }

  if (save && conversationId && accumulated) {
    const assistantMsgId = `msg-${crypto.randomUUID()}`;
    const sources = input.contextPages?.map((p) => ({ title: p.title, url: p.url })) || [];
    db.prepare(
      'INSERT INTO ai_messages (id, conversation_id, role, content, context_summary, sources, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      assistantMsgId,
      conversationId,
      'assistant',
      accumulated,
      buildContextSummary(input),
      sources.length ? JSON.stringify(sources) : null,
      Date.now()
    );
    db.prepare('UPDATE ai_conversations SET updated_at = ? WHERE id = ?').run(
      Date.now(),
      conversationId
    );
  }

  yield { type: 'done', data: { conversationId, length: accumulated.length } };
}

function buildContextSummary(input: AiStreamInput): string {
  if (input.pdfUrl) return `PDF Document: ${input.pdfUrl}`;
  if (input.contextMode === 'none') return 'No page context shared';
  if (input.contextMode === 'selected_text') {
    return `Selected text (${input.selectedText?.length || 0} chars)`;
  }
  if (input.contextMode === 'selected_tabs') {
    return `${input.contextPages?.length || 0} selected tab(s)`;
  }
  if (input.contextMode === 'current_page') {
    const first = input.contextPages?.[0];
    return first ? `Active page: ${first.title}` : 'No active page content';
  }
  return 'Manual context';
}

function buildPromptContextBlock(input: AiStreamInput): string {
  if (input.contextMode === 'none') return '';
  if (input.contextMode === 'selected_text' && input.selectedText) {
    return `User-selected excerpt:\n"""\n${input.selectedText.slice(0, 16_000)}\n"""`;
  }
  if (input.contextPages && input.contextPages.length > 0) {
    return input.contextPages
      .slice(0, 6)
      .filter((p) => p.content && p.content.trim().length > 0)
      .map(
        (page, idx) =>
          `[Source ${idx + 1}] Title: ${page.title}\nURL: ${page.url}\nExtracted content:\n${page.content.slice(0, 12_000)}`
      )
      .join('\n\n');
  }
  return '';
}
