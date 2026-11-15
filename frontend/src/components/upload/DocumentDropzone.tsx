"use client";

import React, { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

export const DocumentDropzone: React.FC = () => {
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setStatus("uploading");
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}/documents/upload`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) throw new Error("Upload failed");
      const data = await response.json();
      setStatus("success");
      setMessage(`Indexed ${data.chunks} chunks.`);
    } catch (err: any) {
      setStatus("error");
      setMessage(err.message || "Failed to process document");
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"], "text/plain": [".txt", ".md"] },
    maxFiles: 1,
  });

  return (
    <div
      {...getRootProps()}
      className={`border-2 border-dashed rounded-lg p-5 text-center cursor-pointer transition-colors ${
        isDragActive ? "border-indigo-500 bg-indigo-50/10" : "border-zinc-700 hover:border-zinc-500"
      }`}
    >
      <input {...getInputProps()} />
      <div className="flex flex-col items-center justify-center gap-2">
        {status === "uploading" && <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />}
        {status === "success" && <CheckCircle2 className="h-6 w-6 text-green-500" />}
        {status === "error" && <AlertCircle className="h-6 w-6 text-red-500" />}
        {status === "idle" && <UploadCloud className="h-6 w-6 text-zinc-400" />}

        <p className="text-xs font-medium text-zinc-200">
          {status === "uploading" ? "Vectorizing..." : "Upload Knowledge PDF/Text"}
        </p>
        <span className="text-[10px] text-zinc-500">
          {message || "Drag & drop or click"}
        </span>
      </div>
    </div>
  );
};
