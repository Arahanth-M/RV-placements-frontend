import { Link } from "react-router-dom";

export function LegalNoticeLink({
  to,
  children,
  newTab = false,
  className = "text-theme-accent underline",
}) {
  return (
    <Link
      className={className}
      to={to}
      {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </Link>
  );
}
