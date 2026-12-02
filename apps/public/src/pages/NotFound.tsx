import { usePublicCopy } from "@/hooks/usePublicCopy";
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Home, ArrowLeft } from "lucide-react";

const NotFound = () => {
  const { copy } = usePublicCopy();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-6 px-4">
        <div className="text-8xl font-bold text-primary">404</div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-foreground">{copy('Page introuvable','Page not found')}</h1>
          <p className="text-muted-foreground max-w-md mx-auto">
            {copy("La page que vous recherchez n'existe pas ou a été déplacée.","The page you are looking for does not exist or has moved.")}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button onClick={() => navigate(-1)} variant="outline">
            <ArrowLeft className="w-4 h-4 mr-2" />
            {copy("Retour","Back")}
          </Button>
          <Button onClick={() => navigate('/')}>
            <Home className="w-4 h-4 mr-2" />
            {copy("Accueil","Home")}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
