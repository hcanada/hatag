"use client";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Place } from "@/lib/places/places";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

type SearchSelectProps = {
  id?: string;
  value: string;
  options: Place[];
  onChange: (code: string) => void;
  placeholder: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

// So that "las pinas" finds Las Piñas.
const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function match(_code: string, search: string, [name = ""]: string[] = []) {
  const at = plain(name).indexOf(plain(search.trim()));
  if (at === -1) return 0;
  return at === 0 ? 1 : 0.5;
}

/** A dropdown with a search box, for lists too long to scroll. */
export default function SearchSelect({
  value,
  options,
  onChange,
  placeholder,
  className,
  ...trigger
}: SearchSelectProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.code === value);

  return (
    // Modal, or it cannot scroll or keep focus inside the phone filter sheet.
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          {...trigger}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "justify-between px-3 font-normal",
            !selected && "text-muted-foreground",
            className,
          )}
        >
          <span className="truncate">{selected?.name ?? placeholder}</span>
          <ChevronDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-56 p-0"
      >
        <Command filter={match}>
          {/* An iPhone zooms in on a field with text under 16px. */}
          <CommandInput
            placeholder="Type to search..."
            className="text-base md:text-sm"
          />
          <CommandList>
            <CommandEmpty>No match found.</CommandEmpty>
            {options.map(({ code, name }) => (
              <CommandItem
                key={code}
                value={code}
                keywords={[name]}
                data-checked={code === value}
                onSelect={() => {
                  onChange(code);
                  setOpen(false);
                }}
              >
                {name}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
