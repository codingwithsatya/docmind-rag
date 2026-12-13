"use client";

import type { DocumentSummary } from "@/lib/types";

import UploadDropzone from "./UploadDropzone";

type DocumentSidebarProps = {
  documents: DocumentSummary[];
  document: DocumentSummary | null;
  loadingDocuments: boolean;
  documentsError: string | null;
  selectingDisabled: boolean;
  uploading: boolean;
  error: string | null;
  onSelectDocument: (document: DocumentSummary) => void;
  onUpload: (file: File) => void;
  onUploadError: (message: string) => void;
};

export default function DocumentSidebar({
  documents,
  document,
  loadingDocuments,
  documentsError,
  selectingDisabled,
  uploading,
  error,
  onSelectDocument,
  onUpload,
  onUploadError,
}: DocumentSidebarProps) {
  return (
    <div className="document-sidebar">
      <div className="brand-block">
        <div className="brand-mark">D</div>

        <div>
          <h1 className="brand-title">DocMind</h1>

          <p className="brand-subtitle">RAG Document AI</p>
        </div>
      </div>

      <UploadDropzone
        uploading={uploading}
        error={error}
        onUpload={onUpload}
        onUploadError={onUploadError}
      />

      <div className="sidebar-section">
        <div className="sidebar-section-title">Documents</div>

        {loadingDocuments && (
          <div className="empty-document" role="status">
            Loading saved documents...
          </div>
        )}

        {documentsError && (
          <div className="empty-document" role="alert">
            {documentsError}
          </div>
        )}

        {!loadingDocuments && !documentsError && documents.length === 0 && (
          <div className="empty-document">No documents uploaded yet.</div>
        )}

        {documents.map((savedDocument) => {
          const selected = document?.document_id === savedDocument.document_id;

          return (
            <button
              key={savedDocument.document_id}
              type="button"
              className={`document-card w-full cursor-pointer text-left ${
                selected ? "ring-2 ring-violet-500" : ""
              }`}
              onClick={() => onSelectDocument(savedDocument)}
              disabled={selectingDisabled}
              aria-pressed={selected}
              aria-label={`Open ${savedDocument.filename}`}
            >
              <div className="document-icon">PDF</div>

              <div className="document-details">
                <div className="document-name" title={savedDocument.filename}>
                  {savedDocument.filename}
                </div>

                <div className="document-status">
                  <span className="status-dot" />
                  Ready
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
