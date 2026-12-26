"use client";

import React, { useState, useCallback } from "react";
import { useDropzone, FileRejection } from "react-dropzone";
import { useSession } from "next-auth/react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { API_URL, buildAuthHeaders, formatBytes } from "@/lib/api";

interface DocumentDropzoneProps {
  onUploadSuccess?: () => void;
  compact?: boolean;
}

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

export const DocumentDropzone: React.FC<DocumentDropzoneProps> = ({
  onUploadSuccess,
  compact = false,
}) => {
  const { data: session } = useSession();
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [filename, setFilename] = useState("");
  const [fileSize, setFileSize] = useState<number>(0);
  const [uploadProgress, setUploadProgress] = useState(0);

  const onDrop = useCallback(
    async (acceptedFiles: File[], fileRejections: FileRejection[]) => {
      const file = acceptedFiles[0];
      if (!file) {
        const rejection = fileRejections[0];
        if (rejection) {
          setFilename(rejection.file.name);
          setFileSize(rejection.file.size);
          setStatus("error");
          const tooBig = rejection.errors.some((e) => e.code === "file-too-large");
          setMessage(
            tooBig
              ? `File exceeds the ${formatBytes(MAX_FILE_SIZE_BYTES)} limit.`
              : "Unsupported file type. Please choose a PDF, TXT, or Markdown (.md) file."
          );
        }
        return;
      }

      setStatus("uploading");
      setUploadProgress(0);
      setFilename(file.name);
      setFileSize(file.size);
      setMessage("Uploading and indexing document...");

      const formData = new FormData();
      formData.append("file", file);

      try {
        const accessToken = (session?.user as { accessToken?: string } | undefined)?.accessToken;
        const headers = buildAuthHeaders(accessToken);

        const response = await new Promise<{ status: number; body: string }>((resolve, reject) => {
          const request = new XMLHttpRequest();
          request.open("POST", `${API_URL}/documents/upload`);
          Object.entries(headers).forEach(([key, value]) => request.setRequestHeader(key, value));
          request.upload.addEventListener("progress", (event) => {
            if (event.lengthComputable) {
              setUploadProgress(Math.round((event.loaded / event.total) * 100));
            }
          });
          request.addEventListener("load", () =>
            resolve({ status: request.status, body: request.responseText })
          );
          request.addEventListener("error", () =>
            reject(new Error("Unable to reach the document API. Verify the backend is running."))
          );
          request.send(formData);
        });

        if (response.status < 200 || response.status >= 300) {
          let detail = response.body;
          try {
            detail = JSON.parse(response.body).detail || response.body;
          } catch {
            // Keep the server response when it is not JSON.
          }
          throw new Error(
            `Upload failed (${response.status})${detail ? `: ${detail}` : "."}`
          );
        }

        const data = JSON.parse(response.body);
        setStatus("success");
        setUploadProgress(100);
        setMessage(`Indexed ${data.chunks} searchable section${data.chunks === 1 ? "" : "s"}.`);
        onUploadSuccess?.();
      } catch (err) {
        setStatus("error");
        setMessage(
          err instanceof Error
            ? err.message
            : "Failed to process document. Check that the backend API is running."
        );
      }
    },
    [session, onUploadSuccess]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "text/plain": [".txt", ".md"],
      "text/markdown": [".md"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
    },
    maxFiles: 1,
    maxSize: MAX_FILE_SIZE_BYTES,
    disabled: status === "uploading",
  });

  return (
    <div className="flex flex-col">
      <div
        {...getRootProps()}
        aria-label="Upload document dropzone"
        className={`upload-zone ${isDragActive ? "upload-zone-active" : ""} ${
          compact ? "min-h-[128px] p-4" : ""
        } ${status === "uploading" ? "cursor-wait opacity-85" : ""}`}
      >
        <input {...getInputProps()} />
        <div className="grid h-11 w-11 place-items-center rounded-xl border border-violet-400/20 bg-violet-500/10">
          {status === "uploading" && (
            <Loader2 className="h-5 w-5 animate-spin text-violet-400" />
          )}
          {status === "success" && (
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
          )}
          {status === "error" && <AlertCircle className="h-5 w-5 text-red-400" />}
          {status === "idle" && <UploadCloud className="h-5 w-5 text-violet-300" />}
        </div>

        <div className="mt-3">
          <p className="text-sm font-semibold text-slate-100">
            {isDragActive
              ? "Drop your document here"
              : status === "uploading"
              ? "Indexing document..."
              : "Drag & drop a document, or click to browse"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Supports PDF, TXT, Markdown, and DOCX · Up to 20 MB
          </p>
        </div>
      </div>

      {status === "uploading" && (
        <div className="mt-3 overflow-hidden rounded-full bg-white/[0.06] h-1.5">
          <div
            className={`h-full rounded-full bg-violet-500 transition-[width] duration-200 ${
              uploadProgress === 100 ? "animate-pulse" : ""
            }`}
            style={{ width: `${uploadProgress}%` }}
          />
        </div>
      )}

      {filename && (
        <div
          role={status === "error" ? "alert" : "status"}
          className={`mt-3 rounded-xl border p-3 ${
            status === "error"
              ? "border-red-500/30 bg-red-500/10"
              : status === "success"
              ? "border-emerald-500/25 bg-emerald-500/10"
              : "border-white/[0.08] bg-white/[0.03]"
          }`}
        >
          <div className="flex items-start gap-3">
            <FileText
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                status === "error"
                  ? "text-red-400"
                  : status === "success"
                  ? "text-emerald-400"
                  : "text-violet-400"
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-medium text-slate-200">{filename}</p>
                {fileSize > 0 && (
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {formatBytes(fileSize)}
                  </span>
                )}
              </div>
              <p
                className={`mt-1 text-xs ${
                  status === "error"
                    ? "text-red-200"
                    : status === "success"
                    ? "text-emerald-200"
                    : "text-slate-400"
                }`}
              >
                {message}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
