export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="10" fill="#1E3A52" />
      {/* 8-point Islamic geometric star enclosing a clean package cube */}
      <path
        d="M20 5L24 11H31L31 18L36 22L31 26V33H24L20 38L16 33H9V26L4 22L9 18V11H16L20 5Z"
        stroke="#C9A24B"
        strokeWidth="1.2"
        strokeOpacity="0.65"
        fill="none"
      />
      <path
        d="M20 12L28 16.5V25.5L20 30L12 25.5V16.5L20 12Z"
        stroke="#F8FAFC"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M12 16.5L20 21L28 16.5M20 21V30"
        stroke="#E89B5B"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
