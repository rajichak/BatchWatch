// Recognize timestamped Python logging records while retaining the original line.
export function logMessage(line) {
  const match = line.match(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:[,.]\d+)?\s+(TRACE|DEBUG|INFO|WARN(?:ING)?|ERROR|FATAL|CRITICAL)\s+\[[^\]]+\]\s*(.*)$/i);
  return match ? match[1] + " " + match[2] : line;
}
