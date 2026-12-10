import { Conversation, CoverageZone } from "../types/connecteo";

export const conversations: Conversation[] = [
  {
    id: "dr-rakoto",
    name: "Dr Rakoto",
    initials: "DR",
    preview: "Les résultats de votre analyse sont prêts…",
    time: "9:32",
    unread: 2,
    messages: [
      { id: "dr-1", text: "Bonjour, vos résultats sont disponibles.", sender: "contact", time: "9:31" },
      { id: "dr-2", text: "Merci docteur, je vais les consulter.", sender: "me", status: "sent", time: "9:32" },
    ],
  },
  {
    id: "sarah-andria",
    name: "Sarah Andria",
    initials: "SA",
    preview: "Tu es passé hier ? J'ai un colis pour toi.",
    time: "8:15",
    unread: 2,
    messages: [
      { id: "sarah-1", text: "Tu es passé hier ? J'ai un colis pour toi.", sender: "contact", time: "8:15" },
    ],
  },
  {
    id: "poste-nord",
    name: "Poste Nord",
    initials: "PN",
    preview: "Le colis a été livré. Merci pour votre confiance.",
    time: "Hier",
    unread: 0,
    messages: [
      { id: "poste-1", text: "Le colis a été livré. Merci pour votre confiance.", sender: "contact", time: "Hier" },
    ],
  },
  {
    id: "mme-claire",
    name: "Mme Claire",
    initials: "MC",
    preview: "Merci beaucoup pour votre aide hier soir !",
    time: "Hier",
    unread: 0,
    messages: [
      { id: "claire-1", text: "Merci beaucoup pour votre aide hier soir !", sender: "contact", time: "Hier" },
    ],
  },
  {
    id: "centre-educatif",
    name: "Centre Éducatif",
    initials: "CE",
    preview: "La réunion des parents est reportée à jeudi.",
    time: "Lun.",
    unread: 0,
    archived: true,
    messages: [
      { id: "centre-1", text: "La réunion des parents est reportée à jeudi.", sender: "contact", time: "Lun." },
    ],
  },
  {
    id: "relais-sud",
    name: "Relais Sud",
    initials: "RS",
    preview: "Signal capté à Ambatondrazaka. Transmission OK.",
    time: "Sam.",
    unread: 0,
    archived: true,
    messages: [
      { id: "relais-1", text: "Signal capté à Ambatondrazaka. Transmission OK.", sender: "contact", time: "Sam." },
    ],
  },
];

export const coverageZones: CoverageZone[] = [
  { name: "Antananarivo", percentage: 96 },
  { name: "Toamasina", percentage: 81 },
  { name: "Antsirabe", percentage: 72 },
  { name: "Mahajanga", percentage: 58 },
  { name: "Toliara", percentage: 34 },
];
