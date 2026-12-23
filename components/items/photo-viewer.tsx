"use client";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { X, ZoomIn, ZoomOut } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

const ROUND_BUTTON =
  "flex size-11 items-center justify-center rounded-full bg-black/60 text-white outline-none hover:bg-black/80 focus-visible:ring-[3px] focus-visible:ring-white/70";

type PhotoViewerProps = {
  images: string[];
  title: string;
  /** The photo to start with. Null when closed. */
  openAt: number | null;
  onClose: () => void;
};

/** The photos over the whole screen, uncropped. A tap zooms in and out. */
export default function PhotoViewer({
  images,
  title,
  openAt,
  onClose,
}: PhotoViewerProps) {
  return (
    <Dialog open={openAt !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        // See globals.css.
        data-photo-viewer
        showCloseButton={false}
        aria-describedby={undefined}
        className="inset-0 top-0 left-0 block h-dvh w-full max-w-none translate-x-0 translate-y-0 rounded-none border-0 bg-black p-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">Photos of {title}</DialogTitle>
        {openAt !== null && (
          <Photos images={images} title={title} openAt={openAt} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Photos({
  images,
  title,
  openAt,
}: {
  images: string[];
  title: string;
  openAt: number;
}) {
  const [index, setIndex] = useState(openAt);
  // Where the user tapped, from 0 to 1 across the screen.
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);

  const watch = (api: CarouselApi) =>
    api?.on("select", () => setIndex(api.selectedScrollSnap()));

  return (
    // The buttons are inside, so that the arrow keys work at once.
    <Carousel
      // Zooming takes the slides away, and this brings the right one back.
      key={zoom ? "zoomed" : "slides"}
      opts={{ startIndex: index, duration: 20 }}
      setApi={watch}
      className="h-full"
    >
      {zoom ? (
        <ZoomedPhoto
          src={images[index]}
          alt={title}
          start={zoom}
          onClick={() => setZoom(null)}
        />
      ) : (
        <CarouselContent className="h-full">
          {images.map((image, position) => (
            <CarouselItem key={image} className="relative h-full">
              <Image
                src={image}
                alt={`${title}, photo ${position + 1}`}
                fill
                sizes="100vw"
                className="cursor-zoom-in object-contain"
                onClick={({ clientX, clientY }) =>
                  setZoom({
                    x: clientX / window.innerWidth,
                    y: clientY / window.innerHeight,
                  })
                }
              />
            </CarouselItem>
          ))}
        </CarouselContent>
      )}

      <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
        <span className="rounded-full bg-black/60 px-3 py-1.5 text-sm text-white">
          {index + 1} / {images.length}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setZoom(zoom ? null : { x: 0.5, y: 0.5 })}
            aria-label={zoom ? "Zoom out" : "Zoom in"}
            className={ROUND_BUTTON}
          >
            {zoom ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
          </button>
          <DialogClose aria-label="Close" className={ROUND_BUTTON}>
            <X className="size-5" />
          </DialogClose>
        </div>
      </div>
      {images.length > 1 && !zoom && (
        <>
          <CarouselPrevious variant="secondary" className="left-3 size-11" />
          <CarouselNext variant="secondary" className="right-3 size-11" />
        </>
      )}
    </Carousel>
  );
}

function ZoomedPhoto({
  src,
  alt,
  start,
  onClick,
}: {
  src: string;
  alt: string;
  start: { x: number; y: number };
  onClick: () => void;
}) {
  return (
    <div
      ref={(box) => {
        if (box) showPoint(box, start.x, start.y);
      }}
      onClick={onClick}
      // A finger scrolls. A mouse only has to point.
      onPointerMove={({ currentTarget, pointerType, clientX, clientY }) => {
        if (pointerType !== "mouse") return;
        const { innerWidth, innerHeight } = window;
        showPoint(currentTarget, clientX / innerWidth, clientY / innerHeight);
      }}
      className="h-full overflow-auto cursor-zoom-out [scrollbar-width:none]"
    >
      <div className="relative h-[250%] w-[250%]">
        <Image src={src} alt={alt} fill sizes="250vw" className="object-contain" />
      </div>
    </div>
  );
}

/** Scrolls so that this point of the photo is where it was before zooming. */
function showPoint(box: HTMLElement, x: number, y: number) {
  box.scrollLeft = (box.scrollWidth - box.clientWidth) * x;
  box.scrollTop = (box.scrollHeight - box.clientHeight) * y;
}
