"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase";
import LoginForm from "@/components/LoginForm";

import AppShell from "@/components/AppShell";
import ChatPanel from "@/components/ChatPanel";
import DocumentSidebar from "@/components/DocumentSidebar";

import { askDocument, ingestDocument, listDocuments } from "@/lib/api";

import type { ChatTurn, DocumentSummary } from "@/lib/types";

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);

  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;

      setSession(nextSession);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (authLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p role="status">Checking your session...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="flex min-h-dvh w-full bg-[#f7f7fc]">
        <LoginForm />
      </main>
    );
  }

  return <AuthenticatedWorkspace key={session.user.id} />;
}

function AuthenticatedWorkspace() {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);

  const [document, setDocument] = useState<DocumentSummary | null>(null);

  const [loadingDocuments, setLoadingDocuments] = useState(true);

  const [documentsError, setDocumentsError] = useState<string | null>(null);

  const [question, setQuestion] = useState("");

  const [messages, setMessages] = useState<ChatTurn[]>([]);

  const [uploading, setUploading] = useState(false);

  const [asking, setAsking] = useState(false);

  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);

  const [mobileDocumentsOpen, setMobileDocumentsOpen] = useState(false);

  const [debugMode, setDebugMode] = useState(false);

  const [uploadError, setUploadError] = useState<string | null>(null);

  const [questionError, setQuestionError] = useState<string | null>(null);

  /**
   * Load saved documents after sign-in or refresh.
   */
  useEffect(() => {
    let active = true;

    async function loadSavedDocuments() {
      try {
        const result = await listDocuments();

        if (!active) return;

        setDocuments(result.documents);

        setDocument((current) => {
          if (
            current &&
            result.documents.some(
              (item) => item.document_id === current.document_id,
            )
          ) {
            return current;
          }

          return result.documents[0] ?? null;
        });

        setDocumentsError(null);
      } catch (error) {
        if (!active) return;

        setDocumentsError(
          error instanceof Error
            ? error.message
            : "Could not load your saved documents.",
        );
      } finally {
        if (active) {
          setLoadingDocuments(false);
        }
      }
    }

    void loadSavedDocuments();

    return () => {
      active = false;
    };
  }, []);

  /**
   * Upload and select a document.
   */
  async function handleUpload(file: File) {
    if (uploading || asking || loadingDocuments) {
      setUploadError("Please finish the current operation before uploading.");
      return;
    }

    try {
      setUploading(true);
      setUploadError(null);

      const result = await ingestDocument(file);

      setDocuments((current) => [
        result,
        ...current.filter((item) => item.document_id !== result.document_id),
      ]);

      setDocument(result);

      setMessages([]);
      setQuestion("");
      setQuestionError(null);
      setMobileDocumentsOpen(false);
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Could not upload the PDF. Please try again.",
      );
    } finally {
      setUploading(false);
    }
  }

  /**
   * Switch between saved documents.
   */
  function handleSelectDocument(selected: DocumentSummary) {
    if (asking || uploading) return;

    if (document?.document_id === selected.document_id) {
      setMobileDocumentsOpen(false);
      return;
    }

    setDocument(selected);
    setMessages([]);
    setQuestion("");
    setQuestionError(null);
    setMobileDocumentsOpen(false);
  }

  /**
   * Ask about the currently selected document.
   */
  async function handleAsk() {
    if (!document || !question.trim() || asking || uploading) {
      return;
    }

    const currentQuestion = question;

    try {
      setAsking(true);
      setPendingQuestion(currentQuestion);
      setQuestionError(null);
      setQuestion("");

      const result = await askDocument(
        document.document_id,
        currentQuestion,
        messages,
      );

      const newMessage: ChatTurn = {
        id: crypto.randomUUID(),
        question: currentQuestion,
        answer: result.answer,
        rewritten_query: result.rewritten_query,
        sources: result.sources,
      };

      setMessages((current) => [...current, newMessage]);
    } catch (error) {
      setQuestion(currentQuestion);

      setQuestionError(
        error instanceof Error
          ? error.message
          : "Could not answer the question. Please try again.",
      );
    } finally {
      setPendingQuestion(null);
      setAsking(false);
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setQuestionError("Could not sign out. Please try again.");
    }
  }

  return (
    <>
      <div className="docmind-session-bar">
        <span className="docmind-session-label">Signed in to DocMind</span>

        <button
          type="button"
          className="docmind-signout-button"
          onClick={handleSignOut}
        >
          Sign out
        </button>
      </div>

      <AppShell
        mobileOpen={mobileDocumentsOpen}
        onMobileOpenChange={setMobileDocumentsOpen}
        sidebar={
          <DocumentSidebar
            documents={documents}
            document={document}
            loadingDocuments={loadingDocuments}
            documentsError={documentsError}
            selectingDisabled={asking || uploading}
            uploading={uploading}
            error={uploadError}
            onSelectDocument={handleSelectDocument}
            onUpload={handleUpload}
            onUploadError={setUploadError}
          />
        }
      >
        <ChatPanel
          messages={messages}
          question={question}
          asking={asking}
          disabled={!document || uploading}
          documentName={document?.filename}
          debugMode={debugMode}
          error={questionError}
          onDebugToggle={() => setDebugMode((current) => !current)}
          onQuestionChange={setQuestion}
          onAsk={handleAsk}
          pendingQuestion={pendingQuestion}
          onOpenDocuments={() => {
            if (window.matchMedia("(max-width: 850px)").matches) {
              setMobileDocumentsOpen(true);
            } else {
              window.document.getElementById("docmind-pdf-upload")?.click();
            }
          }}
        />
      </AppShell>
    </>
  );
}
