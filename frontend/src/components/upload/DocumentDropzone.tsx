"use client";

import React, { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, CheckCircle2, AlertCircle, Loader2, FileText } from "lucide-react";
import type { FileRejection } from "react-dropzone";

export const DocumentDropzone: React.FC = () => {
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [filename, setFilename] = useState("");

  const onDrop = useCallback(async (acceptedFiles: File[], fileRejections: FileRejection[]) => {
    const file = acceptedFiles[0];
    if (!file) {
      const rejection = fileRejections[0];
      if (rejection) {
        setFilename(rejection.file.name);
        setStatus("error");
        setMessage("Choose a PDF, TXT, or Markdown file.");
      }
      return;
    }

    setStatus("uploading");
    setFilename(file.name);
    setMessage("");
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}/documents/upload`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(`Upload failed (${response.status})${detail ? `: ${detail}` : "."}`);
      }
      const data = await response.json();
      setStatus("success");
      setMessage(`Ready — ${data.chunks} sections indexed`);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Failed to process document.");
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"], "text/plain": [".txt", ".md"] },
    maxFiles: 1,
  });

  return (
    <div className="flex h-full flex-col">
      <div
        {...getRootProps()}
        className={`upload-zone ${isDragActive ? "upload-zone-active" : ""}`}
      >
        <input {...getInputProps()} />
        <div className="grid h-10 w-10 place-items-center rounded-xl border border-violet-400/15 bg-violet-400/10">
          {status === "uploading" && <Loader2 className="h-5 w-5 animate-spin text-violet-400" />}
          {status === "success" && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
          {status === "error" && <AlertCircle className="h-5 w-5 text-red-400" />}
          {status === "idle" && <UploadCloud className="h-5 w-5 text-violet-300" />}
        </div>
        <div className="mt-3">
          <p className="text-sm font-semibold text-slate-200">
            {status === "uploading" ? "Indexing document..." : "Upload a document"}
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            PDF, TXT or Markdown<br />Maximum 1 file
          </p>
        </div>
      </div>

      {filename && (
        <div className="mt-3 rounded-xl border border-white/7 bg-white/[0.025] p-3">
          <div className="flex items-center gap-3">
            <FileText className="h-4 w-4 shrink-0 text-violet-400" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-slate-300">{filename}</p>
              <p className={`mt-1 text-[11px] ${status === "error" ? "text-red-400" : "text-slate-500"}`}>
                {message || "Processing document"}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="mt-auto hidden rounded-xl border border-white/7 p-3 text-xs leading-5 text-slate-500 md:block">
        <strong className="mb-1 block text-slate-300">How to use</strong>
        1. Upload a document<br />
        2. Ask a specific question<br />
        3. Review the grounded answer
      </div>
    </div>
  );
};
