import {usePublicCopy} from "@/hooks/usePublicCopy";
import { useEffect, useState } from 'react';
import { useTutorial, TutorialStep } from '@/hooks/useTutorial';
import { TutorialOverlay } from './TutorialOverlay';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Sparkles, X, HelpCircle } from 'lucide-react';
import { useLocation } from 'react-router-dom';

const HOME_TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    target: 'nav',
    title: 'Bienvenue sur Bikawo !',
    content: 'Découvrez comment réserver facilement des services d\'assistance familiale. Ce guide rapide vous montrera les fonctionnalités principales.',
    position: 'bottom',
  },
  {
    id: 'services',
    target: '[data-tutorial="services"]',
    title: 'Explorez nos services',
    content: 'Parcourez notre gamme complète de services : garde d\'enfants, ménage, aide aux seniors, garde d\'animaux et bien plus.',
    position: 'bottom',
  },
  {
    id: 'search',
    target: '[data-tutorial="search"]',
    title: 'Recherche rapide',
    content: 'Utilisez la recherche (⌘K) pour trouver rapidement un service ou une page. Tapez quelques lettres et les résultats apparaissent instantanément.',
    position: 'bottom',
  },
  {
    id: 'cart',
    target: '[data-tutorial="cart"]',
    title: 'Votre panier',
    content: 'Ajoutez des services à votre panier et finalisez votre réservation en quelques clics. Les prestations éligibles peuvent ouvrir droit au crédit d’impôt annuel.',
    position: 'left',
  },
];

export const HomeTutorial = () => {
  const location=useLocation();
  const {copy,isEnglish}=usePublicCopy();
  const tutorial=useTutorial("home",HOME_TUTORIAL_STEPS);
  const {isActive,currentStep,currentStepIndex,totalSteps,progress,startTutorial,nextStep,prevStep,skipTutorial}=tutorial;
  useEffect(()=>{if(location.pathname!=="/"&&isActive)skipTutorial();},[location.pathname,isActive,skipTutorial]);
  if(location.pathname!=="/")return null;
  if(isActive&&currentStep&&!isEnglish)return <TutorialOverlay step={currentStep} stepIndex={currentStepIndex} totalSteps={totalSteps} progress={progress} onNext={nextStep} onPrev={prevStep} onSkip={skipTutorial}/>;
  return <div className="fixed bottom-4 left-4 z-30 hidden sm:block"><Button asChild variant="outline" size="sm" className="rounded-full bg-background shadow-sm">{isEnglish?<a href="/#comment-ca-marche"><HelpCircle className="mr-2 h-4 w-4"/>{copy("Comment ça marche","How it works")}</a>:<button type="button" onClick={startTutorial}><HelpCircle className="mr-2 h-4 w-4"/>Guide de réservation</button>}</Button></div>;
};
export const TutorialHelpButton=()=>null;
