export type SecondaryLink={href:string;fr:string;en:string};
export type SecondaryGroup={id:string;fr:string;en:string;links:SecondaryLink[]};

// Shared between the desktop menu, mobile drawer and footer.
export const secondaryNavigation:SecondaryGroup[]=[
 {id:"support",fr:"Vous accompagner",en:"Help and support",links:[
  {href:"/aide",fr:"Centre d’aide",en:"Help centre"},
  {href:"/contact",fr:"Nous contacter",en:"Contact us"},
  {href:"/credit-impot",fr:"Crédit d’impôt",en:"Tax credit"}
 ]},
 {id:"discover",fr:"Découvrir Bikawô",en:"Discover Bikawô",links:[
  {href:"/a-propos-de-nous",fr:"Notre histoire",en:"Our story"},
  {href:"/blog",fr:"Le magazine",en:"The magazine"},
  {href:"/services/zone/ile-de-france",fr:"Zones d’intervention",en:"Service areas"}
 ]},
 {id:"professionals",fr:"Professionnels",en:"Professionals",links:[
  {href:"/nous-recrutons",fr:"Devenir intervenant",en:"Become a provider"},
  {href:"/bika-pro",fr:"Bikawô Pro",en:"Bikawô Pro"},
  {href:"/espace-prestataire",fr:"Espace intervenant",en:"Provider account"}
 ]}
];
