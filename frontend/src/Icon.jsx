const paths = {
  label: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  barcode: 'M4 5v14M7.5 5v14M10 5v14M13.5 5v14M17 5v14M20 5v14',
  leaf: 'M5 19C4 10 10 4 20 4c0 10-6 16-15 15zM5 19l8-8',
  camera: 'M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
  upload: 'M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 4l9 16H3zM12 10v4.5M12 17.2v.1',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.8v.1',
  question: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.3 9.4a2.7 2.7 0 1 1 4 2.4c-.9.5-1.3 1-1.3 1.9M12 16.6v.1',
  calendar: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  equal: 'M5 9h14M5 15h14',
  up: 'M12 20V5M6 11l6-6 6 6',
  down: 'M12 4v15M6 13l6 6 6-6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  next: 'M5 12h14M13 6l6 6-6 6',
  turnLeft: 'M4 4v5h5M4.6 9A8 8 0 1 1 4 13',
  turnRight: 'M20 4v5h-5M19.4 9A8 8 0 1 0 20 13',
  mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM6 11.5a6 6 0 0 0 12 0M12 17.5V21M9 21h6',
  speaker: 'M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10',
  shield: 'M12 3l7 2.800v5.700c0 4.500-3 7.800-7 9.500-4-1.700-7-5-7-9.500V5.800z',
  list: 'M9 6h11M9 12h11M9 18h11M4.500 6v.1M4.500 12v.1M4.500 18v.1',
  chart: 'M5 20v-8M12 20V4M19 20v-5',
  gauge: 'M4.500 18a9 9 0 1 1 15 0M12 14l4-4.500',
  text: 'M5 6V4.500h14V6M12 4.500v15M9 19.500h6',
  pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
}

export default function Icon({ name }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>
}
