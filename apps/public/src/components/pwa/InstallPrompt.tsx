import {useEffect,useState} from "react";
import {usePublicCopy} from "@/hooks/usePublicCopy";
import {Download} from "lucide-react";
interface BeforeInstallPromptEvent extends Event {prompt:()=>Promise<void>;userChoice:Promise<{outcome:"accepted"|"dismissed"}>;}
export const InstallPrompt=()=>{
 const {copy}=usePublicCopy();
 const [prompt,setPrompt]=useState<BeforeInstallPromptEvent|null>(null);
 const [ios,setIos]=useState(false);const [installed,setInstalled]=useState(false);const [help,setHelp]=useState(false);
 useEffect(()=>{
  setInstalled(window.matchMedia("(display-mode: standalone)").matches||(navigator as Navigator & {standalone?:boolean}).standalone===true);
  setIos(/iPad|iPhone|iPod/.test(navigator.userAgent));
  const receive=(event:Event)=>{event.preventDefault();setPrompt(event as BeforeInstallPromptEvent);};
  const done=()=>{setInstalled(true);setPrompt(null);};
  window.addEventListener("beforeinstallprompt",receive);window.addEventListener("appinstalled",done);
  return()=>{window.removeEventListener("beforeinstallprompt",receive);window.removeEventListener("appinstalled",done);};
 },[]);
 async function install(){if(!prompt){setHelp(v=>!v);return;}try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==="accepted")setInstalled(true);}catch{setHelp(true);}finally{setPrompt(null);}}
 if(installed||(!ios&&!prompt&&!help))return null;
 return <div className="space-y-2"><button type="button" onClick={()=>void install()} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/40 px-3 text-sm text-white hover:bg-white/10"><Download className="h-4 w-4"/>{copy("Installer Bikawô","Install Bikawô")}</button>{help&&<p role="status" className="text-xs text-white/80">{ios?copy("Dans Safari, utilisez Partager puis Sur l’écran d’accueil.","In Safari, use Share, then Add to Home Screen."):copy("Utilisez l’option d’installation proposée par votre navigateur, si disponible.","Use your browser’s install option, if available.")}</p>}</div>;
};
