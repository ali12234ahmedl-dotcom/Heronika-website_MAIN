import React, { useRef, useState } from "react";
import { Upload, ImageOff, Loader2, Link2 } from "lucide-react";

interface ImageUploadInputProps {
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  label?: string;
  helpText?: string;
  maxDimension?: number;
  className?: string;
}

export function ImageUploadInput({
  value,
  onChange,
  placeholder = "https://example.com/image.png or upload a file...",
  label,
  helpText,
  maxDimension = 800,
  className = "",
}: ImageUploadInputProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file (.png, .jpg, .webp, .svg)");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File is too large (max 10MB). Please choose a smaller image.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const dataUrl = await processAndCompressImage(file, maxDimension);
      onChange(dataUrl);
    } catch (err) {
      console.error("Image process error:", err);
      setError("Failed to read image file. Try another image.");
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className={`space-y-2 ${className}`}>
      {label && (
        <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block">
          {label}
        </label>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
        {/* Preview box */}
        {value ? (
          <div className="relative group w-12 h-12 rounded-xl overflow-hidden border-2 border-primary/50 bg-background shrink-0 flex items-center justify-center">
            <img
              src={value}
              alt="Preview"
              className="w-full h-full object-cover"
              onError={() => setError("Image URL failed to load")}
            />
            <button
              type="button"
              onClick={() => {
                onChange("");
                setError("");
              }}
              title="Remove image"
              className="absolute inset-0 bg-black/70 text-red-400 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
            >
              <ImageOff className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="w-12 h-12 rounded-xl border border-dashed border-border/60 bg-muted/20 shrink-0 flex items-center justify-center text-muted-foreground">
            <Link2 className="w-4 h-4 opacity-50" />
          </div>
        )}

        {/* Input & Upload Button */}
        <div className="flex-1 flex gap-2">
          <input
            type="text"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setError("");
            }}
            placeholder={placeholder}
            className="flex-1 bg-background border border-border/50 rounded-xl px-3.5 py-2 text-white font-sans text-xs sm:text-sm focus:outline-none focus:border-primary/60"
          />

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />

          <button
            type="button"
            disabled={loading}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 transition-all font-heading text-xs uppercase font-bold shrink-0 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>Upload</span>
          </button>
        </div>
      </div>

      {helpText && !error && (
        <p className="text-[11px] text-muted-foreground font-sans">{helpText}</p>
      )}

      {error && (
        <p className="text-[11px] text-red-400 font-sans flex items-center gap-1">
          <span>⚠️</span> {error}
        </p>
      )}
    </div>
  );
}

function processAndCompressImage(file: File, maxDimension: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("FileReader failed"));
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (!result) return reject(new Error("Empty file"));

      if (file.type === "image/svg+xml" || file.size < 50 * 1024) {
        return resolve(result);
      }

      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width <= maxDimension && height <= maxDimension) {
          return resolve(result);
        }

        if (width > height) {
          if (width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          }
        } else {
          if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(result);

        ctx.drawImage(img, 0, 0, width, height);

        const mimeType = file.type === "image/png" ? "image/png" : "image/jpeg";
        const compressedDataUrl = canvas.toDataURL(mimeType, 0.85);
        resolve(compressedDataUrl);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
