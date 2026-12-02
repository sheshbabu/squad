export default function formatFullDate(date) {
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
