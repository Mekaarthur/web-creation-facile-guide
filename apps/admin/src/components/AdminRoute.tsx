import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Loader2, Shield, Clock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const AO_HOUR_START = 7;
const AO_HOUR_END = 22;

interface AdminRouteProps {
  children: ReactNode;
  redirectTo?: string;
}

/**
 * Route protégée pour les administrateurs uniquement
 * Redirige les non-admins vers leur espace approprié
 * Sécurité maximale avec vérification des rôles via RLS
 */
const AdminRoute = ({ children, redirectTo = '/admin/login' }: AdminRouteProps) => {
  const { user, loading, hasRole, primaryRole } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4 text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span>Vérification des autorisations...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={redirectTo} replace />;
  }

  const isAuthorized = hasRole('admin') || hasRole('moderator') || hasRole('agent_operationnel') || hasRole('comptable_partenaire') || hasRole('support_client');

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md border-destructive/50">
          <CardHeader>
            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10 mx-auto mb-4">
              <Shield className="h-8 w-8 text-destructive" />
            </div>
            <CardTitle className="text-center text-destructive">
              Accès Refusé
            </CardTitle>
            <CardDescription className="text-center">
              Vous n'avez pas les permissions nécessaires pour accéder à l'espace administration.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 bg-muted rounded-lg">
              <p className="text-sm text-center text-muted-foreground">
                Cette section est réservée aux administrateurs de la plateforme Bikawo.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {primaryRole === 'provider' && (
                <a href="https://bikawo.com/espace-prestataire" className="w-full">
                  <Button className="w-full" variant="default">
                    Accéder à mon espace prestataire
                  </Button>
                </a>
              )}
              {(primaryRole === 'client' || primaryRole === 'user') && (
                <a href="https://bikawo.com/espace-personnel" className="w-full">
                  <Button className="w-full" variant="default">
                    Accéder à mon espace personnel
                  </Button>
                </a>
              )}
              <a href="https://bikawo.com/" className="w-full">
                <Button className="w-full" variant="outline">
                  Retour à l'accueil
                </Button>
              </a>
            </div>
            <p className="text-xs text-center text-muted-foreground">
              Si vous pensez qu'il s'agit d'une erreur, contactez le support.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // R-AO-07: heures ouvrées uniquement pour les AO (7h-22h)
  const isAOOnly = hasRole('agent_operationnel') && !hasRole('admin');
  if (isAOOnly) {
    const hour = new Date().getHours();
    if (hour < AO_HOUR_START || hour >= AO_HOUR_END) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
          <Card className="w-full max-w-md border-orange-300">
            <CardHeader>
              <div className="flex items-center justify-center w-16 h-16 rounded-full bg-orange-100 mx-auto mb-4">
                <Clock className="h-8 w-8 text-orange-500" />
              </div>
              <CardTitle className="text-center text-orange-700">Accès hors horaires</CardTitle>
              <CardDescription className="text-center">
                L'accès Agent Opérationnel est limité aux heures ouvrées : <strong>{AO_HOUR_START}h – {AO_HOUR_END}h</strong>.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center text-sm text-muted-foreground">
              <p>Revenez entre {AO_HOUR_START}h00 et {AO_HOUR_END}h00 (R-AO-07).</p>
            </CardContent>
          </Card>
        </div>
      );
    }
  }

  return <>{children}</>;
};

export default AdminRoute;