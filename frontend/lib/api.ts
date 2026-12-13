import type {
  AskResponse,
  ChatTurn,
  DocumentListResponse,
  IngestResponse,
} from "./types";

import { supabase } from "./supabase";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

/**
 * Get the current Supabase access token.
 */
async function getAccessToken(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw new Error("Unable to verify your session. Please sign in again.");
  }

  const token = data.session?.access_token;

  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  return token;
}

/**
 * Extract a safe error message from FastAPI.
 */
async function errorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  if (response.status === 401) {
    return "Your session is invalid or expired. Please sign in again.";
  }

  try {
    const body: unknown = await response.json();

    if (
      typeof body === "object" &&
      body !== null &&
      "detail" in body &&
      typeof body.detail === "string"
    ) {
      return body.detail;
    }
  } catch {
    // Use the fallback for non-JSON responses.
  }

  return fallback;
}

/**
 * Retrieve documents belonging to the authenticated user.
 */
export async function listDocuments(): Promise<DocumentListResponse> {
  const token = await getAccessToken();

  const response = await fetch(`${API_URL}/documents`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      await errorMessage(response, "Could not load your saved documents."),
    );
  }

  return response.json();
}

/**
 * Ingest a PDF for the authenticated user.
 */
export async function ingestDocument(file: File): Promise<IngestResponse> {
  const token = await getAccessToken();

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}/documents/ingest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(
      await errorMessage(
        response,
        "Could not upload the PDF. Please try again.",
      ),
    );
  }

  return response.json();
}

/**
 * Ask a question about the selected document.
 */
export async function askDocument(
  documentId: string,
  question: string,
  messages: ChatTurn[],
): Promise<AskResponse> {
  const token = await getAccessToken();

  const history = messages.slice(-3).map((message) => ({
    question: message.question,
    answer: message.answer,
  }));

  const response = await fetch(`${API_URL}/ask`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      document_id: documentId,
      question,
      history,
    }),
  });

  if (!response.ok) {
    throw new Error(
      await errorMessage(
        response,
        "Could not answer the question. Please try again.",
      ),
    );
  }

  return response.json();
}
