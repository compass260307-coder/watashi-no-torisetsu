import {
  consumeStream,
  createUIMessageStream,
  createUIMessageStreamResponse,
  createIdGenerator,
  safeValidateUIMessages,
  type UIMessage,
} from "ai";
import { NextResponse } from "next/server";
import { consumeRateLimit, isSafeOpaqueToken, readJsonObject } from "@/lib/api-security";
import { anthropicUsage, recordAiUsage } from "@/lib/ai-usage.mjs";
import { hasForeignText, normalizeAmericanSpelling } from "@/lib/english-ai-text.mjs";
import { callClaude } from "@/lib/claude.mjs";
import { buildHoshiyomiInstructions } from "@/lib/hoshiyomi/prompt";
import {
  ensureHoshiyomiCreditsFromPurchase,
  loadHoshiyomiConversation,
  reserveHoshiyomiMessage,
  saveHoshiyomiConversation,
  settleHoshiyomiMessage,
} from "@/lib/hoshiyomi/store";
import { checkOrigin } from "@/lib/origin-check";
import { getSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase-server";
import { hasFullAccess } from "@/lib/entitlements";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_MESSAGE_LENGTH = 1200;

// 明確な断定だけを拒否する。確認の質問や「理由は分からない」という回答は通す。
function assumesPrivateIntent(text: string) {
  const busyClaim = /\b(?:most of the time|usually|generally),?\s+["“‘']?i(?:['’]m| am) (?:too )?busy["”’']?\s+(?:really )?means\b/i;
  const mindReading = /(?:^|[.!?]\s+)(?:they|he|she) (?:definitely|certainly|obviously) (?:likes?|loves?|wants?|feels?|means?)\b/i;
  return busyClaim.test(text) || mindReading.test(text);
}

function userText(message: UIMessage): string | null {
  if (message.role !== "user") return null;
  if (message.parts.some((part) => part.type !== "text")) return null;
  const text = message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("\n")
    .trim();
  return text && text.length <= MAX_MESSAGE_LENGTH ? text : null;
}

function messageText(message: UIMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("\n")
    .trim();
}

function conversationPrompt(
  messages: UIMessage[],
  locale: "ja" | "ko" | "en" | "id",
): string {
  const transcript = messages
    .map((message) => {
      const speaker =
        message.role === "user"
          ? locale === "ko"
            ? "이용자"
            : locale === "id"
              ? "Pengguna"
            : locale === "en"
              ? "User"
            : "利用者"
          : locale === "ko"
            ? "Alice"
            : locale === "id"
              ? "Alice"
            : locale === "en"
              ? "Alice"
            : "Alice";
      return `${speaker}: ${messageText(message)}`;
    })
    .filter((line) => !line.endsWith(": "))
    .join("\n\n");

  return locale === "ko"
    ? `아래 대화의 마지막 이용자 메시지에 자연스러운 한국어 존댓말로 답해 주세요. 답변 본문만 작성해 주세요.\n\n${transcript}`
    : locale === "id"
      ? `Jawab pesan terakhir pengguna di bawah ini dalam Bahasa Indonesia yang hangat dan alami. Tulis hanya isi jawaban.\n\n${transcript}`
      : locale === "en"
      ? `Reply to the final user message below in warm, natural English. Write only the response body.\n\n${transcript}`
      : `以下の会話の最後の利用者メッセージに、自然な日本語で回答してください。回答本文だけを書いてください。\n\n${transcript}`;
}

export async function POST(request: Request) {
  const originCheck = checkOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.error }, { status: 403 });
  }

  const session = await getSession(request as never);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [credits, fullAccess] = await Promise.all([
    ensureHoshiyomiCreditsFromPurchase(session.id),
    hasFullAccess(session.id),
  ]);
  if (!fullAccess || !credits.available || credits.data.total <= 0) {
    return NextResponse.json({ error: "Chat access required" }, { status: 403 });
  }

  const body = await readJsonObject(request, 24_000);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const locale = body.value.locale === "ko" ? "ko" : body.value.locale === "en" ? "en" : body.value.locale === "id" ? "id" : "ja";

  const rateLimit = await consumeRateLimit(request, {
    scope: "hoshiyomi-chat",
    identifier: session.id,
    limit: 6,
    windowSeconds: 60,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error:
          locale === "id"
            ? "Tunggu sebentar, lalu coba berbicara lagi."
            : locale === "ko"
              ? "잠시 기다린 뒤 다시 이야기해 주세요."
              : locale === "en"
                ? "Please wait a moment, then try again."
                : "少し間をあけてから、もう一度お話しください。",
      },
      {
        status: 429,
        headers: rateLimit.retryAfterSeconds
          ? { "Retry-After": String(rateLimit.retryAfterSeconds) }
          : undefined,
      },
    );
  }

  const conversationId = body.value.id;
  if (!isSafeOpaqueToken(conversationId, 8, 64)) {
    return NextResponse.json({ error: "Invalid conversation id" }, { status: 400 });
  }

  const checkedMessage = await safeValidateUIMessages({
    messages: [body.value.message],
  });
  if (!checkedMessage.success || checkedMessage.data.length !== 1) {
    return NextResponse.json({ error: "Invalid message" }, { status: 400 });
  }
  const newMessage = checkedMessage.data[0];
  if (!userText(newMessage)) {
    return NextResponse.json(
      {
        error:
          locale === "ko"
            ? `메시지는 ${MAX_MESSAGE_LENGTH}자 이내로 입력해 주세요.`
            : locale === "id"
              ? `Pesan harus berisi paling banyak ${MAX_MESSAGE_LENGTH} karakter.`
            : locale === "en"
              ? `Please keep your message to ${MAX_MESSAGE_LENGTH} characters or fewer.`
              : `メッセージは${MAX_MESSAGE_LENGTH}文字以内で入力してください。`,
      },
      { status: 400 },
    );
  }

  const storedMessages =
    (await loadHoshiyomiConversation(session.id, conversationId)) ?? [];
  let validatedStoredMessages: UIMessage[] = [];
  if (storedMessages.length > 0) {
    const checkedStored = await safeValidateUIMessages({
      messages: storedMessages,
    });
    if (!checkedStored.success) {
      console.error(
        "[hoshiyomi] stored message validation failed",
        checkedStored.error,
      );
      return NextResponse.json(
        { error: "Conversation could not be loaded" },
        { status: 500 },
      );
    }
    validatedStoredMessages = checkedStored.data;
  }
  const messages = [...validatedStoredMessages, newMessage];
  // 保存用の履歴を維持し、モデルに渡す過去の発言だけを絞る。
  const context = validatedStoredMessages.filter((message) => {
    const previousLocale = (message.metadata as { locale?: string } | undefined)?.locale;
    if (previousLocale && previousLocale !== locale) return false;
    return locale !== "en" || !hasForeignText(messageText(message));
  }).slice(-20);

  // プロンプト構築中の例外で回数が消費されないよう、構築後に予約する。
  const instructions = await buildHoshiyomiInstructions(session.id, locale);
  const reservationId = createIdGenerator({ prefix: "credit", size: 16 })();
  const usage = await reserveHoshiyomiMessage(session.id, reservationId);
  if (!usage.allowed || !usage.ownerId) {
    return NextResponse.json(
      {
        error:
          locale === "ko"
            ? "채팅 횟수를 모두 사용했어요."
            : locale === "id"
              ? "Kamu sudah menggunakan semua jawaban Alice."
            : locale === "en"
              ? "You’ve used all your replies from Alice."
              : "チャットの利用回数を使い切りました。",
        code: "credits_exhausted",
        used: usage.used,
        remaining: usage.remaining,
      },
      { status: 429 },
    );
  }

  const creditOwnerId = usage.ownerId;
  let generationSucceeded = false;
  const responseStream = createUIMessageStream({
    originalMessages: messages,
    generateId: createIdGenerator({ prefix: "msg", size: 16 }),
    async execute({ writer }) {
      const model = process.env.CLAUDE_MODEL ?? "unknown";
      const startedAt = Date.now();
      let response;
      try {
        response = await callClaude({
          system: instructions,
          prompt: conversationPrompt([...context, newMessage], locale),
          model: process.env.CLAUDE_MODEL,
          maxTokens: 900,
          timeoutMs: 45_000,
          // instructions はユーザー内で安定した長い前置きなので、連続対話中の再処理を省く
          cacheSystem: true,
        });
      } catch (error) {
        await recordAiUsage(supabaseAdmin, {
          userId: session.id,
          feature: "hoshiyomi_chat",
          provider: "anthropic",
          model,
          modality: "text",
          status: "failed",
          generationKey: reservationId,
          attempt: 1,
          durationMs: Date.now() - startedAt,
          error,
          metadata: { locale, cache_system: true },
        });
        throw error;
      }
      const rawText = response.text?.trim();
      const text = locale === "en" && rawText ? normalizeAmericanSpelling(rawText) : rawText;
      const wrongLanguage = locale === "en" && !!text && hasForeignText(text);
      const assumedIntent = locale === "en" && !!text && assumesPrivateIntent(text);
      const normalizedUsage = anthropicUsage(response.raw);
      await recordAiUsage(supabaseAdmin, {
        userId: session.id,
        feature: "hoshiyomi_chat",
        provider: "anthropic",
        model,
        modality: "text",
        status: "succeeded",
        generationKey: reservationId,
        attempt: 1,
        durationMs: Date.now() - startedAt,
        providerRequestId: response.raw?.id,
        ...normalizedUsage,
        metadata: {
          locale,
          cache_system: true,
          output_generated: Boolean(text),
          wrong_language: wrongLanguage,
          assumed_intent: assumedIntent,
        },
      });
      if (wrongLanguage) throw new Error("Unexpected reply language");
      if (assumedIntent) throw new Error("Unsupported claim about another person");
      if (!text) throw new Error("Claude returned an empty response");

      const textId = createIdGenerator({ prefix: "text", size: 16 })();
      writer.write({ type: "text-start", id: textId });
      writer.write({ type: "text-delta", id: textId, delta: text });
      writer.write({ type: "text-end", id: textId });
      generationSucceeded = true;
    },
    onEnd: async ({ messages: completeMessages, isAborted }) => {
      const commit = generationSucceeded && !isAborted;
      try {
        await settleHoshiyomiMessage(creditOwnerId, reservationId, commit);
        if (!commit) return;
        await saveHoshiyomiConversation({
          id: conversationId,
          userId: session.id,
          messages: completeMessages.map((message, index) =>
            index < validatedStoredMessages.length ? message : {
              ...message,
              metadata: { locale },
            }
          ),
        });
      } catch (error) {
        console.error("[hoshiyomi] conversation save failed", error);
      }
    },
    onError: (error) => {
      console.error("[hoshiyomi] direct model generation failed", error);
      return locale === "ko"
        ? "별을 제대로 읽지 못했어요. 잠시 뒤 다시 이야기해 주세요."
        : locale === "id"
          ? "Aku belum dapat membaca bintang dengan jelas. Coba lagi sebentar lagi."
        : locale === "en"
          ? "I couldn't read the stars clearly just now. Please try again in a moment."
          : "うまく星を読めませんでした。少し時間をおいて、もう一度お話しください。";
    },
  });

  return createUIMessageStreamResponse({
    stream: responseStream,
    consumeSseStream: consumeStream,
  });
}
