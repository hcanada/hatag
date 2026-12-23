"use client";
import PhotoViewer from "@/components/items/photo-viewer";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Expand } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

interface CarouselPhotoProps {
  images: string[];
  title: string;
}

/** The photos on an Item's page. A tap opens them over the whole screen. */
export default function CarouselPhoto({ images, title }: CarouselPhotoProps) {
  const [openAt, setOpenAt] = useState<number | null>(null);
  return (
    <div className="h-full min-h-0 rounded-xl overflow-hidden bg-secondary/40 ring-1 ring-border/40">
      <Carousel className="h-full">
        <CarouselContent className="h-full">
          {images.map((image, index) => (
            <CarouselItem className="relative h-full" key={index}>
              <Image
                src={image}
                alt={title}
                fill
                sizes="(min-width: 1024px) 58vw, 100vw"
                className="object-cover"
              />
              <button
                type="button"
                onClick={() => setOpenAt(index)}
                aria-label={`Open photo ${index + 1} of ${images.length} full screen`}
                className="absolute inset-0 cursor-zoom-in outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white">
                  <Expand className="size-3.5" />
                  {images.length > 1 ? `${index + 1} / ${images.length}` : "View"}
                </span>
              </button>
            </CarouselItem>
          ))}
        </CarouselContent>
        {images.length > 1 && (
          <>
            <CarouselPrevious
              className="absolute left-4 size-10 backdrop-blur-md bg-background/80 border-border/40"
              variant="secondary"
            />
            <CarouselNext
              className="absolute right-4 size-10 backdrop-blur-md bg-background/80 border-border/40"
              variant="secondary"
            />
          </>
        )}
      </Carousel>
      <PhotoViewer
        images={images}
        title={title}
        openAt={openAt}
        onClose={() => setOpenAt(null)}
      />
    </div>
  );
}
