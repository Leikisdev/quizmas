import type { Quiz } from "./src/shared/types";

// The quiz content. Answers stay on the server: only the Worker imports this file.
//
// Question types:
//   text                     – host judges
//   number, mode: "exact"    – host judges
//   number, mode: "closest"  – closer team gets the points automatically
//   geo                      – team drops a pin; closer pin gets the points
//   list                     – one input per clue on the same page; host judges (answer[i] goes with clues[i])
//   choice                   – pick one card; options: { text, image?, emoji? }[]; answer is the 0-based index
//                              of the right option; right pick gets the points automatically
//
// Optional on any question: image (path under public/images/), revealImage (replaces image on the TV
// once the answer is shown), points (default 1).
// Geo: optional label (shown at reveal) and start: { lat, lng, zoom } (default: whole world).

const quiz: Quiz = {
  mascots: ["molly_mascot.svg", "grinch.svg", "santa_dad.svg", "askepott.svg", "evil_stepmom.svg"],

  rounds: [
    {
      title: "Jul",
      questions: [
        {
          type: "list",
          prompt: "Hvilke julesanger er dette anagrammer av? Ett poeng per riktige.",
          clues: [
            "Gull jade",
            "Mrs. Claus with tiny sailor oaf",
            "Mr. Grinch's first Doha movie",
            "Halte tango",
            "Snorkeljul med sonar",
            "Freaky wolf ate irony",
            "Å, prinsessen tålte vin!",
            "Starlit chasms",
          ],
          answer: [
            "Glade jul",
            "All I Want for Christmas Is You",
            "Driving Home for Christmas",
            "O helga natt",
            "Nordnorsk julesalme",
            "Fairytale of New York",
            "På låven sitter nissen",
            "Last Christmas",
          ],
          points: 8,
        },
        {
          type: "number",
          mode: "exact",
          prompt: "Hvilket år hadde «Tre nøtter til Askepott» premiere? Innenfor ±5 år gir poeng.",
          image: "questions/tre_notter_askepott.avif",
          answer: 1973,
        },
        {
          type: "text",
          prompt: "Hvor i London står det årlige norske juletreet?",
          image: "questions/london_christmas.jpg",
          answer: "Trafalgar Square",
        },
        {
          type: "text",
          prompt: "Navngi (minst) fire skuespillere fra «Love Actually».",
          image: "questions/love_actually.jpg",
          answer:
            "F.eks. Hugh Grant, Colin Firth, Emma Thompson, Alan Rickman, Keira Knightley, Liam Neeson, Bill Nighy, Laura Linney, Martine McCutcheon, Andrew Lincoln, Chiwetel Ejiofor, Martin Freeman, Rowan Atkinson, Thomas Brodie-Sangster",
          points: 4,
        },
        {
          type: "text",
          prompt: "Hva er den vanligste julemiddagsretten på Christmas Day i England?",
          image: "questions/christmas_day_dinner_.png",
          revealImage: "questions/christmas_day_dinner_reveal.png",
          answer: "Kalkun (roast turkey)",
        },
      ],
    },
    {
      title: "Geoguesser",
      questions: [
        {
          type: "geo",
          prompt: "Prøverunde (ingen poeng): Hvor er dette?",
          image: "geo/floyen_bergen.png",
          answer: { lat: 60.3946741, lng: 5.3426864 },
          label: "Fløyen, Bergen",
          points: 0,
        },
        {
          type: "geo",
          prompt: "Hvor er dette?",
          image: "geo/eifel.png",
          answer: { lat: 48.8620787, lng: 2.2885169 },
          label: "Eiffeltårnet, Paris",
        },
        {
          type: "geo",
          prompt: "Hvor er dette?",
          image: "geo/budapest.png",
          answer: { lat: 47.5074483, lng: 19.0394601 },
          label: "Parlamentsbygningen, Budapest",
        },
        {
          type: "geo",
          prompt: "Hvor er dette?",
          image: "geo/marina_bay_sands.png",
          answer: { lat: 1.2858159, lng: 103.8541507 },
          label: "Marina Bay Sands, Singapore",
        },
        {
          type: "geo",
          prompt: "Hvor er dette?",
          image: "geo/mt_rushmore.png",
          answer: { lat: 43.8770473, lng: -103.4562513 },
          label: "Mount Rushmore, USA",
        },
        {
          type: "geo",
          prompt: "Hvor er dette?",
          image: "geo/hanoi.png",
          answer: { lat: 21.0347767, lng: 105.8521372 },
          label: "Hanoi, Vietnam",
        },
        {
          type: "geo",
          prompt: "Hvor er dette?",
          image: "geo/colombia_cartagena.png",
          answer: { lat: 10.4234839, lng: -75.5512652 },
          label: "Cartagena, Colombia",
        },
        {
          type: "geo",
          prompt: "Hvor er dette?",
          image: "geo/santa_claus_village.png",
          answer: { lat: 66.5433655, lng: 25.8467646 },
          label: "Santa Claus Village, Rovaniemi",
        },
      ],
    },
    {
      title: "Hva kom først?",
      questions: [
        {
          type: "choice",
          prompt: "Norske oppfinnelser",
          options: [
            { text: "Ostehøvelen", image: "questions/ostehovel.jpeg" },
            { text: "Sprayboksen", image: "questions/sprayboks.webp" },
            { text: "Tripp Trapp-stolen", image: "questions/tripp_trapp_stol.webp" },
          ],
          answer: 1,
        },
        {
          type: "choice",
          prompt: "Revolusjon!",
          options: [
            { text: "Den franske revolusjonen", emoji: "🇫🇷" },
            { text: "Uavhengighetskrigen", emoji: "🇺🇸" },
            { text: "Bokseropprøret", emoji: "🇨🇳" },
          ],
          answer: 1,
        },
        {
          type: "choice",
          prompt: "Nyere megahits",
          options: [
            { text: "«Good Luck, Babe!»\nChappell Roan", image: "questions/good_luck_babe.png" },
            { text: "«Espresso»\nSabrina Carpenter", image: "questions/espresso.png" },
            { text: "«Man I Need»\nOlivia Dean", image: "questions/man_i_need.jpg" },
          ],
          answer: 0,
        },
        {
          type: "choice",
          prompt: "Visesangere (hvem er født først?)",
          options: [
            { text: "Stein Torleif Bjella", image: "questions/stein_torleif_bjella.jpg" },
            { text: "Odd Nordstoga", image: "questions/odd_nordstoga.jpg" },
            { text: "Tønes", image: "questions/tones.jpg" },
          ],
          answer: 0,
        },
        {
          type: "choice",
          prompt: "Universitet",
          options: [
            { text: "NTNU", image: "questions/ntnu.jpg" },
            { text: "NHH", image: "questions/nhh.png" },
            { text: "UiS", image: "questions/uis.png" },
          ],
          answer: 0,
        },
        {
          type: "choice",
          prompt: "Klassikere",
          options: [
            { text: "«Sult»", emoji: "📕" },
            { text: "«Garman & Worse»", emoji: "📗" },
            { text: "«En folkefiende»", emoji: "📘" },
          ],
          answer: 1,
        },
        {
          type: "choice",
          prompt: "Greske filosofer (hvem er født først?)",
          options: [
            { text: "Sokrates", image: "questions/socrates.webp" },
            { text: "Platon", image: "questions/plato.webp" },
            { text: "Aristoteles", image: "questions/aristotle.webp" },
          ],
          answer: 0,
        },
      ],
    },
    {
      title: "Guesstimation deluxe",
      questions: [
        {
          type: "number",
          mode: "closest",
          prompt: "Hvor mye veier en gjennomsnittlig blåhval?",
          image: "questions/blaahval.webp",
          answer: 110000,
          unit: "kg",
        },
        {
          type: "number",
          mode: "closest",
          prompt: "Hvor lang er Den kinesiske mur totalt?",
          image: "questions/kinesiske_mur.avif",
          answer: 21196,
          unit: "km",
        },
        {
          type: "number",
          mode: "closest",
          prompt: "Hva var verdien på oljefondet 21. desember?",
          image: "questions/oljefondet.jpeg",
          answer: 22185116046589,
          unit: "kr",
        },
        {
          type: "number",
          mode: "closest",
          prompt: "Hvor mange år er det siden den siste mammuten døde?",
          image: "questions/mammut.png",
          answer: 4000,
          unit: "år",
        },
        {
          type: "number",
          mode: "closest",
          prompt: "Hvor mange reinsdyr har vi totalt i Norge?",
          image: "questions/reinsdyr.png",
          answer: 215481,
        },
        {
          type: "number",
          mode: "closest",
          prompt: "Hvor mange tonn klementiner importerte Norge i fjor?",
          image: "questions/klementiner.png",
          answer: 29754,
          unit: "tonn",
        },
      ],
    },
  ],
};

export default quiz;
