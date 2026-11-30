export function GeometricMark({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <path
        d="M40 5 50 25 73 27 58 44 63 67 40 57 17 67 22 44 7 27 30 25Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M40 17 54 31 54 49 40 63 26 49 26 31Z" stroke="currentColor" strokeWidth="1.5" />
      <path d="m40 28 12 12-12 12-12-12Z" fill="currentColor" opacity=".15" />
      <path d="M32 34h16v12H32zM40 34v12" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
export function LibraryArt() {
  return (
    <svg
      className="intro-art"
      viewBox="0 0 540 390"
      fill="none"
      role="img"
      aria-label="أغلفة هندسية محايدة وكتاب مفتوح"
    >
      <ellipse cx="276" cy="358" rx="212" ry="12" fill="var(--primary)" opacity=".08" />
      <path d="m60 317 102-9 123 23-15 17-119-21-91 7z" fill="var(--primary)" />
      <path d="m60 322 101-9 119 23-10 8-117-22-93 8" fill="var(--card)" />
      <g transform="translate(107 70) rotate(-12 95 130)">
        <rect x="0" y="0" width="178" height="262" rx="4" fill="var(--primary)" />
        <path d="M10 0v262" stroke="var(--primary-foreground)" opacity=".2" />
        <rect x="22" y="20" width="137" height="222" rx="2" stroke="var(--gold)" opacity=".8" />
        <path
          d="M90 61 103 90 134 92 112 114 116 146 90 133 63 146 67 114 45 92 76 90Z"
          stroke="var(--gold)"
          strokeWidth="1.5"
        />
        <path d="m90 77 25 26-25 26-25-26Z" stroke="var(--gold)" />
        <path
          d="M54 182h74M67 195h48M76 210h30"
          stroke="var(--primary-foreground)"
          opacity=".6"
          strokeWidth="2"
        />
      </g>
      <g transform="translate(285 98) rotate(11 75 115)">
        <rect width="153" height="240" rx="4" fill="var(--terracotta)" />
        <path d="M9 0v240" stroke="var(--primary-foreground)" opacity=".2" />
        <rect x="21" y="19" width="114" height="202" stroke="var(--paper)" opacity=".7" />
        <path d="M41 148V98a36 36 0 0 1 72 0v50Z" fill="var(--paper)" opacity=".8" />
        <path d="M50 148V102a27 27 0 0 1 54 0v46M77 78v70M50 121h54" stroke="var(--terracotta)" />
        <path d="M44 178h65M55 190h44" stroke="var(--paper)" strokeWidth="2" opacity=".8" />
      </g>
      <g transform="translate(164 268) rotate(3)">
        <path
          d="M0 27q55-33 120-7 64-27 126-8l-18 66q-53-13-108 7-63-24-124-6Z"
          fill="var(--paper)"
        />
        <path
          d="M0 18q64-30 120-5 62-25 127-6l-19 62q-50-13-109 8-61-23-123-4Z"
          fill="var(--card)"
          stroke="var(--border)"
        />
        <path
          d="m120 13-1 64M16 27q39-14 82 0M12 38q43-13 86 2M8 51q44-12 88 4M139 27q43-13 69-4M135 39q43-13 70-4M132 52q35-13 70-6"
          stroke="var(--border)"
          strokeWidth="2"
        />
      </g>
      <path
        d="m450 41 4 13 13 4-13 4-4 13-4-13-13-4 13-4ZM63 169l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z"
        fill="var(--gold)"
      />
      <circle cx="400" cy="43" r="3" fill="var(--terracotta)" />
      <path d="M62 56h25M75 44v25" stroke="var(--primary)" opacity=".35" />
      <path d="m471 228 12 12-12 12-12-12Z" stroke="var(--primary)" opacity=".25" />
    </svg>
  );
}
