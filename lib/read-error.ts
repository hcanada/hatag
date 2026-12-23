/** The message to show for a failed API response, even when it is not JSON. */
export async function readError(res: Response): Promise<string> {
  // The host refuses large requests before they reach our route handler.
  if (res.status === 413) {
    return "Your photos are too large together. Try fewer or smaller photos.";
  }
  const body = await res.json().catch(() => null);
  return body?.error ?? "Something went wrong";
}
