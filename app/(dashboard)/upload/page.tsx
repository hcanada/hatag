import UploadItemForm from "@/components/items/upload-item";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Post an item" };

export default function Upload() {
  return <UploadItemForm />;
}
