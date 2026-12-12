"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";

import { StudioCanvas } from "@/components/customizer/StudioCanvas";
import { SectionHeader } from "@/components/storefront/SectionHeader";
import { SizeGuideSheet } from "@/components/storefront/SizeGuideSheet";
import { isLightHex } from "@/components/storefront/TShirtVisual";
import { VariantSelector } from "@/components/storefront/VariantSelector";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAddToCart } from "@/hooks/useCart";
import {
  useCreateCustomDesign,
  useCustomBlanks,
  useCustomDesignQuote,
  useSubmitCustomDesign,
} from "@/hooks/useCustomStudio";
import { uploadArtworkToCloudinary } from "@/lib/api/custom";
import { cn, formatINR } from "@/lib/utils";
import {
  CURATED_INK_PRESETS,
  useCustomizerStore,
} from "@/stores/customizer-store";
import { useUiStore } from "@/stores/ui-store";
import type { PrintMethod, SizeCode } from "@/types/common";
import type { DesignLayerSpec } from "@/types/custom";

const PRINT_METHODS: { code: PrintMethod; label: string; note: string }[] = [
  { code: "DTG", label: "DTG Print", note: "Full-colour detail" },
  { code: "SCREEN", label: "Screen Print", note: "+₹50 · Crisp solids" },
  { code: "PUFF", label: "Puff Ink", note: "+₹120 · 3D raised" },
  { code: "EMBROIDERY", label: "Embroidery", note: "+₹180 · Heavy stitch" },
];

const STUDIO_STEPS = [
  { id: 1, label: "1. Garment" },
  { id: 2, label: "2. Method" },
  { id: 3, label: "3. Artwork" },
  { id: 4, label: "4. Type" },
  { id: 5, label: "5. Quote" },
] as const;

const SIZE_ORDER: SizeCode[] = ["XS", "S", "M", "L", "XL", "XXL"];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function CustomizeStudioContent() {
  const searchParams = useSearchParams();
  const requestedBlankSlug = searchParams.get("blank") ?? "";

  const { data: blanks, isLoading, isError, refetch } = useCustomBlanks();
  const quoteMutation = useCustomDesignQuote();
  const createDesignMutation = useCreateCustomDesign();
  const submitDesignMutation = useSubmitCustomDesign();
  const addToCartMutation = useAddToCart();
  const addToast = useUiStore((s) => s.addToast);

  const studio = useCustomizerStore();

  const [selectedBlankId, setSelectedBlankId] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [selectedSize, setSelectedSize] = useState<SizeCode>("L");
  const [quantity, setQuantity] = useState<number>(1);
  const [uploading, setUploading] = useState(false);
  const [mobileStep, setMobileStep] = useState<number>(1);
  const [compactPreview, setCompactPreview] = useState<boolean>(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState<boolean>(false);
  const [savedDesignRecord, setSavedDesignRecord] = useState<{
    id: string;
    fingerprint: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!blanks || blanks.length === 0 || !requestedBlankSlug) return;
    const match = blanks.find((b) => b.slug === requestedBlankSlug);
    if (match) setSelectedBlankId(match.id);
  }, [blanks, requestedBlankSlug]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  const activeBlank = useMemo(() => {
    if (!blanks || blanks.length === 0) return undefined;
    return blanks.find((b) => b.id === selectedBlankId) ?? blanks[0];
  }, [blanks, selectedBlankId]);

  const colorOptions = useMemo(() => {
    if (!activeBlank) return [];
    return Array.from(
      new Map(
        activeBlank.variants.map((v) => [
          v.color_name,
          { name: v.color_name, hex: v.color_hex },
        ])
      ).values()
    );
  }, [activeBlank]);

  const effectiveColor =
    selectedColor && colorOptions.some((c) => c.name === selectedColor)
      ? selectedColor
      : colorOptions[0]?.name || "Obsidian Black";
  const activeColorHex =
    colorOptions.find((c) => c.name === effectiveColor)?.hex ?? "#171717";

  const sizeOptions = useMemo(() => {
    if (!activeBlank) return [];
    return SIZE_ORDER.map((size) => {
      const match = activeBlank.variants.find(
        (v) => v.color_name === effectiveColor && v.size === size
      );
      return { size, availableQty: match?.available_quantity ?? 0 };
    });
  }, [activeBlank, effectiveColor]);

  const effectiveSize: SizeCode = useMemo(() => {
    const chosen = sizeOptions.find((s) => s.size === selectedSize);
    if (chosen && chosen.availableQty > 0) return selectedSize;
    const firstAvailable = sizeOptions.find((s) => s.availableQty > 0);
    return firstAvailable?.size ?? selectedSize;
  }, [sizeOptions, selectedSize]);

  const activeVariant = useMemo(() => {
    if (!activeBlank) return undefined;
    return (
      activeBlank.variants.find(
        (v) => v.color_name === effectiveColor && v.size === effectiveSize
      ) ??
      activeBlank.variants.find((v) => v.color_name === effectiveColor) ??
      activeBlank.variants[0]
    );
  }, [activeBlank, effectiveColor, effectiveSize]);

  const lowInkContrast =
    studio.text.trim().length > 0 &&
    (studio.textColorHex.toLowerCase() === activeColorHex.toLowerCase() ||
      isLightHex(studio.textColorHex) === isLightHex(activeColorHex));

  const buildLayers = (): DesignLayerSpec[] => {
    const layers: DesignLayerSpec[] = [];
    if (studio.uploadedAsset) {
      layers.push({
        id: "artwork-1",
        layer_type: "artwork",
        side: studio.artworkSide,
        x_percent: studio.artworkXPercent,
        y_percent: studio.artworkYPercent,
        scale: studio.artworkScale,
        rotation_deg: 0,
        asset_url: studio.uploadedAsset.original_url,
        cloudinary_public_id: studio.uploadedAsset.cloudinary_public_id,
      });
    }
    if (studio.text.trim()) {
      layers.push({
        id: "text-1",
        layer_type: "text",
        side: studio.textSide,
        x_percent: studio.textXPercent,
        y_percent: studio.textYPercent,
        scale: studio.textScale,
        rotation_deg: 0,
        text: studio.text.trim(),
        font_family: "Space Grotesk",
        color_hex: studio.textColorHex,
        font_size_px: Math.round(14 * studio.textScale),
      });
    }
    return layers;
  };

  const designFingerprint = JSON.stringify({
    variantId: activeVariant?.id ?? "",
    title: studio.title.trim(),
    printMethod: studio.printMethod,
    artworkUrl: studio.uploadedAsset?.original_url ?? null,
    artworkSide: studio.artworkSide,
    artworkX: studio.artworkXPercent,
    artworkY: studio.artworkYPercent,
    artworkScale: studio.artworkScale,
    text: studio.text.trim(),
    textSide: studio.textSide,
    textColor: studio.textColorHex,
    textX: studio.textXPercent,
    textY: studio.textYPercent,
    textScale: studio.textScale,
  });

  const { mutate: quoteMutate, reset: quoteReset } = quoteMutation;

  useEffect(() => {
    if (!activeVariant) return;
    const layers: DesignLayerSpec[] = [];
    if (studio.uploadedAsset || studio.artworkPreviewUrl) {
      layers.push({
        id: "artwork-1",
        layer_type: "artwork",
        side: studio.artworkSide,
        x_percent: studio.artworkXPercent,
        y_percent: studio.artworkYPercent,
        scale: studio.artworkScale,
        rotation_deg: 0,
      });
    }
    if (studio.text.trim()) {
      layers.push({
        id: "text-1",
        layer_type: "text",
        side: studio.textSide,
        x_percent: studio.textXPercent,
        y_percent: studio.textYPercent,
        scale: studio.textScale,
        rotation_deg: 0,
        text: studio.text.trim(),
        color_hex: studio.textColorHex,
      });
    }
    if (layers.length === 0) {
      quoteReset();
      return;
    }

    quoteMutate({
      blank_variant_id: activeVariant.id,
      print_method: studio.printMethod,
      layers,
      quantity,
    });
  }, [
    activeVariant,
    studio.printMethod,
    studio.artworkPreviewUrl,
    studio.uploadedAsset,
    studio.artworkSide,
    studio.artworkXPercent,
    studio.artworkYPercent,
    studio.artworkScale,
    studio.text,
    studio.textSide,
    studio.textColorHex,
    studio.textXPercent,
    studio.textYPercent,
    studio.textScale,
    quantity,
    quoteMutate,
    quoteReset,
  ]);

  const clearCurrentArtwork = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    studio.setArtwork(null, null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      addToast({
        title: "Unsupported file format",
        description: "Upload PNG, JPEG, WebP, or SVG artwork.",
        tone: "error",
      });
      e.target.value = "";
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      addToast({
        title: "File exceeds 10 MB",
        description: "Compress or resize artwork below 10 MB before uploading.",
        tone: "error",
      });
      e.target.value = "";
      return;
    }

    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
    }
    const localUrl = URL.createObjectURL(file);
    blobUrlRef.current = localUrl;
    studio.setArtwork(localUrl, null);
    setUploading(true);
    try {
      const uploaded = await uploadArtworkToCloudinary(file);
      URL.revokeObjectURL(localUrl);
      blobUrlRef.current = null;
      studio.setArtwork(uploaded.original_url, uploaded);
      addToast({
        title: "Artwork uploaded",
        description: `${uploaded.width_px}×${uploaded.height_px}px ready for print.`,
        tone: "accent",
      });
    } catch (err) {
      clearCurrentArtwork();
      addToast({
        title: "Artwork upload failed",
        description:
          err instanceof Error
            ? err.message
            : "Verify Cloudinary upload settings and try again.",
        tone: "error",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const ensureValidForAction = (): DesignLayerSpec[] | null => {
    if (uploading) {
      addToast({
        title: "Upload still in progress",
        description: "Wait for artwork upload to complete before saving.",
        tone: "error",
      });
      return null;
    }
    if (studio.artworkPreviewUrl && !studio.uploadedAsset) {
      addToast({
        title: "Artwork not uploaded to cloud",
        description: "Re-upload your file or remove artwork before saving.",
        tone: "error",
      });
      return null;
    }
    if (!activeVariant || activeVariant.available_quantity <= 0) {
      addToast({
        title: "Selected blank variant unavailable",
        description: "Pick an in-stock size and colourway first.",
        tone: "error",
      });
      return null;
    }
    const layers = buildLayers();
    if (layers.length === 0) {
      addToast({
        title: "Add artwork or custom text first",
        tone: "error",
      });
      return null;
    }
    return layers;
  };

  const handleSaveAndSubmit = () => {
    const layers = ensureValidForAction();
    if (!layers || !activeVariant) return;

    if (
      savedDesignRecord &&
      savedDesignRecord.fingerprint === designFingerprint
    ) {
      submitDesignMutation.mutate(savedDesignRecord.id);
      return;
    }

    createDesignMutation.mutate(
      {
        blank_variant_id: activeVariant.id,
        title: studio.title.trim() || "Untitled Custom Tee",
        print_method: studio.printMethod,
        layers,
        assets: studio.uploadedAsset ? [studio.uploadedAsset] : [],
      },
      {
        onSuccess: (design) => {
          setSavedDesignRecord({
            id: design.id,
            fingerprint: designFingerprint,
          });
          submitDesignMutation.mutate(design.id);
        },
      }
    );
  };

  const handleAddCustomToBag = () => {
    const layers = ensureValidForAction();
    if (!layers || !activeVariant) return;

    if (
      savedDesignRecord &&
      savedDesignRecord.fingerprint === designFingerprint
    ) {
      addToCartMutation.mutate({
        item_type: "custom_print",
        variant_id: activeVariant.id,
        custom_design_id: savedDesignRecord.id,
        quantity,
      });
      return;
    }

    createDesignMutation.mutate(
      {
        blank_variant_id: activeVariant.id,
        title: studio.title.trim() || "Untitled Custom Tee",
        print_method: studio.printMethod,
        layers,
        assets: studio.uploadedAsset ? [studio.uploadedAsset] : [],
      },
      {
        onSuccess: (design) => {
          setSavedDesignRecord({
            id: design.id,
            fingerprint: designFingerprint,
          });
          addToCartMutation.mutate({
            item_type: "custom_print",
            variant_id: activeVariant.id,
            custom_design_id: design.id,
            quantity,
          });
        },
      }
    );
  };

  const quote = quoteMutation.data;
  const maxStock = Math.min(
    50,
    Math.max(1, activeVariant?.available_quantity ?? 50)
  );
  const fitDisplay = activeBlank
    ? `${activeBlank.fit_type.charAt(0).toUpperCase()}${activeBlank.fit_type.slice(1)} Fit`
    : undefined;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-8 sm:px-6 lg:px-8 lg:py-10">
      <SectionHeader
        eyebrow="Channel 02 · Print Lab"
        title="Custom T-Shirt Studio"
        description="Select a heavyweight blank, upload artwork, layer custom typography, and submit for QA review."
      />

      {isLoading ? (
        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <Skeleton className="aspect-[4/5] lg:col-span-6" />
          <Skeleton className="h-[540px] lg:col-span-6" />
        </div>
      ) : isError || !blanks || blanks.length === 0 ? (
        <div className="mt-10 rounded-[2px] border border-square-primary/15 bg-square-card p-10 text-center">
          <h2 className="font-display text-2xl font-bold">
            No customizable garment blanks available
          </h2>
          <p className="mt-2 text-sm text-square-secondary">
            {isError
              ? "Could not connect to the custom studio catalogue."
              : "Seed or publish a customizable blank product in Admin first."}
          </p>
          <Button
            variant="default"
            size="sm"
            className="mt-5"
            onClick={() => refetch()}
          >
            Retry Loading Blanks
          </Button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:mt-10 lg:grid-cols-12 lg:gap-10">
          {/* Left Canvas Column (sticky on desktop lg+ only so mobile scrolls cleanly) */}
          <div className="lg:col-span-6">
            <div className="space-y-3 lg:sticky lg:top-24">
              <StudioCanvas
                colorHex={activeColorHex}
                side={studio.side}
                artworkUrl={studio.artworkPreviewUrl}
                artworkSide={studio.artworkSide}
                artworkXPercent={studio.artworkXPercent}
                artworkYPercent={studio.artworkYPercent}
                artworkScale={studio.artworkScale}
                onDragStart={() => studio.checkpoint()}
                onMoveArtwork={(x, y) => {
                  studio.setArtworkXPercent(x);
                  studio.setArtworkYPercent(y);
                }}
                text={studio.text}
                textSide={studio.textSide}
                textColorHex={studio.textColorHex}
                textXPercent={studio.textXPercent}
                textYPercent={studio.textYPercent}
                textScale={studio.textScale}
                onMoveText={(x, y) => {
                  studio.setTextXPercent(x);
                  studio.setTextYPercent(y);
                }}
                compact={compactPreview}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-square-primary/12 bg-square-card px-3 py-2.5 sm:px-4">
                <div className="flex gap-1.5">
                  <Button
                    variant={studio.side === "front" ? "default" : "outline"}
                    size="sm"
                    onClick={() => studio.setSide("front")}
                  >
                    Front
                  </Button>
                  <Button
                    variant={studio.side === "back" ? "default" : "outline"}
                    size="sm"
                    onClick={() => studio.setSide("back")}
                  >
                    Back
                  </Button>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCompactPreview((v) => !v)}
                    aria-label={
                      compactPreview
                        ? "Expand canvas preview"
                        : "Compact canvas preview"
                    }
                    className="lg:hidden"
                  >
                    {compactPreview ? (
                      <Maximize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Minimize2 className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden xs:inline">
                      {compactPreview ? "Expand" : "Compact"}
                    </span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!studio.canUndo}
                    onClick={() => studio.undoStudio()}
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Undo
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      clearCurrentArtwork();
                      studio.resetStudio();
                      setSavedDesignRecord(null);
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Studio Controls Column */}
          <div className="space-y-5 lg:col-span-6 lg:space-y-7">
            {/* Mobile Studio Stepper Pills */}
            <nav
              aria-label="Custom studio steps"
              className="no-scrollbar flex gap-2 overflow-x-auto pb-1 lg:hidden"
            >
              {STUDIO_STEPS.map((step) => {
                const active = mobileStep === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    aria-current={active ? "step" : undefined}
                    onClick={() => setMobileStep(step.id)}
                    className={cn(
                      "min-h-[40px] shrink-0 rounded-[2px] border px-3.5 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors",
                      active
                        ? "border-square-primary bg-square-primary text-square-accent"
                        : "border-square-primary/15 bg-square-card text-square-primary"
                    )}
                  >
                    {step.label}
                  </button>
                );
              })}
            </nav>

            {/* 1. Blank Garment & Title */}
            <div
              className={cn(
                "space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5 sm:p-6",
                mobileStep !== 1 && "hidden lg:block"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold">
                  1. Garment &amp; Sizing
                </h2>
                {activeBlank?.fabric_gsm ? (
                  <Badge variant="accent">{activeBlank.fabric_gsm} GSM</Badge>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2">
                {blanks.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={activeBlank?.id === b.id}
                    onClick={() => setSelectedBlankId(b.id)}
                    className={cn(
                      "min-h-[40px] rounded-[2px] px-4 py-2 text-xs font-medium transition-colors",
                      activeBlank?.id === b.id
                        ? "bg-square-primary text-square-bg"
                        : "border border-square-primary/20 bg-square-bg hover:border-square-primary"
                    )}
                  >
                    {b.title} ({formatINR(b.base_price_paise)})
                  </button>
                ))}
              </div>

              <VariantSelector
                colors={colorOptions}
                selectedColor={effectiveColor}
                onSelectColor={setSelectedColor}
                sizes={sizeOptions}
                selectedSize={effectiveSize}
                onSelectSize={setSelectedSize}
                fitLabel={fitDisplay}
                onOpenSizeGuide={() => setSizeGuideOpen(true)}
              />

              <div className="space-y-1.5">
                <Label htmlFor="design-title">Design Name</Label>
                <Input
                  id="design-title"
                  maxLength={120}
                  value={studio.title}
                  onChange={(e) => studio.setTitle(e.target.value)}
                />
              </div>

              <div className="flex justify-end pt-2 lg:hidden">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setMobileStep(2)}
                >
                  Next: Technique
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {/* 2. Print Method */}
            <div
              className={cn(
                "space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5 sm:p-6",
                mobileStep !== 2 && "hidden lg:block"
              )}
            >
              <h2 className="font-display text-xl font-bold">
                2. Print Technique
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {PRINT_METHODS.map((pm) => {
                  const active = studio.printMethod === pm.code;
                  return (
                    <button
                      key={pm.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => studio.setPrintMethod(pm.code)}
                      className={cn(
                        "min-h-[56px] rounded-[2px] border p-3.5 text-left transition-colors",
                        active
                          ? "border-square-primary bg-square-primary text-square-bg"
                          : "border-square-primary/15 bg-square-bg text-square-primary hover:border-square-primary"
                      )}
                    >
                      <p className="font-display text-sm font-semibold">
                        {pm.label}
                      </p>
                      <p
                        className={cn(
                          "mt-0.5 text-xs",
                          active ? "text-square-accent" : "text-square-secondary"
                        )}
                      >
                        {pm.note}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-between pt-2 lg:hidden">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setMobileStep(1)}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Garment
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setMobileStep(3)}
                >
                  Next: Artwork
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {/* 3. Artwork Upload */}
            <div
              className={cn(
                "space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5 sm:p-6",
                mobileStep !== 3 && "hidden lg:block"
              )}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">
                  3. Artwork Upload
                </h2>
                {studio.artworkPreviewUrl ? (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={clearCurrentArtwork}
                    className="inline-flex min-h-[36px] items-center gap-1 text-xs text-red-700 hover:underline disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                ) : null}
              </div>

              <label
                className={cn(
                  "flex flex-col items-center justify-center rounded-[2px] border border-dashed border-square-primary/30 bg-square-bg px-4 py-6 text-center transition-colors",
                  uploading
                    ? "cursor-wait opacity-70"
                    : "cursor-pointer hover:border-square-primary"
                )}
              >
                <Upload className="h-5 w-5 text-square-secondary" />
                <span className="mt-2 text-sm font-medium">
                  {uploading
                    ? "Uploading artwork to studio cloud..."
                    : "Upload PNG, JPG, SVG, or WebP (max 10 MB)"}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  disabled={uploading}
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>

              {studio.artworkPreviewUrl ? (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <Label>Placement</Label>
                      <div className="mt-1.5 flex gap-1.5">
                        {(["front", "back"] as const).map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => {
                              studio.setArtworkSide(s);
                              studio.setSide(s);
                            }}
                            className={cn(
                              "min-h-[40px] flex-1 rounded-[2px] text-xs font-medium capitalize",
                              studio.artworkSide === s
                                ? "bg-square-primary text-square-bg"
                                : "border border-square-primary/15 bg-square-bg"
                            )}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="art-y-range">
                        Vertical ({studio.artworkYPercent}%)
                      </Label>
                      <input
                        id="art-y-range"
                        type="range"
                        min={15}
                        max={85}
                        value={studio.artworkYPercent}
                        onPointerDown={() => studio.checkpoint()}
                        onChange={(e) =>
                          studio.setArtworkYPercent(Number(e.target.value))
                        }
                        className="square-range mt-2.5 w-full"
                      />
                    </div>
                    <div>
                      <Label htmlFor="art-scale-range">
                        Scale ({studio.artworkScale.toFixed(1)}×)
                      </Label>
                      <input
                        id="art-scale-range"
                        type="range"
                        min={0.5}
                        max={1.4}
                        step={0.1}
                        value={studio.artworkScale}
                        onPointerDown={() => studio.checkpoint()}
                        onChange={(e) =>
                          studio.setArtworkScale(Number(e.target.value))
                        }
                        className="square-range mt-2.5 w-full"
                      />
                    </div>
                  </div>

                  {/* Touch precision X/Y nudge bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-square-primary/10 pt-3">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-square-secondary">
                      Nudge ({studio.artworkXPercent}%, {studio.artworkYPercent}
                      %)
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label="Nudge artwork left"
                        onClick={() => {
                          studio.checkpoint();
                          studio.setArtworkXPercent(
                            clamp(studio.artworkXPercent - 2, 18, 82)
                          );
                        }}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label="Nudge artwork up"
                        onClick={() => {
                          studio.checkpoint();
                          studio.setArtworkYPercent(
                            clamp(studio.artworkYPercent - 2, 15, 85)
                          );
                        }}
                      >
                        <ChevronUp className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label="Center artwork horizontally and vertically"
                        onClick={() => {
                          studio.checkpoint();
                          studio.setArtworkXPercent(50);
                          studio.setArtworkYPercent(38);
                        }}
                      >
                        <Crosshair className="h-3.5 w-3.5" />
                        Center
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label="Nudge artwork down"
                        onClick={() => {
                          studio.checkpoint();
                          studio.setArtworkYPercent(
                            clamp(studio.artworkYPercent + 2, 15, 85)
                          );
                        }}
                      >
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label="Nudge artwork right"
                        onClick={() => {
                          studio.checkpoint();
                          studio.setArtworkXPercent(
                            clamp(studio.artworkXPercent + 2, 18, 82)
                          );
                        }}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="flex justify-between pt-2 lg:hidden">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setMobileStep(2)}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Technique
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setMobileStep(4)}
                >
                  Next: Typography
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {/* 4. Custom Text Layer */}
            <div
              className={cn(
                "space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5 sm:p-6",
                mobileStep !== 4 && "hidden lg:block"
              )}
            >
              <h2 className="font-display text-xl font-bold">
                4. Custom Typography
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="txt-content">Print Text</Label>
                  <Input
                    id="txt-content"
                    maxLength={40}
                    value={studio.text}
                    onChange={(e) => studio.setText(e.target.value)}
                    placeholder="e.g. MOOD INDIGO '26"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Text Side</Label>
                  <div className="flex gap-2">
                    {(["front", "back"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          studio.setTextSide(s);
                          studio.setSide(s);
                        }}
                        className={cn(
                          "h-11 flex-1 rounded-[2px] border text-xs font-medium capitalize",
                          studio.textSide === s
                            ? "border-square-primary bg-square-primary text-square-bg"
                            : "border-square-primary/20 bg-square-bg"
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <Label>Ink Colour</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {CURATED_INK_PRESETS.map((c) => {
                      const selected = studio.textColorHex === c.hex;
                      return (
                        <button
                          key={c.name}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => studio.setTextColorHex(c.hex)}
                          aria-label={c.name}
                          title={c.name}
                          className={cn(
                            "flex h-10 w-10 items-center justify-center rounded-full border border-black/20 transition-transform",
                            selected
                              ? "scale-105 ring-2 ring-square-primary ring-offset-2 ring-offset-square-card"
                              : "hover:scale-105"
                          )}
                          style={{ backgroundColor: c.hex }}
                        />
                      );
                    })}
                  </div>
                  {lowInkContrast ? (
                    <p
                      role="status"
                      className="mt-2.5 flex items-center gap-1.5 text-xs text-amber-800"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Low contrast against {effectiveColor} blank — consider a
                      higher-contrast ink.
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="txt-y-range">
                      Vertical ({studio.textYPercent}%)
                    </Label>
                    <input
                      id="txt-y-range"
                      type="range"
                      min={15}
                      max={85}
                      value={studio.textYPercent}
                      onPointerDown={() => studio.checkpoint()}
                      onChange={(e) =>
                        studio.setTextYPercent(Number(e.target.value))
                      }
                      className="square-range mt-2.5 w-full"
                    />
                  </div>
                  <div>
                    <Label htmlFor="txt-scale-range">
                      Size ({studio.textScale.toFixed(1)}×)
                    </Label>
                    <input
                      id="txt-scale-range"
                      type="range"
                      min={0.7}
                      max={1.6}
                      step={0.1}
                      value={studio.textScale}
                      onPointerDown={() => studio.checkpoint()}
                      onChange={(e) =>
                        studio.setTextScale(Number(e.target.value))
                      }
                      className="square-range mt-2.5 w-full"
                    />
                  </div>
                </div>

                {/* Touch precision X/Y nudge bar for text */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-square-primary/10 pt-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-square-secondary">
                    Text Nudge ({studio.textXPercent}%, {studio.textYPercent}%)
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label="Nudge text left"
                      onClick={() => {
                        studio.checkpoint();
                        studio.setTextXPercent(
                          clamp(studio.textXPercent - 2, 18, 82)
                        );
                      }}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label="Nudge text up"
                      onClick={() => {
                        studio.checkpoint();
                        studio.setTextYPercent(
                          clamp(studio.textYPercent - 2, 15, 85)
                        );
                      }}
                    >
                      <ChevronUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label="Center text horizontally and vertically"
                      onClick={() => {
                        studio.checkpoint();
                        studio.setTextXPercent(50);
                        studio.setTextYPercent(50);
                      }}
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      Center
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label="Nudge text down"
                      onClick={() => {
                        studio.checkpoint();
                        studio.setTextYPercent(
                          clamp(studio.textYPercent + 2, 15, 85)
                        );
                      }}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label="Nudge text right"
                      onClick={() => {
                        studio.checkpoint();
                        studio.setTextXPercent(
                          clamp(studio.textXPercent + 2, 18, 82)
                        );
                      }}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex justify-between pt-2 lg:hidden">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setMobileStep(3)}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Artwork
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setMobileStep(5)}
                >
                  Next: Live Quote
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {/* 5. Pricing Breakdown & Actions */}
            <div
              className={cn(
                "space-y-5 rounded-[2px] border border-square-primary bg-square-primary p-5 text-square-bg sm:p-6",
                mobileStep !== 5 && "hidden lg:block"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-square-accent" />
                  <h2 className="font-display text-xl font-bold">
                    Live Custom Quote
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-square-bg/70">
                    Qty
                  </span>
                  <div className="inline-flex h-10 items-center rounded-[2px] border border-square-bg/25 bg-square-secondary">
                    <button
                      type="button"
                      aria-label="Decrease custom quantity"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="flex h-full w-10 items-center justify-center text-square-bg transition-colors hover:bg-square-bg/10 disabled:opacity-35"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[2.5rem] text-center font-mono text-sm tabular-nums text-square-bg">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase custom quantity"
                      disabled={quantity >= maxStock}
                      onClick={() =>
                        setQuantity((q) => Math.min(maxStock, q + 1))
                      }
                      className="flex h-full w-10 items-center justify-center text-square-bg transition-colors hover:bg-square-bg/10 disabled:opacity-35"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {quoteMutation.isPending ? (
                <p className="text-xs text-square-bg/70">
                  Calculating custom print quote...
                </p>
              ) : quoteMutation.isError ? (
                <p className="text-xs text-red-300" role="alert">
                  {quoteMutation.error.message}
                </p>
              ) : quote ? (
                <div className="space-y-2 border-t border-square-bg/15 pt-4 text-sm">
                  <div className="flex justify-between text-square-bg/80">
                    <span>Blank Garment</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(quote.blank_price_paise)}
                    </span>
                  </div>
                  <div className="flex justify-between text-square-bg/80">
                    <span>Print Setup &amp; Method ({studio.printMethod})</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(
                        quote.base_print_fee_paise + quote.method_surcharge_paise
                      )}
                    </span>
                  </div>
                  {quote.extra_sides_fee_paise > 0 ? (
                    <div className="flex justify-between text-square-bg/80">
                      <span>Extra Print Side</span>
                      <span className="font-mono tabular-nums">
                        {formatINR(quote.extra_sides_fee_paise)}
                      </span>
                    </div>
                  ) : null}
                  {quote.text_layers_fee_paise > 0 ? (
                    <div className="flex justify-between text-square-bg/80">
                      <span>Custom Text Layer</span>
                      <span className="font-mono tabular-nums">
                        {formatINR(quote.text_layers_fee_paise)}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex justify-between border-t border-square-bg/15 pt-3 text-base font-bold">
                    <span>
                      Total ({quote.quantity} unit
                      {quote.quantity > 1 ? "s" : ""})
                    </span>
                    <span className="font-mono text-xl tabular-nums text-square-accent">
                      {formatINR(quote.total_price_paise)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-square-bg/70">
                  Add artwork or custom text to compute your exact print quote.
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <Button
                  variant="outline"
                  size="lg"
                  className="border-square-bg/30 text-square-bg hover:bg-square-bg/10 hover:text-square-bg"
                  disabled={
                    uploading ||
                    createDesignMutation.isPending ||
                    submitDesignMutation.isPending
                  }
                  onClick={handleSaveAndSubmit}
                >
                  <Send className="h-4 w-4" />
                  Submit for QA Review
                </Button>
                <Button
                  variant="accent"
                  size="lg"
                  disabled={
                    uploading ||
                    createDesignMutation.isPending ||
                    addToCartMutation.isPending
                  }
                  onClick={handleAddCustomToBag}
                >
                  <ShoppingBag className="h-4 w-4" />
                  Add Custom Tee to Bag
                </Button>
              </div>

              {submitDesignMutation.isSuccess ? (
                <div className="flex items-center gap-2 rounded-[2px] bg-square-secondary px-4 py-2.5 text-xs text-square-accent">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    Design submitted! Track QA status in Account → Saved Designs.
                  </span>
                </div>
              ) : null}

              <div className="flex justify-start pt-1 lg:hidden">
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-square-bg/80 hover:bg-square-bg/10 hover:text-square-bg"
                  onClick={() => setMobileStep(4)}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back: Typography
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Mobile Quote & Add-to-Bag Bar */}
      {!isLoading && !isError && blanks && blanks.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-square-primary/15 bg-square-bg/95 px-4 py-3 pb-safe backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMobileStep(5)}
              className="min-w-0 text-left"
            >
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-square-secondary">
                {studio.printMethod} · {effectiveSize} · Qty {quantity}
              </p>
              <p className="font-mono text-base font-bold tabular-nums text-square-primary">
                {quote
                  ? formatINR(quote.total_price_paise)
                  : activeBlank
                  ? formatINR(activeBlank.base_price_paise * quantity)
                  : "—"}
              </p>
            </button>
            <Button
              variant="accent"
              size="md"
              disabled={
                uploading ||
                createDesignMutation.isPending ||
                addToCartMutation.isPending
              }
              onClick={handleAddCustomToBag}
              className="shrink-0"
            >
              <ShoppingBag className="h-4 w-4" />
              {addToCartMutation.isPending ? "Adding..." : "Add to Bag"}
            </Button>
          </div>
        </div>
      ) : null}

      <SizeGuideSheet
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        fitLabel={fitDisplay}
      />
    </div>
  );
}

export default function CustomizeStudioPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <Skeleton className="h-96" />
        </div>
      }
    >
      <CustomizeStudioContent />
    </Suspense>
  );
}
