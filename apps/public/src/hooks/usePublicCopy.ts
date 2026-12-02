import {useTranslation} from "react-i18next";
export function usePublicCopy(){
 const {i18n}=useTranslation();
 const isEnglish=(i18n.resolvedLanguage??i18n.language??"fr").startsWith("en");
 return {isEnglish,copy:(fr:string,en:string)=>isEnglish?en:fr,locale:isEnglish?"en-GB":"fr-FR"};
}
