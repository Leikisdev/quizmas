import type { Quiz } from "./src/shared/types";

// The quiz content. Answers stay on the server: only the Worker imports this file.
//
// Question types:
//   text                     – host judges
//   number, mode: "exact"    – host judges
//   number, mode: "closest"  – closer team gets the points automatically
//   geo                      – team drops a pin; closer pin gets the points
//
// Optional on any question: image (path under public/images/), points (default 1).
// Geo: optional label (shown at reveal) and start: { lat, lng, zoom } (default: whole world).

const quiz: Quiz = {
  mascots: ["nisse.svg", "rudolf.svg", "snomann.svg", "pingvin.svg", "pepperkake.svg"],

  rounds: [
    {
      title: "Oppvarming",
      questions: [
        { type: "text", prompt: "Hva heter reinsdyret med den røde nesen?", answer: "Rudolf" },
        { type: "number", mode: "exact", prompt: "Hvilket år kom «Tre nøtter til Askepott»?", answer: 1973 },
        {
          type: "number",
          mode: "closest",
          prompt: "Hvor mange pepperkaker spiste vi i fjor?",
          answer: 350,
          unit: "stk",
        },
      ],
    },
    {
      title: "Hvor i verden?",
      questions: [
        {
          type: "geo",
          prompt: "Hvor står Eiffeltårnet?",
          answer: { lat: 48.8584, lng: 2.2945 },
          label: "Paris",
        },
        {
          type: "geo",
          prompt: "Hvor ligger Bryggen?",
          answer: { lat: 60.3975, lng: 5.3245 },
          label: "Bryggen, Bergen",
          start: { lat: 64, lng: 12, zoom: 4 },
          points: 2,
        },
      ],
    },
  ],
};

export default quiz;
