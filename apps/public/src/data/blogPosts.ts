import articles from './blogArticles.json';

export interface BlogPost {
  id:number; title:string; slug:string; description:string; excerpt:string; category:string;
  readTime:string; author:string; image:string; featured:boolean;
  sections:{heading:string;text:string}[]; package:string; cta:string; source:boolean;
}
export const blogPosts:BlogPost[]=articles;
export const blogCategories=['Charge mentale','Parentalité','Organisation du foyer','Budget et fiscalité','Repas du quotidien','Accompagnement des proches'];
