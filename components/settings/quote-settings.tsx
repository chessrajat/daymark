"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { squareCrop } from "@/lib/quote-crop";
import type { QuoteImage } from "@/lib/quotes";

export function QuoteSettings() {
  const [quotes, setQuotes] = useState<QuoteImage[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const upload = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/quotes");
      if (!response.ok) throw Error("Could not load quote images.");
      setQuotes(await response.json());
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function remove(quote: QuoteImage) {
    if (removing || !window.confirm(`Remove “${quote.name}” from Quotes?`)) return;
    setRemoving(quote.id);
    setError("");
    try {
      const response = await fetch(`/api/quotes?id=${quote.id}`, { method: "DELETE" });
      if (!response.ok) throw Error("Could not remove the quote image.");
      setQuotes((current) => current.filter((image) => image.id !== quote.id));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="page quote-settings">
      <div className="page-heading">
        <div>
          <h1>Settings</h1>
          <p className="subtitle">Choose the images that rotate hourly on your home page.</p>
        </div>
        <Button disabled={loading} onClick={() => upload.current?.click()}>
          <ImagePlus size={17} aria-hidden="true" /> Add image
        </Button>
        <input ref={upload} type="file" accept="image/jpeg,image/png,image/webp" hidden
          onChange={(event) => {
            const selected = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (!selected) return;
            if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type) ||
              !selected.size || selected.size > 10 * 1024 * 1024) {
              setError("Choose a JPEG, PNG, or WebP image up to 10 MB.");
              return;
            }
            setError("");
            setFile(selected);
          }} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <h2 className="quote-heading">Quote images <span>{quotes.length}</span></h2>
      {loading ? <p role="status">Loading quote images…</p> : quotes.length ? (
        <ul className="quote-grid">
          {quotes.map((quote) => (
            <li className="quote-card" key={quote.id}>
              <img src={`/api/quotes/${quote.id}`} alt={quote.name} loading="lazy" />
              <div>
                <span title={quote.name}>{quote.name}</span>
                <Button size="icon" variant="ghost" disabled={removing !== null}
                  aria-label={`Remove ${quote.name}`} onClick={() => void remove(quote)}>
                  <Trash2 size={15} aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="empty">{error ? "Quote images could not be shown." : "No quote images yet."}</p>}
      {file && <QuoteCropDialog file={file} onClose={() => setFile(null)} onSaved={(image) => {
        setFile(null);
        setQuotes((current) => current.some((quote) => quote.id === image.id) ? current : [...current, image]);
      }} />}
    </div>
  );
}

function QuoteCropDialog({ file, onClose, onSaved }: {
  file: File;
  onClose: () => void;
  onSaved: (image: QuoteImage) => void;
}) {
  const image = useRef<HTMLImageElement>(null);
  const [url, setUrl] = useState("");
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [name, setName] = useState(file.name.replace(/\.[^.]+$/, "").slice(0, 200) || "Quote");
  const [zoom, setZoom] = useState(1);
  const [horizontal, setHorizontal] = useState(50);
  const [vertical, setVertical] = useState(50);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const needsCrop = dimensions && dimensions.width !== dimensions.height;
  const crop = dimensions && squareCrop(dimensions.width, dimensions.height, zoom, horizontal, vertical);

  useEffect(() => {
    const source = URL.createObjectURL(file);
    setUrl(source);
    return () => URL.revokeObjectURL(source);
  }, [file]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const source = image.current;
    if (!source || !crop || busy) return;
    setBusy(true);
    setError("");
    try {
      const canvas = document.createElement("canvas");
      const size = Math.max(1, Math.min(768, Math.round(crop.size)));
      canvas.width = canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) throw Error("Image conversion is not available.");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, size, size);
      context.drawImage(source, crop.left, crop.top, crop.size, crop.size, 0, 0, size, size);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob) throw Error("Could not prepare the image.");
      const form = new FormData();
      form.set("name", name);
      form.set("image", blob, "quote.jpg");
      const response = await fetch("/api/quotes", { method: "POST", body: form });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw Error(result?.error || "Could not save the quote image.");
      onSaved(result);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent>
        <DialogTitle className="text-xl font-semibold">{needsCrop ? "Crop quote to a square" : "Add quote image"}</DialogTitle>
        <DialogDescription className="my-2 text-sm text-stone-600">
          {needsCrop ? "Adjust the framing before saving." : "Preview the square image and give it a name."}
        </DialogDescription>
        <form className="form-stack" onSubmit={save}>
          <div className="quote-crop-preview">
            {url && <img ref={image} src={url} alt="Square crop preview"
              onLoad={(event) => {
                const { naturalWidth, naturalHeight } = event.currentTarget;
                if (naturalWidth * naturalHeight > 40_000_000) {
                  setError("This image is too large to crop. Choose a smaller image.");
                  return;
                }
                setDimensions({ width: naturalWidth, height: naturalHeight });
              }}
              onError={() => setError("Could not open this image.")}
              style={crop && dimensions ? {
                width: `${dimensions.width / crop.size * 100}%`,
                height: `${dimensions.height / crop.size * 100}%`,
                left: `${-crop.left / crop.size * 100}%`,
                top: `${-crop.top / crop.size * 100}%`,
              } : undefined} />}
          </div>
          {needsCrop && <div className="quote-crop-sliders">
            <label>Zoom<input type="range" min="1" max="3" step="0.05" value={zoom}
              disabled={busy} onChange={(event) => setZoom(event.target.valueAsNumber)} /></label>
            <label>Horizontal position<input type="range" value={horizontal}
              disabled={busy} onChange={(event) => setHorizontal(event.target.valueAsNumber)} /></label>
            <label>Vertical position<input type="range" value={vertical}
              disabled={busy} onChange={(event) => setVertical(event.target.valueAsNumber)} /></label>
          </div>}
          <label>Image name<input required maxLength={200} value={name} disabled={busy}
            onChange={(event) => setName(event.target.value)} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button disabled={busy || !crop || !name.trim()}>{busy ? "Saving…" : "Save quote"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
