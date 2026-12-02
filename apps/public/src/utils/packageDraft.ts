import { familyPackages,packageServices,type PackageService } from "./familyPackages";

const key="bikawo-package-draft";
type Composition=Partial<Record<PackageService,number>>;
export function packageReturnPath(value:string|null) {
  const slug=value?.match(/^\/?packages\/([a-z-]+)$/)?.[1];
  return slug&&familyPackages.some(offer=>offer.slug===slug)?`/packages/${slug}`:null;
}
export function savePackageDraft(offer:string,composition:Composition) {
  try {localStorage.setItem(key,JSON.stringify({offer,composition,expires:Date.now()+24*3600_000}));}catch{}
}
export function readPackageDraft(offer:string):Composition|null {
  try {
    const draft=JSON.parse(localStorage.getItem(key)??"null");
    if(!draft||draft.offer!==offer||draft.expires<=Date.now()||!draft.composition)return null;
    const entries=Object.entries(draft.composition).filter(([service,hours])=>Object.prototype.hasOwnProperty.call(packageServices,service)&&
      typeof hours==="number"&&Number.isInteger(hours)&&(hours===0||(hours>=2&&hours<=32)));
    return Object.fromEntries(entries) as Composition;
  }catch{return null;}
}
export function clearPackageDraft(offer:string) {
  try {if(readPackageDraft(offer))localStorage.removeItem(key);}catch{}
}

const signupKey="bikawo-package-signup-return";
export function savePackageSignupReturn(path:string|null) {
  try {
    if(path)localStorage.setItem(signupKey,JSON.stringify({path,expires:Date.now()+24*3600_000}));
    else localStorage.removeItem(signupKey);
  }catch{}
}
export function getPackageSignupReturn() {
  try {
    const draft=JSON.parse(localStorage.getItem(signupKey)??"null");
    return draft?.expires>Date.now()?packageReturnPath(draft.path):null;
  }catch{return null;}
}
