export const packageGroups = ["Mon quotidien", "Un moment particulier", "Un accompagnement adapté"] as const;
export const packageLevels = ["Essentiel", "Confort", "Sérénité"] as const;

export const packageServices = {
  menage: "Ménage",
  repassage: "Repassage",
  repas: "Préparation de repas à domicile",
  garde: "Garde d’enfants",
  numerique: "Initiation numérique",
  administratif: "Assistance administrative",
} as const;

export type PackageService = keyof typeof packageServices;
type Composition = Partial<Record<PackageService, number>>;

type FamilyPackage = {
  slug: string;
  name: string;
  group: typeof packageGroups[number];
  description: string;
  period: string;
  compositions?: readonly [Composition, Composition, Composition];
};

export const familyPackages: FamilyPackage[] = [
  { slug: "active", name: "Active", group: "Mon quotidien", description: "Déléguez quelques tâches régulières dans votre foyer.", period: "4 semaines",
    compositions: [{ menage: 2, repas: 2 }, { menage: 4, repas: 2 }, { menage: 4, repassage: 2, repas: 2 }] },
  { slug: "famille-serenite", name: "Famille Sérénité", group: "Mon quotidien", description: "Répartissez les tâches du foyer sur quatre semaines.", period: "4 semaines",
    compositions: [{ menage: 4, repas: 2, garde: 2 }, { menage: 6, repas: 4, repassage: 2, garde: 2 }, { menage: 8, repas: 4, repassage: 4, garde: 4 }] },
  { slug: "parent-solo", name: "Parent Solo", group: "Mon quotidien", description: "Organisez la garde et l’aide au foyer autour de vos horaires.", period: "4 semaines",
    compositions: [{ garde: 4, menage: 2, repas: 2 }, { garde: 6, menage: 4, repas: 2 }, { garde: 6, menage: 4, repas: 4, repassage: 2 }] },
  { slug: "vacances-sereines", name: "Vacances Sereines", group: "Un moment particulier", description: "Planifiez vos besoins autour des dates de vacances.", period: "1 à 2 semaines",
    compositions: [{ garde: 4, repas: 2 }, { garde: 8, repas: 2, menage: 2 }, { garde: 12, repas: 4, menage: 2, repassage: 2 }] },
  { slug: "soiree-libre", name: "Soirée Libre", group: "Un moment particulier", description: "Organisez la garde et la préparation autour d’une soirée.", period: "Autour d’une soirée",
    compositions: [{ garde: 2, repas: 2 }, { garde: 4, repas: 2 }, { garde: 4, repas: 2, menage: 2 }] },
  { slug: "repit", name: "Répit", group: "Un moment particulier", description: "Concentrez l’aide sur une période chargée.", period: "2 semaines",
    compositions: [{ menage: 2, repas: 2 }, { menage: 4, repas: 2, garde: 2 }, { menage: 4, repas: 4, repassage: 2, garde: 4 }] },
  { slug: "autonomie", name: "Autonomie", group: "Un accompagnement adapté", description: "Organisez l’aide quotidienne au domicile d’un proche.", period: "4 semaines",
    compositions: [{ menage: 2, repas: 2 }, { menage: 4, repas: 2, administratif: 2 }, { menage: 4, repas: 4, numerique: 2, administratif: 2 }] },
  { slug: "sur-mesure", name: "Sur Mesure", group: "Un accompagnement adapté", description: "Composez votre programme selon vos besoins et votre budget.", period: "Selon vos besoins" },
];

export function summarizeComposition(composition: Composition) {
  const durations = Object.values(composition);
  return {
    hours: durations.reduce((total, duration) => total + duration, 0),
    discount: durations.reduce((total, duration) => total + Math.floor(duration / 2), 0),
  };
}
