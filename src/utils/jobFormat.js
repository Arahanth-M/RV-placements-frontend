const DAY_MS = 24 * 60 * 60 * 1000;

export function formatPostedAgo(postedAt, now = Date.now()) {
  const t = new Date(postedAt).getTime();
  if (!Number.isFinite(t)) return "";
  const days = Math.floor((now - t) / DAY_MS);
  if (days <= 0) return "Posted today";
  if (days === 1) return "Posted 1 day ago";
  return `Posted ${days} days ago`;
}

export function formatApplyBy(applyBy) {
  const d = new Date(applyBy);
  if (Number.isNaN(d.getTime())) return "";
  return `Apply by ${new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(d)}`;
}

function formatLpa(value) {
  const lakhs = value / 100000;
  return lakhs >= 10 ? String(Math.round(lakhs)) : String(Math.round(lakhs * 10) / 10);
}

/** Adzuna salaries are annual INR. */
export function formatSalary(salary) {
  if (!salary) return "";
  const { min, max } = salary;
  if (min && max && min !== max) return `₹${formatLpa(min)}–${formatLpa(max)} LPA`;
  const value = min || max;
  return value ? `₹${formatLpa(value)} LPA` : "";
}

export function formatUpdatedAgo(iso, now = Date.now()) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const hours = Math.floor((now - t) / (60 * 60 * 1000));
  if (hours < 1) return "Updated less than an hour ago";
  if (hours < 24) return `Updated ${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `Updated ${days} day${days === 1 ? "" : "s"} ago`;
}
