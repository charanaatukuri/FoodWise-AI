// Food illustrations drawn for FoodWise. They are decoration only, so screen readers skip them.
const drawings = {
  leaf: <>
    <path fill="#6aa84f" d="M10 54C6 28 24 8 56 8c2 32-16 50-46 46z" />
    <path fill="#8cc26b" d="M10 54C10 32 28 14 56 8 40 20 24 34 10 54z" />
    <path fill="none" stroke="#2f6b2f" strokeWidth="2.5" strokeLinecap="round" d="M6 58C18 40 30 28 46 18M22 38v-12M30 31h13" />
  </>,
  apple: <>
    <path fill="#e2592b" d="M32 19c-5-5-23-5-23 14 0 14 10 25 17 25 3 0 4-1.500 6-1.500S35 58 38 58c7 0 17-11 17-25 0-19-18-19-23-14z" />
    <path fill="#f6a04d" d="M16 33c0-6 3-9 7-10-3 4-4 9-3 15-3 1-4-2-4-5z" />
    <path fill="none" stroke="#6b4423" strokeWidth="3" strokeLinecap="round" d="M32 20c0-5 1-9 4-13" />
    <path fill="#6aa84f" d="M36 13c3-7 10-9 16-7-2 7-9 10-16 7z" />
  </>,
  wheat: <>
    <path fill="none" stroke="#b7791f" strokeWidth="3" strokeLinecap="round" d="M32 61V16" />
    <g fill="#f4b41a">
      <path d="M32 18c-5-5-5-10 0-16 5 6 5 11 0 16z" />
      <path d="M31 30c-8 0-12-4-12-12 8 0 12 4 12 12zM31 42c-8 0-12-4-12-12 8 0 12 4 12 12zM31 54c-8 0-12-4-12-12 8 0 12 4 12 12z" />
    </g>
    <path fill="#e09a12" d="M33 30c8 0 12-4 12-12-8 0-12 4-12 12zM33 42c8 0 12-4 12-12-8 0-12 4-12 12zM33 54c8 0 12-4 12-12-8 0-12 4-12 12z" />
  </>,
  packet: <>
    <path fill="#ef8a24" d="M13 10h38l-2 44H15z" />
    <path fill="#f4b41a" d="M11 5h42v8H11zM13 51h38v8H13z" />
    <rect x="19" y="19" width="26" height="26" rx="4" fill="#fffdf7" />
    <path fill="none" stroke="#2f6b2f" strokeWidth="2.500" strokeLinecap="round" d="M24 26h16M24 32h16M24 38h9" />
  </>,
  magnifier: <>
    <path fill="none" stroke="#6b4423" strokeWidth="8" strokeLinecap="round" d="M43 43l14 14" />
    <circle cx="27" cy="27" r="20" fill="#e6f3dc" stroke="#2f6b2f" strokeWidth="5" />
    <path fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" d="M15 26c1-6 5-10 11-11" />
  </>,
}

export default function Art({ name }) {
  return <svg className={`art art-${name}`} viewBox="0 0 64 64" aria-hidden="true" focusable="false">{drawings[name]}</svg>
}
