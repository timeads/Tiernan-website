// Tiernan's ceramic pieces (photos from the Drive folder). Titles and sizes are working placeholders.
window.WORKS = [
 {
  "id": "bubble",
  "title": "Bubble vase",
  "year": 2025,
  "h": 9,
  "mat": "Glazed ceramic",
  "photoAR": 1.328125,
  "cutAR": 2.259493670886076,
  "pal": [
   "#9B8574",
   "#5A3D30",
   "#816353",
   "#BEACA1",
   "#475360"
  ]
 },
 {
  "id": "fold",
  "title": "Folded lip vase",
  "year": 2025,
  "h": 5,
  "mat": "Glazed ceramic",
  "photoAR": 1.328125,
  "cutAR": 1.1723549488054608,
  "pal": [
   "#877D6B",
   "#6C6153",
   "#A69E8F",
   "#4E423D",
   "#BDBBB3"
  ]
 },
 {
  "id": "ruffle",
  "title": "Ruffle cup",
  "year": 2025,
  "h": 4.5,
  "mat": "Glazed ceramic",
  "photoAR": 1.328125,
  "cutAR": 0.7407407407407407,
  "pal": [
   "#625547",
   "#514234",
   "#3E2C22",
   "#816F5F",
   "#B3A38E"
  ]
 },
 {
  "id": "lean",
  "title": "Leaning vessel",
  "year": 2025,
  "h": 6,
  "mat": "Glazed ceramic",
  "photoAR": 1.328125,
  "cutAR": 1.4877384196185286,
  "pal": [
   "#505759",
   "#6D7071",
   "#958678",
   "#373F46",
   "#8493A0"
  ]
 },
 {
  "id": "oxblood",
  "title": "Oxblood planter",
  "year": 2025,
  "h": 4,
  "mat": "Glazed ceramic",
  "photoAR": 1.328125,
  "cutAR": 1.0233281493001556,
  "pal": [
   "#775C5A",
   "#412425",
   "#5B3534",
   "#8F7775",
   "#AE9D99"
  ]
 },
 {
  "id": "carved",
  "dim": "across",
  "title": "Carved dish",
  "year": 2025,
  "h": 7,
  "mat": "Glazed ceramic",
  "photoAR": 0.7529411764705882,
  "cutAR": 1.1225165562913908,
  "pal": [
   "#664B33",
   "#483021",
   "#866C50",
   "#5B655D",
   "#9A9A95"
  ]
 }
];
window.art = function (id, opts = {}) {
  const w = WORKS.find(x => x.id === id);
  const src = opts.cut ? `img/${id}-cut.png` : opts.hi ? `img/${id}-hi.jpg` : `img/${id}.jpg`;
  return `<img src="${src}" alt="${w.title}" style="width:100%;height:100%;object-fit:${opts.cut ? 'contain' : 'cover'};display:block">`;
};
document.querySelectorAll('[data-art]').forEach(el => { el.innerHTML = art(el.dataset.art); });
