/** Parse the camera's wall time before the host timezone can shift it. */
export function captureTimestamp(
  dateTimeOriginal: string,
  offsetTimeOriginal?: string,
  previous?: Date,
): Date {
  const wallTime = dateTimeOriginal.trim().replace(
    /^(\d{4})[:-](\d{2})[:-](\d{2}) /,
    "$1-$2-$3T",
  );
  const offset = offsetTimeOriginal?.trim();

  // Keep an existing catalog time when the camera recorded no UTC offset.
  // For first-time imports without an offset, retain local-time parsing.
  if (!offset && previous) return new Date(previous);

  const timestamp = new Date(wallTime + (offset ?? ""));
  if (Number.isNaN(timestamp.getTime())) {
    throw new Error(`Invalid EXIF capture time: ${dateTimeOriginal} ${offset ?? ""}`);
  }
  return timestamp;
}
